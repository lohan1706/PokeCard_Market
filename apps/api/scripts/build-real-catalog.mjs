// Construit le catalogue réel à partir de deux sources autorisées :
// - tcgdex/cards-database (MIT) pour les extensions, les cartes et les identifiants Cardmarket
// - les fichiers publics Cardmarket (price guide, singles et produits non-singles)
// PokéCardex n'est pas une source : sa base interdit l'extraction automatisée.
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { cardMatchInfo, correctCardmarketMappings } = require('./cardmarket-mapping.cjs');

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = process.env.CATALOG_OUT ?? path.join(ROOT, 'prisma/data/real-catalog.json.gz');
const CACHE = process.env.CATALOG_CACHE ?? '/tmp/pcm-data';

const CARDMARKET_FILES = {
  prices: 'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json',
  singles: 'https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json',
  nonsingles:
    'https://downloads.s3.cardmarket.com/productCatalog/productList/products_nonsingles_6.json',
};

const SEALED_CATEGORIES = new Set([
  'Pokémon Booster',
  'Pokémon Display',
  'Pokémon Elite Trainer Boxes',
  'Pokémon Box Set',
  'Pokémon Blisters',
  'Pokémon Tins',
  'Pokémon Theme Decks',
  'Pokémon Trainer Kits',
  'PCG Set',
]);

function money(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value.toFixed(2);
}

function trendLooksBroken(trend, avg, low) {
  const value = Number(trend);
  if (value >= 0.1) {
    return false;
  }
  if (low && Number(low) >= 1 && value < Number(low) * 0.5) {
    return true;
  }
  if (avg && Number(avg) >= 1 && value < Number(avg) * 0.5) {
    return true;
  }
  return false;
}

function referencePrice(row) {
  if (!row) {
    return null;
  }
  const trend = money(row.trend);
  const avg = money(row.avg);
  const low = money(row.low);
  if (trend && !trendLooksBroken(trend, avg, low)) {
    return { market: trend, low, mid: avg, basis: 'TREND' };
  }
  if (avg && !(low && Number(avg) < Number(low) * 0.5)) {
    return { market: avg, low, mid: avg, basis: 'AVG' };
  }
  if (low) {
    return { market: low, low, mid: avg, basis: 'LOW' };
  }
  return null;
}

function sealedReferencePrice(row) {
  const price = referencePrice(row);
  if (!price || Number(price.market) < 0.1) {
    return null;
  }
  return price;
}

function localized(block, keys) {
  if (!block) {
    return null;
  }
  for (const key of keys) {
    const match = block.match(
      new RegExp(
        `(?:^|\\n)\\s*(?:'${key}'|"${key}"|${key})\\s*:\\s*(?:"((?:\\\\.|[^"\\\\])*)"|'((?:\\\\.|[^'\\\\])*)')`,
      ),
    );
    if (match) {
      return (match[1] ?? match[2]).replace(/\\"/g, '"').replace(/\\'/g, "'");
    }
  }
  return null;
}

function firstBlock(source, field) {
  const start = source.search(new RegExp(`${field}\\s*:\\s*\\{`));
  if (start < 0) {
    return null;
  }
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(open, i + 1);
      }
    }
  }
  return null;
}

function stringField(source, field) {
  // `id:` also appears inside localized `name` blocks (Indonesian `id:`).
  // Series files put that block before the real series id.
  const nameBlock = field === 'id' ? firstBlock(source, 'name') : null;
  const haystack = nameBlock ? source.replace(nameBlock, '') : source;
  const match = haystack.match(new RegExp(`${field}\\s*:\\s*["']([^"']+)["']`));
  return match ? match[1] : null;
}

function numberField(source, field) {
  const match = source.match(new RegExp(`${field}\\s*:\\s*(\\d+)`));
  return match ? Number(match[1]) : null;
}

function cardmarketId(source) {
  const block = firstBlock(source, 'thirdParty');
  if (!block) {
    return null;
  }
  return numberField(block, 'cardmarket');
}

function extractVariants(source) {
  const marker = source.search(/variants\s*:/);
  if (marker < 0) {
    return [];
  }
  const slice = source.slice(marker);
  if (/variants\s*:\s*\[/.test(slice.slice(0, 40))) {
    const open = slice.indexOf('[');
    let depth = 0;
    let end = open;
    for (let i = open; i < slice.length; i += 1) {
      if (slice[i] === '[') depth += 1;
      if (slice[i] === ']') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const body = slice.slice(open + 1, end);
    const items = [];
    let depthBrace = 0;
    let start = -1;
    for (let i = 0; i < body.length; i += 1) {
      if (body[i] === '{') {
        if (depthBrace === 0) start = i;
        depthBrace += 1;
      } else if (body[i] === '}') {
        depthBrace -= 1;
        if (depthBrace === 0 && start >= 0) {
          items.push(body.slice(start, i + 1));
          start = -1;
        }
      }
    }
    return items.map((item) => ({
      type: stringField(item, 'type'),
      subtype: stringField(item, 'subtype'),
      stamp: item.includes('1st-edition') || item.includes('1st Edition'),
      cardmarket: cardmarketId(item),
    }));
  }
  const block = firstBlock(slice, 'variants');
  if (!block) {
    return [];
  }
  const flags = [];
  if (/normal\s*:\s*true/.test(block))
    flags.push({ type: 'normal', subtype: null, stamp: false, cardmarket: null });
  if (/holo\s*:\s*true/.test(block))
    flags.push({ type: 'holo', subtype: null, stamp: false, cardmarket: null });
  if (/reverse\s*:\s*true/.test(block))
    flags.push({ type: 'reverse', subtype: null, stamp: false, cardmarket: null });
  if (/firstEdition\s*:\s*true/.test(block)) {
    flags.push({ type: 'holo', subtype: null, stamp: true, cardmarket: null });
  }
  return flags;
}

function variantCode(variant) {
  if (variant.stamp) return 'FIRST_EDITION';
  if (variant.type === 'reverse') return 'REVERSE';
  if (variant.type === 'holo' || variant.type === 'holofoil') return 'HOLO';
  if (variant.type === 'normal' || !variant.type) return 'NORMAL';
  return null;
}

function pickVariants(variants) {
  const chosen = new Map();
  for (const variant of variants) {
    const code = variantCode(variant);
    if (!code) continue;
    const current = chosen.get(code);
    const score = (variant.subtype === 'unlimited' ? 2 : 0) + (variant.cardmarket ? 1 : 0);
    if (!current || score > current.score) {
      chosen.set(code, { code, cardmarket: variant.cardmarket, score });
    }
  }
  return [...chosen.values()].map(({ code, cardmarket }) => ({ code, cardmarket }));
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.name.endsWith('.ts')) {
      files.push(full);
    }
  }
  return files;
}

async function download(url, file) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Téléchargement impossible (${response.status}) : ${url}`);
  }
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(response.body, createWriteStream(file));
}

async function ensureSources() {
  await mkdir(CACHE, { recursive: true });
  const dbDir = path.join(CACHE, 'cards-database-master');
  const refreshDatabase = process.env.CATALOG_REFRESH === 'true';
  let databaseReady = false;
  if (!refreshDatabase) {
    try {
      await readdir(dbDir);
      databaseReady = true;
    } catch {
      databaseReady = false;
    }
  }
  if (!databaseReady) {
    const archive = path.join(CACHE, 'cards-database.tar.gz');
    await download(
      'https://codeload.github.com/tcgdex/cards-database/tar.gz/refs/heads/master',
      archive,
    );
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    await promisify(execFile)('tar', ['-xzf', archive, '-C', CACHE]);
  }
  const refresh = process.env.CATALOG_REFRESH === 'true';
  for (const [name, url] of Object.entries(CARDMARKET_FILES)) {
    const file = path.join(CACHE, `${name}.json`);
    if (!refresh) {
      try {
        await readFile(file);
        continue;
      } catch {
        // Le fichier absent est retéléchargé.
      }
    }
    await download(url, file);
  }
  return dbDir;
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function loadRegion(dbDir, region, language, nameKeys) {
  const root = path.join(dbDir, region);
  const files = await walk(root);
  const series = new Map();
  const sets = [];
  const cards = [];

  for (const file of files) {
    const source = await readFile(file, 'utf8');
    const dir = path.dirname(file);
    const stem = path.basename(file, '.ts');
    const siblingDir = path.join(dir, stem);
    let isDir = false;
    try {
      isDir = (await readdir(siblingDir)).length >= 0;
    } catch {
      isDir = false;
    }
    if (isDir && source.includes('Serie')) {
      const id = stringField(source, 'id');
      const nameBlock = firstBlock(source, 'name');
      if (id) {
        series.set(file, {
          id,
          name: localized(nameBlock, nameKeys) ?? id,
        });
      }
    }
  }

  for (const file of files) {
    const source = await readFile(file, 'utf8');
    if (!source.includes('Set') || source.includes('Serie')) continue;
    const dir = path.dirname(file);
    const stem = path.basename(file, '.ts');
    const siblingDir = path.join(dir, stem);
    try {
      await readdir(siblingDir);
    } catch {
      continue;
    }
    const id = stringField(source, 'id');
    const name = localized(firstBlock(source, 'name'), nameKeys);
    if (!id || !name) continue;
    if (/pocket/i.test(name) || /pocket/i.test(stem)) continue;
    const serieImport = source.match(/import serie from ['"]([^'"]+)['"]/);
    const serieFile = serieImport ? path.resolve(dir, `${serieImport[1]}.ts`) : null;
    const serie = serieFile ? series.get(serieFile) : null;
    const releaseBlock = firstBlock(source, 'releaseDate');
    const releaseDate =
      stringField(source, 'releaseDate') ??
      (releaseBlock ? localized(releaseBlock, nameKeys) : null);
    const official = source.match(/official\s*:\s*(\d+)/);
    sets.push({
      code: (language === 'fr' ? id : `${language}-${id}`).slice(0, 32),
      name: name.slice(0, 200),
      series: (serie?.name ?? null)?.slice(0, 120) ?? null,
      serieId: serie?.id ?? null,
      language,
      releaseDate: releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ? releaseDate : null,
      cardCount: official ? Number(official[1]) : null,
      cardmarketExpansionId: cardmarketId(source),
      folder: siblingDir,
    });
  }

  for (const set of sets) {
    const cardFiles = (await readdir(set.folder)).filter((name) => name.endsWith('.ts'));
    for (const cardFile of cardFiles) {
      const source = await readFile(path.join(set.folder, cardFile), 'utf8');
      const localId = cardFile.slice(0, -3);
      const name = localized(firstBlock(source, 'name'), nameKeys);
      if (!name) continue;
      const sourceSetId =
        language === 'fr' ? set.code : set.code.replace(new RegExp(`^${language}-`), '');
      const imageLanguage = language === 'it' ? 'en' : language === 'zh' ? 'zh-tw' : language;
      const imageBase = set.serieId
        ? `https://assets.tcgdex.net/${encodeURIComponent(imageLanguage)}/${encodeURIComponent(set.serieId)}/${encodeURIComponent(sourceSetId)}/${encodeURIComponent(localId)}`
        : null;
      const variants = pickVariants(extractVariants(source));
      if (variants.length === 0) {
        variants.push({ code: 'NORMAL', cardmarket: cardmarketId(source) });
      }
      const match = cardMatchInfo(source);
      cards.push({
        externalId: `tcgdex:${language}:${sourceSetId}-${localId}`.slice(0, 64),
        setCode: set.code,
        number: localId.slice(0, 32),
        name: name.slice(0, 200),
        rarity: stringField(source, 'rarity'),
        supertype: stringField(source, 'category'),
        hp: numberField(source, 'hp'),
        imageUrl: imageBase ? `${imageBase}/high.webp` : null,
        variants,
        englishName: match.englishName,
        detail: match.detail,
        holo: match.holo,
      });
    }
  }

  return {
    sets: sets.map((set) => ({
      code: set.code,
      name: set.name,
      series: set.series,
      language: set.language,
      releaseDate: set.releaseDate,
      cardCount: set.cardCount,
      cardmarketExpansionId: set.cardmarketExpansionId,
    })),
    cards,
  };
}

async function main() {
  const dbDir = await ensureSources();
  const pricesJson = await readJson(path.join(CACHE, 'prices.json'));
  const singlesJson = await readJson(path.join(CACHE, 'singles.json'));
  const nonsinglesJson = await readJson(path.join(CACHE, 'nonsingles.json'));
  const prices = new Map(pricesJson.priceGuides.map((row) => [row.idProduct, row]));

  const french = await loadRegion(dbDir, 'data', 'fr', ['fr']);
  const english = await loadRegion(dbDir, 'data', 'en', ['en']);
  const italian = await loadRegion(dbDir, 'data', 'it', ['it']);
  const japanese = await loadRegion(dbDir, 'data-asia', 'ja', ['ja']);
  const chinese = await loadRegion(dbDir, 'data-asia', 'zh', ['zh-tw', 'zh-cn', 'zh']);

  const sets = [
    ...french.sets,
    ...english.sets,
    ...italian.sets,
    ...japanese.sets,
    ...chinese.sets,
  ];
  const cards = [
    ...french.cards,
    ...english.cards,
    ...italian.cards,
    ...japanese.cards,
    ...chinese.cards,
  ];
  const corrected = correctCardmarketMappings(cards, sets, singlesJson.products);
  for (const card of cards) {
    delete card.englishName;
    delete card.detail;
    delete card.holo;
  }

  const expansionToSet = new Map();
  for (const set of sets) {
    if (set.cardmarketExpansionId && !expansionToSet.has(set.cardmarketExpansionId)) {
      expansionToSet.set(set.cardmarketExpansionId, set.code);
    }
  }

  let pricedVariants = 0;
  for (const card of cards) {
    card.variants = card.variants.map((variant) => {
      const price = variant.cardmarket ? referencePrice(prices.get(variant.cardmarket)) : null;
      if (price) pricedVariants += 1;
      return { ...variant, price };
    });
  }

  const sealed = [];
  for (const product of nonsinglesJson.products) {
    if (!SEALED_CATEGORIES.has(product.categoryName)) continue;
    const price = sealedReferencePrice(prices.get(product.idProduct));
    sealed.push({
      cardmarketProductId: product.idProduct,
      name: String(product.name).slice(0, 200),
      category: product.categoryName,
      expansionId: product.idExpansion,
      setCode: expansionToSet.get(product.idExpansion) ?? null,
      price,
    });
  }

  const catalog = {
    generatedAt: new Date().toISOString(),
    priceGuideCreatedAt: pricesJson.createdAt,
    sources: {
      cards: 'https://github.com/tcgdex/cards-database',
      prices: CARDMARKET_FILES.prices,
      sealed: CARDMARKET_FILES.nonsingles,
    },
    sets,
    cards,
    sealed,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  const json = JSON.stringify(catalog);
  await writeFile(OUT, await gzip(json));
  const pricedSealed = sealed.filter((item) => item.price).length;
  console.log(
    JSON.stringify(
      {
        sets: sets.length,
        cards: cards.length,
        pricedVariants,
        sealed: sealed.length,
        pricedSealed,
        sealedLinked: sealed.filter((item) => item.setCode).length,
        priceGuideCreatedAt: pricesJson.createdAt,
        correctedMappings: corrected,
        out: OUT,
      },
      null,
      2,
    ),
  );
}

function gzip(text) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const stream = createGzip({ level: 9 });
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.end(text);
  });
}

await main();
