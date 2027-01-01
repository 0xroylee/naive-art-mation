import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

function lookup([id, option, since, ...rest]) {
  if (
    !/^[a-z]+\.[a-z]+$/.test(id ?? '') ||
    rest.length ||
    (option !== undefined && (option !== '--since' || !/^[a-f0-9]{16}$/.test(since ?? '')))
  ) {
    throw Error('Usage: bun scripts/context.mjs acting.tell [--since <context-id>]')
  }

  const rows = readFileSync(new URL('../docs/feature-map.md', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('| ' + id + ' |'))
  if (rows.length !== 1) throw Error('Expected one action named ' + id)

  const [row] = rows
  const hash = createHash('sha256').update(row)
  for (const [, path] of row.matchAll(/`((?:src|art|tests)\/[a-zA-Z0-9._-]+)`/g)) {
    const data = readFileSync(new URL('../' + path, import.meta.url))
    hash.update(JSON.stringify([path, data.length])).update(data)
  }
  const token = hash.digest('hex').slice(0, 16)
  return token === since ? 'unchanged' : 'context ' + token + '\n' + row
}

try {
  console.log(lookup(process.argv.slice(2)))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
