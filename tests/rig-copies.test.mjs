import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, lstatSync } from 'node:fs'

// The first project owns the source. The other starters ship editable copies
// because wgl create and character create must also work outside the monorepo.
for (const [file, source, ...copies] of [
  ['paint.ts', 'studio', 'elevator', 'skit'],
  ['rig.ts', 'studio', 'elevator'],
  ['two-bone.ts', 'studio', 'elevator', 'show'],
  ['socket.ts', 'skit', 'studio', 'elevator'],
]) {
  test('independent starter copies match ' + source + '/src/' + file, () => {
    const original = readFileSync(`examples/${source}/src/${file}`, 'utf8')
    for (const project of copies) {
      const path = `examples/${project}/src/${file}`
      assert(lstatSync(path).isFile(), path + ' must be an editable file')
      assert.equal(readFileSync(path, 'utf8'), original, 'Sync ' + path + ' from ' + source)
    }
  })
}
