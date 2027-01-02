// Metres, Y up, front +Z.
export function design() {
  const parts = []
  let parent = 'Coach'
  const add = (kind, p, d, c, r = 0, rot = [0, 0, 0]) => parts.push({ parent, kind, p, d, c, r, rot })
  const box = (x, y, z, w, h, l, c, r = 0.02, rot) =>
    add('box', [x, y, z], [w, h, l], c, Math.min(r, 0.485 * Math.min(w, h, l)), rot)
  const egg = (x, y, z, w, h, l, c, rot) => add('egg', [x, y, z], [w, h, l], c, 0, rot)
  const tube = (a, b, r, c, r2 = r) => parts.push({ parent, kind: 'rod', a, b, r, r2, c })
  const sign = (x, y, z, w, h, c, turn = 0) => add('sign', [x, y, z], [w, h, 0], c, 0, [0, turn, 0])
  const teal = '479693',
    light = '83c1b8',
    dark = '216466',
    gold = 'ffc44a',
    yellow = 'f7dd51',
    red = 'cb4e36',
    wine = '873936',
    black = '25212a',
    ink = '172832',
    glass = '264454',
    cream = 'fff0ca',
    steel = 'b6bbb0',
    rust = '92442d',
    blue = '24729b',
    white = 'fff6e4'
  const { sin, cos, PI } = Math
  const front = (x, y, z, r, l, c) => tube([x, y, z - l / 2], [x, y, z + l / 2], r, c)
  const pin = (x, y, z, r, c) => egg(x, y, z, r * 2, r * 2, r, c)
  const flower = (x, y, z, s, c) => {
    for (let i = 0; i < 6; i++) {
      let t = (i * PI) / 3
      egg(x + s * 0.62 * sin(t), y + s * 0.62 * cos(t), z, s * 0.46, s * 0.84, s * 0.25, c, [0, 0, -t])
    }
    pin(x, y, z + 0.012, s * 0.32, gold)
  }
  // Chassis, wheel wells and rotating axles
  parent = 'Frame'
  box(0, 0.695, 0, 2.5, 0.32, 6.47, black, 0.09)
  for (const z of [-2.04, 2.04]) {
    tube([-1.5, 0.52, z], [1.5, 0.52, z], 0.12, black)
    for (const s of [-1, 1]) {
      parent = (z > 0 ? 'Front' : 'Rear') + (s > 0 ? 'Right' : 'Left')
      const axle = (x, r, l, c) => tube([s * (x - l / 2), 0.52, z], [s * (x + l / 2), 0.52, z], r, c)
      axle(1.412, 0.51, 0.374, black)
      axle(1.58, 0.466, 0.098, '393039')
      for (let i = 0; i < 32; i++) {
        const a = (i * PI) / 16
        box(s * 1.42, 0.49 * cos(a) + 0.52, z + 0.49 * sin(a), 0.33, 0.059, 0.065, '322c32', 0.012, [a, 0, 0])
      }
      axle(1.625, 0.327, 0.06, steel)
      axle(1.66, 0.288, 0.034, dark)
      axle(1.684, 0.245, 0.025, teal)
      axle(1.72, 0.127, 0.08, wine)
      axle(1.763, 0.086, 0.034, gold)
      for (let i = 0; i < 8; i++)
        egg(
          s * 1.71,
          0.52 + 0.185 * sin((i * PI) / 4),
          z + 0.185 * cos((i * PI) / 4),
          0.055,
          0.056,
          0.056,
          cream,
        )
    }
    parent = 'Frame'
  }
  // Coachwork. Keep the wheel cutouts open below the skirt.
  parent = 'Coach'
  box(0, 1.64, 0, 3.12, 1.2, 6.7, teal, 0.14)
  box(0, 2.841, 0, 3.035, 1.48, 6.57, dark, 0.16)
  box(0, 3.68, 0, 3.19, 0.495, 6.84, cream, 0.225)
  box(0, 3.903, 0, 2.91, 0.14, 6.36, 'ebd9af', 0.068)
  box(0, 3.5, 0, 3.18, 0.092, 6.76, red, 0.045)
  box(0, 3.439, 0, 3.143, 0.051, 6.71, gold, 0.02)
  for (const s of [-1, 1]) {
    for (const [z, len] of [
      [0, 2.86],
      [3, 0.68],
      [-3, 0.68],
    ]) {
      box(0, 0.903, z, 3.1, 0.424, len, teal, 0.052)
      box(0, 0.731, z, 3.125, 0.09, len, dark)
    }
    for (const z of [-2.04, 2.04]) {
      for (let i = 0; i < 16; i++) {
        const a = ((i + 0.5) * PI) / 16
        box(s * 1.566, 0.536 + 0.588 * sin(a), z + 0.588 * cos(a), 0.106, 0.069, 0.129, cream, 0.016, [
          PI / 2 - a,
          0,
          0,
        ])
      }
      box(s * 1.431, 0.603, z - 0.597, 0.31, 0.54, 0.052, black)
    }
    for (const [y, h, c] of [
      [2.185, 0.086, light],
      [2.087, 0.05, dark],
      [1.85, 0.095, cream],
      [1.755, 0.033, wine],
      [1.69, 0.06, gold],
      [1.595, 0.036, cream],
      [1.233, 0.05, dark],
    ]) {
      box(s * 1.557, y, 0, 0.046, h, 6.46, c)
    }
    for (let i = 0; i < 8; i++) {
      const z = -2.802 + i * 0.795
      box(s * 1.514, 2.824, z, 0.078, 1.19, 0.751, black, 0.038)
      box(s * 1.554, 2.819, z, 0.042, 1.072, 0.675, glass)
      box(s * 1.579, 3.203, z, 0.02, 0.198, 0.652, '3d6070')
      box(s * 1.595, 3.035, z, 0.047, 0.041, 0.73, steel)
      box(s * 1.586, 2.84, z - 0.355, 0.06, 1.21, 0.054, cream)
      box(s * 1.591, 2.353, z, 0.04, 0.052, 0.69, light)
      for (const a of [-0.21, 0.21])
        box(s * 1.581, 2718 / 1000, z + a, 0.015, 0.65, 0.028, '436576', 0.008, [0.35, 0, 0])
      for (const y of [1.27, 2.002]) egg(s * 1.573, y, z, 0.024, 0.036, 0.036, cream)
    }
    for (const y of [2.472, 2.68])
      box(s * 1.608, y, s === -1 ? -0.38 : 0, 0.042, 0.041, s === -1 ? 5.67 : 6.29, black)
    for (const z of [-1.24, -0.44, 0.44, 1.24]) box(s * 1.563, 1.12, z, 0.017, 0.705, 0.019, dark)
    box(s * 1.588, 1.483, 0, 0.062, 0.417, 2.322, cream, 0.03)
    sign(s * 1.622, 1.483, 0, 2.29, 0.38, 'side', (s * PI) / 2)
    // Mirrors on stalks
    tube([s * 1.476, 3.24, 3.227], [s * 1.747, 3.25, 3.297], 0.026, black)
    tube([s * 1.747, 3.25, 3.297], [s * 1.764, 2.928, 3.346], 0.023, black)
    box(s * 1.757, 2.907, 3.34, 0.196, 0.324, 0.102, black, 0.049, [0, s * 0.18, 0])
    box(s * 1.754, 2.906, 3.285, 0.155, 0.287, 0.024, steel)
  }
  // Folding door, glazed top panels and grab rail
  for (const z of [2.598, 2.951]) {
    box(-1.607, 2.084, z, 0.062, 2.614, 0.339, ink)
    box(-1.642, 1.543, z, 0.035, 1.438, 0.281, light)
    box(-1.643, 2.817, z, 0.03, 1.017, 0.277, glass)
    for (const y of [0.96, 1.046, 1.13, 1.214]) box(-1.668, y, z, 0.022, 0.028, 0.215, dark)
    for (const y of [1.675, 1.745, 1.815]) box(-1.663, y, z, 0.02, 0.052, 0.29, y === 1.745 ? red : cream)
  }
  box(-1.669, 0.764, 2.772, 0.235, 0.072, 0.75, black)
  box(-1.68, 0.781, 2.772, 0.24, 0.038, 0.76, gold)
  tube([-1.695, 1.945, 2.683], [-1.695, 2.278, 2.683], 0.025, cream)
  for (const y of [1.945, 2.278]) tube([-1.628, y, 2.683], [-1.695, y, 2.683], 0.023, gold)
  // Driver's split pane, sign painting and wipers
  box(0, 2.844, 3.287, 3.008, 1.302, 0.215, ink, 0.107)
  for (const s of [-1, 1]) {
    box(s * 0.718, 2.845, 3.385, 1.366, 1.158, 0.074, glass, 0.037)
    sign(s * 0.718, 2.845, 3.424, 1.355, 1.145, s < 0 ? 'paneL' : 'paneR')
    box(s * 1.441, 2.84, 3.382, 0.038, 1.079, 0.048, steel)
    tube([s * 0.56, 2.304, 3.472], [s * 0.967, 2.492, 3.472], 0.015, black)
    tube([s * 0.666, 2.438, 3.479], [s * 1.251, 2.555, 3.479], 0.021, black)
    front(s * 0.56, 2.313, 3.475, 0.037, 0.027, steel)
  }
  box(0, 2.854, 3.44, 0.066, 1.182, 0.047, steel)
  box(0, 3.704, 3.414, 1.272, 0.308, 0.101, ink, 0.05)
  box(0, 3.704, 3.466, 1.197, 0.242, 0.029, gold)
  sign(0, 3.704, 3.483, 1.168, 0.229, 'route')
  for (const s of [-1, 1]) {
    flower(s * 0.835, 3.701, 3.423, 0.102, red)
    for (let j = 0; j < 3; j++)
      front(s * (1.067 + 0.111 * j), 3.704, 3.397, 0.042, 0.069, j === 1 ? red : gold)
  }
  // Marigold garland and tassels
  for (let i = 0; i <= 28; i++) {
    const x = (i - 14) * 0.031
    const y = 3.116 - 0.34 * (1 - (x / (14 * 0.031)) ** 2)
    egg(x, y, 3.491, 0.071, 0.074, 0.072, i % 7 < 2 ? red : i % 3 ? 'ff9926' : yellow)
  }
  tube([0, 2.78, 3.5], [0, 2.644, 3.5], 0.017, cream)
  tube([0, 2.583, 3.5], [0, 2.677, 3.5], 0.05, red, 0.021)
  box(0, 2.109, 3.341, 3.053, 0.183, 0.135, light, 0.065)
  sign(0, 2.104, 3.412, 2.127, 0.174, 'blessing')
  for (const s of [-1, 1]) {
    box(s * 1.351, 1.925, 3.349, 0.247, 0.156, 0.092, ink, 0.043)
    box(s * 1.351, 1.925, 3.402, 0.203, 0.108, 0.06, 'f18422', 0.026)
    for (let k = -1; k <= 1; k++) box(s * 1.351 + k * 0.047, 1.926, 3.435, 0.011, 0.09, 0.008, gold)
  }
  box(0, 1.907, 3.356, 1.21, 0.212, 0.084, light)
  sign(0, 1.907, 3.402, 1.06, 0.205, 'brand')
  box(0, 1.792, 3.405, 1.11, 0.033, 0.036, ink)
  box(0, 1.455, 3.35, 2.926, 0.648, 0.108, yellow, 0.05)
  box(0, 1.652, 3.416, 2.829, 0.221, 0.045, '39232a')
  box(0, 1.366, 3.416, 1.866, 0.306, 0.041, ink)
  for (let i = 0; i < 4; i++) box(0, 1.57 + i * 0.054, 3.452, 2.766, 0.022, 0.039, i === 3 ? rust : 'ae6246')
  for (let i = 0; i < 5; i++) box(0, 1.248 + i * 0.058, 3.456, 1.843, 0.027, 0.044, i === 0 ? cream : yellow)
  for (const s of [-1, 1]) {
    for (const a of [0.23, 0.56, 0.839]) box(s * a, 1.472, 3.443, 0.028, 0.503, 0.024, 'bc8f44')
    box(s * 1.176, 1.333, 3.428, 0.44, 0.356, 0.126, black, 0.062)
    box(s * 1.176, 1.333, 3.497, 0.363, 0.269, 0.055, steel)
    box(s * 1.176, 1.333, 3.536, 0.293, 0.195, 0.044, 'ffe8a8')
    for (const k of [-2, -1, 0, 1, 2]) box(s * 1.176 + k * 0.05, 1.333, 3.563, 0.016, 0.166, 0.009, white)
  }
  front(0, 1.49, 3.501, 0.19, 0.054, ink)
  front(0, 1.49, 3.536, 0.166, 0.03, gold)
  front(0, 1.49, 3.554, 0.145, 0.016, dark)
  for (let s of [-1, 1]) tube([s * 0.118, 1.548, 3.573], [s * 0.023, 1.521, 3.573], 0.021, cream)
  box(0, 1.464, 3.576, 0.043, 0.171, 0.026, cream)
  box(0, 1.119, 3.38, 2.95, 0.069, 0.08, light)
  box(0, 0.887, 3.378, 3.26, 0.37, 0.262, black, 0.061)
  box(0, 0.748, 3.51, 3.014, 0.054, 0.058, blue)
  sign(0, 0.922, 3.514, 2.85, 0.25, 'bumper')
  box(0, 0.909, 3.553, 0.646, 0.413, 0.082, blue)
  box(0, 0.909, 3.601, 0.587, 0.358, 0.021, gold)
  sign(0, 0.909, 3.616, 0.564, 0.335, 'plate')
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++)
      front(s * (1.287 + k * 0.104), 0.946, 3.53, 0.041, 0.044, [red, cream, gold][k])
    for (const y of [0.81, 1.015]) pin(s * 1.552, y, 3.521, 0.025, steel)
  }
  // Rear windows, ladder and tail lamps
  box(0, 2.85, -3.286, 2.86, 1.206, 0.14, ink, 0.068)
  for (const s of [-1, 1]) {
    box(s * 0.685, 2.855, -3.36, 1.255, 1.048, 0.046, glass)
    for (const y of [2.52, 2.79, 3.06]) box(s * 0.685, y, -3.398, 1.3, 0.042, 0.045, black)
    for (let i = 0; i < 3; i++)
      box(s * 1.305, 1.26 + i * 0.153, -3.378, 0.265, 0.133, 0.093, [red, cream, gold][i])
  }
  box(0, 1.705, -3.355, 1.86, 0.539, 0.081, cream)
  sign(0, 1.705, -3.399, 1.79, 0.49, 'rear', PI)
  box(0, 0.883, -3.361, 3.211, 0.267, 0.214, black)
  box(0, 1.207, -3.361, 0.59, 0.285, 0.054, gold)
  sign(0, 1.207, -3.392, 0.55, 0.258, 'plate', PI)
  for (const x of [0.777, 1.184]) tube([x, 1.041, -3.532], [x, 4.139, -3.532], 0.031, steel)
  for (let j = 0; j < 11; j++) box(0.98, 1.125 + j * 0.286, -3.53, 0.443, 0.045, 0.041, steel)
  for (const x of [0.777, 1.184])
    for (const y of [1.13, 3.714]) tube([x, y, -3.54], [x, y, -3.312], 0.026, steel)
  // Roof rails and tied luggage
  for (const s of [-1, 1]) {
    for (const y of [4.023, 4.211]) tube([s * 1.359, y, -3.229], [s * 1.359, y, 2.09], 0.029, dark)
    for (let j = 0; j < 7; j++)
      tube([s * 1.359, 3.89, -3.2 + j * 0.877], [s * 1.359, 4.221, -3.2 + j * 0.877], 0.027, dark)
  }
  for (const y of [4.025, 4.21]) box(0, y, -3.211, 2.74, 0.051, 0.048, dark)
  for (let i = 0; i < 5; i++) {
    const x = i % 2 ? 0.659 : -0.567,
      z = -2.49 + Math.floor(i / 2) * 1.305,
      h = [0.62, 0.455, 0.482, 0.67, 0.42][i]
    box(x, 3.947 + h / 2, z, 1.111, h, 1.04, [rust, blue, 'a48854', wine, '8eab7b'][i], 0.119)
    for (const dx of [-0.314, 0.314]) box(x + dx, 3.949 + h / 2, z, 0.063, h + 0.035, 1.07, '633d2b')
    box(x, 3.997 + h, z, 0.304, 0.085, 0.064, black)
    for (const dx of [-0.119, 0.119]) box(x + dx, 3.962 + h, z, 0.057, 0.08, 0.06, black)
    for (const dx of [-0.23, 0.23]) box(x + dx, 3.94 + h * 0.5, z + 0.522, 0.1, 0.116, 0.045, gold)
  }
  // Seated wooden travellers. Build limbs between named anatomical points.
  function rider(i, x, z, yaw, skin, shirt, pants, headwear, scarf) {
    parent = 'Traveller' + (i + 1)
    const start = parts.length
    const hair = '30202a',
      base = 3.961
    const p = (u, v, w) => [u, base + v, w]
    const orb = (u, v, w, a, b, d, c, rot) => egg(u, v + base, w, a, b, d, c, rot)
    const rod = (a, b, r, c, end) => tube(p(...a), p(...b), r, c, end)
    const lanky = [0.01, 0.07, 0, 0.032, 0.09, 0.035][i],
      h = 0.876 + lanky
    orb(0, 0.122, 0, 0.493, 0.292, 0.416, pants)
    rod([0, 0.137, 0], [0, 0.546 + lanky, 0.04], 0.241, shirt, 0.203)
    orb(0, 0.526 + lanky, 0.036, 0.57, 0.229, 0.373, shirt)
    rod([0, 0.532 + lanky, 0.04], [0, h, 0.065], 0.102, skin)
    orb(0, 0.632 + lanky, 0.051, 0.389, 0.13, 0.349, scarf, [0, 0, 0.12])
    orb(-0.101, 0.459 + lanky, 0.229, 0.115, 0.387, 0.053, scarf, [0, 0, -0.17])
    for (let k = 0; k < 3; k++) orb(-0.124, 0.316 + lanky + k * 0.023, 0.26, 0.097, 0.01, 0.012, cream)
    for (const a of [0.28, 0.371, 0.461, 0.551]) orb(0.017, a + lanky, 0.238, 0.025, 0.025, 0.023, gold)
    for (const s of [-1, 1]) {
      const knee = [s * 0.22, 0.268 + 0.079 * (s > 0), 0.421],
        ankle = [s * 0.212, i === 0 ? -0.347 : 0.079, 0.647]
      rod([s * 0.134, 0.115, 0], knee, 0.124, pants, 0.113)
      orb(...knee, 0.222, 0.222, 0.222, pants)
      rod(knee, ankle, 0.108, pants, 0.078)
      orb(ankle[0], ankle[1] - 0.004, ankle[2] + 0.047, 0.182, 0.132, 0.271, black)
      orb(ankle[0], ankle[1] - 0.044, ankle[2] + 0.049, 0.185, 0.066, 0.273, '634130')
      const shoulder = [s * 0.214, 0.54 + lanky, 0.055],
        elbow = [s * 0.296, 0.328, 0.252],
        wrist = [s * 0.175, knee[1] + 0.116, 0.436]
      rod(shoulder, elbow, 0.095, shirt, 0.087)
      orb(...elbow, 0.17, 0.17, 0.17, shirt)
      rod(elbow, wrist, 0.088, shirt, 0.067)
      orb(...wrist, 0.152, 0.115, 0.18, skin)
      orb(wrist[0] - s * 0.066, wrist[1] + 0.016, wrist[2] + 0.021, 0.061, 0.083, 0.098, skin)
    }
    const startHead = parts.length
    orb(0, h, 0.062, 0.45, 0.503, 0.425, skin)
    orb(0, h + 0.071, -0.005, 0.481, 0.456, 0.384, hair)
    for (const s of [-1, 1]) {
      orb(s * 0.211, h - 0.017, 0.057, 0.095, 0.139, 0.081, skin)
      orb(s * 0.085, h + 0.006, 0.261, 0.044, 0.061, 0.025, black)
      orb(s * 0.081, h + 0.017, 0.274, 0.012, 0.013, 0.008, cream)
      orb(s * 0.091, h + 0.069, 0.255, 0.108, 0.027, 0.026, hair, [0, 0, s * 0.15])
      orb(s * 0.134, h - 0.056, 0.227, 0.078, 0.041, 0.029, 'ad5842')
    }
    orb(0, h - 0.034, 0.273, 0.082, 0.116, 0.083, skin)
    orb(0, h - 0.11, 0.249, 0.084, 0.021, 0.024, '672e2a')
    if (i % 3 !== 2)
      for (const s of [-1, 1]) orb(s * 0.051, h - 0.084, 0.27, 0.134, 0.053, 0.05, hair, [0, 0, -s * 0.24])
    if (headwear) {
      orb(0, h + 0.187, 0.035, 0.513, 0.266, 0.491, headwear)
      for (let k = 0; k < 3; k++)
        orb(0, h + 0.137 + 0.045 * k, 0.079, 0.515 - k * 0.024, 0.108, 0.465 - k * 0.018, headwear, [
          0,
          0,
          k === 1 ? -0.26 : 0.22,
        ])
      orb(0.18, h + 0.192, 0.218, 0.131, 0.125, 0.116, headwear)
    } else {
      for (let k = -2; k <= 2; k++)
        orb(0.081 * k, h + 0.196 - 0.015 * k * k, 0.125, 0.181, 0.157 + 0.017 * sin(k), 0.233, hair, [
          0,
          0,
          0.17 * k,
        ])
    }
    const tilt = [-0.17, 0.1, -0.135, 0.16, -0.08, 0.12][i]
    function transform(v, head) {
      let [a, b, d] = v
      if (head) {
        const dy = b - base - h
        b = base + h + dy * cos(tilt) + a * sin(tilt)
        a = a * cos(tilt) - dy * sin(tilt)
      }
      return [x + a * cos(yaw) + d * sin(yaw), b, z + d * cos(yaw) - a * sin(yaw)]
    }
    for (let k = start; k < parts.length; k++) {
      const m = parts[k]
      if (m.p) {
        m.p = transform(m.p, k >= startHead)
        m.rot[1] = yaw
        if (k >= startHead) m.rot[2] += tilt
      } else {
        m.a = transform(m.a, false)
        m.b = transform(m.b, false)
      }
    }
  }
  rider(0, -1.052, 2.564, -1.44, '985139', 'f6d271', '384557', cream, red)
  rider(1, -0.451, 2.38, -0.17, '79412c', '384452', '643531', null, 'e3883a')
  rider(2, 0.22, 2.304, 0.11, 'ba7045', 'db6750', '213d51', 'f2aa65', cream)
  rider(3, 0.91, 2.115, 0.37, '985839', cream, '4a5864', null, '328883')
  rider(4, -0.827, 1.38, -0.51, 'af7047', '36768e', '503c42', 'c54d41', gold)
  rider(5, 0.482, 1.15, 0.52, '8c4c2c', 'f0bf58', '254759', null, red)
  return parts
}
