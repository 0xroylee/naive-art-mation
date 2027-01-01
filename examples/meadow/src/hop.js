// Seconds from the top of one sheep's leap.
export function hop(seconds, height) {
  const halfTime = Math.sqrt((2 * height) / 10.6)
  const u = seconds / halfTime
  const jump = Math.max(0, 1 - u * u)
  return { u, jump }
}
