export const duration = 46000
// The film plays the story at this speed.
export const speed = 1.5
export const filmDuration = Math.round(duration / speed)

// Start, inspection frame, new prompt (if any), workshop label.
const shots = [
  ['nothing', 0, 1400, 'Make a sleeepy sheep.'],
  ['bones', 1500, 3100, null, 'bones'],
  ['blocks', 3500, 5000, null, 'blocks'],
  ['carve', 5300, 5960, null, 'carve'],
  ['paint', 7300, 8020, null, 'paint'],
  ['dress', 9300, 10100, null, 'dress'],
  ['alive', 11400, 13000, null, 'alive'],
  ['flock', 16000, 21500, 'Now a ton of them.'],
  ['earth', 22000, 25500, 'Give them an earth.'],
  ['grass', 26000, 29800, 'Grow the grass.'],
  ['sun', 30000, 32000, 'Sun up.'],
  ['noon', 34000, 37000, 'Noon.'],
  ['moon', 39000, 43500, 'Moon.'],
  ['night', 44000, 45500, 'Count them.'],
]
export const beats = Object.fromEntries(
  shots.map(([id, start, still, caption, label], i) => [
    id,
    { id, start, still, caption, label, end: shots[i + 1]?.[1] ?? duration },
  ]),
)
export function at(ms) {
  const current = Object.values(beats).findLast((b) => ms >= b.start)
  const prompt = Object.values(beats).findLast((b) => ms >= b.start && b.caption)
  return { current, prompt, progress: (ms - current.start) / (current.end - current.start) }
}
