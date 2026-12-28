// Check beside the generated app.js, app.d.ts and raw.d.ts.
import { run, type RunOptions } from './app.js'
import type { PollImports, PollExports } from './raw.d.ts'

const options: RunOptions = {
  wasm: new Uint8Array(8),
  wait: async (seconds, nanos) => {
    const ms: number = seconds * 1000 + nanos / 1_000_000
    await new Promise<void>(resolve => setTimeout(resolve, ms))
  },
}
const result: Promise<string> = run(options)
const imports: PollImports = {
  env: {
    wait(s, ns) { console.log(s >>> 0, ns) },
    write(byte) { console.log(byte) },
  },
}
declare const module: WebAssembly.Module
const instance = new WebAssembly.Instance(module, imports)
const { poll } = instance.exports as PollExports
const ticket: number = poll(0)
// @ts-expect-error Poll tickets must be numbers.
poll('0')
// @ts-expect-error No JS entry point is declared for a bare instance.
type RawRun = typeof import('./raw.d.ts').run
// @ts-expect-error A wait gets a numeric duration.
run({ wait: async (seconds: string) => {} })
// @ts-expect-error The result is the transcript, not a numeric main value.
const wrong: Promise<number> = run()

import { run as parallel } from './parallel.js'
import type { PollImports as WorkerImports, PollExports as WorkerExports } from './typed.d.ts'

const answer: Promise<string> = parallel({ ...options, maxWorkers: 2 })
const local: WorkerImports = {
  env: {
    control(op, a, b) {
      if (op === 12) return 0
      if (op === 1) { console.log(a >>> 0, b); return 0 }
      throw new Error('Unexpected worker command')
    },
    write(byte) { console.log(byte) },
  },
}
declare const workerModule: WebAssembly.Module
const child = new WebAssembly.Instance(workerModule, local).exports as WorkerExports
const pc: number = child.pc.value
child.sp.value = pc
const memory: ArrayBufferLike = child.memory.buffer
// @ts-expect-error The default ABI has no worker controls.
run({ maxWorkers: 1 })
// @ts-expect-error Control replies are synchronous.
local.env.control = async () => 0
