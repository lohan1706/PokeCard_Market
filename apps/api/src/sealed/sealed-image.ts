const CATEGORY_IDS: Record<string, number> = {
  'PCG Set': 1654,
  'Pokémon Blisters': 1083,
  'Pokémon Booster': 52,
  'Pokémon Box Set': 1015,
  'Pokémon Display': 53,
  'Pokémon Elite Trainer Boxes': 1016,
  'Pokémon Theme Decks': 54,
  'Pokémon Tins': 1014,
  'Pokémon Trainer Kits': 1013,
};

const IMAGE_HOST = 'https://product-images.s3.cardmarket.com';

export function sealedImageUrls(category: string, productId: number): string[] {
  const categoryId = CATEGORY_IDS[category];
  if (!categoryId || !Number.isInteger(productId) || productId <= 0) {
    return [];
  }
  return ['png', 'jpg', 'webp'].map(
    (extension) => `${IMAGE_HOST}/${categoryId}/${productId}/${productId}.${extension}`,
  );
}

export async function fetchSealedImage(
  category: string,
  productId: number,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  for (const url of sealedImageUrls(category, productId)) {
    const response = await fetch(url, {
      headers: {
        Referer: 'https://www.cardmarket.com/',
        Accept: 'image/png,image/jpeg,image/webp,image/*',
        'User-Agent': 'PokecardMarket/0.1 (sealed product image)',
      },
    });
    if (!response.ok) {
      continue;
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 32) {
      continue;
    }
    const contentType =
      sniffImageType(bytes) ?? response.headers.get('content-type') ?? 'image/png';
    if (!contentType.startsWith('image/')) {
      continue;
    }
    return { bytes, contentType };
  }
  return null;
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
