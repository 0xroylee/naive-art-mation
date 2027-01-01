#!/usr/bin/env bun
const help =
  'nam create <directory> | dev | studio | cast [mei|hand] | pack | doctor | build | values | playtest | bake [fps] [ms] | verify'

async function run([command, ...args]: string[]) {
  if (!command || command === '--help' || command === 'help') return help
  const { Effect } = await import('effect')
  const { root, projectRoot, create, production, serve } = await import('./nam/project.ts')
  switch (command) {
    case 'create':
      return create(args[0])
    case 'doctor':
    case 'pack':
    case 'cast': {
      const { assets } = await import('./nam/assets.ts')
      return Effect.runPromise(assets(command, command === 'doctor' ? root : projectRoot(), args))
    }
    case 'dev':
    case 'studio':
      return (await serve(command === 'studio')).url
    case 'bake':
      return (await import('./nam/bake.ts')).bake(args)
    case 'verify': {
      const { assets } = await import('./nam/assets.ts')
      const doctor = await Effect.runPromise(assets('doctor', projectRoot(), []))
      const build = await production()
      const { checkMobile } = await import('./nam/mobile.ts')
      const values = await Effect.runPromise(checkMobile('values'))
      const playtest = await Effect.runPromise(checkMobile('playtest'))
      return { doctor, build, values, playtest }
    }
    case 'values':
    case 'playtest': {
      await production()
      const { checkMobile } = await import('./nam/mobile.ts')
      return Effect.runPromise(checkMobile(command))
    }
    case 'build':
      return production()
    default:
      throw new Error(help)
  }
}

export async function portrait(args: string[]) {
  try {
    const report = await run(args)
    console.log(typeof report === 'string' ? report : JSON.stringify(report, null, 2))
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  }
}

if (import.meta.main) await portrait(Bun.argv.slice(2))
