import assert from 'node:assert/strict'
import test from 'node:test'
import { findVisualFindings } from '../packages/cli/src/critique.ts'

const viewport = { width: 320, height: 568 }

test('critique reports clipping and only the visible part of a UI or thumb overlap', () => {
  const cup = { id: 'cup', x: -10, y: 540, width: 40, height: 40 }
  const hand = { id: 'hand', x: 400, y: 550, width: 20, height: 20 }
  const label = { id: 'label', kind: 'ui', x: 20, y: 560, width: 40, height: 20 }
  const thumb = { id: 'thumb', kind: 'thumb', x: 8, y: 566, width: 40, height: 20 }
  const outside = { id: 'offscreen', kind: 'ui', x: -10, y: 545, width: 10, height: 20 }
  assert.deepEqual(findVisualFindings({ targets: [cup, hand], masks: [label, thumb, outside] }, viewport), [
    {
      kind: 'clipped',
      target: cup,
      sides: ['left', 'bottom'],
      visible: { x: 0, y: 540, width: 30, height: 28 },
    },
    { kind: 'ui-overlap', target: cup, mask: label, overlap: { x: 20, y: 560, width: 10, height: 8 } },
    { kind: 'thumb-overlap', target: cup, mask: thumb, overlap: { x: 8, y: 566, width: 22, height: 2 } },
    { kind: 'clipped', target: hand, sides: ['right', 'bottom'], visible: null },
  ])
})

test('critique accepts exact frame fits and a mask touching the edge of a target', () => {
  const cup = { id: 'cup', x: 0, y: 0, width: 320, height: 20 }
  const label = { id: 'label', kind: 'ui', x: 12, y: 20, width: 20, height: 10 }
  assert.deepEqual(findVisualFindings({ targets: [cup], masks: [label] }, viewport), [])
})
