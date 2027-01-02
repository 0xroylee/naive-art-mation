import { Mesh, MeshStandardMaterial, type Object3D } from 'three'
import { loadBiped, readRecipe } from './character'
import { isQuadruped } from './dimensions'
import { renderProof } from './proof'
import localRecipe from './recipe.json'

declare global {
  interface Window {
    naiveitSculpt: ReturnType<typeof sculpt>
    naiveitProof: typeof renderProof
  }
}

function surface(mesh: Mesh) {
  const { geometry, material } = mesh
  if (!(material instanceof MeshStandardMaterial)) throw Error('Unsupported material on ' + mesh.name)
  const points = geometry.getAttribute('position')
  const paint = material.vertexColors && geometry.getAttribute('color')
  const { r, g, b } = material.color
  const positions: number[] = []
  const colors: number[] = []
  for (let i = 0; i < points.count; i++) {
    positions.push(points.getX(i), points.getY(i), points.getZ(i))
    if (paint) colors.push(r * paint.getX(i), g * paint.getY(i), b * paint.getZ(i))
    else colors.push(r, g, b)
  }
  const indices = geometry.index
    ? Array.from(geometry.index.array)
    : Array.from({ length: points.count }, (_, i) => i)
  return { positions, indices, colors, material: material.name, roughness: material.roughness }
}

type SculptNode = {
  name: string
  parent: number
  matrix: number[]
  mesh?: ReturnType<typeof surface>
}

// Keep local pivots (including empty sockets) so the final puppet can still be posed.
function assembly(model: Object3D) {
  const nodes: SculptNode[] = []
  const names = new Set<string>()
  function visit(object: Object3D, parent: number) {
    if (!object.visible) return
    const base = object.name || object.type
    let name = base
    for (let i = 2; names.has(name); i++) name = base + '_' + i
    names.add(name)
    const node: SculptNode = { name, parent, matrix: object.matrix.toArray() }
    if (object instanceof Mesh) node.mesh = surface(object)
    const index = nodes.push(node) - 1
    for (const child of object.children) visit(child, index)
  }
  model.updateMatrixWorld(true)
  visit(model, -1)
  return nodes
}

export function openSculpt(selection: string | null) {
  window.naiveitProof = renderProof
  window.naiveitSculpt = sculpt(selection)
  return window.naiveitSculpt
}

async function sculpt(selection: string | null) {
  if (isQuadruped(localRecipe)) {
    const { loadTerrier, terrierPose } = await import('./quadruped-view')
    const { bind } = await loadTerrier(localRecipe)
    const actor = bind(localRecipe)
    actor.pose(terrierPose('rest', 0))
    return { recipe: localRecipe, nodes: assembly(actor.model) }
  }
  const recipe = { ...readRecipe(selection), defaultActor: 'biped' }
  const actor = await loadBiped({ propActions: recipe.head === 'bartender-face' })
  actor.pose(0, 'rest', recipe)
  // Studio mirrors gaze onto a second portrait at runtime. In the standalone
  // puppet the canonical controls must move the visible features directly.
  if (recipe.head === 'bartender-face') {
    const portrait = actor.head.children.find((child) => child.name === 'head')!
    for (const { name, node } of actor.skeleton.controls) {
      const target = portrait.getObjectByName(name)!
      while (target.children.length) node.attach(target.children[0])
      target.removeFromParent()
    }
  }
  return { recipe, nodes: assembly(actor.model) }
}
