import type { Replay } from './mobile.ts'
import { chromium } from 'playwright'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { root, serve } from './project.ts'

export async function bake(args: string[]) {
  const fps = Number(args[0] ?? 24)
  assert(Number.isInteger(fps) && fps > 0 && fps <= 60, 'Usage: nam bake [fps 1–60] [duration ms]')
  const { server, url } = await serve(true, true)
  try {
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 })
      await page.goto(url + '?render=1')
      await page.waitForFunction(
        () => !!(window as Window & { __REPLAY__?: Replay & { duration: number } }).__REPLAY__,
      )
      const length = await page.evaluate(
        () => (window as Window & { __REPLAY__?: Replay & { duration: number } }).__REPLAY__!.duration,
      )
      const duration = Number(args[1] ?? length)
      assert(duration > 0 && duration <= length, 'Duration exceeds reel')
      const frames = Math.ceil((duration * fps) / 1000)
      const folder = join(root, '.scratch')
      mkdirSync(folder, { recursive: true })
      const output = join(folder, 'reel.mp4')
      const ffmpeg = Bun.spawn(
        [
          'ffmpeg',
          '-v',
          'error',
          '-y',
          '-f',
          'image2pipe',
          '-framerate',
          String(fps),
          '-i',
          '-',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          output,
        ],
        { stdin: 'pipe', stderr: 'inherit' },
      )
      try {
        for (let i = 0; i < frames; i++) {
          await page.evaluate(
            (ms) => (window as Window & { __REPLAY__?: Replay & { duration: number } }).__REPLAY__!.seek(ms),
            (i * 1000) / fps,
          )
          ffmpeg.stdin.write(await page.screenshot())
          await ffmpeg.stdin.flush()
        }
      } finally {
        await ffmpeg.stdin.end()
      }
      assert.equal(await ffmpeg.exited, 0, 'FFmpeg failed')
      return { output, frames, fps }
    } finally {
      await browser.close()
    }
  } finally {
    await server.close()
  }
}
