import * as T from 'three'
const { sin, cos, max, min } = Math
let seed = 9717
export function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export function ground(x, z) {
  return (
    0.0028 * z * z +
    (0.37 * sin(0.46 * x + 0.22 * z) + 0.28 * cos(0.52 * z - 0.24 * x)) * min(1, (x * x + z * z) / 35)
  )
}

function soil(x, z) {
  return 0.97 + 0.23 * sin(x + 0.33 * z) + 0.15 * cos(2 * z - x)
}
function slope(x, z) {
  const e = 0.05
  return new T.Vector3(
    ground(x - e, z) - ground(x + e, z),
    2 * e,
    ground(x, z - e) - ground(x, z + e),
  ).normalize()
}

// All stems share a travelling front. Roots stay fixed while tips trail downwind.
// Returns tread(spots): call it once with [x, z, size] per sheep, then write 1 (standing) to 0 (in the air) per sheep.
export function meadow(scene, clock, lift) {
  const turf = new T.PlaneGeometry(60, 40, 240, 160)
  turf.rotateX(-Math.PI / 2)
  turf.translate(0, 0, -14)
  const p = turf.attributes.position,
    colors = []
  const tint = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, ground(x, z))
    tint.setRGB(0.078, 0.315, 0.042).multiplyScalar(soil(x, z) + 0.12 * rand())
    colors.push(tint.r, tint.g, tint.b)
  }
  turf.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  turf.computeVertexNormals()
  const land = new T.Mesh(turf, new T.MeshLambertMaterial({ vertexColors: true }))
  land.receiveShadow = true
  scene.add(land)
  const vertices = [],
    pigment = [],
    bend = [],
    indices = [],
    normals = [],
    roots = []
  let root = [0, 0],
    up = slope(0, 0)
  const earth = new T.Color()
  function point(x, y, z, c, b) {
    vertices.push(x, y, z)
    pigment.push(c.r, c.g, c.b)
    bend.push(b)
    // Every blade is lit like the ground under its tuft, so the field shades as one surface.
    normals.push(up.x, up.y, up.z)
    roots.push(root)
  }
  function strip(x, y, z, h, w, dx, dz, c) {
    let i = bend.length
    const bottom = earth.setRGB(0.078, 0.315, 0.042).multiplyScalar(soil(x, z) + 0.06)
    const top = c.clone().multiplyScalar(1.46)
    for (const s of [-1, 1]) point(x + w * s, y, z, bottom, 0)
    for (const s of [-1, 1]) point(x + dx * 0.28 + w * 0.65 * s, y + h * 0.62, z + dz * 0.35, c, h * 0.28)
    point(x + dx, y + h, z + dz, top, h)
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3, i + 2, i + 3, i + 4)
  }
  const greens = [0x72b32b, 0xa0c837, 0x6fbc36, 0x419439, 0x459831, 0x97c736, 0xbddc48].map(
    (v) => new T.Color(v),
  )
  for (let i = 0; i < 23500; i++) {
    const z = 4.8 - 30 * rand() ** 2,
      x = (rand() - 0.5) * (max(5, (8 - z) * 0.84) + 2)
    const h =
      (0.14 + 0.24 * rand()) * (1 + 0.19 * sin(2 * x + z) + 0.2 * cos(1.4 * z - x)) * (z > 2 ? 1.36 : 1)
    const c = greens[Math.floor(rand() * greens.length)]
    const y = ground(x, z) - 0.025
    root = [x, z]
    up = slope(x, z)
    for (let j = 0; j < 3; j++) {
      strip(
        x + (j - 1) * 0.052,
        y,
        z,
        h * (0.66 + 0.44 * rand()),
        (0.014 + 0.019 * rand()) * (z < -6 ? 1.7 : 1),
        (j - 1) * 0.33 * h,
        rand() * 0.13 - 0.063,
        c,
      )
    }
    if (rand() > 0.024 || x * x + z * z < 2.1) continue
    const stem = h + 0.1 + rand() * 0.16
    strip(x, y, z, stem, 0.012, 0, 0, greens[2])
    const bloom = new T.Color(rand() < 0.68 ? 0xfffae0 : 0xffb818)
    const radius = 0.046 + 0.037 * rand()
    // Six petals fan out from a warm centre.
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      const first = bend.length
      point(x, y + stem, z, bloom, stem)
      for (let j = -1; j <= 1; j++) {
        const r = radius * (j === 0 ? 1 : 0.78),
          u = a + j * 0.4
        point(x + cos(u) * r, y + stem + sin(u) * r * 0.8, z - sin(u) * r * 0.6, bloom, stem)
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
    const first = bend.length
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      point(
        x + radius * 0.39 * cos(a),
        y + stem + radius * 0.34 * sin(a),
        z + 0.014 - radius * 0.23 * sin(a),
        new T.Color(0xf69713),
        stem,
      )
      if (k >= 2) indices.push(first, first + k - 1, first + k)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [attr, data, n] of [
    ['position', vertices, 3],
    ['color', pigment, 3],
    ['flex', bend, 1],
    ['normal', normals, 3],
  ])
    geo.setAttribute(attr, new T.Float32BufferAttribute(data, n))
  geo.setIndex(indices)
  const press = { value: new Float32Array(1).fill(1) }
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.phase = clock
    shader.uniforms.lift = lift
    shader.uniforms.press = press
    shader.vertexShader =
      `uniform float lift; uniform float phase; uniform float press[${press.value.length}];
      attribute float flex; attribute vec3 tread;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      float gust=pow(.5+.5*cos(phase-3.65-position.x*.31-position.z*.21),6.);
      float ripple=sin(position.x*2.+position.z-phase*5.)*.23+sin(position.z*4.-phase*3.)*.16;
      float lean=.3+gust*.99+ripple;
      transformed.x+=flex*lean*.8;
      transformed.y-=flex*lean*lean*.17;
      vec2 away=tread.xy/127.*press[int(tread.z)];
      transformed.xz+=away*flex*.7;
      transformed.y-=flex*(1.-sqrt(1.-.49*dot(away,away)));
      vColor.rgb*=.87+.41*gust+ripple*.28;
      vec2 under=position.xz*vec2(1.,.81);
      vColor.rgb*=1.-(.79-.48*lift)*exp(-1.3*dot(under,under));
    `,
      )
  }
  const blades = new T.Mesh(geo, mat)
  blades.receiveShadow = true
  scene.add(blades)
  // Grass leans away from each sheep that stands on it and springs back while the sheep is in the air.
  return function tread(spots) {
    const data = new Int8Array(roots.length * 3)
    const near = spots.slice(0, 127)
    let last, push
    roots.forEach((at, v) => {
      if (at !== last) {
        last = at
        push = [0, 0, 0]
        let best = 1
        near.forEach(([x, z, size], i) => {
          // Pressed among the legs (0.6 of the model's size), upright again one size further out.
          const dx = at[0] - x,
            dz = at[1] - z,
            reach = Math.hypot(dx, dz),
            far = max(0, reach / size - 0.6)
          if (far >= best) return
          best = far
          const lean = (127 * (1 - far * far * (3 - 2 * far))) / max(reach, 1e-4)
          push = [dx * lean, dz * lean, i]
        })
      }
      data.set(push, v * 3)
    })
    roots.length = 0
    geo.setAttribute('tread', new T.Int8BufferAttribute(data, 3))
    press.value = new Float32Array(max(1, near.length)).fill(1)
    return press.value
  }
}
