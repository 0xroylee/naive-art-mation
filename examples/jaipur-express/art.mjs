function type(c, str, x, y, w, h, col, font = 'Arial Black') {
  c.save()
  c.translate(x, y)
  c.font = '900 120px "' + font + '", sans-serif'
  const m = c.measureText(str)
  c.scale(w / m.width, h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent))
  c.fillStyle = col
  c.fillText(str, -m.width / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  c.restore()
}

// Local letterpress and wood-grain tiles. No photograph is mapped onto the model.
export function artwork() {
  const tiles = {}
  let seed = 4123
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  function canvas(id, w, h, bg) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    tiles[id] = el
    const c = el.getContext('2d')
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    return c
  }
  const ink = '#192936',
    red = '#932c24',
    cream = '#feefc2',
    dev = 'Devanagari Sangam MN'
  let c = canvas('grain', 512, 512, '#fff')
  let data = c.getImageData(0, 0, 512, 512)
  const strands = Array.from({ length: 512 }, rand)
  for (let i = 0; i < 512 * 512; i++) {
    const x = i % 512,
      y = i >> 9,
      u = (x * Math.PI) / 256,
      v = (y * Math.PI) / 256
    const a = u + 0.047 * Math.sin(v + 3 * Math.sin(u)) + 0.013 * Math.sin(4 * v + 6 * u)
    let f =
      224 +
      32 * rand() -
      36 * Math.max(0, Math.cos(27 * a + Math.sin(4 * u))) ** 7 +
      38 * (strands[Math.floor(512 + 81.49 * a) % 512] - 0.5) +
      5 * Math.sin(a * 49 + v)
    for (let j = 0; j < 3; j++) data.data[4 * i + j] = f
  }
  c.putImageData(data, 0, 0)
  for (let i = 0; i < 440; i++) {
    const x = rand() * 512,
      y = rand() * 512
    c.fillStyle = rand() > 0.56 ? 'rgba(86,52,36,.21)' : 'rgba(255,249,221,.32)'
    c.fillRect(x, y, 0.6 + rand() * 1.6, rand() * 13)
  }
  c = canvas('route', 768, 150, '#ffc449')
  type(c, 'दिल्ली    •    जयपुर', 384, 75, 694, 117, red, dev)
  c = canvas('brand', 640, 124, '#83c1b8')
  type(c, 'T A T A', 320, 62, 462, 102, ink)
  c = canvas('blessing', 1240, 108, '#83c1b8')
  type(c, 'शुभ     ❈     ॐ     ❈     लाभ', 620, 54, 991, 90, red, dev)
  c = canvas('plate', 456, 272, '#ffc44a')
  type(c, 'DL 1P', 228, 70, 357, 94, ink)
  type(c, 'A 1136', 228, 196, 389, 113, ink)
  c = canvas('bumper', 1710, 150, '#25212a')
  for (let s of [-1, 1])
    type(c, s < 0 ? 'बुरी नज़र वाले' : 'तेरा मुँह काला', 855 + s * 478, 78, 454, 101, cream, dev)
  c = canvas('side', 1280, 208, cream)
  type(c, '✦  RAJASTHAN EXPRESS  ✦', 640, 104, 1227, 127, red)
  c = canvas('rear', 1080, 286, cream)
  type(c, 'HORN   PLEASE', 540, 108, 1000, 139, red)
  type(c, '✦    KEEP   DISTANCE    ✦', 540, 231, 854, 63, ink)
  for (const [i, id] of ['paneL', 'paneR'].entries()) {
    c = canvas(id, 840, 708, '#243847')
    const g = c.createLinearGradient(0, 0, 0, 708)
    g.addColorStop(0, '#151e2b')
    g.addColorStop(0.7, '#36576a')
    g.addColorStop(1, '#1c313e')
    c.fillStyle = g
    c.fillRect(0, 0, 840, 708)
    c.save()
    c.translate(-840 * i, 0)
    for (let k = 0; k < 8; k++) {
      c.fillStyle = 'rgba(204,235,235,.08)'
      c.beginPath()
      c.moveTo(237 * k, 0)
      c.lineTo(237 * k + 97, 0)
      c.lineTo(237 * k - 206, 708)
      c.lineTo(237 * k - 303, 708)
      c.fill()
    }
    c.fillStyle = '#151e2b'
    c.fillRect(0, 0, 1680, 193)
    type(c, 'T O U R I S T', 840, 98, 1455, 138, '#ffd256')
    c.save()
    c.globalCompositeOperation = 'source-atop'
    for (const [top, height, color] of [
      [32, 42, '#f77440'],
      [121, 40, '#75b989'],
    ]) {
      const mask = document.createElement('canvas')
      mask.width = 1680
      mask.height = 190
      const lettering = mask.getContext('2d')
      type(lettering, 'T O U R I S T', 840, 98, 1455, 138, color)
      c.drawImage(mask, 0, top, 1680, height, 0, top, 1680, height)
    }
    c.restore()
    for (let k = 0; k < 41; k++) {
      c.beginPath()
      c.arc(40 * k + 40, 198, 10, 0, 7)
      c.fillStyle = k % 2 ? '#fd9864' : '#fcd680'
      c.fill()
    }
    c.restore()
  }
  for (const el of Object.values(tiles)) {
    c = el.getContext('2d')
    for (let j = 0; j < (el.width * el.height) / 65; j++) {
      c.fillStyle = rand() > 0.5 ? 'rgba(255,235,195,.14)' : 'rgba(40,26,30,.12)'
      c.fillRect(rand() * el.width, rand() * el.height, 1 + rand() * 3, 1 + rand() * 5)
    }
  }
  return tiles
}
