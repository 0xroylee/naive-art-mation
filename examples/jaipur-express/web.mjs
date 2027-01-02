import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { design } from './recipe.mjs'
import { artwork } from './art.mjs'
export const sheets = artwork()
export const parts = design()
const V = (v) => new T.Vector3(...v)
export function build() {
  const bus = new T.Group()
  bus.name = 'JaipurExpress'
  const batches = new Map(),
    materials = {}
  for (const [key, canvas] of Object.entries(sheets)) {
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    const m = new T.MeshStandardMaterial({
      map: tex,
      vertexColors: key === 'grain',
      roughness: key.startsWith('pane') ? 0.38 : 0.82,
    })
    m.name = key
    materials[key] = m
  }
  for (const part of parts) {
    const { kind, parent, d, p, c, r, rot, a, b, r2 } = part
    let g
    if (kind === 'rod') {
      const dir = V(b).sub(V(a))
      g = new T.CylinderGeometry(r2, r, dir.length(), r > 0.2 ? 40 : 14)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
      g.translate(...V(a).lerp(V(b), 0.5).toArray())
    } else {
      if (kind === 'sign') g = new T.PlaneGeometry(d[0], d[1])
      if (kind === 'box') g = new RoundedBoxGeometry(...d, 1, r)
      if (kind === 'egg') g = new T.SphereGeometry(0.5, 16, 10).scale(...d)
      g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot, 'YXZ')))
      g.translate(...p)
    }
    if (g.index) g = g.toNonIndexed()
    const id = kind === 'sign' ? c : 'grain',
      key = parent + '/' + id
    if (id === 'grain') {
      const { position: pos, normal: n, uv } = g.attributes
      const col = new T.Color('#' + c),
        rgb = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i += 3) {
        const axis = Math.abs(n.getY(i)) > 0.75 ? 1 : Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? 0 : 2
        for (let k = i; k < i + 3; k++) {
          const x = pos.getX(k),
            y = pos.getY(k),
            z = pos.getZ(k)
          const s = axis === 0 ? z : x,
            t = axis === 1 ? z : y
          uv.setXY(k, (s + 0.16 * t) / 0.64, (t - 0.16 * s) / 0.64)
          const f = 1.115 + 0.072 * Math.sin(x * 13 + z * 4) * Math.sin(y * 17 + x * 5)
          rgb.set([Math.min(1, col.r * f), Math.min(1, col.g * f), Math.min(1, col.b * f)], 3 * k)
        }
      }
      g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(g)
  }
  for (const [key, geos] of batches) {
    const [parent, id] = key.split('/')
    const geom = mergeVertices(mergeGeometries(geos), 1e-5)
    let group = bus.getObjectByName(parent)
    if (!group) {
      group = new T.Group()
      group.name = parent
      bus.add(group)
      if (/^(Front|Rear)/.test(parent))
        group.position.set(
          parent.endsWith('Right') ? 1.42 : -1.42,
          0.52,
          parent.startsWith('Front') ? 2.04 : -2.04,
        )
    }
    geom.translate(...group.position.clone().negate().toArray())
    const obj = new T.Mesh(geom, materials[id])
    obj.name = parent + '_' + id
    group.add(obj)
  }
  return bus
}
export async function webBytes() {
  return new GLTFExporter().parseAsync(build(), { binary: true, trs: true })
}
