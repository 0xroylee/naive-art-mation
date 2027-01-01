#!/usr/bin/env bun
import { Effect } from 'effect'
import { assets } from './nam/assets.ts'
import { bake } from './nam/bake.ts'
import { checkMobile } from './nam/mobile.ts'
import { root, create, production, serve } from './nam/project.ts'

const [command, ...args] = Bun.argv.slice(2)
const help =
  'nam create <directory> | dev | studio | cast [mei|hand] | pack | doctor | build | values | playtest | bake [fps] [ms] | verify'
const program = Effect.gen(function* () {
  switch (command) {
    case undefined:
    case '--help':
    case 'help':
      return help
    case 'create':
      return create(args[0])
    case 'doctor':
    case 'pack':
    case 'cast':
      return yield* assets(command, root, args)
    case 'dev':
    case 'studio':
      return (yield* Effect.tryPromise(() => serve(command === 'studio'))).url
    case 'bake':
      return yield* Effect.tryPromise(() => bake(args))
    case 'verify': {
      const doctor = yield* assets('doctor', root, [])
      const build = yield* Effect.tryPromise(production)
      const values = yield* checkMobile('values')
      const playtest = yield* checkMobile('playtest')
      return { doctor, build, values, playtest }
    }
    case 'values':
    case 'playtest': {
      yield* Effect.tryPromise(production)
      return yield* checkMobile(command)
    }
    case 'build':
      return yield* Effect.tryPromise(production)
    default:
      return yield* Effect.fail(new Error(help))
  }
})
try {
  const report = await Effect.runPromise(program)
  console.log(typeof report === 'string' ? report : JSON.stringify(report, null, 2))
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
