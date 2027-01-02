import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { installSkill, root, runBun } from './project.ts'

import type { QuadrupedRecipe } from '../../../examples/studio/src/dimensions.ts'

type Recipe =
  | QuadrupedRecipe
  | {
      id: string
      defaultActor: 'ken' | 'biped'
      head?: string
      hair?: string
      outfit?: string
      headScale: number
      shoulderScale: number
      armScale: number
      legScale: number
      build?: number
      cap: boolean
      satchel: boolean
      parcel: boolean
      finish?: string
      impact?: boolean
      ground?: string
    }

type Manifest = {
  cast: { id: string; archetype: string; source: string }[]
  parts: { id: string; slot: string; source: string }[]
  presets: Record<string, Recipe>
}

const studio = join(root, 'examples', 'studio')
const recipePath = join('src', 'recipe.json')
const manifestPath = join('src', 'manifest.json')
const generated = new Set(['node_modules', 'dist', '.scratch', '.DS_Store', 'bun.lock'])

function readJson<T>(path: string): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch (cause) {
    throw Error(`Cannot read character data at ${path}`, { cause })
  }
}

function validateId(id: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw Error('Character IDs use lowercase letters, digits and single hyphens between words.')
  }
}

function characterProject(id: string) {
  validateId(id)
  const cwd = process.cwd()
  const directory = cwd === root ? studio : cwd
  if (existsSync(join(directory, manifestPath)) && existsSync(join(directory, recipePath))) {
    const recipe = readJson<Recipe>(join(directory, recipePath))
    if (recipe.id === id)
      return { directory, recipe, actor: recipe.defaultActor === 'quadruped' ? 'quadruped' : 'biped' }
    if (directory === studio && id === 'attendant') {
      const { presets } = readJson<Manifest>(join(studio, manifestPath))
      return { directory, recipe: presets.attendant, actor: 'attendant' }
    }
    throw Error(`Character "${id}" is unavailable here. This studio contains "${recipe.id}".`)
  }
  throw Error('Run inside the character studio or create one with naiveit character create <id>.')
}

export function listCharacters(key: 'cast' | 'parts') {
  const manifest = readJson<Manifest>(join(studio, manifestPath))
  return { [key]: manifest[key] }
}

export function createCharacter(id: string, base: string, install: boolean) {
  validateId(id)
  const { presets } = readJson<Manifest>(join(studio, manifestPath))
  if (!Object.hasOwn(presets, base)) {
    throw Error(`Unknown character base "${base}". Available bases: ${Object.keys(presets).join(', ')}.`)
  }
  const directory = resolve(id)
  const existing = lstatSync(directory, { throwIfNoEntry: false })
  if (existing && (!existing.isDirectory() || readdirSync(directory).length)) {
    throw Error('Choose an empty directory for the character.')
  }
  const recipe: Recipe = { ...presets[base], id }
  const parent = directory.startsWith(studio + sep) ? dirname(studio) : dirname(directory)
  const staging = mkdtempSync(join(parent, '.naiveit-character-'))
  const copy = join(staging, 'project')
  try {
    cpSync(studio, copy, {
      recursive: true,
      filter: (source) =>
        source !== join(studio, 'public', 'models') &&
        !generated.has(basename(source)) &&
        !/^\.env(?:\.|$)/.test(basename(source)),
    })
    writeFileSync(join(copy, recipePath), JSON.stringify(recipe, null, 2) + '\n')
    writeFileSync(join(copy, '.gitignore'), '/public/models/\nnode_modules/\ndist/\n.scratch/\n.env*\n')
    cpSync(join(root, 'LICENSE'), join(copy, 'LICENSE'))
    installSkill(copy)
    renameSync(copy, directory)
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
  if (install) runBun(['install'], directory)
  return { id, base, directory, recipe: recipePath }
}

async function recipeMeasurements(recipe: Recipe, directory: string) {
  if (
    recipe.finish !== undefined &&
    !['classic', 'natural', 'tempera', 'weathered', 'polished'].includes(recipe.finish)
  ) {
    throw Error('Unknown paint finish: ' + recipe.finish)
  }
  const { measurements, quadrupedMeasurements } = await import(join(studio, 'src', 'dimensions.ts'))
  if (recipe.defaultActor === 'quadruped') {
    if ('build' in recipe) throw Error('Build only applies to bipeds. Remove build from the terrier recipe.')
    if ('ground' in recipe) throw Error('A terrier stands on the boards. Remove ground from the recipe.')
    return quadrupedMeasurements(recipe)
  }
  const { parts } = readJson<Manifest>(join(directory, manifestPath))
  for (const slot of ['head', 'hair', 'outfit'] as const) {
    const value = recipe[slot]
    if (
      value !== undefined &&
      !parts.some((part) => part.slot === slot && part.id === value && part.id !== 'cap')
    ) {
      throw Error('Unknown ' + slot + ' part: ' + String(value))
    }
  }
  if (recipe.defaultActor !== 'ken' && recipe.defaultActor !== 'biped') {
    throw Error('defaultActor must be ken, biped or quadruped.')
  }
  for (const part of ['cap', 'satchel', 'parcel'] as const) {
    if (typeof recipe[part] !== 'boolean') throw Error(`${part} must be true or false.`)
  }
  if (recipe.impact !== undefined && typeof recipe.impact !== 'boolean')
    throw Error('impact must be true or false.')
  if (recipe.ground !== undefined && recipe.ground !== 'boards' && recipe.ground !== 'meadow')
    throw Error('Unknown ground: ' + recipe.ground)
  return measurements(recipe)
}

export async function inspectCharacter(id: string) {
  const { directory, recipe } = characterProject(id)
  return { id, directory, recipe, measurements: await recipeMeasurements(recipe, directory) }
}

export async function checkCharacter(id: string) {
  const { directory, recipe } = characterProject(id)
  await recipeMeasurements(recipe, directory)
  runBun(['run', 'check'], directory)
  return { id, status: 'passed' }
}

export async function captureCharacter(id: string, view: 'sheet' | 'compare') {
  const { directory, actor, recipe } = characterProject(id)
  await recipeMeasurements(recipe, directory)
  if (actor === 'quadruped' && view === 'compare') {
    throw Error('Terriers cannot be compared because the reference lineup shows people.')
  }
  runBun(['run', 'build'], directory)
  const [{ Effect }, { chromium }, { withBrowser }, { routeDist }] = await Promise.all([
    import('effect'),
    import('playwright'),
    import('./browser.ts'),
    import('./story-browser.ts'),
  ])
  const folder = resolve('.scratch', 'characters')
  mkdirSync(folder, { recursive: true })
  const image = join(folder, `${id}-${view}.png`)
  await Effect.runPromise(
    withBrowser(chromium, async (browser) => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
      })
      const origin = await routeDist(page, directory)
      try {
        await page.goto(`${origin}/?${view}&actor=${actor}`)
        await page.locator('body[data-ready=true]').waitFor({ state: 'attached', timeout: 10000 })
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        if (errors.length) throw Error(errors.join('\n'))
        await page.locator('#proof').screenshot({ path: image, timeout: 10000 })
      } catch (cause) {
        throw Error([`Could not capture the character ${view}.`, ...errors, String(cause)].join('\n'), {
          cause,
        })
      }
    }),
  )
  return { id, view, image }
}
