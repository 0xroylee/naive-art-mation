import {
  ACESFilmicToneMapping,
  Box3,
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Moment, SceneId } from './episode'

const palette = {
  ferry: { sky: '#578994', ground: '#466d72', haze: '#7da6a5', hills: '#547a7f', deck: '#9d6750' },
  bridge: { sky: '#a68790', ground: '#575a68', haze: '#c7a3a2', hills: '#816c80', deck: '#985d3d' },
  house: { sky: '#64627d', ground: '#52594e', haze: '#9e8795', hills: '#777083', deck: '#938376' },
}

function shadow(parent: Group, w: number, d: number) {
  const piece = new Mesh(
    new CircleGeometry(1, 24),
    new MeshBasicMaterial({ color: '#1c1716', transparent: true, opacity: 0.26, depthWrite: false }),
  )
  piece.rotation.x = -Math.PI / 2
  piece.scale.set(w, d, 1)
  piece.position.y = 0.007
  parent.add(piece)
}

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.22
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30)
  camera.position.set(0, 2.24, 4.6)
  camera.lookAt(0, 0.67, 0)
  scene.add(new HemisphereLight('#ffe7c3', '#6c544d', 2.15))
  const key = new DirectionalLight('#ffe0b0', 2.65)
  key.position.set(-2.7, 4.5, 3.1)
  scene.add(key)
  const rim = new DirectionalLight('#a9c8e9', 0.85)
  rim.position.set(3, 2, -2)
  scene.add(rim)

  const pigments = new Map<string, MeshStandardMaterial>()
  function pigment(color: string) {
    let material = pigments.get(color)
    if (!material) {
      material = new MeshStandardMaterial({ color, roughness: 0.91 })
      pigments.set(color, material)
    }
    return material
  }

  function block(
    parent: Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const piece = new Mesh(new BoxGeometry(w, h, d), pigment(color))
    piece.position.set(x, y, z)
    parent.add(piece)
    return piece
  }

  function shape(
    parent: Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const piece = new Mesh(new SphereGeometry(1, 10, 7), pigment(color))
    piece.scale.set(w, h, d)
    piece.position.set(x, y, z)
    parent.add(piece)
    return piece
  }

  function buildSet(id: SceneId) {
    const colors = palette[id]
    const set = new Group()
    scene.add(set)
    const sky = new Mesh(
      new PlaneGeometry(18, 9),
      new MeshBasicMaterial({ color: colors.sky, toneMapped: false }),
    )
    sky.position.set(0, 2.5, -5.4)
    set.add(sky)
    for (const [i, x] of [-2.5, -1.5, -0.5, 0.5, 1.4, 2.4].entries()) {
      shape(set, colors.haze, x, 0.08, -3.3 - (i % 3) * 0.17, 1.15, 0.67 + (i % 3) * 0.22, 0.4)
      shape(set, colors.hills, x - 0.24, -0.18, -2.75, 1.02, 0.48 + ((i + 1) % 3) * 0.2, 0.34)
    }
    const moon = new Mesh(
      new CircleGeometry(0.19, 24),
      new MeshBasicMaterial({ color: '#ffdfaa', toneMapped: false }),
    )
    moon.position.set(-0.61, 1.12, -2.42)
    set.add(moon)
    for (let i = 0; i < 19; i++) {
      const star = new Mesh(
        new CircleGeometry(i % 3 === 0 ? 0.011 : 0.0055, 5),
        new MeshBasicMaterial({
          color: '#f6dcc0',
          transparent: true,
          opacity: 0.64,
          toneMapped: false,
        }),
      )
      star.position.set(-2.3 + ((i * 13) % 31) * 0.152, 0.97 + ((i * 19) % 27) * 0.022, -2.46)
      set.add(star)
    }

    block(set, colors.ground, 0, -0.185, 0, 12, 0.18, 12)
    if (id === 'house') {
      block(set, '#b38869', 0.38, 0.61, -0.74, 1.22, 1.22, 0.4)
      block(set, '#d4ac77', 0.41, 0.52, -0.535, 0.43, 1.02, 0.06)
      block(set, '#536f64', 0.41, 0.49, -0.489, 0.31, 0.95, 0.05)
      block(set, '#edb96c', 0.41, 0.72, -0.454, 0.13, 0.18, 0.025)
      block(set, '#755247', -0.028, 0.73, -0.5, 0.25, 0.29, 0.11)
      block(set, '#fbc17a', -0.028, 0.73, -0.428, 0.18, 0.22, 0.025)
      block(set, '#795447', -0.028, 0.73, -0.405, 0.02, 0.23, 0.018)
      block(set, '#795447', -0.028, 0.73, -0.4, 0.19, 0.017, 0.017)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const tile = block(
            set,
            i % 2 ? '#854c43' : '#a05645',
            0.38 + side * 0.3,
            1.38,
            -1.01 + i * 0.112,
            0.8,
            0.066,
            0.12,
          )
          tile.rotation.z = -side * 0.49
        }
      }
      block(set, '#6b4a40', 0.75, 1.38, -0.84, 0.15, 0.48, 0.14)
      block(set, '#8c6554', 0.75, 1.62, -0.84, 0.2, 0.045, 0.19)
      block(set, colors.deck, 0.46, -0.029, 0.02, 1.05, 0.06, 1.12)
      block(set, '#796452', 0.51, 0.038, -0.5, 0.8, 0.09, 0.29)
      const hook = new Mesh(new TorusGeometry(0.044, 0.012, 6, 13, Math.PI * 1.5), pigment('#392e29'))
      hook.position.set(0.76, 0.83, -0.45)
      set.add(hook)
      const bowl = new Mesh(new CylinderGeometry(0.1, 0.069, 0.057, 12), pigment('#a45341'))
      bowl.position.set(0.43, 0.045, 0.42)
      set.add(bowl)
      const inset = new Mesh(new CylinderGeometry(0.079, 0.079, 0.003, 12), pigment('#7c3f37'))
      inset.position.copy(bowl.position)
      inset.position.y += 0.031
      set.add(inset)
      for (let i = 0; i < 8; i++) {
        shape(
          set,
          i % 2 ? '#7a885b' : '#607656',
          -0.81 + (i % 3) * 0.077,
          0.095 + (i % 4) * 0.042,
          -0.1 - i * 0.076,
          0.08,
          0.17,
          0.071,
        )
      }
    } else {
      const wood = id === 'ferry' ? '#735344' : '#594151'
      for (let i = 0; i < 9; i++) {
        const color = i % 3 === 1 ? '#af7b56' : colors.deck
        const plank = block(
          set,
          color,
          id === 'ferry' ? 0.35 : 0,
          -0.035,
          0.59 - i * 0.16,
          id === 'ferry' ? 1.47 : 2.7,
          0.065,
          0.152,
        )
        plank.rotation.y = ((i % 3) - 1) * 0.014
        for (const x of [id === 'ferry' ? -0.33 : -0.71, 0.83]) {
          block(set, wood, x, 0.002, plank.position.z, 0.018, 0.008, 0.017)
        }
      }
      if (id === 'ferry') {
        block(set, '#60555a', 0.34, -0.17, -0.57, 1.68, 0.28, 0.14)
        block(set, '#c39363', -0.88, 0.003, 0.4, 0.57, 0.038, 0.25).rotation.y = -0.18
        for (let i = 0; i < 16; i++) {
          const x = (((i * 17) % 39) - 19) * 0.095
          block(
            set,
            i % 3 === 0 ? '#86acac' : '#628c8b',
            x,
            -0.092,
            -0.92 + ((i * 7) % 11) * 0.31,
            0.08 + (i % 4) * 0.055,
            0.005,
            0.014,
          )
        }
      }
      const railHeight = id === 'ferry' ? 0.35 : 0.49
      const railWidth = id === 'ferry' ? 1.52 : 2.12
      const railCenter = id === 'ferry' ? 0.19 : 0
      block(set, wood, railCenter, railHeight, -0.57, railWidth, 0.045, 0.045)
      block(set, colors.deck, railCenter, railHeight + 0.027, -0.57, railWidth + 0.04, 0.022, 0.065)
      for (const x of [railCenter - railWidth / 2, railCenter + railWidth / 2]) {
        block(set, wood, x, railHeight / 2 + 0.04, -0.57, 0.073, railHeight + 0.1, 0.075)
      }
      if (id === 'bridge') {
        for (const x of [-1.03, 1.03]) {
          block(set, '#b48870', x, 0.38, -0.56, 0.13, 0.65, 0.11)
          block(set, '#cfad80', x, 0.71, -0.56, 0.145, 0.045, 0.13)
        }
        shape(set, '#7e748a', -1.12, -0.04, -0.94, 0.32, 0.19, 0.26)
        shape(set, '#8e7786', 1.0, -0.04, -0.97, 0.24, 0.14, 0.29)
      }
    }
    return set
  }

  const sets = { ferry: buildSet('ferry'), bridge: buildSet('bridge'), house: buildSet('house') }
  const loader = new GLTFLoader()
  const [mika, cat, lantern] = await Promise.all(
    ['mika', 'cat', 'lantern'].map(
      async (name) => (await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb')).scene,
    ),
  )
  scene.add(mika, cat, lantern)
  const actorShadow = new Group()
  const catShadow = new Group()
  const lanternShadow = new Group()
  scene.add(actorShadow, catShadow, lanternShadow)
  shadow(actorShadow, 0.26, 0.15)
  shadow(catShadow, 0.14, 0.12)
  shadow(lanternShadow, 0.13, 0.073)
  const lanternPaper = lantern.getObjectByName('paper')
  if (!(lanternPaper instanceof Mesh)) throw Error('Missing lantern paper')
  const paper = lanternPaper.material as MeshStandardMaterial
  const mikaHead = mika.getObjectByName('head')!
  const arm = mika.getObjectByName('lantern_arm')!
  if (!arm) throw Error('Missing lantern arm')
  const grip = new Vector3()
  const handle = new Vector3()
  const catHead = cat.getObjectByName('head')!
  const effects = new Group()
  scene.add(effects)
  const spray = new Group()
  effects.add(spray)
  for (let i = 0; i < 10; i++)
    shape(
      spray,
      i % 2 ? '#a4cbc6' : '#d8e0cb',
      -0.53 + i * 0.061,
      0,
      0.36 + (i % 3) * 0.051,
      0.025,
      0.055,
      0.021,
    )
  const wind = new Group()
  effects.add(wind)
  for (let i = 0; i < 6; i++) {
    const wisp = shape(
      wind,
      '#ead0bd',
      -0.65 + i * 0.26,
      0.53 + (i % 3) * 0.17,
      -0.16 + (i % 2) * 0.18,
      0.13,
      0.011,
      0.023,
    )
    wisp.rotation.z = 0.23
  }
  const smoke = new Group()
  effects.add(smoke)
  for (let i = 0; i < 6; i++)
    shape(smoke, '#9d8b9c', 0, 0, 0, 0.038 + i * 0.005, 0.034 + i * 0.005, 0.035 + i * 0.006)

  function arrange({ scene: id, outcome }: Moment, time: number) {
    for (const name of Object.keys(sets) as SceneId[]) sets[name].visible = id === name
    const mishap = outcome === 'mishap'
    const safe = outcome === 'safe'
    const idle = Math.sin(time / 630)
    const beat = Math.min(1, time / 560)
    const snap = Math.sin(beat * Math.PI)
    mika.position.set(-0.26, 0, 0.15)
    mika.rotation.set(0, 0.2, idle * 0.007)
    mikaHead.rotation.set(0, 0.11 + idle * 0.04, -0.035)
    arm.rotation.set(-0.53, 0, 0.27)
    cat.position.set(0.36, 0, 0.37)
    cat.rotation.set(0, -0.3, 0)
    cat.scale.setScalar(1)
    catHead.rotation.set(0, -0.1, idle * 0.025)
    lantern.position.set(0.03, 0.41 + idle * 0.008, 0.27)
    lantern.rotation.set(0, -0.18, idle * 0.026)
    wind.visible = id === 'bridge'
    wind.position.x = 0.13 * idle
    spray.visible = id === 'ferry' && mishap
    smoke.visible = id === 'bridge' && mishap
    paper.emissive.set(smoke.visible ? '#000000' : '#ee7821')
    paper.emissiveIntensity = 0.37 + idle * 0.1
    paper.color.set(smoke.visible ? '#8c7482' : '#f1a659')

    if (id === 'ferry') {
      if (safe) {
        mika.position.x += 0.19 * beat
        cat.position.x += 0.15
      }
      if (mishap) {
        mika.position.set(-0.36 - 0.09 * beat, -0.077, 0.42)
        mika.rotation.z = 0.26 + snap * 0.17
        mikaHead.rotation.z = 0.12
        mikaHead.rotation.x = 0.18
        cat.position.set(0.53, 0.38, -0.55)
        lantern.position.set(-0.02, 0.09, 0.52)
        lantern.rotation.z = -1.08 + snap * 0.24
        spray.children.forEach((drop, i) => {
          drop.position.y = 0.03 + (1 - Math.abs(i - 4) / 7) * (0.07 + 0.13 * (i % 3)) + snap * 0.12
          drop.rotation.z = (i - 4) * -0.13
        })
      }
    }
    if (id === 'bridge') {
      mika.rotation.z -= mishap ? 0.13 : 0.07
      lantern.rotation.z -= mishap ? 0.49 + idle * 0.11 : 0.11
      if (safe) {
        mikaHead.rotation.x = 0.18
        arm.rotation.set(-1.02, 0.2, 0.04)
      }
      if (mishap) {
        arm.rotation.set(-0.89 - snap * 0.25, -0.25, 1.25)
      }
    }
    if (id === 'house') {
      mika.position.set(-0.42, 0, 0.2)
      mikaHead.rotation.y = safe ? 0.51 : 0.25
      if (safe) {
        lantern.position.set(0.75, 0.5, -0.39)
        lantern.rotation.set(0, 0, idle * 0.022)
        cat.position.set(0.56, 0.006, 0.19)
        cat.scale.set(1.14, 0.65, 1.18)
        cat.rotation.y = 0.87
      }
      if (mishap) {
        lantern.position.set(0.02, 0.114, 0.5)
        lantern.rotation.set(0, -0.15, -1.49 + snap * 0.35)
        cat.position.set(0.6, 0.005, 0.4)
        cat.rotation.y = -1.08
        catHead.rotation.x = 0.39
        mikaHead.rotation.x = 0.26
      }
    }
    if ((id === 'ferry' && !mishap) || id === 'bridge' || (id === 'house' && outcome === 'waiting')) {
      grip.set(0.058, -0.255, 0.044)
      arm.localToWorld(grip)
      handle.set(0, 0.327, 0).applyQuaternion(lantern.quaternion)
      lantern.position.copy(grip).sub(handle)
    }
    if (smoke.visible) {
      smoke.children.forEach((curl, i) => {
        curl.position.set(
          lantern.position.x + 0.13 + i * 0.077 + idle * (i + 2) * 0.011,
          lantern.position.y + 0.34 + i * 0.037 + snap * 0.12,
          lantern.position.z - i * 0.017,
        )
      })
    }
    actorShadow.position.set(mika.position.x, mika.position.y, mika.position.z)
    catShadow.position.copy(cat.position)
    lanternShadow.position.set(lantern.position.x, Math.min(lantern.position.y, 0), lantern.position.z)
  }

  let viewWidth = 0
  let viewHeight = 0
  let viewRatio = 0
  function size(width: number, height: number, ratio: number) {
    if (width === viewWidth && height === viewHeight && ratio === viewRatio) return
    viewWidth = width
    viewHeight = height
    viewRatio = ratio
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    const aspect = width / height
    const halfWidth = Math.max(0.98, aspect * 0.94)
    camera.left = -halfWidth
    camera.right = halfWidth
    camera.top = halfWidth / aspect
    camera.bottom = -halfWidth / aspect
    camera.updateProjectionMatrix()
  }

  function draw(moment: Moment, time: number) {
    size(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2))
    arrange(moment, time)
    renderer.render(scene, camera)
  }

  function capture(moment: Moment, time: number, width: number, height: number) {
    size(width, height, 1)
    arrange(moment, time)
    renderer.render(scene, camera)
    return canvas.toDataURL('image/png')
  }

  function bounds(id: string, mesh: Group | Mesh) {
    const { min, max } = new Box3().setFromObject(mesh, true)
    const rect = canvas.getBoundingClientRect()
    const points: Vector3[] = []
    for (const x of [min.x, max.x]) {
      for (const y of [min.y, max.y]) {
        for (const z of [min.z, max.z]) points.push(new Vector3(x, y, z).project(camera))
      }
    }
    const left = Math.min(...points.map(({ x }) => x))
    const right = Math.max(...points.map(({ x }) => x))
    const low = Math.min(...points.map(({ y }) => y))
    const high = Math.max(...points.map(({ y }) => y))
    return {
      id,
      x: rect.x + ((left + 1) * rect.width) / 2,
      y: rect.y + ((1 - high) * rect.height) / 2,
      width: ((right - left) * rect.width) / 2,
      height: ((high - low) * rect.height) / 2,
    }
  }

  return {
    draw,
    capture,
    inspect(moment: Moment, time: number) {
      draw(moment, time)
      const targets = [bounds('mika', mika), bounds('cat', cat), bounds('lantern', lantern)]
      if (spray.visible) targets.push(bounds('splash', spray))
      if (smoke.visible) targets.push(bounds('smoke', smoke))
      return targets
    },
  }
}
