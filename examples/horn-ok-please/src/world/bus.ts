import { type BufferGeometry, type Group, Mesh, MeshStandardMaterial, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { paintCast } from '../../../../packages/puppet/src/paint.js'

export const deck = { y: 2.31, halfWidth: 1.4, front: 0.76, rear: 3.85 } as const
const models = ['bus', 'tree', 'stall', 'rock', 'kerb', 'post', 'cow', 'goat'] as const
type Name = (typeof models)[number]
export type Models = Record<Name, Mesh | Group>

// Drop-in GLBs use metres, +Y up and -Z forward. No named nodes are required.
// Keep baked paint on the entire model, including any untextured trim. The
// caller owns embedded textures, while paintCast manages its own shared grain.
function hasPaint(scene: Group, textures: Set<Texture>) {
  let painted = false
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    if (part.geometry.hasAttribute('color')) painted = true
    for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) {
          textures.add(value)
          painted = true
        }
      }
    }
  })
  return painted
}

// The carvings are rigid. Bake their paint into vertex colours and submit each
// as one draw, keeping the shared grain, lighting and normals from paintCast.
async function carving(loader: GLTFLoader, name: Name, textures: Set<Texture>) {
  const { scene } = await loader.loadAsync(`models/world/${name}.glb`)
  if (hasPaint(scene, textures)) {
    scene.name = name
    return scene
  }
  paintCast(scene, { finish: 'tempera', grain: 0.8, brush: 0.9, wear: 0 })
  scene.updateMatrixWorld()
  const parts: BufferGeometry[] = []
  const materials = new Set<MeshStandardMaterial>()
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const material = part.material as MeshStandardMaterial
    materials.add(material)
    const geometry = part.geometry as BufferGeometry
    geometry.applyMatrix4(part.matrixWorld)
    const colors = geometry.getAttribute('color')
    const { r, g, b } = material.color
    for (let i = 0; i < colors.count; i++) {
      colors.setXYZ(i, colors.getX(i) * r, colors.getY(i) * g, colors.getZ(i) * b)
    }
    parts.push(geometry)
  })
  // paintCast unwraps triangles to project the grain. Restore the index for
  // repeated objects without welding across colour, UV or normal seams.
  const combined = mergeGeometries(parts)
  const geometry = ['bus', 'cow', 'goat'].includes(name) ? combined : mergeVertices(combined)
  const [paint] = materials
  paint.color.set(0xffffff)
  for (const material of materials) if (material !== paint) material.dispose()
  for (const part of parts) part.dispose()
  const model = new Mesh(geometry, paint)
  model.name = name
  return model
}

export async function loadModels() {
  const loader = new GLTFLoader()
  const textures = new Set<Texture>()
  const carvings = await Promise.all(models.map((name) => carving(loader, name, textures)))
  function disposeTextures() {
    for (const texture of textures) {
      texture.dispose()
      if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
    }
    textures.clear()
  }
  return {
    models: Object.fromEntries(carvings.map((model) => [model.name, model])) as Models,
    disposeTextures,
  }
}
