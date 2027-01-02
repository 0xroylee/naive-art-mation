import type { BufferGeometry, Camera, Object3D, Scene, WebGLRenderer } from 'three'

/** Resume setup in a new task, even if replay has paused timers and animation frames. */
export function yieldForPaint() {
  if (typeof globalThis.scheduler?.yield === 'function') return scheduler.yield()
  return new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.addEventListener(
      'message',
      () => {
        port1.close()
        port2.close()
        resolve()
      },
      { once: true },
    )
    port1.start()
    port2.postMessage(null)
  })
}

export type CarvingSurface = Record<string, string | number | readonly number[]>

function sameSurface(left: CarvingSurface, right: CarvingSurface) {
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => {
      const a = left[key]
      const b = right[key]
      if (!Object.hasOwn(right, key)) return false
      return (
        a === b ||
        (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]))
      )
    })
  )
}

/**
 * Give each rigid part a carving in input order. Supply an immutable record of all
 * inputs to a deterministic sculpt. Matching parts share one new geometry.
 * Dispose the unique outputs together. Inputs remain untouched and caller-owned.
 */
export async function carveParts<Part extends { name: string }, Guide extends CarvingSurface>(
  parts: readonly Part[],
  surface: (part: Part) => Guide,
  sculpt: (name: string, guide: Guide) => BufferGeometry,
  { budgetMs = 8 } = {},
) {
  if (!Number.isFinite(budgetMs) || budgetMs < 0) throw new RangeError('Expected a non-negative task budget')
  const groups = new Map<string, number[]>()
  parts.forEach(({ name }, index) => {
    const group = groups.get(name) ?? []
    group.push(index)
    groups.set(name, group)
  })
  const output: BufferGeometry[] = []
  let start = performance.now()
  try {
    // The part name can control grain direction. Release guides after each name.
    for (const [name, indices] of groups) {
      const variants: { guide: Guide; geometry: BufferGeometry }[] = []
      for (const index of indices) {
        const guide = surface(parts[index])
        let match = variants.find((variant) => sameSurface(guide, variant.guide))
        if (!match) {
          match = { guide, geometry: sculpt(name, guide) }
          variants.push(match)
        }
        output[index] = match.geometry
        if (performance.now() - start >= budgetMs) {
          await yieldForPaint()
          start = performance.now()
        }
      }
    }
    return output
  } catch (error) {
    // Grouping can leave gaps in the output if a later part fails.
    for (const geometry of new Set(output)) geometry?.dispose()
    throw error
  }
}

function idle(signal?: AbortSignal) {
  if (typeof requestIdleCallback !== 'function') return yieldForPaint()
  return new Promise<void>((resolve) => {
    const id = requestIdleCallback(() => {
      signal?.removeEventListener('abort', cancel)
      resolve()
    })
    function cancel() {
      cancelIdleCallback(id)
      resolve()
    }
    signal?.addEventListener('abort', cancel, { once: true })
  })
}

/** Compile one target per idle turn using the destination scene's lighting.
 * Abort on play or teardown to skip queued work. Submitted shaders finish normally.
 */
export async function warmShaders(
  renderer: Pick<WebGLRenderer, 'compileAsync'>,
  camera: Camera,
  scene: Scene,
  { targets = [scene], signal }: { targets?: readonly Object3D[]; signal?: AbortSignal } = {},
) {
  for (const target of targets) {
    if (signal?.aborted) return
    await idle(signal)
    if (signal?.aborted) return
    await renderer.compileAsync(target, camera, scene)
  }
}
