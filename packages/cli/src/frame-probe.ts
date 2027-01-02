import type { WebGLRenderer } from 'three'

export type Frame = {
  time: number
  wall: number
  shadowTriangles: number | null
  phase: string | null
  rendered: boolean
  calls: number
  triangles: number
  width: number
  height: number
}

type EventTime = { start: number; duration: number }

export type Recording = {
  frames: Frame[]
  tasks: EventTime[]
  links: EventTime[]
  hidden: boolean
  gpu: string | null
  renderers: number
  lost: boolean
}

declare global {
  interface Window {
    naiveitRecording: () => Recording
  }
}

// Serialized into the measured page before the game's scripts run.
export function installProbe(diagnostics: boolean) {
  const frames: Frame[] = []
  const tasks: EventTime[] = []
  const links: EventTime[] = []
  let hidden = document.hidden
  document.addEventListener('visibilitychange', () => {
    hidden ||= document.hidden
  })
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) tasks.push({ start: entry.startTime, duration: entry.duration })
    }).observe({ type: 'longtask', buffered: true })
  }
  if (diagnostics && window.WebGL2RenderingContext) {
    const proto = WebGL2RenderingContext.prototype
    const link = proto.linkProgram
    proto.linkProgram = function (program) {
      const start = performance.now()
      link.call(this, program)
      links.push({ start, duration: performance.now() - start })
    }
  }
  // Three exposes a renderer observation hook. Keep unfamiliar games on callback-only timing.
  let renderer: WebGLRenderer | undefined
  let renderers = 0
  let shadowTriangles: number | null = null
  const tools = new EventTarget()
  tools.addEventListener('observe', (event) => {
    const item = (event as CustomEvent).detail
    if (!item.isWebGLRenderer) return
    renderers++
    if (renderer) return
    const first: WebGLRenderer = item
    renderer = first
    if (diagnostics && first.shadowMap?.render) {
      const render = first.shadowMap.render.bind(first.shadowMap)
      first.shadowMap.render = (...args) => {
        const before = first.info.render.triangles
        render(...args)
        shadowTriangles = first.info.render.triangles - before
      }
    }
  })
  Object.assign(window, { __THREE_DEVTOOLS__: tools })
  let last = 0
  function tick(time: number) {
    const stats = renderer?.info.render
    const rendered = !!stats && stats.frame !== last
    if (stats) last = stats.frame
    const canvas = renderer?.domElement ?? document.querySelector('canvas')
    frames.push({
      time,
      wall: performance.now(),
      shadowTriangles: rendered ? shadowTriangles : null,
      phase: document.querySelector('[data-phase]')?.getAttribute('data-phase') ?? null,
      rendered,
      calls: rendered ? stats.calls : 0,
      triangles: rendered ? stats.triangles : 0,
      width: canvas?.width ?? 0,
      height: canvas?.height ?? 0,
    })
    shadowTriangles = null
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.naiveitRecording = () => {
    const gl = renderer?.getContext()
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    const gpu = ext ? gl?.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null
    return { frames, tasks, links, gpu, renderers, hidden, lost: gl?.isContextLost() ?? false }
  }
}
