import { Box3, Group, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { proof } from './sheet'

// Check the exported file through the same loader a game uses. A correct silhouette
// can hide a missing socket or a pivot baked into its mesh by the exporter.
export async function renderProof(glb: string | ArrayBuffer, render = true) {
  const bytes = typeof glb === 'string' ? Uint8Array.from(atob(glb), (c) => c.charCodeAt(0)).buffer : glb
  const { scene: model } = await new GLTFLoader().parseAsync(bytes, '')
  const { nodes } = await window.naiveitSculpt
  for (const { name, parent, matrix, mesh } of nodes) {
    const node = model.getObjectByName(name)
    if (!node || (mesh && !(node instanceof Mesh))) throw Error('Export dropped part ' + name)
    const mount = parent < 0 ? model : model.getObjectByName(nodes[parent].name)
    if (node.parent !== mount) throw Error('Export changed the parent of ' + name)
    node.updateMatrix()
    if (matrix.some((value, i) => !(Math.abs(value - node.matrix.elements[i]) < 0.00001))) {
      throw Error('Export moved the pivot of ' + name)
    }
  }
  if (!render) return ''

  const { scene, renderer, camera, ctx } = proof()
  const turntable = new Group()
  turntable.add(model)
  scene.add(turntable)
  model.traverse((node) => {
    if (node instanceof Mesh) node.castShadow = node.receiveShadow = true
  })
  const portrait = model.getObjectByName('head')!
  const views = [
    { label: 'Three-quarter', angle: -0.64, focus: model },
    { label: 'Face', angle: 0.24, focus: portrait },
    { label: 'Back', angle: 2.64, focus: model },
  ]
  try {
    const width = ctx.canvas.width / views.length
    renderer.setSize(width * 2, 1440, false)
    camera.left = -0.5
    camera.right = 0.5
    for (const [i, { label, angle, focus }] of views.entries()) {
      turntable.rotation.y = angle
      turntable.updateMatrixWorld(true)
      const bounds = new Box3().setFromObject(focus, true)
      const target = bounds.getCenter(new Vector3())
      const size = bounds.getSize(new Vector3())
      camera.zoom = 0.86 / Math.max(size.x, (size.y + 0.1 * size.z) / 1.8)
      camera.position.copy(target).add(new Vector3(0, 0.48, 5))
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
      ctx.drawImage(renderer.domElement, i * width, 0, width, 720)
      ctx.fillText(label, i * width + 22, 765)
    }
    return ctx.canvas.toDataURL()
  } finally {
    renderer.dispose()
  }
}
