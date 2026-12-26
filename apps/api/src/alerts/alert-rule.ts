export type AlertDirection = 'ABOVE' | 'BELOW';

export function alertReached(
  direction: AlertDirection,
  market: number,
  threshold: number,
): boolean {
  if (!Number.isFinite(market) || !Number.isFinite(threshold)) {
    return false;
  }
  return direction === 'ABOVE' ? market >= threshold : market <= threshold;
}
