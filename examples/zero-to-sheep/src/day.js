import * as T from 'three'
const { smoothstep, lerp } = T.MathUtils
// Time, sky from zenith to horizon, key, fill, field tint and key position.
const keys = [
  [30000, ['#fff6e0', '#fff6e0', '#fff6e0'], 0xffebcc, 2.7, 0xfff8e9, 1.5, 0xffffff, [-5, 8, 5]],
  [31500, ['#5598a0', '#ffdfa0', '#ffd69e'], 0xffe0ac, 2.3, 0xfff5ec, 1.73, 0xfff1df, [-9, 3, 4]],
  [36500, ['#317faf', '#ace2db', '#ffefbb'], 0xfff4d8, 2.65, 0xd7efff, 1.95, 0xfff6df, [0, 10, 2]],
  [40000, ['#963955', '#ff934d', '#ffd980'], 0xff9e50, 3.1, 0xffd4cc, 1.47, 0xffb096, [9, 2.6, 3]],
  [43000, ['#10203b', '#30558a', '#90bcbc'], 0x96daff, 2.44, 0x9aa6ff, 1.32, 0x809be0, [-7, 6, 4]],
]
function blend(a, b, p) {
  return new T.Color(a).lerp(new T.Color(b), p)
}
function disc(ctx, x, y, moon) {
  const halo = moon ? '#89dbff' : '#ffb738'
  const r = moon ? 74 : 86
  ctx.save()
  ctx.translate(x, y)
  for (const [radius, color, alpha] of [
    [r * 1.52, halo, 0.22],
    [r * 1.19, halo, 0.56],
    [r, moon ? '#e7faff' : '#fff5c3', 1],
  ]) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.restore()
}
export function day(scene, renderer, ctx) {
  let seed = 194
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const stars = Array.from({ length: 300 }, () => [rand() * 1080, rand() * 1000, 1 + rand() * 2.6])
  scene.fog = new T.FogExp2(0xfff6e0, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const fill = new T.HemisphereLight(0xfff8e9, 0xc1ae99, 1.5)
  const key = new T.DirectionalLight(0xffebcc, 2.7)
  key.position.set(-5, 8, 5)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.1, far: 25 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.006
  key.shadow.bias = -0.00015
  const paper = new T.Mesh(
    new T.PlaneGeometry(30, 30),
    new T.ShadowMaterial({ color: 0x643c24, opacity: 0.32 }),
  )
  paper.rotation.x = -Math.PI / 2
  paper.receiveShadow = true
  scene.add(fill, key, paper)
  return {
    sample(ms, horizon) {
      paper.material.opacity = 0.32 * (1 - T.MathUtils.smoothstep(ms, 24000, 24400))
      paper.visible = ms < 24400
      const i = Math.max(1, keys.findLastIndex((k) => ms >= k[0]) + 1)
      const end = Math.min(i, keys.length - 1)
      const a = keys[end - 1],
        b = keys[end]
      const motion = smoothstep(ms, a[0], b[0])
      // Hold the noon palette through the jump while the light keeps moving.
      const p = a[0] === 36500 ? smoothstep(ms, 38300, b[0]) : motion
      key.color.copy(blend(a[2], b[2], p))
      key.intensity = lerp(a[3], b[3], p)
      key.position.fromArray(a[7]).lerp(new T.Vector3(...b[7]), motion)
      key.shadow.radius = 1.5 + 4 * smoothstep(ms, 40000, 43000)
      fill.color.copy(blend(a[4], b[4], p))
      fill.intensity = lerp(a[5], b[5], p)
      scene.fog.color.copy(blend(a[1][2], b[1][2], p))
      scene.fog.density = 0.016 * smoothstep(ms, 30000, 31500)
      const sky = ctx.createLinearGradient(0, 0, 0, horizon)
      for (const [j, stop] of [0, 0.69, 1].entries()) {
        const progress = end === 1 ? smoothstep(ms, 30000 + 400 * (1 - stop), 31500) : p
        sky.addColorStop(stop, blend(a[1][j], b[1][j], progress).getStyle())
      }
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 1080, 1920)
      if (ms >= 30000 && ms < 40300) {
        const noon = smoothstep(ms, 31500, 36500)
        const dusk = smoothstep(ms, 36500, 40300)
        const up = smoothstep(ms, 30000, 31500)
        const hidden = horizon + 180
        const morning = lerp(hidden, horizon - 240, up)
        const y = lerp(lerp(morning, 590, noon), hidden, dusk ** 2)
        disc(ctx, 192 + 348 * noon + 350 * dusk, y, false)
      }
      if (ms > 40300) {
        ctx.save()
        ctx.fillStyle = '#ffe8c5'
        ctx.globalAlpha = smoothstep(ms, 40300, 43000)
        ctx.beginPath()
        for (const [x, y, r] of stars) {
          ctx.moveTo(x + r, y)
          ctx.arc(x, y, r, 0, 2 * Math.PI)
        }
        ctx.fill()
        ctx.restore()
        const up = smoothstep(ms, 40300, 43000)
        disc(ctx, 155 + 125 * up, lerp(horizon + 180, 575, up), true)
      }
      return blend(a[6], b[6], p)
    },
  }
}
