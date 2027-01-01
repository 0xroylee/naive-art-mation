import {
  CircleGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
} from 'three'
import { disposePuppet } from './dispose.js'

const looks = {
  studio: { sky: 0xfff8e9, floor: 0xc1ae99, fill: 1.5, key: 0xffebcc, power: 2.7, rim: 0xffd6a2 },
  theatre: { sky: 0xaaa3ff, floor: 0xa35d56, fill: 1.1, key: 0xffc684, power: 3.6, rim: 0xff8152 },
  daylight: { sky: 0xd4edff, floor: 0xb1ae87, fill: 1.9, key: 0xfff1d6, power: 3.1, rim: 0xcaeaff },
}

export type LightingPreset = keyof typeof looks

/** Place the group origin at the actor's feet. No shadow map or renderer changes required. */
export function lighting(parent: Object3D, preset: LightingPreset = 'studio') {
  const look = looks[preset]
  const group = new Group()
  const fill = new HemisphereLight(look.sky, look.floor, look.fill)
  const key = new DirectionalLight(look.key, look.power)
  const rim = new DirectionalLight(look.rim, 2)
  key.position.set(-3, 5, 3)
  rim.position.set(1, 3, -4)
  rim.target = key.target

  // Interpolate alpha from the centre to a feathered edge without a texture.
  const disc = new CircleGeometry(1, 32)
  const colors = []
  for (let i = 0; i < disc.attributes.position.count; i++) {
    colors.push(1, 1, 1, i === 0 ? 0.55 : 0)
  }
  disc.setAttribute('color', new Float32BufferAttribute(colors, 4))
  const shadow = new Mesh(
    disc,
    new MeshBasicMaterial({
      color: 0x241510,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.scale.set(0.44, 0.26, 1)
  shadow.position.y = 0.002
  group.add(fill, key, key.target, rim, shadow)
  parent.add(group)

  function dispose() {
    key.dispose()
    rim.dispose()
    disposePuppet(group)
  }
  return { group, shadow, dispose }
}
