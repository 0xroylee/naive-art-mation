import { type BufferGeometry, type Mesh, MeshStandardMaterial, type Object3D } from 'three'
import { carve, pigment, surface } from '../../../examples/studio/src/browser-sculpt'

export function yieldForPaint() {
  if (typeof globalThis.scheduler?.yield === 'function') return scheduler.yield()
  // The film and playtest clocks can be paused while the worker is loading.
  // A posted message yields even when timers and animation frames are frozen.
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

function sculpt(mesh: Mesh) {
  const raw = mesh.geometry
  mesh.geometry = carve(mesh.name, surface(mesh), 'carved-wood')
  raw.dispose()
}

function equal(a: number[], b: number[]) {
  return a.length === b.length && a.every((value, i) => value === b[i])
}

// Use the same sculpt as Studio export, directly on the live joint tree.
// A GLB round trip would discard the drape weights and hidden rig controls.
export function wood() {
  const grain = typeof document === 'undefined' ? null : pigment('carved-wood')
  const material = new MeshStandardMaterial({ ...grain, vertexColors: true, roughness: 0.84 })
  async function puppets(roots: Object3D[]) {
    const originals = new Set<MeshStandardMaterial>()
    const parts = new Map<string, Mesh<BufferGeometry, MeshStandardMaterial>[]>()
    for (const root of roots) {
      root.traverseVisible((part) => {
        const mesh = part as Mesh<BufferGeometry, MeshStandardMaterial>
        // Moving hemlines need their original vertices for the leg fitter.
        if (!mesh.isMesh || mesh.parent?.name === 'drape') return
        const group = parts.get(mesh.name) ?? []
        group.push(mesh)
        parts.set(mesh.name, group)
      })
    }
    // The name controls the grain direction. Only identical painted surfaces
    // within that group can share a carving and a draw in the rigid batch.
    let start = performance.now()
    for (const [name, group] of parts) {
      const variants: { guide: ReturnType<typeof surface>; geometry: BufferGeometry }[] = []
      for (const mesh of group) {
        const guide = surface(mesh)
        let match = variants.find(
          ({ guide: g }) =>
            equal(g.positions, guide.positions) &&
            equal(g.indices, guide.indices) &&
            equal(g.colors, guide.colors),
        )
        if (!match) {
          match = { guide, geometry: carve(name, guide, 'carved-wood') }
          variants.push(match)
        }
        mesh.geometry.dispose()
        mesh.geometry = match.geometry
        originals.add(mesh.material)
        mesh.material = material
        if (performance.now() - start >= 12) {
          await yieldForPaint()
          start = performance.now()
        }
      }
    }
    for (const old of originals) old.dispose()
  }
  function dispose() {
    grain?.map.dispose()
    grain?.normalMap.dispose()
  }
  return { material, sculpt, puppets, dispose }
}
