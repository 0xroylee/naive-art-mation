import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  RepeatWrapping,
  Vector3,
} from 'three'

function noise(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
}

// Approximate carving.py's filtered washes with periodic grids of pigment.
// Broad patches, long bristle marks and short strokes share one linear height map.
function brushedGesso() {
  const n = 512
  const random = noise(964)
  const grain = new Float32Array(n * n).fill(0.887)
  function wash(cols: number, rows: number, strength: number) {
    const grid = Float32Array.from({ length: rows * cols }, random)
    for (let y = 0; y < n; y++) {
      const v = (y * rows) / n
      const top = Math.floor(v) * cols
      const bottom = (top + cols) % grid.length
      const t = v % 1
      for (let x = 0; x < n; x++) {
        const u = (x * cols) / n
        const left = Math.floor(u)
        const right = (left + 1) % cols
        const a = grid[top + left] * (1 - t) + grid[bottom + left] * t
        const b = grid[top + right] * (1 - t) + grid[bottom + right] * t
        grain[y * n + x] += strength * (a + (b - a) * (u % 1))
      }
    }
  }
  wash(16, 32, 0.055)
  wash(256, 32, 0.078)
  wash(512, 128, 0.045)
  const pixels = new Uint8ClampedArray(n * n * 4)
  for (let i = 0; i < grain.length; i++) {
    const linen = Math.sin((Math.floor(i / n) * Math.PI) / 2) * Math.cos(((i % n) * Math.PI) / 3.2)
    const value = grain[i] + 0.057 * random() + 0.017 * linen
    pixels.fill(255 * value, i * 4, i * 4 + 3)
    pixels[i * 4 + 3] = 255
  }
  const map = new DataTexture(new Uint8Array(pixels.buffer), n, n)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

function tempera(material: MeshStandardMaterial, gesso: DataTexture) {
  if (paintedMaterials.has(material)) return
  paintedMaterials.add(material)
  users++
  function release() {
    material.removeEventListener('dispose', release)
    paintedMaterials.delete(material)
    if (--users === 0) gesso.dispose()
  }
  material.addEventListener('dispose', release)
  if (material.map === gesso) return
  material.map = material.bumpMap = gesso
  material.bumpScale = 0.0015
  material.roughness = Math.max(0.88, material.roughness)
  material.vertexColors = true
  const color = material.color
  if (['limewood', 'skin'].includes(material.name)) color.lerp(new Color('#edcaba'), 0.54)
  else if (['cheek', 'rouge', 'rose'].includes(material.name)) color.lerp(new Color('#db9e86'), 0.54)
  else {
    color.convertLinearToSRGB()
    const grey = color.r * 0.3 + color.g * 0.6 + color.b * 0.1
    color.lerp(new Color(grey, grey, grey), 0.17).convertSRGBToLinear()
  }
  material.needsUpdate = true
}

// A shared grain map can outlive an individual actor, including while hidden.
const paintedMaterials = new WeakSet<MeshStandardMaterial>()
let users = 0
let gesso: DataTexture

// Sculta vertices are in metres. Bake UVs before posing so the paint follows each joint.
export function paintClassic(model: Object3D) {
  gesso ??= brushedGesso()
  const materials = new Set<MeshStandardMaterial>()
  const random = noise(935)
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  model.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) return
    mesh.castShadow = mesh.receiveShadow = true
    tempera(mesh.material, gesso)
    materials.add(mesh.material)
    const source = mesh.geometry
    const points = source.getAttribute('position')
    source.computeBoundingBox()
    const { min, max } = source.boundingBox!
    const height = Math.max(0.0001, max.y - min.y)
    const colors = new BufferAttribute(new Float32Array(points.count * 3), 3)
    for (let i = 0; i < points.count; i++) {
      const shade = 0.84 + 0.23 * ((points.getY(i) - min.y) / height) + 0.038 * random()
      colors.setXYZ(i, shade, shade, shade)
    }
    source.setAttribute('color', colors)

    // Project each triangle along its dominant normal. Keep the moving pleats
    // indexed so their normals can still be smoothed across folds every frame.
    if (mesh.name !== 'pleats' && source.index) mesh.geometry = source.toNonIndexed()
    const p = mesh.geometry.getAttribute('position')
    const uv = new BufferAttribute(new Float32Array(p.count * 2), 2)
    if (mesh.geometry.index) {
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.7, p.getY(i) / 1.7)
    } else {
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i)
        b.fromBufferAttribute(p, i + 1).sub(a)
        c.fromBufferAttribute(p, i + 2).sub(a)
        const normal = b.cross(c)
        const top = Math.abs(normal.y) > Math.max(Math.abs(normal.x), Math.abs(normal.z))
        const side = !top && Math.abs(normal.x) > Math.abs(normal.z)
        for (let j = i; j < i + 3; j++) {
          const u = side ? p.getZ(j) : p.getX(j)
          const v = top ? p.getZ(j) : p.getY(j)
          uv.setXY(j, u / 1.7, v / 1.7)
        }
      }
    }
    mesh.geometry.setAttribute('uv', uv)
  })

  let painted = true
  return (enabled: boolean) => {
    if (enabled === painted) return
    painted = enabled
    for (const material of materials) {
      material.map = material.bumpMap = enabled ? gesso : null
      material.needsUpdate = true
    }
  }
}

export type PaintFinish = 'classic' | 'natural' | 'tempera' | 'weathered' | 'polished'
export type PaintOptions = {
  finish?: PaintFinish
  /** Strengths in [0, 1]. Grain stretches the fibres, brush controls relief. */
  grain?: number
  brush?: number
  wear?: number
  materials?: Record<string, PaintFinish | 'worn'>
}

const finishes = {
  classic: { grain: 0, brush: 0.5, wear: 0 },
  natural: { grain: 1, brush: 0.32, wear: 0.08 },
  tempera: { grain: 0.15, brush: 0.78, wear: 0.12 },
  weathered: { grain: 0.6, brush: 0.9, wear: 0.85 },
  polished: { grain: 0.3, brush: 0.08, wear: 0 },
}

export function isPaintFinish(value: string): value is PaintFinish {
  return Object.hasOwn(finishes, value)
}

function intensity(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback
}

// Signed bend at each welded corner. Project the directions to neighbouring
// vertices onto the average outward normal, including across split UV seams.
function bends(geometry: BufferGeometry) {
  const p = geometry.getAttribute('position')
  const corners = new Map<string, { normal: Vector3; inward: Vector3; count: number }>()
  const at = Array.from({ length: p.count }, (_, i) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].join(',')
    let corner = corners.get(key)
    if (!corner) {
      corner = { normal: new Vector3(), inward: new Vector3(), count: 0 }
      corners.set(key, corner)
    }
    return corner
  })
  const index = geometry.index
  const point = new Vector3()
  const edge = new Vector3()
  const next = new Vector3()
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index ? index.getX(i + j) : i + j
      const b = i + ((j + 1) % 3)
      const c = i + ((j + 2) % 3)
      point.fromBufferAttribute(p, a)
      edge
        .fromBufferAttribute(p, index ? index.getX(b) : b)
        .sub(point)
        .normalize()
      next
        .fromBufferAttribute(p, index ? index.getX(c) : c)
        .sub(point)
        .normalize()
      const corner = at[a]
      corner.inward.sub(edge).sub(next)
      corner.normal.add(edge.cross(next))
      corner.count += 2
    }
  }
  return Float32Array.from(at, ({ normal, inward, count }) =>
    Math.max(-1, Math.min(1, (3 * normal.normalize().dot(inward)) / (count || 1))),
  )
}

function surface(geometry: BufferGeometry) {
  const uv = geometry.getAttribute('uv') as BufferAttribute
  const color = geometry.getAttribute('color') as BufferAttribute
  const original = uv.clone()
  const shades = color.clone()
  let bend: Float32Array | undefined
  return (grain: number, wear: number, faded: boolean) => {
    if (wear) bend ??= bends(geometry)
    for (let i = 0; i < uv.count; i++) {
      const u = original.getX(i)
      const v = original.getY(i)
      const wave = 0.003 * Math.sin(27 * v + 8 * u) + 0.001 * Math.sin(61 * v)
      uv.setXY(i, u + grain * (0.55 * u + wave), v * (1 - 0.72 * grain))
      const relief = (bend?.[i] ?? 0) * wear
      const shade = shades.getX(i)
      // Rub exposed ridges warmer, keep the shadows in recesses neutral.
      const base = shade * (1 + 0.23 * Math.min(0, relief))
      const rub = Math.max(0, relief) * (faded ? 3 : 1)
      color.setXYZ(i, base + rub * 0.24, base + rub * 0.17, base + rub * 0.1)
    }
    uv.needsUpdate = color.needsUpdate = true
  }
}

// Keep the original single-finish path tree-shakable for small playback builds.
// Capture meshes before rigging moves them to other parents. Only snapshot
// vertex data on the first departure from classic.
export function paintCast(model: Object3D, options: PaintOptions = {}) {
  const parts = new Map<MeshStandardMaterial, { color: Color; roughness: number; meshes: Mesh[] }>()
  model.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) return
    const material = mesh.material
    if (!parts.has(material)) {
      parts.set(material, { color: material.color.clone(), roughness: material.roughness, meshes: [] })
    }
    parts.get(material)!.meshes.push(mesh)
  })
  const toggle = paintClassic(model)
  // A wardrobe change can dispose a build geometry while its painted mesh stays live.
  const surfaces = new WeakMap<BufferGeometry, ReturnType<typeof surface>>()
  const painters = Array.from(parts, ([material, { color, roughness, meshes }]) => {
    const classic = material.color.clone()
    return (finish: PaintFinish) => {
      const override =
        options.materials && Object.hasOwn(options.materials, material.name)
          ? options.materials[material.name]
          : undefined
      const requested = override === 'worn' ? 'weathered' : (override ?? finish)
      const complexion = ['limewood', 'skin', 'cheek', 'rouge', 'rose'].includes(material.name)
      const name = requested === 'weathered' && complexion ? 'classic' : requested
      const preset = finishes[name]
      const grain = intensity(options.grain, preset.grain)
      const wear = intensity(options.wear, requested === 'weathered' && complexion ? 0.1 : preset.wear)
      material.bumpScale = 0.003 * intensity(options.brush, preset.brush)
      material.color.copy(name === 'natural' || name === 'polished' ? color : classic)
      if (name === 'weathered') {
        // Sun-bleached pigment loses chroma without washing out the darkest details.
        const light = classic.r * 0.3 + classic.g * 0.6 + classic.b * 0.1
        material.color.lerp(new Color(light * 1.4, light * 1.3, light * 1.1), 0.38 * wear)
      }
      switch (name) {
        case 'classic':
          material.roughness = Math.max(0.88, roughness)
          break
        case 'polished':
          material.roughness = 0.42 * roughness
          break
        case 'natural':
          material.roughness = roughness
          break
        default:
          material.roughness = roughness + (1 - roughness) * (name === 'tempera' ? 0.55 : 0.35)
      }
      for (const { geometry } of meshes) {
        if (!surfaces.has(geometry) && (grain || wear)) surfaces.set(geometry, surface(geometry))
        surfaces.get(geometry)?.(grain, wear, name === 'weathered')
      }
    }
  })
  let current: PaintFinish | undefined
  function setFinish(finish: PaintFinish) {
    if (finish === current) return
    for (const apply of painters) apply(finish)
    current = finish
  }
  setFinish(options.finish ?? 'classic')
  return Object.assign(toggle, { setFinish })
}
