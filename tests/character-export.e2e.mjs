import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { json, run, temp } from './helpers.mjs'

// A fresh consumer must load the saved file without Studio, a server or external paint.
async function reload(model) {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.context().setOffline(true)
    const bundle = await Bun.build({
      entrypoints: [import.meta.resolveSync('three/addons/loaders/GLTFLoader.js')],
    })
    return await page.evaluate(
      async ({ source, data }) => {
        const { GLTFLoader } = await import(
          URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
        )
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
        const { scene } = await new GLTFLoader().parseAsync(bytes.buffer, '')
        scene.updateMatrixWorld(true)
        const nodes = {}
        scene.traverseVisible((node) => {
          const position = node.getWorldPosition(node.position.clone())
          nodes[node.name] = {
            parent: node.parent?.name,
            length: node.parent && position.distanceTo(node.parent.getWorldPosition(position.clone())),
            painted: !!(
              node.material?.map?.image &&
              node.material.normalMap?.image &&
              node.geometry.attributes.color
            ),
            mesh: !!node.getObjectByProperty('isMesh', true),
          }
        })
        return nodes
      },
      { source: await bundle.outputs[0].text(), data: readFileSync(model, 'base64') },
    )
  } finally {
    await browser.close()
  }
}

test('overriding a proof style keeps the saved portrait, joints and finish in the game export', {
  timeout: 180000,
}, async (t) => {
  const { directory, recipe } = JSON.parse(
    run(temp(t), 'character', 'create', 'porter', '--base', 'attendant'),
  )
  const path = join(directory, recipe)
  const saved = {
    ...json(path),
    head: 'bartender-face',
    headScale: 1.09,
    cap: true,
    build: 0.65,
    style: 'clay',
    finish: 'weathered',
  }
  writeFileSync(path, JSON.stringify(saved))
  const proof = JSON.parse(run(directory, 'character', 'proof', 'porter', '--style', 'felt'))
  assert.deepEqual(proof, {
    id: 'porter',
    style: 'felt',
    image: join(directory, '.scratch/characters/porter-felt.png'),
  })
  assert.equal(JSON.parse(run(directory, 'asset', 'inspect', proof.image)).format, 'png')
  const { model, style } = JSON.parse(
    run(directory, 'character', 'export', 'porter', '--out', 'game/porter.glb'),
  )
  assert.equal(style, 'clay')
  assert.equal(model, join(directory, 'game/porter.glb'))
  assert.deepEqual(json(path), saved)
  const nodes = await reload(model)
  const { measurements } = JSON.parse(run(directory, 'character', 'inspect', 'porter'))
  assert.equal(nodes.capMount.parent, 'head')
  assert.ok(nodes.capMount.mesh, 'the fitted cap disappeared')
  for (const side of ['L', 'R']) {
    assert.equal(nodes['grip' + side].parent, 'hand' + side)
    assert.equal(nodes['iris' + side].parent, 'pupil' + side)
    assert.ok(nodes['iris' + side].mesh, 'gaze control lost the replacement eye')
    assert.equal(nodes['elbow' + side].parent, 'shoulder' + side)
    assert.ok(
      Math.abs(nodes['elbow' + side].length * 1000 - measurements.upperArmMm) < 0.01,
      'arm lost its custom proportions',
    )
    assert.equal(nodes['contact' + side], undefined, 'hidden parcel leaked into export')
  }
  assert.ok(
    Object.values(nodes).some((node) => node.painted),
    'missing embedded paint or texture',
  )
  const bytes = readFileSync(model)
  assert.throws(
    () => run(directory, 'character', 'export', 'porter', '--out', model, '--style', 'unknown'),
    /Unknown character style/,
  )
  writeFileSync(join(directory, 'art/bartender-face.sculta'), 'broken source')
  assert.throws(
    () => run(directory, 'character', 'export', 'porter', '--out', model),
    /Could not finish the character export/,
  )
  assert.ok(readFileSync(model).equals(bytes), 'failure replaced the approved export')
  unlinkSync(join(directory, 'src/sculpt.ts'))
  assert.throws(() => run(directory, 'character', 'export', 'porter', '--out', model), /fresh sibling Studio/)
  assert.ok(readFileSync(model).equals(bytes))
})

test('a terrier keeps all four leg chains and embedded paint through the browser compatibility alias', {
  timeout: 120000,
}, async (t) => {
  const { directory } = JSON.parse(run(temp(t), 'character', 'create', 'pepper', '--base', 'terrier'))
  assert.ok(!existsSync(join(directory, 'art/sculpt.py')))
  assert.throws(
    () => run(directory, 'character', 'export', 'pepper', '--engine', 'blender', '--out', 'game/pepper.glb'),
    /Only browser generation/,
  )
  assert.throws(
    () =>
      run(
        directory,
        'character',
        'proof',
        'pepper',
        '--engine=blender',
        '--engine=browser',
        '--out',
        'game/pepper.png',
      ),
    /Only browser generation/,
  )
  assert.ok(!existsSync(join(directory, 'game')))
  const result = JSON.parse(run(directory, 'character', 'export', 'pepper', '--engine', 'browser'))
  assert.deepEqual(result, {
    id: 'pepper',
    style: 'carved-wood',
    model: join(directory, '.scratch/characters/pepper-carved-wood-browser.glb'),
  })
  const nodes = await reload(result.model)
  assert.equal(nodes.head.parent, 'torso')
  assert.equal(nodes.mouth.parent, 'head')
  for (const side of ['L', 'R']) {
    assert.equal(nodes['iris' + side].parent, 'head')
    for (const [leg, joint] of [
      ['front', 'carpal'],
      ['hind', 'hock'],
    ]) {
      assert.equal(nodes[leg + side].parent, 'torso')
      assert.equal(nodes[joint + side].parent, leg + side)
      const paw = nodes[leg + 'Paw' + side]
      assert.equal(paw.parent, joint + side)
      assert.ok(paw.mesh && paw.length > 0, 'paw lost its carving or pivot')
    }
  }
  assert.ok(
    Object.values(nodes).some((node) => node.painted),
    'missing embedded paint or texture',
  )
})

test('switching styles in Studio downloads the new puppet even without prebuilt models', {
  timeout: 120000,
}, async (t) => {
  const { directory, recipe } = JSON.parse(run(temp(t), 'character', 'create', 'milo'))
  const path = join(directory, recipe)
  const saved = { ...json(path), style: 'vintage-toy' }
  writeFileSync(path, JSON.stringify(saved))
  run(directory, 'build')
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 } })
    const attempted = []
    await context.route('http://studio.local/**', (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('.glb') && route.request().frame().page() !== editor) {
        attempted.push(url.pathname)
        return route.abort()
      }
      return route.fulfill({
        path: join(directory, 'dist', url.pathname === '/' ? 'index.html' : url.pathname),
      })
    })
    const editor = await context.newPage()
    await editor.goto('http://studio.local/')
    await editor.locator('#play:enabled').waitFor()
    const [page] = await Promise.all([
      context.waitForEvent('page'),
      editor.getByRole('button', { name: 'Proof saved recipe' }).click(),
    ])
    page.setDefaultTimeout(12000)
    await page.locator('a[aria-current="page"]').waitFor()
    assert.equal(await page.locator('a[aria-current="page"]').textContent(), 'Vintage toy')
    const [proof] = await Promise.all([page.waitForEvent('download'), page.getByText('Save PNG').click()])
    assert.equal(proof.suggestedFilename(), 'milo-vintage-toy.png')
    assert.equal(readFileSync(await proof.path()).readUInt32BE(16), 1200)
    await page.getByRole('link', { name: 'Felt' }).click()
    const [model] = await Promise.all([page.waitForEvent('download'), page.getByText('Save GLB').click()])
    assert.equal(model.suggestedFilename(), 'milo-felt.glb')
    assert.equal(readFileSync(await model.path()).toString('ascii', 0, 4), 'glTF')
    assert.deepEqual(attempted, [])
    assert.deepEqual(json(path), saved)
    await page.goto('http://studio.local/?sculpt=clay&engine=blender')
    await page.locator('body[data-error]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('a[download]').count(), 0)
  } finally {
    await browser.close()
  }
})
