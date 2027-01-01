import { networkInterfaces } from 'node:os'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import QRCode from 'qrcode'
import { build, preview, createServer, type PreviewServer } from 'vite'
import { runBun } from './project.ts'

async function lanAddress() {
  const addresses = Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((ip) => !ip.internal && ip.family === 'IPv4')
    .map((ip) => ip.address)
  if (!addresses.length) throw Error('No active LAN IPv4 address. Connect to Wi-Fi or omit --lan.')
  const host = process.env.NAIVEMATION_HOST ?? process.env.WGL_HOST
  if (host) {
    if (!addresses.includes(host)) throw Error('NAIVEMATION_HOST must be a local IPv4 address.')
    return host
  }
  // A UDP connect chooses the default route without sending a datagram.
  const socket = createSocket('udp4')
  try {
    socket.connect(9, '192.0.2.1')
    await once(socket, 'connect')
    const ip = socket.address().address
    if (addresses.includes(ip)) return ip
  } catch {
    /* local-only Wi-Fi may have no default route */
  } finally {
    socket.close()
  }
  return addresses[0]
}

export async function dev(lan: boolean, port: number, prepare?: string[]) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Invalid port')
  const host = lan ? await lanAddress() : '127.0.0.1'
  const options = { host, port, strictPort: true }
  if (prepare) runBun(prepare)
  if (!lan) {
    const server = await createServer({ server: options, logLevel: 'warn' })
    await server.listen()
    return { url: server.resolvedUrls?.local[0] }
  }
  // Keep project sources, original art and tool state out of the LAN preview.
  const watcher = await build({ base: './', logLevel: 'error', build: { watch: {} } })
  if (!('on' in watcher)) throw Error('Vite watch mode unavailable')
  let server: PreviewServer | undefined
  try {
    await new Promise<void>((ready, fail) => {
      watcher.on('event', (event) => {
        if (event.code === 'END') ready()
        if (event.code === 'ERROR') {
          console.error(event.error.message)
          fail(event.error)
        }
        if (event.code === 'BUNDLE_END') void event.result.close()
      })
    })
    server = await preview({ appType: 'mpa', logLevel: 'silent', preview: options })
    const address = server.httpServer.address()
    if (!address || typeof address === 'string') throw Error('No HTTP address')
    const url = 'http://' + host + ':' + address.port + '/'
    mkdirSync('.scratch', { recursive: true })
    const qr = '.scratch/qr.png'
    writeFileSync(qr, await QRCode.toBuffer(url, { width: 432 }))
    console.error(await QRCode.toString(url, { type: 'terminal', small: true }))
    console.error('Open on the same Wi-Fi. Reload after edits. Ctrl+C stops sharing.')
    return { url, qr }
  } catch (e) {
    const cleanup = await Promise.allSettled([server, watcher].map(async (resource) => resource?.close()))
    for (const result of cleanup) {
      if (result.status === 'rejected') console.error('Preview cleanup failed:', result.reason)
    }
    throw e
  }
}
