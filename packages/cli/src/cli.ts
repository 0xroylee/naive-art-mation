import { Effect } from 'effect'
import { parseArgs } from 'node:util'
import { execFileSync } from 'node:child_process'
import { create, installSkill, runBun, project } from './project.ts'
const help = `Web Game Lab • run wgl inside your game after creation

  wgl init                              Install local Codex and Claude Code skills
  wgl create <directory> [--scene skit|flair] [--2d|--3d] [--no-install]
                                        Start The handoff (default) or The Flair Booth
                                        Use --2d or --3d alone for Chomp!
  wgl asset inspect <file>              Read image or GLB metadata
  wgl asset import <file>               Set the active character
  wgl cast list                         List the character library
  wgl parts list                        List construction parts
  wgl character create <id> [--base courier|clerk|attendant] [--no-install]
                                        Copy the studio with an editable character
  wgl character inspect <id>            Read the character recipe and proportions
  wgl character check <id>              Run the studio's character checks
  wgl character sheet <id>              Export the character sheet PNG
  wgl character compare <id>            Export the reference comparison PNG
  wgl model <source.sculta> [--out file.glb]
  wgl sprites <file.glb> [--frames 8] [--size 256] [--out sheet.png]
  wgl dev [--lan] [--port 5173]         Serve preview and optional phone QR
  wgl check                             Run project checks
  wgl browsers                          Install Chromium and WebKit for Playwright
  wgl playtest                          Test both browsers at phone sizes
  wgl critique [--beat id] [--fail-on-findings]
                                        Check story framing at both phone sizes
  wgl film [--take id] [--out file.mp4] [--audio file]
                                        Export a 1080x1920 story take via FFmpeg
  wgl build                             Create a portable dist directory

Commands print JSON results to stdout. Use --help to see this guide.`

async function main() {
  const flag = { type: 'boolean' } as const,
    arg = { type: 'string' } as const
  const {
    values: v,
    positionals: [verb, ...args],
  } = parseArgs({
    allowPositionals: true,
    options: {
      help: { ...flag, short: 'h' },
      '2d': flag,
      '3d': flag,
      scene: { ...arg, multiple: true },
      'no-install': flag,
      base: arg,
      out: arg,
      size: arg,
      frames: arg,
      lan: flag,
      port: arg,
      beat: arg,
      'fail-on-findings': flag,
      take: arg,
      audio: arg,
    },
  })
  if (!verb || v.help) return console.log(help)
  const file = args[0]
  const valid: Record<string, string[]> = {
    create: ['2d', '3d', 'scene', 'no-install'],
    character: file === 'create' ? ['base', 'no-install'] : [],
    dev: ['lan', 'port'],
    model: ['out'],
    sprites: ['frames', 'size', 'out'],
    critique: ['beat', 'fail-on-findings'],
    film: ['take', 'out', 'audio'],
  }
  if (Object.keys(v).some((k) => !valid[verb]?.includes(k))) throw Error('Invalid option for ' + verb)
  if (verb === 'create' && v['2d'] && v['3d']) throw Error('Choose --2d or --3d.')
  if (verb === 'create' && args.length === 1) {
    const legacy = v['3d'] ? '3d' : v['2d'] ? '2d' : undefined
    if (v.scene && legacy) throw Error('Cannot combine --scene with --2d or --3d.')
    const scene = v.scene?.[0] ?? 'skit'
    if ((v.scene && v.scene.length > 1) || (scene !== 'skit' && scene !== 'flair')) {
      throw Error('Choose one --scene value: skit or flair.')
    }
    return create(file, legacy ?? scene, !v['no-install'])
  }
  if (verb === 'init' && !args.length) {
    installSkill('.')
    return { installed: ['Codex', 'Claude Code'] }
  }
  if (verb === 'browsers' && !args.length) {
    const { createRequire } = await import('node:module')
    const path = createRequire(import.meta.url).resolve('playwright/package.json')
    execFileSync(
      process.execPath,
      [path.replace(/package\.json$/, 'cli.js'), 'install', 'chromium', 'webkit'],
      { stdio: 'inherit' },
    )
    return
  }
  if (verb === 'asset' && args.length === 2) {
    const { inspect, importPlayer } = await import('./assets.ts')
    if (file === 'inspect') return inspect(args[1])
    if (file === 'import') return importPlayer(args[1])
  }
  if ((verb === 'cast' || verb === 'parts') && file === 'list' && args.length === 1) {
    return (await import('./character.ts')).listCharacters(verb)
  }
  if (verb === 'character' && args.length === 2) {
    const { createCharacter, inspectCharacter, checkCharacter, captureCharacter } = await import(
      './character.ts'
    )
    const id = args[1]
    if (file === 'create') return createCharacter(id, v.base ?? 'courier', !v['no-install'])
    if (file === 'inspect') return inspectCharacter(id)
    if (file === 'check') return checkCharacter(id)
    if (file === 'sheet' || file === 'compare') return captureCharacter(id, file)
  }
  if (verb === 'model' && args.length === 1) return (await import('./assets.ts')).model(file, v.out)
  if (verb === 'sprites' && args.length === 1) return (await import('./assets.ts')).sprites(file, v)
  if (verb === 'critique' && !args.length)
    return (await import('./critique.ts')).critique({ beat: v.beat, failOnFindings: v['fail-on-findings'] })
  if (verb === 'film' && !args.length)
    return (await import('./film.ts')).film({ take: v.take, out: v.out, audio: v.audio })
  if (args.length || !['check', 'build', 'dev', 'playtest'].includes(verb))
    throw Error('Invalid command or arguments. Run wgl --help.')
  if (verb === 'playtest') return (await import('./playtest.ts')).playtest()
  const game = project()
  if (verb === 'check') {
    if (game.kind === 'story' && !game.hasCheck) {
      throw Error('This project has no check script. Use wgl playtest and wgl critique.')
    }
    const command = game.kind === 'story' ? ['run', 'check'] : ['tests/check.mjs']
    execFileSync(process.execPath, command, { stdio: 'inherit' })
    return
  }
  if (verb === 'build') {
    runBun(['run', 'build'])
    return { directory: 'dist' }
  }
  if (verb === 'dev') {
    return (await import('./preview.ts')).dev(
      !!v.lan,
      Number(v.port ?? 5173),
      game.kind === 'story' ? game.prepare : undefined,
    )
  }
}
const command = Effect.tryPromise({
  try: main,
  catch: (cause) => (cause instanceof Error ? cause : new Error(String(cause))),
})
await Effect.runPromise(
  Effect.match(command, {
    onSuccess: (result) => {
      if (result !== undefined) console.log(JSON.stringify(result, null, 2))
    },
    onFailure: (error) => {
      console.error('wgl:', error.message)
      process.exitCode = 1
    },
  }),
)
