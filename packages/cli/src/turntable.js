import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function render(frames, size) {
  const { scene: model } = await new GLTFLoader().loadAsync('/player.glb')
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(size, size)
  const sheet = document.createElement('canvas')
  sheet.width = frames * size
  sheet.height = size
  const ctx = sheet.getContext('2d')
  const bounds = new T.Box3().setFromObject(model)
  if (bounds.isEmpty()) throw Error('Empty GLB scene')
  const center = bounds.getCenter(new T.Vector3())
  const dimensions = bounds.getSize(new T.Vector3())
  model.position.sub(center)
  const pivot = new T.Group()
  pivot.add(model)
  const scene = new T.Scene()
  const light = new T.DirectionalLight(0xffefdc, 2.3)
  light.position.set(-2, 4, 3)
  scene.add(pivot, light, new T.HemisphereLight(0xffffff, 0xccd6ff, 1.65))
  const radius =
    Math.max(dimensions.y, frames === 1 ? dimensions.x : Math.hypot(dimensions.x, dimensions.z)) * 0.56
  const camera = new T.OrthographicCamera(-radius, radius, radius, -radius, 0.001, 12 * dimensions.length())
  camera.position.z = dimensions.length() * 3
  for (let i = 0; i < frames; i++) {
    pivot.rotation.y = (i * 2 * Math.PI) / frames
    renderer.render(scene, camera)
    ctx.drawImage(renderer.domElement, i * size, 0)
  }
  renderer.dispose()
  return sheet.toDataURL('image/png')
}
