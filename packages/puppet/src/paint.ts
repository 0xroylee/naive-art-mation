import {
  BufferAttribute,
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
export function paintCast(model: Object3D) {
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
