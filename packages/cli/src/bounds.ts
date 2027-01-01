import { Matrix4, Box3, Quaternion, Vector3 } from 'three'

type Node = {
  mesh?: number
  children?: number[]
  matrix?: number[]
  translation?: number[]
  rotation?: number[]
  scale?: number[]
}
type Model = {
  scene?: number
  scenes?: { nodes?: number[] }[]
  nodes: Node[]
  meshes: { primitives: { attributes: { POSITION?: number } }[] }[]
  accessors: { min?: number[]; max?: number[] }[]
}

// Conservative bind-pose extents, including reused meshes and parent transforms.
export function boundsMeters(model: Model) {
  const bounds = new Box3()
  function visit(id: number, parent: Matrix4) {
    const node = model.nodes[id]
    const local = node.matrix
      ? new Matrix4().fromArray(node.matrix)
      : new Matrix4().compose(
          new Vector3().fromArray(node.translation ?? [0, 0, 0]),
          new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
          new Vector3().fromArray(node.scale ?? [1, 1, 1]),
        )
    const world = local.premultiply(parent)
    if (node.mesh !== undefined) {
      for (const { attributes } of model.meshes[node.mesh].primitives) {
        if (attributes.POSITION === undefined) continue
        const { min, max } = model.accessors[attributes.POSITION]
        if (min && max)
          bounds.union(
            new Box3(new Vector3().fromArray(min), new Vector3().fromArray(max)).applyMatrix4(world),
          )
      }
    }
    for (const child of node.children ?? []) visit(child, world)
  }
  for (const node of model.scenes?.[model.scene ?? 0]?.nodes ?? []) visit(node, new Matrix4())
  const size = bounds.getSize(new Vector3())
  if (bounds.isEmpty() || size.length() === 0) throw Error('No visible geometry in the GLB default scene')
  return size.toArray()
}
