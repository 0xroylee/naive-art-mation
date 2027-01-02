import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

export const maximumSeconds = 15 * 60
const stopMessage = '15-minute benchmark limit reached. Partial samples are available in the run directory.'

// All trials in this command share the same deadline, including setup and warm-up.
export function requireTime(seconds: number, remaining = (deadline - Date.now()) / 1000) {
  if (seconds >= remaining)
    throw Error('Benchmark exceeds the remaining 15-minute budget. Reduce the duration or number of loads.')
}

const deadline = Math.min(
  Date.now() + maximumSeconds * 1000,
  Number(process.env.NAIVEIT_BENCH_DEADLINE) || Infinity,
)

// A separate supervisor can interrupt even a blocked synchronous build or install.
export async function supervise(file: string, args: string[], limitMs = maximumSeconds * 1000) {
  const end = Date.now() + limitMs
  const grouped = process.platform !== 'win32'
  const child = spawn(process.execPath, [file, ...args], {
    stdio: 'inherit',
    detached: grouped,
    env: { ...process.env, NAIVEIT_BENCH_DEADLINE: String(end) },
  })
  function signal(sig: NodeJS.Signals) {
    if (!child.pid) return
    try {
      if (grouped) process.kill(-child.pid, sig)
      else child.kill(sig)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
    }
  }
  const stop = () => signal('SIGTERM')
  const interrupt = () => signal('SIGINT')
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', stop)
  let timedOut = false
  const request = setTimeout(
    () => {
      timedOut = true
      stop()
    },
    Math.max(0, limitMs - Math.min(3000, limitMs / 10)),
  )
  const force = setTimeout(() => signal('SIGKILL'), limitMs)
  try {
    const status = await new Promise<number>((ok, fail) => {
      child.once('error', fail)
      child.once('exit', (code) => ok(code ?? 1))
    })
    if (timedOut) {
      console.error(stopMessage)
      return 124
    }
    return status
  } finally {
    clearTimeout(request)
    clearTimeout(force)
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', stop)
  }
}
if (import.meta.main) {
  const [name, ...args] = Bun.argv.slice(2)
  if (name !== 'bench' && name !== 'soak') throw Error('Expected bench or soak')
  process.exitCode = await supervise(
    resolve(import.meta.dir, '..', name === 'bench' ? 'benchmark.ts' : 'soak.ts'),
    args,
  )
}
