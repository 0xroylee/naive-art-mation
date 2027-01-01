import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

function row(file, key, count) {
  const matches = readFileSync('docs/' + file + '.md', 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('|') && line.split('|')[1].trim() === key)
  const cells = matches[0]
    ?.split('|')
    .slice(1, -1)
    .map((s) => s.trim())
  if (matches.length !== 1 || cells.length !== count || !cells.every(Boolean))
    throw Error('Missing, ambiguous or invalid ' + key + ' in ' + file)
  return cells
}

function lookup(args) {
  const [id, option, since] = args
  if (
    !/^[a-z]+\.[a-z][\w-]*$/.test(id) ||
    !(args.length === 1 || (args.length === 3 && option === '--since' && /^[a-f0-9]{16}$/.test(since)))
  )
    throw Error('Usage: bun scripts/context.mjs round.dodge [--since <context-id>]')
  const action = row('feature-map', id, 6)
  const owner = row('components', id.split('.')[0], 3)
  const route = row('round-design', id, 3)
  if (!/^(0[1-9]|1[0-9]|20)$/.test(route[1])) throw Error('Invalid mechanic for ' + id)
  const mechanic = row('round-design', route[1], 5)
  const text = [action, owner, route, mechanic].map((cells) => '| ' + cells.join(' | ') + ' |').join('\n')

  // No result cache. Hash only these routing inputs, never a build or a test verdict.
  const hash = createHash('sha256').update(JSON.stringify(text))
  const files = new Set()
  function add(path) {
    const data = readFileSync(path)
    hash.update(JSON.stringify([path, data.length])).update(data)
    files.add(path)
  }
  function tree(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true }).toSorted((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const path = dir + '/' + item.name
      if (item.isDirectory()) tree(path)
      else if (!item.isFile()) throw Error('Unsupported context input ' + path)
      else if (/\.(?:[cm]?[jt]sx?|json|css|html)$/i.test(path)) add(path)
    }
  }
  for (const path of ['index.html', 'package.json', 'tsconfig.json']) add(path)
  tree('src')
  tree('tests')
  const [, file, name] = action[3].match(/^`(src\/[\w./-]+)#(\w+)`$/) ?? []
  if (!files.has(file) || !readFileSync(file, 'utf8').includes('function ' + name + '('))
    throw Error('Stale entry ' + action[3])
  for (const [, check] of action[4].matchAll(/`(tests\/[^`]+)`/g))
    if (!files.has(check)) throw Error('Missing check ' + check)
  const token = hash.digest('hex').slice(0, 16)
  return token === since ? 'unchanged' : 'context ' + token + '\n' + text
}

try {
  console.log(lookup(process.argv.slice(2)))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
