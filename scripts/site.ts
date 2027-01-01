import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import library from '../examples/studio/src/manifest.json'

const scenes = [
  ['skit', 'The Handoff', ['clerk', 'cup']],
  ['studio', 'Character Studio', ['ken', ...library.parts.map(({ source }) => basename(source, '.sculta'))]],
  ['elevator', 'The Last Elevator', ['rider', 'dog', 'ken', 'guard', 'clerk']],
  ['episode', 'The Last Lantern', ['mika', 'cat', 'lantern']],
  ['show', 'Borrowed Light', ['keeper', 'star']],
  ['flair', 'The Flair Booth', ['bartender', 'props']],
] as const

function checkAssets(folder: string, models: readonly string[]) {
  const required = ['index.html', ...models.map((id) => 'models/' + id + '.glb')]
  const studio = basename(folder) === 'studio'
  if (studio) required.push('LICENSE.sculta-3d.txt')
  if (basename(folder) === 'episode') required.push('fonts/ja.woff2', 'fonts/zh-Hant.woff2', 'fonts/OFL.txt')
  if (basename(folder) === 'show') required.push('audio/borrowed-light.mp3')
  // Check Vite's hashed entry points, lazy chunks and Studio's reference image.
  for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
    const path = join(folder, file)
    const stat = lstatSync(path)
    if (stat.isDirectory()) continue
    const asset = /^assets\/[\w-]+\.(js|css|png)$/.test(file)
    const compiler = studio && /^assets\/sculta-[\w-]+\.wasm$/.test(file)
    if (!stat.isFile() || !stat.size || (!asset && !compiler && !required.includes(file))) {
      throw Error('Unsupported or empty site asset: ' + path)
    }
    if (file.endsWith('.html') || file.endsWith('.js')) {
      const text = readFileSync(path, 'utf8')
      for (const [, name] of text.matchAll(
        /(?:src=|href=|import\(|new URL\()["'`](?:\.\/)?(?:assets\/)?([\w-]+-[\w-]+\.(?:js|css|png|wasm))["'`]/g,
      ))
        required.push('assets/' + name)
    }
  }
  for (const name of required) {
    if (!existsSync(join(folder, name))) throw Error('Missing site asset: ' + join(folder, name))
  }
}

export function assembleSite(root: string) {
  const output = join(root, 'dist')
  mkdirSync(join(root, '.scratch'), { recursive: true })
  const temp = mkdtempSync(join(root, '.scratch/site-'))
  const next = join(temp, 'next')
  const previous = join(temp, 'previous')
  try {
    for (const [id, , models] of scenes) {
      const folder = join(next, id)
      cpSync(join(root, 'examples', id, 'dist'), folder, { recursive: true })
      checkAssets(folder, models)
    }
    const index = join(next, 'skit/index.html')
    const html = readFileSync(index, 'utf8')
    const mount = '<nav id="arcade" aria-label="Arcade"></nav>'
    if (html.split(mount).length !== 2) throw Error('Expected one empty arcade mount in the built skit')
    const links = scenes
      .slice(1)
      .map(([id, title]) => `<a href="../${id}/">${title}</a>`)
      .join('')
    writeFileSync(index, html.replace(mount, mount.replace('</nav>', links + '</nav>')))
    writeFileSync(
      join(next, 'index.html'),
      '<!doctype html><meta charset="utf-8"><title>The Handoff</title><script>location.replace("./skit/"+location.search+location.hash)</script><a href="./skit/">The Handoff</a>',
    )
    if (existsSync(output)) renameSync(output, previous)
    try {
      renameSync(next, output)
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, output)
      throw error
    }
    rmSync(previous, { recursive: true, force: true })
  } finally {
    if (!existsSync(previous)) rmSync(temp, { recursive: true, force: true })
  }
}

if (import.meta.main) assembleSite(resolve(import.meta.dir, '..'))
