import { Group, Mesh, type MeshStandardMaterial, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindBiped, type Action } from './biped'
import { paintCast } from './paint'
import library from './manifest.json'
import recipe from './recipe.json'

export const sizes = ['headScale', 'shoulderScale', 'armScale', 'legScale'] as const
export const extras = ['cap', 'satchel', 'parcel'] as const
export const wardrobe = {
  head: { 'courier-face': 'Courier', 'attendant-face': 'Attendant' },
  hair: { 'side-part': 'Side part', 'swept-back': 'Swept back' },
  outfit: { 'courier-coat': 'Courier coat', 'station-uniform': 'Station uniform' },
}
export const slots = ['head', 'hair', 'outfit'] as const
type Slot = (typeof slots)[number]
type Recipe = typeof library.presets.courier
export function readRecipe(actor: string | null) {
  if (actor === 'attendant') return library.presets.attendant
  const local: Omit<Recipe, Slot> & Partial<Pick<Recipe, Slot>> = recipe
  return { ...library.presets.courier, ...local }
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

export async function loadBiped() {
  const loader = new GLTFLoader()
  const materials = new Map<MeshStandardMaterial, MeshStandardMaterial['map']>()
  const [model, cap, satchel, parcel, face, hair, uniform] = await Promise.all(
    ['courier', ...extras, 'attendant-face', 'swept-back', 'station-uniform'].map(async (id) => {
      const { scene } = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + id + '.glb')
      paintCast(scene)
      scene.traverse((node) => {
        if (!(node instanceof Mesh)) return
        if (node.name.startsWith('marker')) {
          node.visible = false
          return
        }
        node.castShadow = node.receiveShadow = true
        materials.set(node.material, node.material.map)
      })
      return scene
    }),
  )
  const props = { cap, satchel, parcel }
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
  const selected: Partial<Record<Slot, string>> = {}
  let painted = true
  function pose(time: number, action: Action, settings: Recipe, gaze = 0, skeleton = false, grain = true) {
    if (painted !== grain) {
      painted = grain
      for (const [material, map] of materials) {
        material.map = material.bumpMap = grain ? map : null
        material.needsUpdate = true
      }
    }
    for (const slot of slots) {
      if (selected[slot] === settings[slot]) continue
      selected[slot] = settings[slot]
      const alternative = alternatives[slot]
      const active = settings[slot] === alternative.id
      for (const mesh of originals[slot]) mesh.visible = !active
      for (const mesh of alternative.meshes) mesh.visible = active
    }
    for (const key of extras) props[key].visible = settings[key]
    rig.pose(time, { ...settings, action, gaze, skeleton })
  }
  return { model, pose, head: rig.head, hand: rig.hand }
}
