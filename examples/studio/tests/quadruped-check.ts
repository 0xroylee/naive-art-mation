import { expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { quadrupedMeasurements, isQuadruped } from '../src/dimensions'
import { bindQuadruped } from '../src/quadruped'
import { terrierPose } from '../src/quadruped-view'
import local from '../src/recipe.json'
import library from '../src/manifest.json'

test('the compiled terrier keeps measured legs and a planted diagonal during a stride', async () => {
  const recipe = isQuadruped(local) ? local : library.presets.terrier
  if (!isQuadruped(recipe)) throw Error('Expected a quadruped recipe')
  const mm = quadrupedMeasurements(recipe)
  const bytes = await Bun.file(new URL('../public/models/dog.glb', import.meta.url)).arrayBuffer()
  const { scene } = await new GLTFLoader().parseAsync(bytes, '')
  const actor = bindQuadruped(scene, {
    head: recipe.headScale,
    legs: recipe.legScale,
    body: recipe.bodyScale,
  })
  const point = (name: string) => actor.skeleton.joint(name).getWorldPosition(new Vector3())
  actor.pose(terrierPose('rest', 0))
  for (const side of ['L', 'R']) {
    const front = point('front' + side)
    const hind = point('hind' + side)
    expect((front.z - hind.z) * 1000).toBeCloseTo(mm.bodyLengthMm, 3)
    expect(front.distanceTo(point('frontPaw' + side)) * 1000).toBeCloseTo(mm.frontLegMm, 3)
    expect(hind.distanceTo(point('hindPaw' + side)) * 1000).toBeCloseTo(mm.hindLegMm, 3)
  }
  for (const ms of [250, 750]) {
    actor.pose(terrierPose('walk', ms))
    expect(Math.min(point('frontPawL').y, point('frontPawR').y)).toBeCloseTo(0.018, 5)
    expect(Math.min(point('hindPawL').y, point('hindPawR').y)).toBeCloseTo(0.019, 5)
  }
})
