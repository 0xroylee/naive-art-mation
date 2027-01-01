// Five strokes, easing in and out at each shoulder.
export function shake(seconds: number) {
  const t = Math.max(0, Math.min(1, seconds / 1.6))
  const strength = Math.sin(Math.PI * t) ** 0.6
  return strength * Math.sin(10 * Math.PI * t)
}
