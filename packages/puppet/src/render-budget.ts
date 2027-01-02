/**
 * Limit the backing pixels used by a busy scene without increasing the requested ratio.
 * Keep at least one backing pixel per CSS pixel when possible, even if that exceeds
 * the budget. Captures use the full requested ratio.
 */
export function budgetPixelRatio({
  width,
  height,
  pixelRatio,
  maxPixels,
  capture = false,
}: {
  width: number
  height: number
  pixelRatio: number
  maxPixels: number
  capture?: boolean
}) {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0)
    throw new RangeError('Expected positive CSS dimensions')
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0 || !Number.isSafeInteger(maxPixels) || maxPixels < 1)
    throw new RangeError('Expected a positive pixel ratio and whole pixel budget')
  if (capture) return pixelRatio
  return Math.min(pixelRatio, Math.max(1, Math.sqrt(maxPixels / (width * height))))
}
