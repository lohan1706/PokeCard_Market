import { sealedImageUrls } from '../../src/sealed/sealed-image';

describe('sealed image', () => {
  it('builds Cardmarket product image urls for an elite trainer box', () => {
    expect(sealedImageUrls('Pokémon Elite Trainer Boxes', 895551)).toEqual([
      'https://product-images.s3.cardmarket.com/1016/895551/895551.png',
      'https://product-images.s3.cardmarket.com/1016/895551/895551.jpg',
      'https://product-images.s3.cardmarket.com/1016/895551/895551.webp',
    ]);
  });

  it('returns no url for an unknown category', () => {
    expect(sealedImageUrls('Unknown', 895551)).toEqual([]);
  });
});
