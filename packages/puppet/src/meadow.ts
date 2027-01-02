import {
  BufferAttribute,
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

// Finish all terrain work before installing the playback callbacks.
function buildField({
  radius = 4,
  tufts = 9000,
  height = 0.2,
  seed = 9717,
  ground = () => 0,
}: MeadowOptions) {
  // Blade proportions are authored at a height of 0.26.
  const k = height / 0.26
  let state = seed >>> 0
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }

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

  // Count the seeded strips and flowers before allocating. Only the second
  // pass samples the host's terrain. Each strip has five vertices and three
  // triangles. A flower adds a strip, six four-point petals and a hexagon.
  const seedBeforeGrass = state
  let strips = 0
  let flowers = 0
  const palette = greens.map((hex) => new Color(hex))
  const stalk = new Color(greens[2])
  const heart = new Color(0xf69713)
  scatter(false)
  const vertices = strips * 5 + flowers * 30
  const indices = strips * 9 + flowers * 48
  const position = new Float32BufferAttribute(vertices * 3, 3)
  const color = new Float32BufferAttribute(vertices * 3, 3)
  const normal = new Float32BufferAttribute(vertices * 3, 3)
  const flex = new Float32BufferAttribute(vertices, 1)
  const Index = vertices > 65535 ? Uint32Array : Uint16Array
  const index = new Index(indices * 2)
  let vertex = 0
  let cursor = 0
  function triangle(a: number, b: number, c: number) {
    index[cursor++] = a
    index[cursor++] = b
    index[cursor++] = c
  }
  const up = new Vector3()
  function point(x: number, y: number, z: number, c: Color, bend: number) {
    position.setXYZ(vertex, x, y, z)
    color.setXYZ(vertex, c.r, c.g, c.b)
    flex.setX(vertex, bend)
    // Every blade is lit like the ground under its tuft, so the field shades as one surface.
    normal.setXYZ(vertex, up.x, up.y, up.z)
    vertex++
  }
  const tip = new Color()
  function strip(x: number, y: number, z: number, h: number, w: number, dx: number, dz: number, c: Color) {
    const i = vertex
    // Roots take the turf's pigment, so blades grow out of the ground instead of sitting on it.
    earth.setRGB(0.078, 0.315, 0.042).multiplyScalar(soil(x, z) + 0.06)
    for (const s of [-1, 1]) point(x + w * s, y, z, earth, 0)
    for (const s of [-1, 1]) point(x + dx * 0.28 + w * 0.65 * s, y + h * 0.62, z + dz * 0.35, c, h * 0.28)
    point(x + dx, y + h, z + dz, tip.copy(c).multiplyScalar(1.46), h)
    triangle(i, i + 1, i + 2)
    triangle(i + 2, i + 1, i + 3)
    triangle(i + 2, i + 3, i + 4)
  }
  function scatter(write: boolean) {
    state = seedBeforeGrass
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
      const y = write ? ground(x, z) - 0.025 * k : 0
      const e = 0.05
      if (write)
        up.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize()
      for (let j = 0; j < 3; j++) {
        const length = h * (0.66 + 0.44 * rand())
        const width = (0.014 + 0.019 * rand()) * k
        const lean = (rand() * 0.13 - 0.063) * k
        if (write) strip(x + (j - 1) * 0.052 * k, y, z, length, width, (j - 1) * 0.33 * h, lean, c)
        else strips++
      }
      if (!flower || rim < 0.6) continue
      const stem = h + (0.1 + rand() * 0.16) * k
      const pigment = rand() < 0.68 ? 0xfffae0 : 0xffb818
      const size = (0.046 + 0.037 * rand()) * k
      if (!write) {
        strips++
        flowers++
        continue
      }
      strip(x, y, z, stem, 0.012 * k, 0, 0, stalk)
      const bloom = new Color(pigment)
      // Six petals fan out from a warm centre.
      for (let p = 0; p < 6; p++) {
        const a = (p * Math.PI) / 3
        const first = vertex
        point(x, y + stem, z, bloom, stem)
        for (let j = -1; j <= 1; j++) {
          const r = size * (j === 0 ? 1 : 0.78)
          const u = a + j * 0.4
          point(x + Math.cos(u) * r, y + stem + Math.sin(u) * r * 0.8, z - Math.sin(u) * r * 0.6, bloom, stem)
        }
        triangle(first, first + 1, first + 2)
        triangle(first, first + 2, first + 3)
      }
      const first = vertex
      for (let p = 0; p < 6; p++) {
        const a = (p * Math.PI) / 3
        point(
          x + size * 0.39 * Math.cos(a),
          y + stem + size * 0.34 * Math.sin(a),
          z + 0.014 * k - size * 0.23 * Math.sin(a),
          heart,
          stem,
        )
        if (p >= 2) triangle(first, first + p - 1, first + p)
      }
    }
  }
  scatter(true)
  // Both windings share the ground normal, so a blade looks the same from either side.
  for (let i = 0; i < indices; i++) index[index.length - 1 - i] = index[i]
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  geometry.setAttribute('normal', normal)
  geometry.setAttribute('flex', flex)
  geometry.setIndex(new BufferAttribute(index, 1))
  return { floor, geometry, radius }
}

/** Place the group origin at the actor's feet. The wind blows toward local positive X. */
export function meadow(parent: Object3D, options: MeadowOptions = {}) {
  const { loopMs = 8000 } = options
  const count = Math.max(1, Math.min(8, Math.floor(options.spots ?? 4)))
  const group = new Group()
  const { floor, geometry, radius } = buildField(options)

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
