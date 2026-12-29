const assert = require('node:assert/strict')

// BigInt keeps every intermediate result. Compare the first failed step,
// then charge the next image against the last successful balance.
function invoice(budget, input) {
  const limit = 4294967295n
  let left = BigInt(budget)
  function admit(item) {
    const [width, height] = item.split('x').map(BigInt)
    const pixels = width * height
    if (pixels > limit) return 'too many pixels'
    if (4n * pixels > limit) return 'pixel data too large'
    const bytes = 4n * pixels + 54n
    if (bytes > limit) return 'no room for header'
    if (bytes > left) return 'over budget'
    left -= bytes
    return 'accepted'
  }
  const lines = input.map(size => '[' + size + '] ' + admit(size) + '\n')
  return lines.join('') + 'remaining: ' + left.toLocaleString('en-US') + ' bytes\n'
}

module.exports = function bitmaps({ test, example, full }) {
  test('bitmap queue distinguishes overflow from running out of space', async () => {
    const source = example('full/bitmaps')
    async function compare(budget, requests, expected) {
      const code = source.replace(':= 1000000', ':= ' + budget)
        .replace(/^let requests := .*$/m, () => 'let requests := ' + JSON.stringify(requests))
      const reply = await full('run', code)
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.output, expected)
      assert.equal(reply.written, Buffer.byteLength(expected))
    }
    for (const [budget, images] of [
      [1000000, ['40000x30000', '640x480', '320x240', '400x400', '1x1']],
      [4294967295, ['65536x65536', '1073741824x1', '1073741811x1', '1073741810x1', '1x1']],
      [4294967295, ['65535x65536', '1x4294967295', '65535x16384']],
      [58, ['2x1', '1x1', '1x1']], [62, ['1x1', '2x1']], [62, ['2x1', '1x1']],
      [0, ['1x1']], [1000, ['2 x 3', '4 x 2']]
    ]) {
      await compare(budget, images.join(', '), invoice(budget, images))
    }
    await compare(58, ' x4,2x,0x3,3x0,3x1x2,ab,4294967296x1,1x18446744073709551616, 01x1 ,',
      '[x4] width ends without a digit\n[2x] height ends without a digit\n' +
      '[0x3] width must be positive\n[3x0] height must be positive\n' +
      '[3x1x2] height has no digit at offset 1\n[ab] expected width x height\n' +
      '[4294967296x1] width is too large\n[1x18446744073709551616] height is too large\n' +
      '[01x1] accepted\n[] expected width x height\nremaining: 0 bytes\n')
  })
}
