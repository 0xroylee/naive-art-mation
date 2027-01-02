import recipe from '../src/recipe.json'

const files =
  recipe.defaultActor === 'quadruped'
    ? ['quadruped-check']
    : ['motion-check', 'biped-check', 'build-check', 'rig-check']
const result = Bun.spawnSync([process.execPath, 'test', ...files.map((name) => './tests/' + name + '.ts')], {
  stdout: 'inherit',
  stderr: 'inherit',
})
process.exit(result.exitCode)
