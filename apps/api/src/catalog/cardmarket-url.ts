export function cardmarketProductUrl(productId: number | null | undefined): string | null {
  if (!productId) {
    return null;
  }
  return `https://www.cardmarket.com/fr/Pokemon/Products?idProduct=${productId}`;
}
