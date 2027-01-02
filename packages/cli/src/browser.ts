import { Data, Effect } from 'effect'
import { chromium, type Browser, type BrowserType } from 'playwright'

export class BrowserFailure extends Data.TaggedError('BrowserFailure')<{
  engine: string
  stage: 'launch' | 'run' | 'close'
  cause: unknown
}> {
  override get message() {
    return this.engine + ' ' + this.stage + ': ' + String(this.cause)
  }
}

// Keep the browser scoped even when page creation fails or a task is interrupted.
export function withBrowser<A>(
  engine: BrowserType,
  task: (browser: Browser) => Promise<A>,
  options?: Parameters<BrowserType['launch']>[0],
) {
  function step<T>(stage: BrowserFailure['stage'], run: () => Promise<T>) {
    return Effect.tryPromise({
      try: run,
      catch: (cause) => new BrowserFailure({ engine: engine.name(), stage, cause }),
    })
  }
  return Effect.acquireUseRelease(
    step('launch', () =>
      engine.launch(options ?? (engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {})),
    ),
    (browser) => step('run', () => task(browser)),
    (browser) => step('close', () => browser.close()),
  )
}
