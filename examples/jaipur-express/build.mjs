import { readFile, writeFile } from 'node:fs/promises'
const bundle = await Bun.build({
  entrypoints: ['./viewer.mjs'],
  target: 'browser',
  format: 'iife',
  minify: true,
})
if (!bundle.success) throw new AggregateError(bundle.logs)
const script = (await bundle.outputs[0].text()).replaceAll(/<\/script/gi, '<\\/script')
const template = await readFile('template.html', 'utf8')
await writeFile(
  'Jaipur-Express.html',
  template.replace('/*BUNDLE*/', () => script),
)
