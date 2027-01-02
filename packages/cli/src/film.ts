import { spawn } from 'node:child_process'
import { linkSync, lstatSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { Page } from 'playwright'
import { runBun } from './project.ts'
import { runStory, type Story } from './story-browser.ts'

const width = 1080
const height = 1920
const fps = 30
const pngPrefix = 'data:image/png;base64,'
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex')

async function* capture(page: Page, take: string, count: number) {
  for (let frame = 0; frame < count; frame++) {
    const image = await page.evaluate(
      ({ id, timeMs }) => (window as unknown as { naiveitStory: Story }).naiveitStory.render(id, timeMs),
      { id: take, timeMs: (frame * 1000) / fps },
    )
    if (typeof image !== 'string' || !image.startsWith(pngPrefix)) {
      throw Error(`Take ${take} frame ${frame} did not return a PNG data URL.`)
    }
    const png = Buffer.from(image.slice(pngPrefix.length), 'base64')
    if (
      png.length < 24 ||
      !png.subarray(0, 8).equals(pngSignature) ||
      png.readUInt32BE(16) !== width ||
      png.readUInt32BE(20) !== height
    ) {
      throw Error(`Take ${take} frame ${frame} must be a ${width} × ${height} PNG.`)
    }
    yield png
  }
}

async function captureSoundtrack(page: Page, take: string, directory: string) {
  const prefix = 'data:audio/wav;base64,'
  const limit = 64 * 1024 * 1024
  const invalid = `Take ${take} soundtrack must be a base64 WAV data URL (RIFF/WAVE, at most 64 MB).`
  const encoded = await page.evaluate(
    async ({ id, prefix: header, maxLength, invalid: message }) => {
      const story = (window as unknown as { naiveitStory: Story }).naiveitStory
      if (story.soundtrack === undefined) return ''
      const url = await story.soundtrack(id)
      if (url === '') return ''
      if (
        typeof url !== 'string' ||
        !url.startsWith(header) ||
        url.length <= header.length ||
        url.length > maxLength
      ) {
        throw Error(message)
      }
      return url.slice(header.length)
    },
    { id: take, prefix, maxLength: prefix.length + 4 * Math.ceil(limit / 3), invalid },
  )
  if (!encoded) return
  const wav = Buffer.from(encoded, 'base64')
  if (
    wav.length > limit ||
    wav.toString('latin1', 0, 4) !== 'RIFF' ||
    wav.toString('latin1', 8, 12) !== 'WAVE' ||
    wav.toString('base64') !== encoded
  ) {
    throw Error(invalid)
  }
  const path = join(directory, 'soundtrack.wav')
  writeFileSync(path, wav)
  return path
}

async function encode(
  ffmpeg: string,
  path: string,
  page: Page,
  take: string,
  frames: number,
  audio?: string,
  soundtrack?: string,
) {
  const args = [
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'error',
    '-xerror',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-c:v',
    'png',
    '-i',
    'pipe:0',
  ]
  if (audio) args.push('-protocol_whitelist', 'file', '-i', audio)
  if (soundtrack) args.push('-protocol_whitelist', 'file', '-f', 'wav', '-i', soundtrack)
  args.push('-map', '0:v:0', '-c:v', 'libx264', '-preset', 'fast', '-pix_fmt', 'yuv420p')
  if (audio || soundtrack) {
    if (audio && soundtrack) {
      args.push(
        '-filter_complex',
        '[1:a:0][2:a:0]amix=inputs=2:normalize=0,apad[mix]',
        '-map',
        '[mix]',
        '-c:a',
        'aac',
      )
    } else {
      args.push('-map', '1:a:0', '-c:a', 'aac', '-af', 'apad')
    }
    args.push('-t', (frames / fps).toFixed(6))
  }
  args.push('-movflags', '+faststart', path)

  const encoder = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'pipe'] })
  let diagnostics = ''
  encoder.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    diagnostics = (diagnostics + chunk).slice(-4096)
  })
  const finished = new Promise<void>((accept, reject) => {
    encoder.once('error', (error) =>
      reject(Error(`Could not start FFmpeg: ${error.message}`, { cause: error })),
    )
    encoder.once('close', (code, signal) => {
      if (code === 0) accept()
      else
        reject(
          Error(`FFmpeg failed (${signal ?? `exit ${code}`}): ${diagnostics.trim() || 'no diagnostics'}`),
        )
    })
  })

  const written = pipeline(capture(page, take, frames), encoder.stdin).catch(
    async (error: NodeJS.ErrnoException) => {
      if (error.code === 'EPIPE' || error.code === 'ERR_STREAM_PREMATURE_CLOSE') await finished
      throw error
    },
  )
  try {
    await Promise.all([written, finished])
  } catch (error) {
    if (encoder.exitCode === null && encoder.signalCode === null) encoder.kill()
    await finished.catch(() => {})
    throw error
  }
}

function checkOutput(path: string) {
  if (!path.toLowerCase().endsWith('.mp4')) throw Error('Film output must use the .mp4 extension.')
  if (lstatSync(path, { throwIfNoEntry: false })) throw Error(`Film output already exists: ${path}`)
}

export async function film(options: { take?: string; out?: string; audio?: string }) {
  const output = options.out === undefined ? undefined : resolve(options.out)
  if (output) checkOutput(output)
  const audio = options.audio === undefined ? undefined : resolve(options.audio)
  if (audio && !statSync(audio, { throwIfNoEntry: false })?.isFile()) {
    throw Error(`Audio must be an existing local file: ${audio}`)
  }
  const ffmpeg = Bun.which('ffmpeg')
  if (!ffmpeg) throw Error('FFmpeg is required for naiveit film. Install it and make sure ffmpeg is on PATH.')

  runBun(['run', 'build'])
  return runStory('film', 'film', async (page, assertHealthy) => {
    const takes = await page.evaluate(() => (window as unknown as { naiveitStory: Story }).naiveitStory.takes)
    if (!Array.isArray(takes) || !takes.length) throw Error('This story defines no film takes.')
    const take = options.take === undefined ? takes[0] : takes.find(({ id }) => id === options.take)
    if (!take)
      throw Error(
        `Unknown film take ${JSON.stringify(options.take)}. Available: ${takes.map(({ id }) => id).join(', ')}`,
      )
    if (!Number.isFinite(take.durationMs) || take.durationMs <= 0) {
      throw Error(`Film take ${take.id} must have a positive duration in milliseconds.`)
    }

    const frames = Math.ceil((take.durationMs * fps) / 1000)
    const name = take.id.replace(/[^\w-]/g, '-') || 'take'
    const path = output ?? resolve('.scratch', 'film', String(Date.now()), `${name}.mp4`)
    checkOutput(path)
    mkdirSync(dirname(path), { recursive: true })
    const temporary = mkdtempSync(join(dirname(path), '.naiveit-film-'))
    let soundtrack: string | undefined
    try {
      soundtrack = await captureSoundtrack(page, take.id, temporary)
      const encoded = join(temporary, 'film.mp4')
      await encode(ffmpeg, encoded, page, take.id, frames, audio, soundtrack)
      await assertHealthy()
      try {
        linkSync(encoded, path)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST')
          throw Error(`Film output already exists: ${path}`, { cause: error })
        throw error
      }
    } finally {
      rmSync(temporary, { recursive: true, force: true })
    }
    return {
      output: path,
      take: take.id,
      width,
      height,
      fps,
      frames,
      durationMs: (frames * 1000) / fps,
      audio,
      ...(soundtrack && { soundtrack: true }),
    }
  })
}
