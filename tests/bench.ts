import { game } from '../games/freeze/src/rules.ts'
import { decodeJournal } from '@naive-art-mation/engine/services'
const journal = decodeJournal(['press', 'release'])({
  seed: 19,
  inputs: Array.from({ length: 100 }, (_, i) => ({ at: i * 20, action: i % 2 ? 'release' : 'press' })),
})
let checksum = 0
const times = []
for (let i = 0; i < 3000; i++) {
  const start = performance.now()
  checksum += game.seek(journal, 2000).score
  if (i >= 500) times.push(performance.now() - start)
}
const p95 = times.toSorted((a, b) => a - b)[Math.floor(times.length * 0.95)]
console.log({ samples: times.length, inputs: journal.inputs.length, p95, checksum })
if (p95 >= 5 || checksum !== 39000) throw new Error('Seek time or score regression')
