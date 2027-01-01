import { exportMesh } from 'sculta-3d/edge'

let module: WebAssembly.Module | undefined

async function compile(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Cannot load Sculta WASM (HTTP ${response.status})`)
  return WebAssembly.compile(await response.arrayBuffer())
}

globalThis.addEventListener(
  'message',
  async ({ data }: MessageEvent<{ id: number; source: string; wasmUrl: string }>) => {
    const { id, source, wasmUrl } = data
    try {
      module ??= await compile(wasmUrl)
      const bytes = await exportMesh(source, 'glb', { wasm: module, scene: true, strict: true })
      postMessage({ id, bytes }, { transfer: [bytes.buffer] })
    } catch (error) {
      postMessage({ id, error: error instanceof Error ? error.message : String(error) })
    }
  },
)
