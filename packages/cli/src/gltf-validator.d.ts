declare module 'gltf-validator' {
  export function validateBytes(bytes: Uint8Array): Promise<{
    issues: { numErrors: number; messages: { message: string; severity: number }[] }
    info: { totalTriangleCount: number; totalVertexCount: number; materialCount: number; hasSkins: boolean }
  }>
}
