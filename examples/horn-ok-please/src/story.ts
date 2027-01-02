import { addBand } from './music/groove'
import { feedback, renderSong } from './music/mix'
import { wav } from './music/wav'
import type { Section } from './music/tempo'
import { Matrix4, Mesh, type Object3D, type PerspectiveCamera, Vector3 } from 'three'
import type { Phase } from './hud'

import type { Pack } from './music/songpack'
import { route } from './rules'

type Rect = { id: string; x: number; y: number; width: number; height: number }

// Project the actual posed vertices, including the cloth, before the next
// rider can reuse a batch template. Only inspection pays for this walk.
export function projection(camera: PerspectiveCamera, batchWorld: Matrix4) {
  const targets: Rect[] = []
  const point = new Vector3()
  function measure(object: Object3D, id = 'rider') {
    let x = Infinity,
      y = Infinity,
      right = -Infinity,
      bottom = -Infinity
    object.updateWorldMatrix(true, true)
    const model = new Matrix4()
    object.traverseVisible((part) => {
      if (!(part instanceof Mesh)) return
      if (object.parent) model.copy(part.matrixWorld)
      else model.multiplyMatrices(batchWorld, part.matrixWorld)
      const positions = part.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(model).project(camera)
        const px = ((point.x + 1) * innerWidth) / 2,
          py = ((1 - point.y) * innerHeight) / 2
        x = Math.min(x, px)
        y = Math.min(y, py)
        right = Math.max(right, px)
        bottom = Math.max(bottom, py)
      }
    })
    if (Number.isFinite(x))
      targets.push({ id: id + '-' + targets.length, x, y, width: right - x, height: bottom - y })
  }
  return { targets, measure }
}

export function story(
  pack: Pack,
  paint: (run: ReturnType<typeof route>, phase: Phase, ms: number, inspect: boolean) => Rect[],
  canvas: HTMLCanvasElement,
) {
  const durationMs = pack.song.durationMs
  const beats = { start: 0, opening: 1500, hit: 2600, horn: 5450, miss: 6000, full: 22000, result: 16000 }
  function frame(ms: number, name?: string) {
    const replay = route(pack.song)
    if (name !== 'result') {
      for (let i = 0; replay.noteAt(i).ms <= ms; i++) {
        const n = replay.noteAt(i)
        if (name !== 'miss' || i !== 4) replay.down(n.lane, n.ms)
      }
    }
    replay.advance(ms)
    return paint(replay, name === 'result' || name === 'start' ? name : 'playing', ms, !!name)
  }
  return {
    beats: Object.keys(beats),
    takes: [{ id: 'route', durationMs }],
    inspect(name: keyof typeof beats) {
      if (!Object.hasOwn(beats, name)) throw Error('Unknown beat')
      const targets = frame(beats[name], name)
      const masks = Array.from(
        document.querySelectorAll('#score,#pads,#ticket,#receipt,#call,#take'),
      ).flatMap((n) => {
        const { x, y, width, height } = n.getBoundingClientRect()
        return width && height ? [{ id: n.id, x, y, width, height, kind: 'ui' }] : []
      })
      return { targets, masks }
    },
    frame,
    render(id: string, ms: number) {
      if (id !== 'route') throw Error('Unknown take')
      frame(ms)
      return canvas.toDataURL('image/png')
    },
    soundtrack(id: string) {
      if (id !== 'route') throw Error('Unknown take')
      const hits: import('./music/songpack').Stroke[] = []
      const replay = route(pack.song, (e) => hits.push(feedback(e, durationMs, true)))
      const tempo = replay.tempo!
      const lead = pack.song.leadNotes ?? 0
      const sections: Section[] = []
      for (let i = 0; tempo.section(i).frame < durationMs * 48; i++) {
        sections.push(tempo.section(i))
        if (i >= lead) {
          const note = replay.noteAt(i - lead)
          replay.down(note.lane, note.ms)
        }
      }
      const out = renderSong(pack, { hits })
      addBand(out, sections, tempo.count)
      const bytes = wav(out)
      let binary = ''
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return 'data:audio/wav;base64,' + btoa(binary)
    },
  }
}
