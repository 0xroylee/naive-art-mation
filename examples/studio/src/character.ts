import { assertBuild } from './build'
import { Group, Mesh, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindBiped, type Action } from './biped'
import { fitHead } from './head'
import { isPaintFinish, paintCast, type PaintFinish } from './paint'
import library from './manifest.json'
import recipe from './recipe.json'

export const sizes = ['headScale', 'shoulderScale', 'armScale', 'legScale'] as const
export const extras = ['cap', 'satchel', 'parcel'] as const
export const wardrobe = {
  head: { 'courier-face': 'Courier', 'attendant-face': 'Attendant', 'bartender-face': 'Bartender' },
  hair: { 'side-part': 'Side part', 'swept-back': 'Swept back' },
  outfit: { 'courier-coat': 'Courier coat', 'station-uniform': 'Station uniform' },
}
export const slots = ['head', 'hair', 'outfit'] as const
type Slot = (typeof slots)[number]
type Ground = 'boards' | 'meadow'
type Recipe = typeof library.presets.courier & {
  build?: number
  style?: string
  finish?: PaintFinish
  impact?: boolean
  ground?: Ground
}
export function readRecipe(actor: string | null): Recipe {
  if (actor === 'attendant') return library.presets.attendant
  const local: Partial<Omit<Recipe, 'finish' | 'ground'>> & { finish?: string; ground?: string } = recipe
  const { finish = 'classic', ground = 'boards', build = 0 } = local
  assertBuild(build)
  if (!isPaintFinish(finish)) throw Error('Unknown paint finish: ' + finish)
  if (ground !== 'boards' && ground !== 'meadow') throw Error('Unknown ground: ' + ground)
  return { ...library.presets.courier, ...local, finish, ground }
}

export type { Action }

const courierMeshes = {
  head: [
    'face',
    'earL',
    'earR',
    'conchaL',
    'conchaR',
    'cheekL',
    'cheekR',
    'bridge',
    'tip',
    'mouth',
    'lip',
    'whiteL',
    'whiteR',
    'irisL',
    'irisR',
    'glintL',
    'glintR',
    'archL',
    'archR',
  ],
  hair: ['hairback', 'tuft', 'templeL', 'templeR', 'sideburnL', 'sideburnR'],
  outfit: [
    'hips',
    'coat',
    'shirt',
    'tie',
    'collarL',
    'collarR',
    'placket',
    'button1',
    'button2',
    'button3',
    'button4',
    'button5',
    'weltL',
    'weltR',
    'breast',
    'upperL',
    'upperR',
    'lowerL',
    'lowerR',
    'cuffL',
    'cuffR',
    'cuffPinL',
    'cuffPinR',
    'thighL',
    'thighR',
    'shinL',
    'shinR',
  ],
}

// These sculpts use the same bind pivots as the courier. Move only geometry
// into the live rig so every combination keeps the same animation and sockets.
function fitPart(source: Object3D, rig: Object3D, coat?: Group) {
  const meshes: Mesh[] = []
  source.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node)
  })
  for (const mesh of meshes) {
    const name = mesh.parent!.name
    const mount = name === 'torso' && coat ? coat : rig.getObjectByName(name)
    if (!mount) throw Error(`Missing wardrobe mount ${name} for ${mesh.name}`)
    mount.add(mesh)
  }
  return meshes
}

// The theatre shares this loader but ships only the original wardrobe.
export function loadPart(id: string) {
  return new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/' + id + '.glb')
}

export async function loadBiped({ propActions = false, load = loadPart } = {}) {
  const finishes: ReturnType<typeof paintCast>[] = []
  const parts = ['courier', ...extras, 'attendant-face', 'swept-back', 'station-uniform']
  if (propActions) parts.push('bartender-face', 'hands')
  const [model, cap, satchel, parcel, face, hair, uniform, portrait, hands] = await Promise.all(
    parts.map(async (id) => {
      const { scene } = await load(id)
      finishes.push(paintCast(scene))
      scene.traverse((node) => {
        if (node instanceof Mesh && node.name.startsWith('marker')) node.visible = false
      })
      return scene
    }),
  )
  // Keep the original cap for Reset. The same head socket carries each replacement.
  const holder = new Group()
  holder.add(cap)
  const props = { cap: holder, satchel, parcel, hands }
  let previewFinish: ReturnType<typeof paintCast> | undefined
  function setCap(part?: Object3D) {
    previewFinish = part && paintCast(part)
    cap.visible = !part
    if (part) holder.add(part)
  }
  const originals = Object.fromEntries(
    slots.map((slot) => [slot, courierMeshes[slot].map((name) => model.getObjectByName(name)!)]),
  ) as Record<Slot, Object3D[]>
  const originalCoat = model.getObjectByName('coat')!
  const coat = new Group()
  coat.name = 'coat'
  originalCoat.name = 'courierCoat'
  originalCoat.parent!.add(coat)
  coat.add(originalCoat)
  const rig = bindBiped(model, props)
  const alternatives = {
    head: { id: 'attendant-face', meshes: fitPart(face, model) },
    hair: { id: 'swept-back', meshes: fitPart(hair, model) },
    outfit: { id: 'station-uniform', meshes: fitPart(uniform, model, coat) },
  }
  const retarget = portrait
    ? fitHead(rig.head, portrait.getObjectByName('head')!, [], { accessory: 'moustache', pupilScale: 0.9 })
    : undefined
  const selected: Partial<Record<Slot, string>> = {}
  const stationCoat = alternatives.outfit.meshes.find((mesh) => mesh.name === 'coat')!
  const courierUpper = model.getObjectByName('upperL')!
  const stationUpper = alternatives.outfit.meshes.find((mesh) => mesh.name === 'upperL')!
  let currentCoat = originalCoat
  let reshaped = false
  function pose(time: number, action: Action, settings: Recipe, gaze = 0, skeleton = false, grain = true) {
    const coatMesh = settings.outfit === alternatives.outfit.id ? stationCoat : originalCoat
    const reshape = (settings.build ?? 0) > 0
    // Paint snapshots belong to one geometry. Switch copies with both in their classic finish.
    if (reshaped !== reshape || currentCoat !== coatMesh) {
      for (const finish of finishes) finish.setFinish('classic')
      reshaped = reshape
      if (currentCoat !== coatMesh) {
        currentCoat = coatMesh
        rig.changeOutfit(coatMesh, coatMesh === stationCoat ? stationUpper : courierUpper)
      }
    }
    const active = settings.head === 'bartender-face'
    if (active && !retarget) throw Error('Load the bartender portrait before selecting this head')
    for (const slot of slots) {
      if (selected[slot] === settings[slot]) continue
      selected[slot] = settings[slot]
      const alternative = alternatives[slot]
      const alternate = settings[slot] === alternative.id
      for (const mesh of originals[slot]) mesh.visible = settings[slot] === library.presets.courier[slot]
      for (const mesh of alternative.meshes) mesh.visible = alternate
    }
    for (const key of extras) props[key].visible = settings[key]
    props.parcel.visible ||= action === 'toss' || action === 'mishap'
    props.cap.visible ||= action === 'mishap'
    const { rebound, tilt } = rig.pose(time, { ...settings, action, gaze, skeleton })
    for (const finish of finishes) {
      finish.setFinish(settings.finish ?? 'classic')
      finish(grain)
    }
    previewFinish?.setFinish(settings.finish ?? 'classic')
    previewFinish?.(grain)
    retarget?.(active, rebound, tilt)
  }
  return {
    model,
    pose,
    dispose: rig.dispose,
    setCap,
    cap: holder,
    skeleton: rig.skeleton,
    head: rig.head,
    hand: rig.hand,
  }
}
