import type { Page } from 'playwright'
import { resourceFailures, retention } from './soak-gates.ts'

type Memory = { heap: number; buffers: number; nodes: number; listeners: number }
export async function editor(
  page: Page,
  cycles: number,
  memory: (gc: boolean) => Promise<Memory>,
  record: (row: object) => void,
) {
  const read = (track?: 'coat' | 'cap') => page.evaluate((part) => window.wardrobe(part), track)
  const original = await read()
  if (!original.paint || !original.hat || original.coat !== 'courierCoat')
    throw Error('Missing painted courier')
  async function cycle(polished: boolean) {
    // Classic alone never captures finish snapshots of the replacement geometries.
    if (polished) await page.selectOption('#finish', 'polished')
    await page.locator('#build').fill('100')
    const built = await read('coat')
    if (built.geometry === original.geometry || built.socket === original.socket)
      throw Error('Build did not reshape the courier')
    await page.selectOption('#outfit', 'station-uniform')
    const dressed = await read('coat')
    if (dressed.coat !== 'coat' || !dressed.paint || dressed.geometry === built.geometry)
      throw Error('Outfit swap failed')
    await page.click('[data-panel="carve"]')
    const ready = page.getByText('Cap ready', { exact: true })
    await ready.waitFor()
    const first = await read('cap')
    await page.locator('#brim').fill('120')
    await ready.waitFor()
    const edited = await read('cap')
    if (
      !first.hat ||
      first.hat === original.hat ||
      !edited.hat ||
      edited.hat === first.hat ||
      edited.frame <= first.frame
    )
      throw Error('Carved cap did not replace its predecessor')
    await page.click('[data-panel="cast"]')
    await page.waitForFunction(() => document.getElementById('carve')!.hidden)
    if ((await read()).hat !== edited.hat) throw Error('Closing Carve lost the edited cap')
    await page.click('#reset')
    const idle = await read()
    for (const key of ['hat', 'coat', 'geometry', 'paint', 'socket'] as const)
      if (idle[key] !== original[key]) throw Error('Reset failed to restore ' + key)
    await page.locator('#time').fill('1100')
    if ((await read()).socket === idle.socket) throw Error('Courier motion stalled after reset')
    await page.locator('#time').fill('0')
  }
  async function checkpoint(completed: number) {
    const { intervals: _, ...resources } = await page.evaluate(() => window.sample())
    const row = { completed, ...resources, ...(await memory(true)), workers: page.workers().length }
    const replacements = await page.evaluate(() => window.checkReplacements())
    record({ ...row, replacements })
    return { ...row, replacements }
  }
  const warmupCycles = 3
  for (let warm = 0; warm < warmupCycles; warm++) await cycle(warm === 0)
  const before = await checkpoint(0)
  const checkpoints = [before]
  const failures = new Set<string>()
  const start = performance.now()
  for (let i = 1; i <= cycles; i++) {
    try {
      await cycle(i % 10 === 0)
    } catch (error) {
      record({ cycle: i, error: String(error) })
      throw error
    }
    if (i % 10 && i !== cycles) continue
    const row = await checkpoint(i)
    checkpoints.push(row)
    const issues = [...resourceFailures(before, row, true), ...retention(before, row)]
    if (before.replacements.retained || row.replacements.retained) issues.push('retained editor replacements')
    if (before.pendingCallbacks || row.pendingCallbacks) issues.push('retained animation callbacks')
    if (row.nodes > before.nodes && !issues.includes('retained DOM')) issues.push('retained DOM')
    if (row.listeners > before.listeners) issues.push('retained listeners')
    if (row.workers || before.workers) issues.push('retained workers')
    if (issues.length && !failures.size) record({ firstFailure: issues[0], cycle: i, before, row })
    for (const issue of issues) failures.add(issue)
    console.log('editor', i, 'cycles', issues)
  }
  const after = checkpoints.at(-1)!
  const recent = checkpoints.slice(-5)
  const upwardTrend = (['heap', 'buffers'] as const).filter(
    (key) => recent.length === 5 && recent.every((row, i) => i === 0 || row[key] > recent[i - 1][key]),
  )
  if (upwardTrend.length) console.warn('Investigate rising editor memory:', upwardTrend)
  record({
    summary: {
      cycles,
      warmupCycles,
      elapsedMs: performance.now() - start,
      heapDelta: after.heap - before.heap,
      bufferDelta: after.buffers - before.buffers,
      upwardTrend,
    },
    failures: [...failures],
  })
  return [...failures]
}
