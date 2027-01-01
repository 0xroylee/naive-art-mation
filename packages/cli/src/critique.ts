import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { runBun } from './project.ts'
import { type Rect, runStory, type Story } from './story-browser.ts'

type Inspection = Awaited<ReturnType<Story['inspect']>>
type Target = Inspection['targets'][number]
type Mask = Inspection['masks'][number]
type Side = 'left' | 'top' | 'right' | 'bottom'
type Viewport = { width: number; height: number }
type Finding =
  | { kind: 'clipped'; target: Target; sides: Side[]; visible: Rect | null }
  | { kind: 'ui-overlap' | 'thumb-overlap'; target: Target; mask: Mask; overlap: Rect }

function intersection(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const width = Math.min(a.x + a.width, b.x + b.width) - x
  const height = Math.min(a.y + a.height, b.y + b.height) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}

export function findVisualFindings({ targets, masks }: Inspection, viewport: Viewport): Finding[] {
  const frame = { x: 0, y: 0, ...viewport }
  const findings: Finding[] = []
  for (const target of targets) {
    const visible = intersection(target, frame)
    const sides: Side[] = []
    if (target.x < 0) sides.push('left')
    if (target.y < 0) sides.push('top')
    if (target.x + target.width > frame.width) sides.push('right')
    if (target.y + target.height > frame.height) sides.push('bottom')
    if (sides.length) findings.push({ kind: 'clipped', target, sides, visible })
    if (!visible) continue
    for (const mask of masks) {
      const overlap = intersection(visible, mask)
      if (overlap) {
        const kind = mask.kind === 'ui' ? 'ui-overlap' : 'thumb-overlap'
        findings.push({ kind, target, mask, overlap })
      }
    }
  }
  return findings
}

const colors = { clipped: '#ff667d', 'ui-overlap': '#ffca60', 'thumb-overlap': '#67def8' }

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

async function annotate(image: Buffer, path: string, viewport: Viewport, findings: Finding[]) {
  const { width, height } = viewport
  const rowHeight = 20
  const padding = 12
  const footer = findings.length * rowHeight + padding
  const boxes: string[] = []
  const labels: string[] = []
  for (const [index, finding] of findings.entries()) {
    const color = colors[finding.kind]
    const rect = finding.kind === 'clipped' ? finding.visible : finding.overlap
    const bounds = rect ?? finding.target
    const x = Math.min(width - 10, Math.max(10, bounds.x + bounds.width / 2))
    const y = Math.min(height - 10, Math.max(10, bounds.y + bounds.height / 2))
    if (rect) {
      boxes.push(
        `<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" fill="${color}" fill-opacity=".23" stroke="${color}" stroke-width="2"/>`,
      )
    }
    boxes.push(
      `<circle cx="${x}" cy="${y}" r="9" fill="#141923" stroke="${color}"/>`,
      `<text x="${x}" y="${y + 4}" fill="${color}" text-anchor="middle">${index + 1}</text>`,
    )
    const description =
      finding.kind === 'clipped'
        ? `${finding.target.id}: clipped ${finding.sides.join(', ')}`
        : `${finding.target.id}: overlaps ${finding.mask.kind} mask ${finding.mask.id}`
    labels.push(
      `<text x="${padding}" y="${height + (index + 1) * rowHeight}" fill="${color}">${index + 1}. ${escapeXml(description)}</text>`,
    )
  }
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + footer}" font-family="sans-serif" font-size="12">
      <clipPath id="frame"><rect width="${width}" height="${height}"/></clipPath>
      <g clip-path="url(#frame)">${boxes.join('')}</g>
      ${labels.join('')}
    </svg>`,
  )
  await sharp(image)
    .extend({ bottom: footer, background: '#141923' })
    .composite([{ input: svg }])
    .toFile(path)
}

export async function critique({ beat, failOnFindings }: { beat?: string; failOnFindings?: boolean }) {
  runBun(['run', 'build'])
  const base = join('.scratch', 'critique')
  mkdirSync(base, { recursive: true })
  const folder = mkdtempSync(join(base, 'run-'))
  const profiles = [
    { browser: 'chromium', view: 'touch' },
    { browser: 'webkit', view: 'pointer' },
  ] as const

  const runs = await Promise.all(
    profiles.map(({ browser, view }) =>
      runStory('critique', view, async (page) => {
        const viewport = page.viewportSize()
        if (!viewport) throw Error('Critique needs a fixed viewport.')
        const available = await page.evaluate(
          () => (window as unknown as { naivemationStory: Story }).naivemationStory.beats,
        )
        if (beat !== undefined && !available.includes(beat)) {
          throw Error(`Unknown story beat "${beat}". Available beats: ${available.join(', ')}`)
        }
        const beats = []
        for (const [index, name] of (beat === undefined ? available : [beat]).entries()) {
          const inspection = await page.evaluate(
            (sampleBeat) =>
              (window as unknown as { naivemationStory: Story }).naivemationStory.inspect(sampleBeat),
            name,
          )
          const findings = findVisualFindings(inspection, viewport)
          const screenshot = findings.length ? join(folder, `${view}-${index + 1}.png`) : undefined
          if (screenshot) {
            await annotate(await page.screenshot({ scale: 'css' }), screenshot, viewport, findings)
          }
          beats.push({ beat: name, ...inspection, findings, screenshot })
        }
        return { browser, view, viewport, beats }
      }),
    ),
  )

  const samples = runs.flatMap((run) => run.beats)
  const findingCount = samples.reduce((count, sample) => count + sample.findings.length, 0)
  const result = join(folder, 'result.json')
  const summary = { folder, result, findingCount, checkedBeats: samples.length }
  writeFileSync(result, JSON.stringify({ ...summary, runs }, null, 2) + '\n')
  if (failOnFindings && findingCount) throw Error(`Critique found ${findingCount} issue(s). See ${result}.`)
  return summary
}
