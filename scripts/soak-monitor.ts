import type { InstancedMesh, Mesh, Object3D, WebGLRenderer } from 'three'
import type { Scene } from './soak-gates.ts'

// Only instrument idle lifecycle checks so instrumentation cannot slow playback.
export function trackFrames() {
  const pending = new Set<number>()

  const request = window.requestAnimationFrame.bind(window)
  const cancel = window.cancelAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) => {
    const id = request((now) => {
      pending.delete(id)
      callback(now)
    })
    pending.add(id)
    return id
  }
  window.cancelAnimationFrame = (id) => {
    pending.delete(id)
    cancel(id)
  }

  Object.assign(window, { pendingFrames: () => pending.size })
}

// Installed before any project code. Keep scene references in the page, never read
// back pixels or force GPU synchronization during playback.
export function monitor({ name, seed }: { name: Scene | 'editor'; seed: number }) {
  if (name === 'chomp') Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const tools = new EventTarget()
  let renderer: WebGLRenderer, scene: Object3D
  let contextLost = false,
    firstFrameMs = 0,
    firstPlayableMs = 0
  tools.addEventListener('observe', (e) => {
    const value = (e as CustomEvent).detail
    if (!value.isWebGLRenderer) return
    if (renderer) contextLost = true
    renderer = value
    renderer.domElement.addEventListener('webglcontextlost', () => {
      contextLost = true
    })
    const draw = renderer.render.bind(renderer)
    renderer.render = (root, camera) => {
      draw(root, camera)
      scene = root
      firstFrameMs ||= performance.now()
      if (name !== 'chomp' || document.getElementById('game')?.dataset.phase === 'playing')
        firstPlayableMs ||= performance.now()
    }
  })
  let last = 0,
    frame = 0,
    calls = 0,
    triangles = 0,
    maxCalls = 0,
    replays = 0
  let poseChanges = 0,
    lastProbe = 0,
    previousPose: number | undefined,
    flockArrivals = 0,
    full = false
  const intervals: number[] = []
  const refresh: number[] = []
  let previousTick = 0
  function probe() {
    // Only the actors count. Exclude camera, meadow, captions, clock and effects.
    let pose = 0,
      meshes = 0
    function include(values: ArrayLike<number>) {
      meshes++
      for (let i = 0; i < 16; i++) pose = (Math.imul(pose, 31) + Math.round(values[i] * 10000)) | 0
    }
    if (name === 'chomp') {
      for (const node of scene.children as InstancedMesh[]) {
        if (node.isInstancedMesh && node.visible && node.count) include(node.instanceMatrix.array)
      }
    } else {
      const root =
        name === 'flock'
          ? scene.children.find((node) => node.getObjectByName('Pip'))
          : scene.getObjectByName('head')
      root?.traverseVisible((node) => {
        if ((node as Mesh).isMesh) include(node.matrixWorld.elements)
      })
      if (name === 'flock') {
        const arrived = scene.children.some(
          (node) =>
            (node as InstancedMesh).isInstancedMesh && node.visible && (node as InstancedMesh).count === 66,
        )
        if (arrived && !full) flockArrivals++
        full = arrived
      }
    }
    if (meshes && previousPose !== undefined && pose !== previousPose) poseChanges++
    previousPose = meshes ? pose : undefined
  }
  function tick(now: number) {
    if (previousTick && refresh.length < 120) refresh.push(now - previousTick)
    previousTick = now
    if (scene && renderer.info.render.frame !== frame) {
      frame = renderer.info.render.frame
      if (last) {
        intervals.push(now - last)
        calls += renderer.info.render.calls
        triangles += renderer.info.render.triangles
        maxCalls = Math.max(maxCalls, renderer.info.render.calls)
      }
      if (now - lastProbe >= 100) {
        probe()
        lastProbe = now
      }
      last = now
    }
    if (name === 'studio' && document.getElementById('play')?.textContent === 'Replay') {
      document.querySelector('canvas')!.click()
      replays++
    }
    requestAnimationFrame(tick)
  }
  if (name !== 'editor') requestAnimationFrame(tick)
  function sample() {
    const gl = renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      intervals: intervals.splice(0),
      rendered: renderer.info.render.frame,
      calls,
      triangles,
      maxCalls,
      replays,
      flockArrivals,
      poseChanges,
      gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      contextLost: contextLost || gl.isContextLost(),
      firstFrameMs,
      firstPlayableMs,
      pendingCallbacks: name === 'editor' ? window.pendingFrames() : null,
      estimatedRefreshHz: refresh.length
        ? Math.round(1000 / refresh.toSorted((a, b) => a - b)[Math.floor(refresh.length / 2)])
        : null,
      width: gl.drawingBufferWidth,
      height: gl.drawingBufferHeight,
      ...renderer.info.memory,
      programs: renderer.info.programs?.length ?? null,
    }
  }
  // Watch only temporary builds and previews. The original wardrobe stays mounted.
  const replacements: WeakRef<object>[] = []
  function checkReplacements() {
    const checked = replacements.length
    const retained = replacements.filter((ref) => ref.deref() !== undefined).length
    replacements.length = 0
    return { checked, retained }
  }
  function wardrobe(track?: 'coat' | 'cap') {
    const socket = scene.getObjectByName('capMount')!
    const hat: string[] = []
    socket.traverseVisible((node) => {
      const mesh = node as Mesh
      if (!mesh.isMesh) return
      hat.push(mesh.geometry.uuid)
      if (track === 'cap') replacements.push(new WeakRef(mesh), new WeakRef(mesh.geometry))
    })
    const coat = scene
      .getObjectByName('coat')!
      .children.find((node) => node.visible && (node.name === 'courierCoat' || node.name === 'coat')) as Mesh
    if (track === 'coat') replacements.push(new WeakRef(coat.geometry))
    const paint = coat.geometry.getAttribute('color')
    return {
      hat: hat.join(','),
      socket: socket.matrixWorld.elements.join(','),
      coat: coat.name,
      geometry: coat.geometry.uuid,
      paint: paint && Array.from(paint.array.slice(0, 12)).join(','),
      frame: renderer.info.render.frame,
    }
  }
  function read() {
    const result = sample()
    previousPose = undefined
    calls = triangles = maxCalls = poseChanges = 0
    return result
  }
  Object.assign(window, { __THREE_DEVTOOLS__: tools, sample: read, wardrobe, checkReplacements })
  return { sample: read, wardrobe, checkReplacements }
}

declare global {
  interface Window extends ReturnType<typeof monitor> {
    pendingFrames(): number
  }
}
