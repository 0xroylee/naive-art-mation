import type { Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import wasmUrl from 'sculta-3d/sculta.wasm?url'
import template from '../art/cap.sculta?raw'
import { createCarver } from './carve'
import { disposePuppet } from './dispose'

function download(data: Blob, filename: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(data)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function capEditor(setCap: (part?: Object3D) => void, draw: () => void) {
  const panel = document.querySelector<HTMLElement>('#carve')!
  const status = panel.querySelector<HTMLElement>('#carve-status')!
  const glb = panel.querySelector<HTMLButtonElement>('#download-glb')!
  const source = panel.querySelector<HTMLButtonElement>('#download-source')!
  const controls = ['brim', 'crown'].map((id) => {
    const field = panel.querySelector<HTMLInputElement>('#' + id)!
    const pattern = new RegExp('^def ' + id + 'Scale\\(\\) = ([0-9.]+)$', 'm')
    const initial = Number(template.match(pattern)?.[1]) * 100
    if (!Number.isFinite(initial) || initial < Number(field.min) || initial > Number(field.max)) {
      throw Error('Missing or invalid ' + id + 'Scale in art/cap.sculta')
    }
    field.defaultValue = String(Math.round(initial))
    return { field, pattern }
  })
  const loader = new GLTFLoader()
  let carver: ReturnType<typeof createCarver> | undefined
  let revision = 0
  let current: { mesh: Object3D; code: string; bytes: ArrayBuffer } | undefined

  async function edit() {
    const job = ++revision
    let code = template
    for (const { field, pattern } of controls) {
      const value = field.valueAsNumber
      field.parentElement!.querySelector('output')!.textContent = value + '%'
      code = code.replace(pattern, 'def ' + field.id + 'Scale() = ' + value / 100)
    }
    glb.disabled = source.disabled = true
    status.textContent = 'Carving…'
    try {
      if (current?.code !== code) {
        carver ??= createCarver(
          () => new Worker(new URL('./carve-worker.ts', import.meta.url), { type: 'module' }),
          new URL(wasmUrl, document.baseURI).href,
        )
        const bytes = (await carver.carve(code)).slice().buffer
        if (job !== revision) return
        const { scene: mesh } = await loader.parseAsync(bytes, '')
        if (job !== revision) return disposePuppet(mesh)
        setCap(mesh)
        if (current) disposePuppet(current.mesh)
        current = { mesh, code, bytes }
        draw()
      }
      glb.disabled = source.disabled = false
      status.textContent = 'Cap ready'
    } catch (error) {
      if (job === revision) {
        status.textContent = 'Kept the previous cap. Change a slider to retry.'
        console.warn(error)
      }
    }
  }

  function close() {
    revision++
    carver?.dispose()
    carver = undefined
  }
  function reset() {
    close()
    setCap()
    if (current) disposePuppet(current.mesh)
    current = undefined
    for (const { field } of controls) field.value = field.defaultValue
    draw()
    if (!panel.hidden) void edit()
  }

  panel.addEventListener('input', edit)
  panel.querySelector('#restore-cap')!.addEventListener('click', reset)
  glb.addEventListener('click', () => {
    if (current) download(new Blob([current.bytes], { type: 'model/gltf-binary' }), 'cap.glb')
  })
  source.addEventListener('click', () => {
    if (current) download(new Blob([current.code], { type: 'text/plain' }), 'cap.sculta')
  })
  return { open: edit, close, reset }
}
