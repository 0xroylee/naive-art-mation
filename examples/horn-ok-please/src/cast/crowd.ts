import { Color, Group, InstancedMesh, Mesh, Object3D } from 'three'
import { articulated, upperSeat } from './seats'
import type { Change } from './moves'

// Above this many upper riders, skip their second geometry pass into the shadow map.
const shadowLimit = 1024

// One draw per carving for all upper tiers. Grow the instance buffer only when needed.
export function crowd(group: Group, sources: Mesh[]) {
  const palette = [0xf4dac5, 0xf6f4fc, 0xfff9e1, 0xffc6ad, 0xe9e5dc, 0xffdfaf].map((c) => new Color(c))
  const pose = new Object3D()
  const batches = sources.map((source) => {
    let mesh: InstancedMesh | undefined
    return {
      begin(n: number) {
        if (n > 0 && (!mesh || n > mesh.instanceMatrix.count)) {
          mesh?.removeFromParent()
          mesh?.dispose()
          mesh = new InstancedMesh(
            source.geometry,
            source.material,
            2 ** Math.ceil(Math.log2(Math.max(16, n))),
          )
          mesh.frustumCulled = false
          mesh.setColorAt(0, palette[0])
          mesh.castShadow = mesh.receiveShadow = true
          group.add(mesh)
        }
        if (mesh) mesh.count = 0
        return mesh
      },
      prepare() {
        return mesh ?? this.begin(1)!
      },
      dispose() {
        mesh?.dispose()
        source.geometry.dispose()
      },
    }
  })
  function seek(ms: number, beat: number, riders: number, boarding: Map<number, Change>, loose: number) {
    const n = riders - articulated
    const draws = batches.map((batch) => batch.begin(n))
    let visible = 0
    for (let j = 0; j < n; j++) {
      const jump = boarding.get(j + articulated)
      if (jump && ms - jump.ms < jump.durationMs) continue
      const draw = draws[(j + Math.floor(j / 4) + Math.floor(j / 9)) % draws.length]!
      const p = pose.position
      const scale = upperSeat(j, p)
      const shaky = j >= n - loose
      const wave = Math.sin(beat * Math.PI * 1.32 + j * 0.65)
      p.y += scale * (shaky ? 0.13 * Math.abs(wave) : 0.028 * Math.cos(beat * Math.PI * 2 + j))
      pose.scale.setScalar(scale * (1 + 0.115 * Math.cos(j * 11)))
      pose.rotation.set(
        -0.16 + 0.07 * wave,
        -0.6 * p.x + 0.44 * Math.cos(j * 7),
        wave * (shaky ? 0.55 : 0.09) + 0.16 * Math.sin(j * 6.9),
      )
      pose.updateMatrix()
      draw.setMatrixAt(draw.count, pose.matrix)
      draw.setColorAt(draw.count++, palette[(j * 5 + Math.floor(j / 5)) % palette.length])
      visible++
    }
    for (const draw of draws) {
      if (!draw) continue
      // Use the live population, so shrinking or restarting restores small-crowd shadows.
      draw.castShadow = visible <= shadowLimit
      if (!draw.count) continue
      draw.instanceMatrix.needsUpdate = true
      if (draw.instanceColor) draw.instanceColor.needsUpdate = true
    }
    return visible
  }
  return {
    seek,
    prepare: () => batches.map((batch) => batch.prepare()),
    dispose() {
      for (const batch of batches) batch.dispose()
    },
  }
}
