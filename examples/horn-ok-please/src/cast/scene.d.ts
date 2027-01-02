import type { Matrix4, Object3D, PerspectiveCamera } from 'three'

// The ride installs these scene references before the first pose update.
declare global {
  interface Window {
    lens: (camera: PerspectiveCamera, bend: number) => void
    coach: Object3D
    busInverse: Matrix4
    block: (model: Object3D, seat: number, beat: number, index: number) => void
    stayOnRoad: (model: Object3D) => void
  }
}
