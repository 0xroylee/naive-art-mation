import { type BufferGeometry, type Material, Mesh, type Object3D } from 'three'

// Geometry and materials must belong to this subtree. Paint manages its shared
// grain texture. Any other textures remain the caller's responsibility.
export function disposePuppet(model: Object3D) {
  model.removeFromParent()
  const resources = new Set<BufferGeometry | Material>()
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return
    resources.add(node.geometry)
    if (Array.isArray(node.material)) {
      for (const material of node.material) resources.add(material)
    } else resources.add(node.material)
  })
  for (const resource of resources) resource.dispose()
}
