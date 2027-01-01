import * as T from 'three'
import type { Actor } from './actor.ts'

export function canvasTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context unavailable')
  draw(context)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

// Fractions of the viewport, positive right and up. Matching the view size
// to the camera aspect keeps the focal length independent of the shift.
export function offAxis(camera: T.PerspectiveCamera, x: number, y: number) {
  camera.setViewOffset(camera.aspect, 1, -x * camera.aspect, y, camera.aspect, 1)
}

type Bounds = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
type Box = { x: number; y: number; width: number; height: number }
const point = new T.Vector3()

function projectEye(eye: T.Object3D, camera: T.PerspectiveCamera, bounds: Bounds, box: Box) {
  eye.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse)
  const depth = -point.z
  point.applyMatrix4(camera.projectionMatrix)
  const matrix = camera.projectionMatrix.elements
  box.width = (0.042 * bounds.width * matrix[0]) / (2 * depth)
  box.height = (0.026 * bounds.height * matrix[5]) / (2 * depth)
  box.x = bounds.left + ((point.x + 1) * bounds.width - box.width) / 2
  box.y = bounds.top + ((1 - point.y) * bounds.height - box.height) / 2
}

export function eyeBoxes(
  actor: Actor,
  camera: T.PerspectiveCamera,
  bounds: Bounds,
  out = {
    gaze_l: { x: 0, y: 0, width: 0, height: 0 },
    gaze_r: { x: 0, y: 0, width: 0, height: 0 },
  },
) {
  camera.updateWorldMatrix(true, false)
  projectEye(actor.bone('gaze_l'), camera, bounds, out.gaze_l)
  projectEye(actor.bone('gaze_r'), camera, bounds, out.gaze_r)
  return out
}

export function pictureInPicture(width: number, height: number) {
  const target = new T.WebGLRenderTarget(width, height)
  function render(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, hide?: T.Object3D) {
    const previous = renderer.getRenderTarget()
    const visible = hide?.visible
    try {
      if (hide) hide.visible = false
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    } finally {
      if (hide) hide.visible = visible!
      renderer.setRenderTarget(previous)
    }
  }
  return { target, render, dispose: () => target.dispose() }
}

// Metres throughout. The display surface lies at z=0, so the palm behind
// the glass fails the depth test while a thumb in front remains visible.
export function overlay(width: number, height: number, depth = 0.007) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.001, 1)
  camera.position.z = 0.45
  const blocker = new T.Mesh(
    new T.BoxGeometry(width, height, depth),
    new T.MeshBasicMaterial({ colorWrite: false }),
  )
  blocker.renderOrder = -1
  blocker.position.z = -depth / 2
  scene.add(blocker)
  function resize(left: number, top: number, spanX: number, spanY: number) {
    camera.left = left
    camera.top = top
    camera.right = left + spanX
    camera.bottom = top - spanY
    camera.updateProjectionMatrix()
  }
  function dispose() {
    blocker.geometry.dispose()
    blocker.material.dispose()
  }
  return { scene, camera, blocker, resize, dispose }
}
