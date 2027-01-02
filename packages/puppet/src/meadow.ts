import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  RingGeometry,
  Vector3,
} from 'three'
import { disposePuppet } from './dispose.js'

export type MeadowOptions = {
  /** Metres from the centre to the rim. */
  radius?: number
  tufts?: number
  /** Typical blade height in metres. */
  height?: number
  seed?: number
  /** Ground height at a local point. Flat by default. */
  ground?: (x: number, z: number) => number
  /** One gust crosses the field per loop. */
  loopMs?: number
  /** How many feet the grass can lean away from, up to 8. */
  spots?: number
}

const greens = [0x72b32b, 0xa0c837, 0x6fbc36, 0x419439, 0x459831, 0x97c736, 0xbddc48]
function soil(x: number, z: number) {
  return 0.97 + 0.23 * Math.sin(1.3 * x + 0.43 * z) + 0.15 * Math.cos(2.6 * z - 1.3 * x)
}

/** Place the group origin at the actor's feet. The wind blows toward local positive X. */
export function meadow(parent: Object3D, options: MeadowOptions = {}) {
  const { radius = 4, tufts = 9000, height = 0.2, seed = 9717, ground = () => 0, loopMs = 8000 } = options
  const count = Math.max(1, Math.min(8, Math.floor(options.spots ?? 4)))
  // Blade proportions are authored at a height of 0.26.
  const k = height / 0.26
  let state = seed >>> 0
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const group = new Group()

  const turf = new RingGeometry(0, radius, 64, 16)
  turf.rotateX(-Math.PI / 2)
  const earth = new Color()
  const land: number[] = []
  for (let i = 0; i < turf.attributes.position.count; i++) {
    const x = turf.attributes.position.getX(i)
    const z = turf.attributes.position.getZ(i)
    turf.attributes.position.setY(i, ground(x, z))
    earth.setRGB(0.078, 0.315, 0.042).multiplyScalar(soil(x, z) + 0.12 * rand())
    land.push(earth.r, earth.g, earth.b)
  }
  turf.setAttribute('color', new Float32BufferAttribute(land, 3))
  turf.computeVertexNormals()
  const floor = new Mesh(turf, new MeshLambertMaterial({ vertexColors: true }))
  floor.receiveShadow = true

  const position: number[] = []
  const color: number[] = []
  const flex: number[] = []
  const normal: number[] = []
  const index: number[] = []
  let up = new Vector3(0, 1, 0)
  function point(x: number, y: number, z: number, c: Color, bend: number) {
    position.push(x, y, z)
    color.push(c.r, c.g, c.b)
    flex.push(bend)
    // Every blade is lit like the ground under its tuft, so the field shades as one surface.
    normal.push(up.x, up.y, up.z)
  }
  const tip = new Color()
  function strip(x: number, y: number, z: number, h: number, w: number, dx: number, dz: number, c: Color) {
    const i = flex.length
    // Roots take the turf's pigment, so blades grow out of the ground instead of sitting on it.
    earth.setRGB(0.078, 0.315, 0.042).multiplyScalar(soil(x, z) + 0.06)
    for (const s of [-1, 1]) point(x + w * s, y, z, earth, 0)
    for (const s of [-1, 1]) point(x + dx * 0.28 + w * 0.65 * s, y + h * 0.62, z + dz * 0.35, c, h * 0.28)
    point(x + dx, y + h, z + dz, tip.copy(c).multiplyScalar(1.46), h)
    index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3, i + 2, i + 3, i + 4)
  }
  const palette = greens.map((hex) => new Color(hex))
  const stalk = new Color(greens[2])
  const heart = new Color(0xf69713)
  for (let i = 0; i < tufts; i++) {
    const far = Math.sqrt(rand())
    const turn = rand() * Math.PI * 2
    const x = Math.cos(turn) * far * radius
    const z = Math.sin(turn) * far * radius
    // Blades shrink into the turf toward the rim, so the patch ends without a wall.
    const edge = Math.min(1, Math.max(0, (far - 0.7) / 0.3))
    const rim = 1 - edge * edge * (3 - 2 * edge)
    const h =
      height * (0.54 + 0.92 * rand()) * (1 + 0.19 * Math.sin(2 * x + z) + 0.2 * Math.cos(1.4 * z - x)) * rim
    const c = palette[Math.floor(rand() * palette.length)] as Color
    const flower = rand() < 0.024
    if (rim < 0.04) continue
    const y = ground(x, z) - 0.025 * k
    const e = 0.05
    up = new Vector3(
      ground(x - e, z) - ground(x + e, z),
      2 * e,
      ground(x, z - e) - ground(x, z + e),
    ).normalize()
    for (let j = 0; j < 3; j++) {
      strip(
        x + (j - 1) * 0.052 * k,
        y,
        z,
        h * (0.66 + 0.44 * rand()),
        (0.014 + 0.019 * rand()) * k,
        (j - 1) * 0.33 * h,
        (rand() * 0.13 - 0.063) * k,
        c,
      )
    }
    if (!flower || rim < 0.6) continue
    const stem = h + (0.1 + rand() * 0.16) * k
    strip(x, y, z, stem, 0.012 * k, 0, 0, stalk)
    const bloom = new Color(rand() < 0.68 ? 0xfffae0 : 0xffb818)
    const size = (0.046 + 0.037 * rand()) * k
    // Six petals fan out from a warm centre.
    for (let p = 0; p < 6; p++) {
      const a = (p * Math.PI) / 3
      const first = flex.length
      point(x, y + stem, z, bloom, stem)
      for (let j = -1; j <= 1; j++) {
        const r = size * (j === 0 ? 1 : 0.78)
        const u = a + j * 0.4
        point(x + Math.cos(u) * r, y + stem + Math.sin(u) * r * 0.8, z - Math.sin(u) * r * 0.6, bloom, stem)
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
    const first = flex.length
    for (let p = 0; p < 6; p++) {
      const a = (p * Math.PI) / 3
      point(
        x + size * 0.39 * Math.cos(a),
        y + stem + size * 0.34 * Math.sin(a),
        z + 0.014 * k - size * 0.23 * Math.sin(a),
        heart,
        stem,
      )
      if (p >= 2) index.push(first, first + p - 1, first + p)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setAttribute('flex', new Float32BufferAttribute(flex, 1))
  // Both windings share the ground normal, so a blade looks the same from either side.
  geometry.setIndex([...index, ...index.map((_, i) => index[index.length - 1 - i])])

  const phase = { value: 0 }
  const spots = { value: new Float32Array(count * 4) }
  const grain = (6 / radius).toFixed(4)
  const material = new MeshLambertMaterial({ vertexColors: true })
  material.customProgramCacheKey = () => `meadow:${count}:${grain}`
  material.onBeforeCompile = (shader) => {
    shader.uniforms.phase = phase
    shader.uniforms.spots = spots
    shader.vertexShader =
      `uniform float phase; uniform vec4 spots[${count}]; attribute float flex;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      vec2 q=position.xz*${grain};
      float gust=pow(.5+.5*cos(phase-3.65-q.x*.31-q.y*.21),6.);
      float ripple=sin(q.x*2.+q.y-phase*5.)*.23+sin(q.y*4.-phase*3.)*.16;
      float lean=.3+gust*.99+ripple;
      transformed.x+=flex*lean*.8;
      transformed.y-=flex*lean*lean*.17;
      vec2 away=vec2(0.);
      for(int i=0;i<${count};i++){
        vec2 d=position.xz-spots[i].xy;
        float far=length(d);
        away+=d/max(far,1e-4)*(1.-smoothstep(.4,1.,far/max(spots[i].z,1e-4)))*spots[i].w;
      }
      away/=max(1.,length(away));
      transformed.xz+=away*flex*.7;
      transformed.y-=flex*(1.-sqrt(1.-.49*dot(away,away)));
      vColor.rgb*=(.87+.41*gust+ripple*.28)*(1.-.35*length(away));
    `,
      )
  }
  const blades = new Mesh(geometry, material)
  blades.receiveShadow = true
  group.add(floor, blades)
  parent.add(group)

  /** Seek the wind. The same time gives the same field, and it repeats every loop. */
  function sample(ms: number) {
    phase.value = ((((ms % loopMs) + loopMs) % loopMs) / loopMs) * Math.PI * 2
  }
  function dispose() {
    disposePuppet(group)
  }
  // Four numbers per spot, in local metres: x, z, reach and press. Grass is pressed within
  // 0.4 of the reach and upright again at the reach. Press runs from 0 (foot in the air) to 1.
  return { group, spots: spots.value, sample, dispose }
}
