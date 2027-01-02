import * as T from 'three'
import type { Road } from './road'
const mat = (c: number) => new T.MeshLambertMaterial({ color: c })
export function village(scene: T.Scene, path: Road, bumpDistance: number) {
  if (scene.userData.market) return scene.userData.market(path, bumpDistance)
  const moving: { g: T.Group; s: number; offset: number; yaw: number }[] = [],
    textures: T.CanvasTexture[] = []
  const haze = 0xfbe7be
  scene.background = new T.Color(haze)
  scene.fog = new T.FogExp2(haze, 0.0158)
  const sun = scene.children[0].children[1] as T.DirectionalLight
  sun.color.set(0xffe3b5)
  sun.intensity = 3.55
  const fill = scene.children[0].children[0] as T.Light
  fill.color.set(0xe0edff)
  const box = new T.BoxGeometry()
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  let seed = 4882
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const sky = new T.Mesh(
    new T.SphereGeometry(145, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying float h; void main(){h=position.y/145.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying float h;void main(){gl_FragColor=vec4(mix(vec3(.99,.915,.774),vec3(.32,.71,.86),smoothstep(-.075,.26,h)),1.);}',
    }),
  )
  scene.add(sky)
  let post: T.InstancedMesh | undefined
  for (const obj of scene.children) {
    if (obj instanceof T.InstancedMesh) {
      if (obj.name === 'tree') {
        post = obj
        obj.visible = false
      }
      if (['post', 'kerb', 'stall', 'rock'].includes(obj.name)) obj.visible = false
      if (obj.name === 'lane paint') {
        obj.material = mat(0xbda98a)
        obj.material.transparent = true
        obj.material.opacity = 0.62
      }
    } else if (obj instanceof T.Mesh && obj.geometry.attributes.color) {
      if (obj.frustumCulled) {
        obj.visible = false
        continue
      }
      const color = obj.geometry.attributes.color
      const h = new T.Color()
      for (let i = 0; i < color.count; i++) {
        h.set(i < 242 ? 0xc39764 : i < 484 ? 0x494550 : 0xc1a576)
        h.multiplyScalar(0.94 + 0.12 * rand())
        color.setXYZ(i, h.r, h.g, h.b)
      }
      color.needsUpdate = true
      const c = document.createElement('canvas')
      c.width = c.height = 1024
      let cx = c.getContext('2d')!
      cx.fillStyle = '#ece9df'
      cx.fillRect(0, 0, 1024, 1024)
      for (let i = 0; i < 40000; i++) {
        cx.fillStyle = rand() > 0.5 ? 'rgba(255,250,242,.35)' : 'rgba(73,45,30,.18)'
        cx.fillRect(rand() * 1024, rand() * 1024, rand() * 2 + 0.4, rand() * 6 + 0.7)
      }
      for (let i = 0; i < 50; i++) {
        const x = rand() * 1024,
          y = rand() * 1024
        cx.fillStyle = rand() > 0.5 ? 'rgba(65,50,44,.045)' : 'rgba(255,244,221,.1)'
        cx.beginPath()
        cx.ellipse(x, y, 8 + rand() * 65, 30 + rand() * 116, 0, 0, 7)
        cx.fill()
      }
      let tex = new T.CanvasTexture(c)
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.colorSpace = T.SRGBColorSpace
      textures.push(tex)
      const uvs = [],
        p = obj.geometry.attributes.position
      for (let i = 0; i < p.count; i++) uvs.push(p.getX(i) / 7, p.getZ(i) / 7)
      obj.geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      obj.material.map = tex
      obj.material.needsUpdate = true
    }
  }
  if (!post) throw Error('Missing tree model')
  const thing = (
    parent: T.Object3D,
    geo: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: T.Material | number,
  ) => {
    const m = new T.Mesh(geo, typeof col === 'number' ? mat(col) : col)
    parent.add(m)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  const block = (parent: T.Object3D, ...args: [number, number, number, number, number, number, number]) =>
    thing(parent, box, ...args)
  function station(s: number, offset: number, yaw = 0) {
    const a = path.at(s, offset),
      g = new T.Group()
    g.position.set(a.x, -0.08, a.z)
    g.rotation.y = a.heading + yaw
    moving.push({ g, s, offset, yaw })
    scene.add(g)
    return g
  }
  const shade = (g: T.Object3D, x: number, z: number, w: number, d: number, alpha = 0.37) => {
    const m = thing(
      g,
      new T.PlaneGeometry(),
      x,
      0.014,
      z,
      w,
      d,
      1,
      new T.MeshBasicMaterial({ color: 0x42202b, transparent: true, opacity: alpha, depthWrite: false }),
    )
    m.rotation.x = -Math.PI / 2
    return m
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const g = station(rand() * 104, side * (16 + rand() * 14))
      const tree = new T.Mesh(post.geometry, post.material)
      tree.scale.set(1.55 + rand(), 0.7 + rand() * 0.64, 1.55)
      tree.rotation.y = rand() * 6
      g.add(tree)
    }
  }
  function signboard(
    g: T.Object3D,
    word: string,
    color: string,
    text: string,
    w: number,
    y: number,
    z: number,
  ) {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 134
    const ctx = c.getContext('2d')!
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 640, 134)
    ctx.strokeStyle = text
    ctx.lineWidth = 6
    ctx.strokeRect(8, 8, 624, 118)
    ctx.fillStyle = text
    ctx.font = 'bold 81px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(word, 320, 98, 565)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    return thing(g, new T.PlaneGeometry(), 0, y, z, w, w * 0.21, 1, new T.MeshBasicMaterial({ map }))
  }
  function tea(s: number, side: number, i: number) {
    const g = station(s, side * (10.2 + rand() * 0.8), -side * (0.94 + rand() * 0.25))
    const w = 5.3 + rand() * 0.46,
      h = 4.1 + rand() * 2
    const col = [0xeaa261, 0xb8603c, 0x77b5ac, 0xdeaa83, 0xf4ca81][i % 5]
    block(g, 0, h / 2, -0.5, w, h, 4.6, col)
    block(g, 0, h, -0.5, w + 0.3, 0.22, 4.85, 0xfbe6bd)
    block(g, 0, 1.47, 1.82, w - 0.85, 2.96, 0.08, 0x392b32)
    for (let k = 0; k < 3; k++) {
      block(g, -1.66 + k * 1.66, h - 0.66, 1.81, 1, 0.71, 0.08, 0x5f423b)
      block(g, -1.66 + k * 1.66, h - 0.24, 1.94, 1.24, 0.13, 0.38, 0xe9cda6)
    }
    const roof = block(g, 0, 2.95, 2.45, w + 0.31, 0.16, 2.1, i % 2 ? 0x285a58 : 0xbc4d33)
    roof.rotation.x = 0.14
    for (let k of [-1, 1]) block(g, k * (w * 0.5 - 0.1), 1.4, 3.28, 0.094, 2.88, 0.094, 0x625342)
    shade(g, 0.5, 2, w + 1.36, 4.7)
    block(g, 0, 0.5, 2.5, w - 1, 1, 0.59, i % 2 ? 0xe4ab38 : 0x469381)
    block(g, 0, 1, 2.5, w - 0.85, 0.1, 0.8, 0xe8cb92)
    for (let k = 0; k < 9; k++)
      thing(g, cyl, rand() * 3.9 - 2, 1.16, 2.58, 0.26, 0.29, 0.26, [0xd9942a, 0xa64223, 0xffdc79][k % 3])
    signboard(
      g,
      ['ढाबा', 'चाय', 'नाश्ता', 'CHAI', 'दूध'][i % 5],
      i % 2 ? '#974128' : '#feca58',
      i % 2 ? '#ffe9ab' : '#81292a',
      w - 0.12,
      3.55,
      2.13,
    )
    if (i % 2) thing(g, cyl, 1.5, h + 0.76, -1, 1.42, 1.54, 1.42, 0x3a4245)
  }
  for (const [i, s] of [9, 18.9, 25.5, 35, 42, 53, 61, 69, 80, 88, 96].entries()) tea(s, -1, i)
  for (const [i, s] of [4, 14, 24, 31, 40, 50, 65, 75, 83, 95].entries()) tea(s, 1, i + 2)
  for (const [i, s] of [2, 9, 30, 57, 74, 89].entries()) {
    const g = station(s, i % 2 ? 9.8 : -12.9)
    const tree = new T.Mesh(post.geometry, post.material)
    tree.scale.set(1.45, 1.1, 1.4)
    g.add(tree)
  }
  const poles: {
    g: T.Group
    list: { wire: T.Line; points: T.BufferAttribute; tip: T.Vector3; world: T.Vector3 }[]
  }[] = []
  for (const s of [6, 19, 32, 45, 58, 71, 84, 97]) {
    const g = station(s, -6.54)
    const h = 7.96 + 0.5 * rand()
    block(g, 0, h / 2, 0, 0.22, h, 0.24, 0x644f43)
    for (const y of [h - 0.36, h - 1.06]) block(g, 0, y, 0, 2.12, 0.1, 0.16, 0x51413c)
    const list = []
    for (let k = 0; k < 4; k++) {
      const x = (k % 2 ? 1 : -1) * (k < 2 ? 0.78 : 0.57),
        y = h - (k < 2 ? 0.2 : 0.9)
      thing(g, cyl, x, y, 0, 0.16, 0.27, 0.16, 0x402f29)
      const points = new T.BufferAttribute(new Float32Array(13 * 3), 3)
      const wire = new T.Line(
        new T.BufferGeometry().setAttribute('position', points),
        new T.LineBasicMaterial({ color: 0x493836 }),
      )
      wire.frustumCulled = false
      scene.add(wire)
      list.push({ wire, points, tip: new T.Vector3(x, y + 0.14, 0), world: new T.Vector3() })
    }
    poles.push({ g, list })
  }
  const hump = new T.Group()
  scene.add(hump)
  for (let k = 0; k < 20; k++) {
    const a = block(hump, (k - 9.5) * 0.55, 0.036, 0, 0.55, 0.16, 0.62, k % 2 ? 0xfaca55 : 0x242330)
    a.rotation.y = 0.04
  }
  const grit = new T.InstancedMesh(box, mat(0xffffff), 490),
    dummy = new T.Object3D()
  const stones = Array.from({ length: 490 }, (_, i) => {
    grit.setColorAt(i, new T.Color([0xaa7c51, 0xc99c6b, 0xddb97a, 0x856746][i % 4]))
    return [
      rand() * 64,
      (i % 2 ? 1 : -1) * (5.8 + rand() ** 2 * 1.2),
      0.06 + rand() * 0.18,
      0.09 + rand() * 0.32,
    ]
  })
  grit.frustumCulled = false
  scene.add(grit)
  scene.userData.market = (p: Road, humpDistance: number) => {
    const distance = p.beat * 3.6
    for (const tex of textures) tex.offset.y = -distance / 7
    for (const { g, s, offset, yaw } of moving) {
      const d = ((((s - distance + 10) % 104) + 104) % 104) - 10
      const a = p.at(d, offset)
      g.position.set(a.x, -0.08, a.z)
      g.rotation.y = a.heading + yaw
    }
    stones.forEach(([s, x, w, h], i) => {
      const d = ((((s - distance + 9) % 64) + 64) % 64) - 9
      dummy.position.set(p.center(d) + x, Math.abs(x) < 6 ? 0.012 : -0.106, -d)
      dummy.scale.set(w, 0.035, h)
      dummy.updateMatrix()
      grit.setMatrixAt(i, dummy.matrix)
    })
    grit.instanceMatrix.needsUpdate = true
    for (const { g, list } of poles) {
      g.updateMatrix()
      for (const l of list) l.world.copy(l.tip).applyMatrix4(g.matrix)
    }
    poles.forEach(({ list }, i) =>
      list.forEach(({ wire, points, world: a }, k) => {
        const b = poles[(i + 1) % poles.length].list[k].world
        wire.visible = b.z < a.z
        if (!wire.visible) return
        for (let j = 0; j <= 12; j++) {
          const t = j / 12
          points.setXYZ(
            j,
            a.x + (b.x - a.x) * t,
            a.y + (b.y - a.y) * t - (2.3 + k * 0.2) * t * (1 - t),
            a.z + (b.z - a.z) * t,
          )
        }
        points.needsUpdate = true
      }),
    )
    const pos = p.at(-humpDistance - 0.7)
    hump.position.set(pos.x, 0, pos.z)
    hump.rotation.y = pos.heading
  }
  scene.userData.market(path, bumpDistance)
}
