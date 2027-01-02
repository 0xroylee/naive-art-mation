import {
  CanvasTexture,
  Box3,
  type Object3D,
  Vector3,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  type MeshLambertMaterial,
  PlaneGeometry,
  PointLight,
  type Scene,
  ShadowMaterial,
  SRGBColorSpace,
  type WebGLRenderer,
} from 'three'
import { meadow } from './meadow'

function paintedPlane(scene: Scene, width: number, height: number, pixels: number, rows: number) {
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = rows
  const paint = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, toneMapped: false }))
  scene.add(mesh)
  return { mesh, paint, map }
}

function ink(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

type Paint = CanvasRenderingContext2D
function wash(c: Paint, top: number, bottom: number, ...colors: string[]) {
  const gradient = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color))
  c.fillStyle = gradient
}

function motif(c: Paint, path: string) {
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- Canvas path
  c.fill(new Path2D(path))
}

function disc(c: Paint, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fill()
}

function halo(c: Paint, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// The centre of the painted medallion is the actor's origin. Its outer edge
// catches the light around both feet, even in a tight portrait crop.
function floorboards(c: Paint) {
  const rng = ink(52)
  wash(c, 0, 1024, '#493133', '#b27b57', '#956047', '#523332')
  c.fillRect(0, -512, 2048, 2048)
  for (let x = 0; x < 2048; x += 96) {
    c.fillStyle = rng() > 0.5 ? '#39182a18' : '#ffe18b10'
    c.fillRect(x, -512, 96, 2048)
    c.fillStyle = '#341d24a0'
    c.fillRect(x, -512, 3, 2048)
    c.fillStyle = '#ffda9770'
    c.fillRect(x + 3, -512, 2, 2048)
  }
  c.save()
  c.translate(1024, 512)
  disc(c, 0, 0, 322, '#52272a9c')
  disc(c, 0, 0, 285, '#ad5641a6')
  for (const r of [318, 310, 287, 281, 246]) {
    c.beginPath()
    c.lineWidth = r === 287 ? 5 : 2
    c.strokeStyle = '#f9c87ba8'
    c.arc(0, 0, r, 0, 2 * Math.PI)
    c.stroke()
  }
  for (let n = 0; n < 48; n++) {
    c.rotate(Math.PI / 24)
    c.fillStyle = '#f5c47b98'
    motif(c, 'M-13 299L0 292L13 299L0 306Z')
    c.fillStyle = '#52262f60'
    motif(c, 'M-16 276Q-16 253 0 250Q16 253 16 276L0 261Z')
  }
  c.restore()
  for (let i = 0; i < 10000; i++) {
    c.fillStyle = rng() > 0.5 ? '#52212821' : '#ffecac1c'
    c.fillRect(rng() * 2048, rng() * 2048 - 512, rng() * 3, 4 + rng() * 90)
  }
}

const looks: Record<
  string,
  {
    sky: string[]
    peaks: string[]
    floor: string
    key: string
    fill: string
    power: number
    ambient: number
  }
> = {
  morning: {
    sky: ['#5598a0', '#ffdfa0', '#ffd69e'],
    peaks: ['#d39068', '#aa6860', '#43575c'],
    floor: '#fff1df',
    key: '#ffe0ac',
    fill: '#fff5ec',
    power: 2.3,
    ambient: 1.73,
  },
  noon: {
    sky: ['#317faf', '#ace2db', '#ffefbb'],
    peaks: ['#77aca5', '#497f83', '#285565'],
    floor: '#fff6df',
    key: '#fff4d8',
    fill: '#d7efff',
    power: 2.65,
    ambient: 1.95,
  },
  sunset: {
    sky: ['#963955', '#ff934d', '#ffd980'],
    peaks: ['#d55639', '#943850', '#452739'],
    floor: '#ffb096',
    key: '#ff9e50',
    fill: '#ffd4cc',
    power: 3.1,
    ambient: 1.47,
  },
  moonlight: {
    sky: ['#10203b', '#30558a', '#90bcbc'],
    peaks: ['#415c87', '#23335b', '#111d39'],
    floor: '#809be0',
    key: '#96daff',
    fill: '#9aa6ff',
    power: 2.44,
    ambient: 1.32,
  },
  interior: {
    sky: ['#3a1d1e', '#b15d30', '#ffa657'],
    peaks: ['#b86445', '#6d3532', '#451f23'],
    floor: '#ffc292',
    key: '#ffce91',
    fill: '#ffddbe',
    power: 1.82,
    ambient: 1.55,
  },
  theatre: {
    sky: ['#180f22', '#743142', '#220f22'],
    peaks: ['#59192b', '#42172b', '#270f22'],
    floor: '#e9b89e',
    key: '#fff2d8',
    fill: '#e9bdd3',
    power: 3.38,
    ambient: 1.06,
  },
  lantern: {
    sky: ['#191534', '#6b3552', '#ed7858'],
    peaks: ['#7d3341', '#492033', '#211933'],
    floor: '#ff925d',
    key: '#ff9e51',
    fill: '#e7b8df',
    power: 2.1,
    ambient: 1.38,
  },
}

function backdrop(c: Paint, preset: string) {
  const { sky, peaks } = looks[preset]
  const rng = ink(414)
  wash(c, 0, 710, ...sky)
  c.fillRect(0, 0, 2400, 1200)
  if (preset === 'theatre') {
    halo(c, 1200, 410, 580, '#ff955855')
    for (const side of [-1, 1]) {
      c.save()
      c.translate(1200, 0)
      c.scale(side, 1)
      for (let i = 0; i < 15; i++) {
        c.beginPath()
        c.moveTo(140 + 56 * i, 0)
        c.quadraticCurveTo(227 + 57 * i, 200, 277 + 59 * i, 900)
        c.lineTo(350 + 59 * i, 900)
        c.quadraticCurveTo(295 + 57 * i, 180, 210 + 56 * i, 0)
        wash(c, 0, 895, '#380e25', '#a33240', '#350d22')
        c.fill()
        c.strokeStyle = i === 0 ? '#e7a751' : '#3a0d2359'
        c.lineWidth = i === 0 ? 6 : 16
        c.stroke()
      }
      c.restore()
    }
  } else {
    if (preset === 'moonlight' || preset === 'lantern') {
      for (let i = 0; i < 330; i++) disc(c, rng() * 2400, rng() * 580, rng() * 2, '#ffe8c5a0')
    }
    // Dry brush clouds taper at both ends.
    for (let i = 0; i < 35; i++) {
      const x = rng() * 2400,
        y = rng() * 470 + 80
      for (let j = 0; j < 25; j++) {
        c.fillStyle = '#fff3cb0a'
        c.beginPath()
        c.ellipse(x + rng() * 150, y + rng() * 22, 20 + rng() * 118, 1 + rng() * 6, -0.028, 0, Math.PI * 2)
        c.fill()
      }
    }
    peaks.forEach((color, layer) => {
      c.beginPath()
      c.moveTo(0, 1200)
      let rough = 0
      for (let x = 0; x <= 2400; x += 3) {
        rough = rough * 0.91 + (rng() - 0.5) * 10
        const d = x - 1200
        const y =
          524 + layer * 119 + Math.cos(d * 0.014 + layer) * 82 + Math.cos(d * 0.041 - layer) * 23 + rough
        c.lineTo(x, y)
      }
      c.lineTo(2400, 1200)
      wash(c, 430 + layer * 115, 765 + layer * 115, color, layer === 2 ? color : sky[2])
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = '#ffe3a73a'
      c.stroke()
    })
    if (preset === 'interior') {
      c.fillStyle = '#572827'
      c.fillRect(0, 0, 945, 1200)
      c.fillRect(1455, 0, 945, 1200)
      for (let x = 0; x <= 2400; x += 60) c.fillRect(x - 4, 0, 8, 950)
      for (let y = 0; y < 950; y += 75) c.fillRect(0, y, 2400, 7)
      c.strokeStyle = '#da9757'
      c.lineWidth = 6
      c.strokeRect(942, 25, 516, 920)
    }
  }
  for (let i = 0; i < 48000; i++) {
    c.fillStyle = rng() < 0.5 ? '#ffefba0e' : '#2e15210f'
    c.fillRect(rng() * 2400, rng() * 930, 2 + rng() * 5, 1 + rng() * 3)
  }
}

function balustrade(c: Paint) {
  c.clearRect(0, 0, 2400, 300)
  for (let x = 0; x <= 2400; x += 60) {
    c.fillStyle = '#53222b'
    c.fillRect(x - 6, 97, 12, 203)
    c.fillStyle = '#af5737'
    c.fillRect(x - 4, 97, 4, 203)
    c.fillStyle = '#78342b'
    motif(c, `M${x} 120l30 45 -30 45 -30 -45Z`)
    disc(c, x, 165, 7, '#dda153')
  }
  for (const y of [72, 216, 268]) {
    wash(c, y, y + 36, '#f2bb6b', '#96412f', '#44232c')
    c.fillRect(0, y, 2400, 36)
  }
  for (let x = 60; x < 2400; x += 240) {
    wash(c, 50, 300, '#8a362b', '#52222a')
    c.fillRect(x - 22, 50, 44, 250)
    c.fillStyle = '#f0a050'
    c.fillRect(x - 19, 52, 4, 244)
    for (const y of [35, 49, 244]) {
      wash(c, y, y + 14, '#ffd37b', '#ac5b32', '#53262a')
      c.fillRect(x - 32, y, 64, 14)
    }
    disc(c, x, 22, 17, '#a35638')
    disc(c, x - 4, 17, 11, '#f5be66')
  }
}

// Bend the painted flats around the stage so the director can orbit Ken.
function surround(mesh: Mesh<PlaneGeometry>, radius: number, height: number) {
  mesh.geometry.dispose()
  const arc = new PlaneGeometry(3.92 * radius, height, 80)
  const p = arc.attributes.position
  for (let i = 0; i < p.count; i++) {
    const angle = p.getX(i) / radius
    p.setXYZ(i, Math.sin(angle) * radius, p.getY(i), -Math.cos(angle) * radius)
  }
  mesh.geometry = arc
}

function lantern(c: Paint) {
  halo(c, 128, 256, 128, '#ff7e2cd0')
  c.fillStyle = '#723025'
  c.fillRect(126, 0, 4, 240)
  c.fillRect(101, 196, 54, 118)
  c.fillStyle = '#ffb743'
  c.fillRect(126, 314, 4, 40)
  c.fillStyle = '#ce4225'
  c.fillRect(121, 337, 14, 41)
  for (let i = 0; i < 5; i++) {
    c.beginPath()
    c.ellipse(128, 255, 62 - i * 13, 52, 0, 0, 2 * Math.PI)
    wash(c, 203, 307, '#bb2b18', '#ffb43d', '#d6321e')
    c.fill()
    c.strokeStyle = '#9d341995'
    c.lineWidth = 3
    c.stroke()
  }
  halo(c, 128, 255, 58, '#ffef7ef0')
}

export function createEnvironment(scene: Scene, renderer: WebGLRenderer) {
  renderer.shadowMap.enabled = true
  const sky = paintedPlane(scene, 1, 1, 2400, 1200)
  surround(sky.mesh, 3, 4.72)
  sky.mesh.position.y = 0.61
  const rail = paintedPlane(scene, 1, 1, 2400, 300)
  surround(rail.mesh, 1.5, 0.59)
  balustrade(rail.paint)
  rail.mesh.position.y = 0.28
  rail.mesh.material.alphaTest = 0.45
  const floor = paintedPlane(scene, 4, 4, 1536, 1536)
  floor.paint.scale(0.75, 0.75)
  floor.paint.translate(0, 512)
  floorboards(floor.paint)
  floor.mesh.rotation.x = -Math.PI / 2
  const shadow = new Mesh(
    new PlaneGeometry(4, 4),
    new ShadowMaterial({ opacity: 0.4, color: 0x271628, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.0005
  shadow.renderOrder = 1
  shadow.receiveShadow = true
  scene.add(shadow)
  const sun = paintedPlane(scene, 1.36, 1.36, 400, 400)
  sun.mesh.material.transparent = true
  sun.mesh.material.depthWrite = false
  const lamps = [-1, 1].map((side) => {
    const lamp = paintedPlane(scene, 0.62, 1.24, 256, 512)
    lantern(lamp.paint)
    lamp.mesh.position.set(side * 0.64, 1.63, -0.94)
    lamp.mesh.material.transparent = true
    lamp.mesh.material.depthWrite = false
    const light = new PointLight('#ff8a30', 0, 2.6)
    light.position.copy(lamp.mesh.position)
    scene.add(light)
    return { light, lamp }
  })
  const fill = new HemisphereLight()
  const key = new DirectionalLight()
  key.castShadow = true
  key.target.position.y = 0.75
  Object.assign(key.shadow.camera, { left: -1.75, right: 1.75, bottom: -1.75, top: 1.75, near: 0.5, far: 8 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.002
  key.shadow.bias = -0.00016
  key.shadow.radius = 2
  const rim = new DirectionalLight()
  scene.add(fill, key, key.target, rim)
  let last = ''
  let field: ReturnType<typeof meadow> | undefined
  // Grass takes the same tint as the boards, so moonlight cools it.
  function tintGrass() {
    for (const part of field?.group.children ?? []) {
      ;(part as Mesh<PlaneGeometry, MeshLambertMaterial>).material.color.set(looks[last].floor)
    }
  }
  function setLight(preset: string, elevation: number, bearing: number) {
    const style = looks[preset]
    if (preset !== last) {
      last = preset
      backdrop(sky.paint, preset)
      sky.map.needsUpdate = true
      const moon = preset === 'moonlight'
      sun.mesh.visible = preset !== 'interior' && preset !== 'theatre' && preset !== 'lantern'
      const c = sun.paint
      c.clearRect(0, 0, 400, 400)
      halo(c, 200, 200, 200, moon ? '#89dbffbf' : '#ffb738ed')
      disc(c, 200, 200, 72, moon ? '#e7faff' : '#fff5c3')
      sun.map.needsUpdate = true
      for (const { lamp, light } of lamps) {
        lamp.mesh.visible = preset === 'interior' || preset === 'lantern'
        light.intensity = lamp.mesh.visible ? 1.8 : 0
      }
      key.color.set(style.key)
      key.intensity = style.power
      rim.color.set(style.key)
      rim.intensity = moon ? 2 : 1.32
      fill.color.set(style.fill)
      fill.groundColor.set(style.floor).multiplyScalar(0.58)
      fill.intensity = style.ambient
      floor.mesh.material.color.set(style.floor)
      rail.mesh.material.color.set(style.floor)
      tintGrass()
    }
    if (sun.mesh.visible) {
      const { direction, discPosition } = skyLight(elevation, bearing)
      key.position.copy(key.target.position).addScaledVector(direction, 4)
      sun.mesh.position.copy(discPosition)
      sun.mesh.rotation.y = (-bearing * Math.PI) / 180
      // Keep facial planes legible when the actor is backlit.
      rim.position.set(-1, 2, 3)
      rim.color.set(style.key)
      rim.intensity = preset === 'moonlight' ? 0.8 : 1.25
    } else {
      const angle = (elevation * Math.PI) / 180
      const horizontal = 4 * Math.cos(angle)
      key.position.set(-0.8 * horizontal, 0.75 + 4 * Math.sin(angle), 0.6 * horizontal)
      rim.position.set(-2, 1 + 2 * Math.sin(angle), -3)
    }
  }
  // Returns the spots the feet press while grass covers the stage.
  function setGround(ground: string, ms: number) {
    const grass = ground === 'meadow'
    if (grass && !field) {
      field = meadow(scene, { radius: 3, tufts: 8000, height: 0.08, spots: 2 })
      tintGrass()
    }
    if (field) field.group.visible = grass
    floor.mesh.visible = rail.mesh.visible = shadow.visible = !grass
    if (!field || !grass) return
    field.sample(ms)
    return field.spots
  }
  return { setLight, setGround }
}

// +Z faces the viewer. The painted sky compresses altitude to fit the portrait
// frame, while the parallel rays use the actual elevation above the floor.
export function skyLight(elevation: number, bearing: number) {
  const a = (bearing * Math.PI) / 180
  const e = (elevation * Math.PI) / 180
  const horizontal = new Vector3(Math.sin(a), 0, -Math.cos(a))
  const direction = horizontal.clone().multiplyScalar(Math.cos(e)).setY(Math.sin(e))
  const discPosition = horizontal.multiplyScalar(2.69).setY(1.49 + elevation * 0.0105)
  return { direction, discPosition }
}

export function bindFootContacts(scene: Scene, model: Object3D) {
  // The broad wash follows the body. Each shoe casts its own tighter contact below.
  const pelvis = model.getObjectByName('pelvis') ?? model
  const bodyShadow = paintedPlane(scene, 1.16, 0.52, 128, 128)
  halo(bodyShadow.paint, 64, 64, 64, '#190d17d0')
  bodyShadow.mesh.material.transparent = true
  bodyShadow.mesh.material.depthWrite = false
  bodyShadow.mesh.renderOrder = 2
  bodyShadow.mesh.rotation.x = -Math.PI / 2
  const feet = ['L', 'R'].map((side) => {
    const sole = model.getObjectByName('tread' + side) ?? model.getObjectByName('sole' + side)
    if (!sole) throw Error('Missing shoe sole ' + side)
    const patch = paintedPlane(scene, 1, 1, 128, 128)
    halo(patch.paint, 64, 64, 64, '#190d17df')
    patch.mesh.material.transparent = true
    patch.mesh.material.depthWrite = false
    patch.mesh.renderOrder = 3
    patch.mesh.rotation.x = -Math.PI / 2
    return { sole, mesh: patch.mesh }
  })
  const box = new Box3()
  const size = new Vector3()
  return (spots?: Float32Array) => {
    model.updateWorldMatrix(true, true)
    bodyShadow.mesh.position.setFromMatrixPosition(pelvis.matrixWorld)
    bodyShadow.mesh.position.y = 0.00075
    bodyShadow.mesh.position.z += 0.02
    feet.forEach(({ sole, mesh }, foot) => {
      box.setFromObject(sole)
      box.getCenter(mesh.position)
      mesh.position.y = 0.001
      box.getSize(size)
      mesh.scale.set(size.x * 2.2, size.z * 1.7, 1)
      mesh.material.opacity = Math.exp(-Math.max(0, box.min.y) * 40)
      // Grass parts around a planted shoe and stands again under a lifted one.
      spots?.set([mesh.position.x, mesh.position.z, 0.3, mesh.material.opacity], foot * 4)
    })
  }
}
