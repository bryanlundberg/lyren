// Each command leads a process group of its own. When run() settles, nothing
// in that group still uses the files that the caller removes next.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { basename } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const maxOutput = 32 * 1024 * 1024

// Its message never quotes a child or a fetched file, so a log can show it.
export class Failure extends Error {}

// One SIGTERM lets Git remove its lock files. Signal 0 only asks who is left.
async function endGroup(pid) {
  for (let i = 0; i < 50; i++) {
    try {
      process.kill(-pid, i === 0 ? 'SIGTERM' : i < 20 ? 0 : 'SIGKILL')
    } catch { return }
    await delay(100)
  }
}

export async function run(command, args, { signal, limit = 120_000, ...options }) {
  signal.throwIfAborted()
  const child = spawn(command, args, {
    stdio: ['ignore', 'pipe', 'ignore'], ...options, detached: true
  })
  const chunks = []
  let size = 0, reason, ending
  function stop(why) {
    reason ??= why
    ending ??= endGroup(child.pid).then(() => child.stdout?.destroy())
  }
  const abort = () => stop('was stopped')
  const timer = setTimeout(stop, limit, 'timed out')
  signal.addEventListener('abort', abort)
  child.stdout?.on('data', chunk => {
    size += chunk.length
    if (size > maxOutput) stop('wrote too much output')
    else chunks.push(chunk)
  })
  try {
    const [code, name] = await once(child, 'close')
    if (code === 0 && !reason) return Buffer.concat(chunks).toString()
    stop(name ? 'was ended by ' + name : 'exited with code ' + code)
    await ending
    throw new Failure(basename(command) + ' ' + reason)
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}
