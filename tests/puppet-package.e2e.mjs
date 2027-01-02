import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { chromium, webkit } from 'playwright'
import { once } from 'node:events'
import { json, temp } from './helpers.mjs'

// Install the CLI separately so its dependencies cannot satisfy the SDK consumer.
async function editInStudio(t) {
  const tools = temp(t)
  const project = temp(t)
  const archive = resolve('naiveit-' + json('packages/cli/package.json').version + '.tgz')
  assert(statSync(archive).size < 2500000)
  execFileSync('npm', ['install', '--no-fund', '--no-audit', '--prefer-offline', archive], { cwd: tools })
  const bin = join(tools, 'node_modules/.bin/naiveit')
  const installed = join(tools, 'node_modules/naiveit')
  assert.deepEqual(Object.keys(json(join(installed, 'package.json')).bin), ['naiveit'])
  assert.deepEqual(readdirSync(join(installed, 'packages')).toSorted(), ['cli', 'game'])
  for (const [mode, ...flags] of [['skit'], ['flair', '--scene', 'flair'], ['2d', '--2d'], ['3d', '--3d']]) {
    const output = execFileSync(bin, ['create', mode, ...flags, '--no-install'], { cwd: project })
    assert.equal(JSON.parse(output.toString()).mode, mode)
  }
  execFileSync(bin, ['character', 'create', 'postie', '--base', 'courier'], { cwd: project, stdio: 'pipe' })
  const cwd = join(project, 'postie')
  const server = spawn(bin, ['dev', '--port', '0'], { cwd, stdio: ['ignore', 'pipe', 'inherit'] })
  const browser = await chromium.launch()
  try {
    const [data] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(15000) })
    const { url } = JSON.parse(data.toString())
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const requests = []
    await page.route('**/*', (route) => {
      const path = route.request().url()
      requests.push(path)
      return path.startsWith(url) ? route.continue() : route.abort()
    })
    page.setDefaultTimeout(15000)
    await page.goto(url)
    await page.waitForSelector('#play:enabled')
    assert(!requests.some((path) => /cap-editor|carve-worker|sculta.*wasm/.test(path)))
    await page.selectOption('#finish', 'weathered')
    await page.tap('[data-panel=environment]')
    const boards = await page.locator('canvas').screenshot()
    await page.selectOption('#ground', 'meadow')
    assert(!boards.equals(await page.locator('canvas').screenshot()), 'Meadow must replace the boards')
    await page.tap('[data-panel=acting]')
    await page.selectOption('#action', 'mishap')
    const beat = (name) => page.getByRole('button', { name, exact: true }).tap()
    await beat('Bump')
    const frame = () => page.locator('canvas').screenshot()
    const plain = await frame()
    await page.check('#impact')
    const enhanced = await frame()
    assert(!plain.equals(enhanced), 'Impact must be visible at the cap bump')
    await beat('Crooked')
    await beat('Bump')
    assert(enhanced.equals(await frame()), 'Seeking back must reproduce the impact and the wind')
    const watch = new URL(await page.locator('#watch').getAttribute('href'), page.url())
    assert.equal(watch.searchParams.get('finish'), 'weathered')
    assert.equal(watch.searchParams.get('impact'), 'true')
    assert.equal(watch.searchParams.get('ground'), 'meadow')
    const [recipe] = await Promise.all([page.waitForEvent('download'), page.tap('#save-recipe')])
    const saved = json(await recipe.path())
    assert.equal(saved.finish, 'weathered')
    assert.equal(saved.impact, true)
    assert.equal(saved.ground, 'meadow')
    await page.selectOption('#action', 'performance')
    await page.tap('[data-panel=carve]')
    await page.waitForSelector('#download-glb:enabled')
    const times = []
    for (const id of ['brim', 'crown']) {
      const elapsed = await page.evaluate(async (fieldId) => {
        const field = document.getElementById(fieldId)
        const start = performance.now()
        field.value = field.max
        field.dispatchEvent(new Event('input', { bubbles: true }))
        while (document.querySelector('#download-glb').disabled) {
          if (performance.now() - start > 10000) throw Error('Edit timeout')
          await new Promise(requestAnimationFrame)
        }
        await new Promise(requestAnimationFrame)
        return Math.round(performance.now() - start)
      }, id)
      times.push(elapsed)
    }
    console.log('Studio warm edits through next frame (ms)', times)
    await page.getByRole('button', { name: 'Bow', exact: true }).tap()
    assert.equal(await page.inputValue('#time'), '3220')
    async function save(id) {
      const [file] = await Promise.all([page.waitForEvent('download'), page.tap('#download-' + id)])
      return readFileSync(await file.path())
    }
    const bytes = await save('glb')
    const code = (await save('source')).toString()
    assert.match(code, /def brimScale\(\) = 1.25/)
    assert.match(code, /def crownScale\(\) = 1.35/)
    assert(!bytes.equals(readFileSync(join(cwd, 'public/models/cap.glb'))))
    writeFileSync(join(cwd, 'src/recipe.json'), JSON.stringify(saved))
    execFileSync('bun', ['run', 'build'], { cwd, stdio: 'pipe' })
    return { code, bytes }
  } finally {
    server.kill()
    await browser.close()
  }
}

test('an independent npm consumer paints and mounts a carved cap', { timeout: 180000 }, async (t) => {
  const cwd = temp(t)
  const name = '@naiveit/puppet'
  execFileSync('npm', ['pack', '--silent', '--pack-destination', cwd], { cwd: resolve('packages/puppet') })
  const [archive] = readdirSync(cwd)
  writeFileSync(join(cwd, 'package.json'), '{"private":true,"type":"module"}')
  const install = (...args) =>
    execFileSync('npm', ['install', '--no-fund', '--no-audit', '--prefer-offline', ...args], { cwd })
  install('./' + archive)
  const lock = json(join(cwd, 'package-lock.json')).packages
  assert.deepEqual(Object.keys(lock).toSorted(), ['', 'node_modules/' + name, 'node_modules/three'])
  assert.deepEqual(Object.keys(lock['node_modules/' + name].peerDependencies), ['three'])

  // Resolve the public exports with plain Node, including assets served separately.
  const entries = [
    'three',
    'three/addons/loaders/GLTFLoader.js',
    name,
    name + '/hands',
    name + '/choreo',
    name + '/carve',
    name + '/carve-worker',
    name + '/sculta.wasm',
  ]
  const imports = JSON.parse(
    execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        `
    import { relative } from 'node:path'
    import { fileURLToPath } from 'node:url'
    import { bindRig } from '@naiveit/puppet'
    import { poses } from '@naiveit/puppet/hands'
    import { sampleKeys } from '@naiveit/puppet/choreo'
    if(typeof poses !== 'function'||sampleKeys(50,[[0,0],[100,1]])[0]!==0.5)throw Error('Missing motion helpers')
    if (typeof bindRig !== 'function') throw Error('Missing ESM runtime')
    console.log(JSON.stringify(Object.fromEntries(${JSON.stringify(entries)}.map(id =>
      [id, '/' + relative(process.cwd(), fileURLToPath(import.meta.resolve(id)))]))))
  `,
      ],
      { cwd, encoding: 'utf8' },
    ),
  )
  install('--save-dev', '@types/three@0.188.0')
  writeFileSync(
    join(cwd, 'main.ts'),
    `
    import { Group, Mesh, Vector3 } from 'three'
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
    import { alignSockets, bindRig, buildSkeleton, disposePuppet, effect, limb, limbIK, paintCast, retarget, socket } from '@naiveit/puppet'
    // A differently sized actor should follow a solved arm, even in a standalone install.
    function actor(length: number) {
      return buildSkeleton({ joints: [{ name: 'body' }] },
        limb('arm', 'body', ['shoulder', 'elbow', 'hand'], [[0,0,0],[0,-length,0],[0,-length,0]]))
    }
    const driver = actor(1), follower = actor(0.5)
    const motion = retarget(driver, follower)
    const target = new Vector3(1, -1, 0)
    limbIK(driver, 'arm').solve(target, new Vector3(0,0,1))
    motion.apply()
    const hand = follower.joint('hand').getWorldPosition(new Vector3())
    if (hand.distanceTo(target.multiplyScalar(0.5)) > 1e-6) throw Error('Retargeted hand missed')
    export async function mount(source: string) {
      const { createCarver } = await import('@naiveit/puppet/carve')
      const carver = createCarver(() => new Worker(import.meta.resolve('@naiveit/puppet/carve-worker'), {type: 'module'}),
        import.meta.resolve('@naiveit/puppet/sculta.wasm'))
      try {
        const [stale, bad] = await Promise.allSettled([carver.carve(source), carver.carve('bad = loft(')])
        if (stale.status !== 'rejected' || stale.reason.name !== 'AbortError') throw Error('Stale result')
        if (bad.status !== 'rejected' || !bad.reason.message.includes('line 1')) throw Error('Missing syntax error')
        const bytes = await carver.carve(source)
        const reference = new Uint8Array(await (await fetch('/reference.glb')).arrayBuffer())
        if (reference.length !== bytes.length || !reference.every((value, i) => value === bytes[i])) {
          throw Error('Browser output differs from build-time cap')
        }
        const { scene } = await new GLTFLoader().parseAsync(reference.buffer, '')
        paintCast(scene, { finish: 'weathered' })
        const hit = effect(scene, 'impact')
        hit.sample(870 - 830)
        if (!hit.group.visible) throw Error('Missing impact')
        hit.dispose()
        if (hit.group.parent) throw Error('Leaked impact')
        const rig = bindRig(scene, { Hat: {at:[0,0,0], parts:['crown','visor','hatband','welting','badge','badgeInset']} })
        const crown = rig.part('crown')
        if (!(crown instanceof Mesh) || !crown.material.map?.isDataTexture) throw Error('Missing shared Three.js paint')
        const stage = new Group()
        stage.add(scene)
        const grip = socket(stage, [0,1.6,0], [0.5,0,0])
        const contact = socket(scene, [0,0,0])
        alignSockets(scene,contact,grip)
        rig.joint('Hat').rotation.x = 0.2
        const error = contact.getWorldPosition(new Vector3()).distanceTo(grip.getWorldPosition(new Vector3()))
        disposePuppet(scene)
        return error
      } finally {
        carver.dispose()
      }
    }
  `,
  )
  execFileSync(
    resolve('node_modules/.bin/tsc'),
    ['--strict', '--target', 'es2023', '--module', 'nodenext', 'main.ts'],
    { cwd, stdio: 'inherit' },
  )
  const { code: source, bytes } = await editInStudio(t)
  const { exportMesh } = await import(Bun.resolveSync('sculta-3d', resolve('packages/puppet')))
  assert(bytes.equals(await exportMesh(source, 'glb', { scene: true, strict: true })))
  writeFileSync(join(cwd, 'reference.glb'), bytes)
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      const page = await browser.newPage()
      const origin = 'https://consumer.test'
      const requests = []
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url())
        requests.push(url.pathname)
        if (url.origin !== origin) return route.abort()
        if (url.pathname === '/')
          return route.fulfill({
            contentType: 'text/html',
            body: '<script type="importmap">' + JSON.stringify({ imports }) + '</script>',
          })
        return route.fulfill({ path: join(cwd, url.pathname) })
      })
      await page.goto(origin)
      await page.evaluate(async () => void (await import('/main.js')))
      assert(!requests.some((path) => /carve|wasm/i.test(path)), 'runtime loaded the compiler')
      const error = await page.evaluate(async (text) => (await import('/main.js')).mount(text), source)
      assert(error < 1e-8)
    } finally {
      await browser.close()
    }
  }
})
