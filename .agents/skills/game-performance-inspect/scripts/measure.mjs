// Run from a Bun project with Playwright installed. One browser per invocation.
import { parseArgs } from 'node:util'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
function stat(values, q) {
  return values.toSorted((left, right) => left - right)[Math.ceil(q * values.length) - 1]
}

const { values: o } = parseArgs({
  options: {
    url: { type: 'string' },
    out: { type: 'string' },
    mode: { type: 'string', default: 'sample' },
    start: { type: 'string' },
    ready: { type: 'string' },
    width: { type: 'string', default: '1440' },
    height: { type: 'string', default: '900' },
    dpr: { type: 'string', default: '1' },
    cpu: { type: 'string', default: '1' },
    seconds: { type: 'string', default: '15' },
    at: { type: 'string', default: '1800' },
    idle: { type: 'string', default: '2' },
    inspect: { type: 'boolean' },
    profile: { type: 'boolean' },
    channel: { type: 'string', default: 'chrome' },
  },
})
if (!o.url || !o.out) throw Error('Provide --url and a new --out directory')
const url = new URL(o.url),
  mode = o.mode
if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
  throw Error('Use an HTTP(S) URL without credentials')
if (mode !== 'sample' && (o.start || url.searchParams.has('naiveit')))
  throw Error('Supply the plain game URL without --start for bus scenarios')
if (!['sample', 'watch', 'miss', 'crowd', 'keyboard', 'touch'].includes(mode)) throw Error('Invalid mode')
for (const key of ['width', 'height', 'dpr', 'cpu', 'seconds', 'at', 'idle']) {
  if (!Number.isFinite(+o[key]) || +o[key] < (['at', 'idle'].includes(key) ? 0 : 1))
    throw Error('Invalid ' + key)
}
if (+o.seconds + +o.idle > 830 || +o.at > 7200)
  throw Error('Keep recording plus idle under 830 seconds and checkpoint at or below 7200 seconds')
if (mode === 'crowd') url.searchParams.set('naiveit', 'playtest')
else if (mode !== 'sample') url.searchParams.set('stats', '')
const { chromium } = await import(Bun.resolveSync('playwright', process.cwd()))
mkdirSync(o.out)
const save = (file, value) => writeFileSync(join(o.out, file), JSON.stringify(value, null, 2))
const started = new Date().toISOString(),
  errors = []
const b = await chromium.launch({ channel: o.channel, args: ['--enable-gpu', '--mute-audio'] })
const timer = setTimeout(() => void b.close(), 890000)
try {
  const p = await b.newPage({
    viewport: { width: +o.width, height: +o.height },
    deviceScaleFactor: +o.dpr,
    isMobile: mode === 'touch',
    hasTouch: mode === 'touch',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  p.on('requestfailed', (r) => errors.push([new URL(r.url()).pathname, r.failure()?.errorText]))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push([new URL(r.url()).pathname, r.status()])
  })
  const c = await p.context().newCDPSession(p)
  if (o.profile) {
    await c.send('Profiler.enable')
    await c.send('Profiler.start')
  }
  await p.addInitScript(
    ({ inspect, bus }) => {
      const d = (window.gamePerformanceSample = { tasks: [], frames: [], hidden: [], programs: [], click: 0 })
      if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
        new PerformanceObserver((list) => {
          for (const t of list.getEntries()) d.tasks.push([t.startTime, t.duration])
        }).observe({ type: 'longtask', buffered: true })
      let calls = 0,
        triangles = 0
      if (inspect && window.WebGL2RenderingContext) {
        const proto = WebGL2RenderingContext.prototype
        for (const key of [
          'drawArrays',
          'drawElements',
          'drawArraysInstanced',
          'drawElementsInstanced',
          'linkProgram',
          'getProgramInfoLog',
        ]) {
          const original = proto[key]
          proto[key] = function (...args) {
            if (!key.startsWith('draw')) {
              const t = performance.now(),
                value = original.apply(this, args)
              d.programs.push([t, key, performance.now() - t])
              return value
            }
            calls++
            if (args[0] === this.TRIANGLES)
              triangles +=
                (args[key.includes('Elements') ? 1 : 2] * (key.endsWith('Instanced') ? args.at(-1) : 1)) / 3
            return original.apply(this, args)
          }
        }
      }
      document.addEventListener('visibilitychange', () => d.hidden.push([performance.now(), document.hidden]))
      window.addEventListener(
        'click',
        () => {
          d.click ||= performance.now()
        },
        true,
      )
      function tick(ts) {
        const r = bus ? window.ride : null
        const phase = r?.phase ?? (bus ? document.querySelector('#story')?.dataset.phase : 'sample')
        d.frames.push([
          ts,
          performance.now(),
          phase,
          r?.ms,
          r?.riders,
          r?.hits,
          r?.notes,
          inspect ? calls : null,
          inspect ? triangles : null,
        ])
        calls = triangles = 0
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    },
    { inspect: !!o.inspect, bus: mode !== 'sample' },
  )
  await p.goto(url.href, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector(o.ready ?? (mode === 'sample' ? 'canvas' : '#start:enabled'))
  await p.waitForTimeout(+o.idle * 1000)
  const info = await p.evaluate(() => {
    const cv = document.querySelector('canvas')
    // Never create a context on the game's canvas. Probe renderer separately.
    const g = document.createElement('canvas').getContext('webgl2')
    const ext = g?.getExtension('WEBGL_debug_renderer_info')
    const gpu = ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null
    g?.getExtension('WEBGL_lose_context')?.loseContext()
    return {
      gpu,
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      canvas: cv ? [cv.width, cv.height] : null,
      scripts: [...document.scripts].filter((s) => s.src).map((s) => new URL(s.src).pathname),
      title: document.title,
    }
  })
  if (+o.cpu !== 1) await c.send('Emulation.setCPUThrottlingRate', { rate: +o.cpu })
  const mark = await p.evaluate(() => performance.now())
  if (mode === 'sample') {
    if (o.start) await p.locator(o.start).click()
  } else await p.click(['watch', 'crowd'].includes(mode) ? '#watch' : '#start')
  if (mode === 'keyboard' || mode === 'touch') {
    let held
    await p.exposeFunction('benchHit', async (lane, chain) => {
      const key = { left: 'f', right: 'j', horn: 'Space' }[lane]
      if (held) {
        await p.keyboard.up(held)
        held = undefined
      }
      if (mode === 'touch') {
        const box = await p.locator('#' + lane).boundingBox()
        if (!box) throw Error('Touch target unavailable')
        await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      } else if (chain) {
        await p.keyboard.down(key)
        held = key
      } else await p.keyboard.press(key)
    })
    await p.evaluate(() => {
      let prev = -1
      function play() {
        const r = window.ride
        if (r.phase === 'playing' && r.next.ms !== prev && r.ms >= r.next.ms - 15) {
          prev = r.next.ms
          void window.benchHit(r.next.lane, !!r.next.chain)
        }
        requestAnimationFrame(play)
      }
      requestAnimationFrame(play)
    })
  }
  if (mode === 'crowd')
    await p.evaluate((at) => {
      window.busTest.seek(at)
      const start = performance.now()
      function advance() {
        window.busTest.seek(at + performance.now() - start)
        requestAnimationFrame(advance)
      }
      requestAnimationFrame(advance)
    }, +o.at * 1000)
  const start = await p.evaluate(() => performance.now())
  await p.waitForTimeout((+o.seconds + 1) * 1000)
  const d = await p.evaluate(() => {
    const canvas = document.querySelector('canvas')
    return { ...window.gamePerformanceSample, endCanvas: canvas ? [canvas.width, canvas.height] : null }
  })
  if (o.profile) save('cpu.cpuprofile', (await c.send('Profiler.stop')).profile)
  await p.screenshot({ path: join(o.out, 'end.jpg'), quality: 85 })
  await p.context().close()
  const raw = {
    started,
    options: { ...o, url: url.origin + url.pathname },
    version: b.version(),
    info,
    mark,
    start,
    errors,
    ...d,
  }
  save('raw.json', raw)
  const first = (phase) => d.frames.findIndex((x) => x[2] === phase)
  const ready = first('start'),
    play =
      mode === 'crowd'
        ? d.frames.findIndex((x) => x[2] === 'playing' && x[3] >= +o.at * 1000)
        : first('playing'),
    end = first('result')
  const frames = d.frames.filter(
    (x) => x[0] >= start + 1000 && x[2] === (mode === 'sample' ? 'sample' : 'playing'),
  )
  if (frames.length < 3 || d.hidden.length > 0 || errors.length)
    throw Error('Incomplete recording. Inspect raw.json for errors or visibility changes')
  if (mode === 'miss' && end < 1) throw Error('Result not observed. Record for at least 15 seconds')
  if (mode !== 'sample' && (!Number.isFinite(frames.at(-1)[3]) || !Number.isFinite(frames[0][3])))
    throw Error('Missing bus clock. Use sample mode for other games')
  if (mode !== 'sample' && frames.at(-1)[3] <= frames[0][3]) throw Error('Game clock did not advance')
  const dt = frames.slice(1).map((x, i) => x[0] - frames[i][0])
  const ms = frames.at(-1)[0] - frames[0][0]
  const largest = (from, until) =>
    Math.max(0, ...d.tasks.filter(([t]) => t >= from && t < until).map((x) => x[1]))
  const summary = {
    mode,
    canvas: d.endCanvas,
    readyMs: ready >= 0 ? d.frames[ready][1] : null,
    loadTaskMax: largest(0, mark - 10),
    clickMs: mode !== 'crowd' && play >= 0 && d.click ? d.frames[play][1] - d.click : null,
    checkpointMs: mode === 'crowd' && play >= 0 && d.click ? d.frames[play][1] - d.click : null,
    transitionMs: end > 0 ? d.frames[end][1] - d.frames[end - 1][1] : null,
    intervals: dt.length,
    seconds: ms / 1000,
    fps: (dt.length * 1000) / ms,
    p95: stat(dt, 0.95),
    p99: stat(dt, 0.99),
    max: Math.max(...dt),
    over25: dt.filter((x) => x > 25).length,
    over50: dt.filter((x) => x >= 49.95).length,
    riders: frames.at(-1)[4],
    hits: frames.at(-1)[5],
    notes: frames.at(-1)[6],
    calls: o.inspect
      ? stat(
          frames.map((x) => x[7]),
          0.5,
        )
      : null,
    triangles: o.inspect
      ? stat(
          frames.map((x) => x[8]),
          0.5,
        )
      : null,
  }
  for (const key of Object.keys(summary))
    if (typeof summary[key] === 'number') summary[key] = Math.round(summary[key] * 100) / 100
  save('summary.json', summary)
  console.log(o.out, JSON.stringify(summary))
} finally {
  clearTimeout(timer)
  await b.close()
}
process.exit(0)
