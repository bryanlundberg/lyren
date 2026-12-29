// Use individual states and a queue, independent of the bit shifts in Lyren.
// Addition of powers of two also keeps bit 31 unsigned in JavaScript.
const assert = require('node:assert/strict')

function explore([capacity, batch, threshold]) {
  if (batch < 1 || batch > capacity || capacity > 30) {
    return 'require 1 <= batch <= capacity <= 30\n'
  }
  const seen = new Set([0])
  const queue = [0]
  function visit(n) {
    if (seen.has(n)) return
    seen.add(n)
    queue.push(n)
  }
  let mask = 0, waiting = 0, stuck = 0, short = false
  for (const n of queue) {
    mask += 2 ** n
    const receive = n + batch <= capacity
    if (receive) visit(n + batch)
    if (n >= threshold) {
      if (n < 2) short = true
      else visit(n - 2)
    } else {
      if (n >= 2) waiting += 2 ** n
      if (!receive) stuck += 2 ** n
    }
  }
  if (short) mask += 2 ** (capacity + 1)
  return [capacity, batch, threshold].join('/') + ': mask ' + mask +
    ', waiting ' + waiting + ', stuck ' + stuck + '\n'
}

module.exports = function header({ test, example, full }) {
  test('header model agrees with the homepage and explores whole batches', async () => {
    const source = example('full/header_model')
    async function check(code, expected) {
      const reply = await full('run', code)
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.output, expected)
      assert.equal(reply.written, Buffer.byteLength(expected))
    }
    await check(source, '3/1/1: mask 31, waiting 0, stuck 0\n' +
      '3/1/2: mask 15, waiting 0, stuck 0\n3/1/3: mask 15, waiting 4, stuck 0\n' +
      '3/2/3: mask 5, waiting 4, stuck 4\n4/3/2: mask 31, waiting 0, stuck 0\n')
    const cases = []
    for (let n = 1; n <= 6; n++) {
      for (let b = 1; b <= n; b++) {
        for (let t = 0; t <= n + 1; t++) cases.push([n, b, t])
      }
    }
    cases.push([30, 1, 0], [30, 30, 30], [30, 13, 2], [30, 2, 4294967295],
      [0, 1, 2], [2, 0, 2], [2, 3, 2], [31, 1, 2], [4294967295, 1, 2])
    for (let i = 0; i < cases.length; i += 24) {
      const rows = cases.slice(i, i + 24)
      const calls = rows.map(row => '    check ' + row.join(' ')).join(';\n')
      await check(source.replace(/    check 3 1 1;[^]*?    check 4 3 2/, calls),
        rows.map(explore).join(''))
    }
  })
}
