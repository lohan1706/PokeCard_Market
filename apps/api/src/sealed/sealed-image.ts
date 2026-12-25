export function setLogoFromCardImage(imageUrl: string | null | undefined): string | null {
  if (!imageUrl?.startsWith('https://assets.tcgdex.net/')) {
    return null;
  }
  const logo = imageUrl.replace(/\/[^/]+\/(?:high|low)\.webp$/, '/logo.webp');
  return logo === imageUrl ? null : logo;
}
