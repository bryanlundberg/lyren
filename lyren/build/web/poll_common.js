// Only a suspending env.control call can grant the next poll a fresh budget.
function renewal(fuel) {
  if (fuel === 'total') return 0
  if (fuel === 'per-poll') return 1
  throw new TypeError("fuel must be 'total' or 'per-poll'")
}

async function delay(seconds, nanos, signal) {
  let ms = seconds * 1000 + Math.ceil(nanos / 1_000_000)
  while (ms > 0 && !signal?.aborted) {
    const chunk = Math.min(ms, 0x7fff_ffff)
    await timeout(chunk, signal)
    ms -= chunk
  }
}
