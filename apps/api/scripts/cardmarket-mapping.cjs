// Corrige les identifiants Cardmarket lus dans tcgdex/cards-database
// à partir de la liste publique des singles. Un identifiant est conservé
// seulement s'il désigne le même nom, la même extension et les mêmes attaques.

function parseProductName(name) {
  const match = String(name).match(/^(.*) \[([^\]]+)\]$/);
  if (!match) {
    return { base: String(name), detail: null };
  }
  return { base: match[1], detail: match[2] };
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

function arrayBlock(source, field) {
  const marker = source.search(new RegExp(`${field}\\s*:`));
  if (marker < 0) {
    return null;
  }
  const slice = source.slice(marker);
  const open = slice.indexOf('[');
  if (open < 0 || open > 40) {
    return null;
  }
  let depth = 0;
  for (let i = open; i < slice.length; i += 1) {
    if (slice[i] === '[') depth += 1;
    if (slice[i] === ']') {
      depth -= 1;
      if (depth === 0) {
        return slice.slice(open + 1, i);
      }
    }
  }
  return null;
}

function englishField(block) {
  if (!block) {
    return null;
  }
  const match = block.match(
    /(?:^|[\n{,])\s*(?:'en'|"en"|en)\s*:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/,
  );
  return match ? (match[1] ?? match[2]).replace(/\\"/g, '"').replace(/\\'/g, "'") : null;
}

function englishNames(source, field) {
  const block = arrayBlock(source, field);
  if (!block) {
    return [];
  }
  const names = [];
  const items = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < block.length; i += 1) {
    if (block[i] === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (block[i] === '}') {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        items.push(block.slice(start, i + 1));
        start = -1;
      }
    }
  }
  for (const item of items) {
    const name = englishField(firstBlock(item, 'name'));
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function cardMatchInfo(source) {
  const englishName = englishField(firstBlock(source, 'name'));
  const detailParts = [...englishNames(source, 'abilities'), ...englishNames(source, 'attacks')];
  const rarityMatch = source.match(/rarity\s*:\s*["']([^"']+)["']/);
  const rarity = rarityMatch ? rarityMatch[1] : null;
  const holo =
    Boolean(rarity && /holo/i.test(rarity)) || /type\s*:\s*["']holo(?:foil)?["']/.test(source);
  return {
    englishName,
    detail: detailParts.length > 0 ? detailParts.join(' | ') : null,
    holo,
  };
}

function collectorOrder(number) {
  const match = String(number).match(/(\d+)/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function detailTokens(detail) {
  return detail
    ? detail
        .split('|')
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean)
    : [];
}

function overlapScore(left, right) {
  const rightTokens = new Set(detailTokens(right));
  return detailTokens(left).filter((token) => rightTokens.has(token)).length;
}

function productMatches(product, englishName, detail) {
  const parsed = parseProductName(product.name);
  if (parsed.base !== englishName) {
    return false;
  }
  if (detail && parsed.detail && parsed.detail !== detail) {
    return false;
  }
  return true;
}

function candidatesFor(products, englishName, detail) {
  const named = products.filter((product) => parseProductName(product.name).base === englishName);
  const exact = named.filter((product) => productMatches(product, englishName, detail));
  if (exact.length > 0) {
    return exact;
  }
  if (!detail || named.length === 0) {
    return named;
  }
  const scored = named
    .map((product) => ({
      product,
      score: overlapScore(detail, parseProductName(product.name).detail),
    }))
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score);
  if (scored.length === 0) {
    return [];
  }
  const best = scored[0].score;
  return scored.filter((row) => row.score === best).map((row) => row.product);
}

function correctCardmarketMappings(cards, sets, products) {
  const expansionBySet = new Map(sets.map((set) => [set.code, set.cardmarketExpansionId]));
  const productsById = new Map(products.map((product) => [product.idProduct, product]));
  const productsByExpansion = new Map();
  for (const product of products) {
    const list = productsByExpansion.get(product.idExpansion) ?? [];
    list.push(product);
    productsByExpansion.set(product.idExpansion, list);
  }

  const groups = new Map();
  for (const card of cards) {
    const expansionId = expansionBySet.get(card.setCode);
    if (!expansionId || !card.englishName) {
      continue;
    }
    const key = `${card.setCode}\0${card.englishName}\0${card.detail ?? ''}`;
    const group = groups.get(key) ?? [];
    group.push(card);
    groups.set(key, group);
  }

  let changed = 0;
  for (const group of groups.values()) {
    const expansionId = expansionBySet.get(group[0].setCode);
    const expansionProducts = productsByExpansion.get(expansionId) ?? [];
    const candidates = candidatesFor(expansionProducts, group[0].englishName, group[0].detail).sort(
      (left, right) => left.idProduct - right.idProduct,
    );
    if (candidates.length === 0) {
      continue;
    }

    const orderedCards = [...group].sort((left, right) => {
      if (left.holo !== right.holo) {
        return left.holo ? -1 : 1;
      }
      return collectorOrder(left.number) - collectorOrder(right.number);
    });

    const assigned = new Map();
    if (candidates.length === 1) {
      for (const card of orderedCards) {
        assigned.set(card, candidates[0].idProduct);
      }
    } else if (candidates.length === orderedCards.length) {
      orderedCards.forEach((card, index) => assigned.set(card, candidates[index].idProduct));
    } else {
      const used = new Set();
      for (const card of orderedCards) {
        const current = card.variants.find((variant) => variant.cardmarket)?.cardmarket ?? null;
        const product = current ? productsById.get(current) : null;
        if (
          product &&
          product.idExpansion === expansionId &&
          productMatches(product, card.englishName, card.detail) &&
          !used.has(current)
        ) {
          assigned.set(card, current);
          used.add(current);
        }
      }
      const remaining = candidates.filter((product) => !used.has(product.idProduct));
      for (const card of orderedCards) {
        if (assigned.has(card)) {
          continue;
        }
        const next = remaining.shift();
        if (next) {
          assigned.set(card, next.idProduct);
        }
      }
    }

    for (const card of group) {
      const nextId = assigned.get(card);
      if (!nextId) {
        continue;
      }
      for (const variant of card.variants) {
        const current = variant.cardmarket;
        const product = current ? productsById.get(current) : null;
        const currentOk =
          product &&
          product.idExpansion === expansionId &&
          productMatches(product, card.englishName, card.detail);
        if (currentOk && candidates.length === 1) {
          continue;
        }
        if (currentOk && current === nextId) {
          continue;
        }
        if (variant.cardmarket !== nextId) {
          variant.cardmarket = nextId;
          changed += 1;
        }
      }
    }
  }

  return changed;
}

module.exports = {
  parseProductName,
  cardMatchInfo,
  correctCardmarketMappings,
};
