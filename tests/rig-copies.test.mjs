import test from 'node:test'
import { copies as runtimeCopies } from '../packages/puppet/sync.ts'
import assert from 'node:assert/strict'
import { readFileSync, lstatSync } from 'node:fs'

// Starters ship editable copies so they can run outside the monorepo.
for (const [file, source, ...copies] of [
  ...Object.entries(runtimeCopies).map(([name, projects]) => [name, 'packages/puppet', ...projects]),
  ['rig.ts', 'examples/studio', 'elevator'],
  ['hands.ts', 'packages/stage', 'flair', 'studio'],
  ['choreo.ts', 'packages/stage', 'flair', 'studio'],
  ['head.ts', 'packages/stage', 'studio'],
]) {
  test('independent starter copies match ' + source + '/src/' + file, () => {
    const original = readFileSync(`${source}/src/${file}`)
    for (const project of copies) {
      const path = `examples/${project}/src/${file}`
      assert(lstatSync(path).isFile(), path + ' must be an editable file')
      assert(readFileSync(path).equals(original), 'Sync ' + path + ' from ' + source)
    }
  })
}

for (const project of ['flair', 'studio']) {
  test(project + ' can install independently', () => {
    const manifest = JSON.parse(readFileSync(`examples/${project}/package.json`, 'utf8'))
    for (const deps of [manifest.dependencies, manifest.devDependencies]) {
      for (const [name, version] of Object.entries(deps)) {
        assert.notEqual(name, 'effect')
        assert.doesNotMatch(version, /^workspace:/)
      }
    }
  })
}

test('the editable Studio terrier matches the Elevator carving', () => {
  const path = 'examples/studio/art/dog.sculta'
  assert(lstatSync(path).isFile())
  assert.deepEqual(readFileSync(path), readFileSync('examples/elevator/art/dog.sculta'))
})
