const TCGDEX_HOST = 'https://assets.tcgdex.net';
const CARDMARKET_HOST = 'https://product-images.s3.cardmarket.com';
const IMAGE_LANGUAGES = ['zh-tw', 'zh-cn', 'ja', 'en', 'fr', 'it'];
const SET_PREFIX_ALIASES: Record<string, string[]> = {
  '30th': ['30C'],
  '30th-c': ['30C'],
};

export type CardImageSource = {
  imageUrl: string | null;
  setCode: string;
  number: string;
  cardmarketProductIds: number[];
};

export function cardImageCandidates(source: CardImageSource): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const add = (url: string) => {
    if (!seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  };

  if (source.imageUrl?.startsWith(`${TCGDEX_HOST}/`)) {
    add(source.imageUrl);
    const parsed = parseTcgdexUrl(source.imageUrl);
    if (parsed) {
      for (const language of IMAGE_LANGUAGES) {
        add(
          `${TCGDEX_HOST}/${language}/${parsed.serie}/${parsed.setId}/${parsed.number}/high.webp`,
        );
      }
    }
  }

  for (const productId of source.cardmarketProductIds) {
    for (const prefix of cardmarketPrefixes(source.setCode)) {
      add(`${CARDMARKET_HOST}/51/${prefix}/${productId}/${productId}.jpg`);
      add(`${CARDMARKET_HOST}/51/${prefix}/${productId}/${productId}.png`);
    }
  }
  return urls;
}

export function cardmarketPrefixes(setCode: string): string[] {
  const bare = setCode.replace(/^(en|it|ja|zh)-/i, '');
  const prefixes = new Set<string>(SET_PREFIX_ALIASES[bare] ?? []);
  prefixes.add(bare);
  prefixes.add(bare.toLowerCase());
  prefixes.add(bare.toUpperCase());
  prefixes.add(bare.charAt(0).toLowerCase() + bare.slice(1));
  prefixes.add(bare.charAt(0).toUpperCase() + bare.slice(1));
  return [...prefixes].filter((prefix) => /^[A-Za-z0-9._-]+$/.test(prefix));
}

export async function fetchCardImage(
  source: CardImageSource,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  for (const url of cardImageCandidates(source)) {
    const image = await fetchImage(url);
    if (image) {
      return image;
    }
  }
  return null;
}

async function fetchImage(url: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  const cardmarket = url.startsWith(CARDMARKET_HOST);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'image/png,image/jpeg,image/webp,image/*',
        'User-Agent': 'PokecardMarket/0.1 (card image)',
        ...(cardmarket ? { Referer: 'https://www.cardmarket.com/' } : {}),
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return null;
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 32) {
      return null;
    }
    const contentType = sniffImageType(bytes);
    if (!contentType) {
      return null;
    }
    return { bytes, contentType };
  } catch {
    return null;
  }
}

function parseTcgdexUrl(url: string): { serie: string; setId: string; number: string } | null {
  const match = url.match(
    /^https:\/\/assets\.tcgdex\.net\/[^/]+\/([^/]+)\/([^/]+)\/([^/]+)\/high\.webp$/,
  );
  if (!match?.[1] || !match[2] || !match[3]) {
    return null;
  }
  return { serie: match[1], setId: match[2], number: match[3] };
}

function sniffImageType(bytes: Buffer): string | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return 'image/jpeg';
  }
  if (bytes.subarray(0, 4).toString() === 'RIFF') {
    return 'image/webp';
  }
  return null;
}
