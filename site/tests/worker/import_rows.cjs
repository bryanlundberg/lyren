const assert = require('node:assert/strict')

module.exports = ({ test, example, full }) => {
  test('the importer keeps attempts across an interruption only outside caught', async () => {
    const source = example('full/import_rows')
    const audit = (units, n) => 'audit: ' + units + ' units, attempted ' + n + '\n' +
      'summary: ' + units + ' units in ' + n + ' rows\n'
    const stop = (n, why = 'invalid quantity') =>
      'audit: ' + why + ', attempted ' + n + '\nsummary: ' + why + '\n'
    for (const [rows, expected] of [
      ['', audit(0, 0)],
      ['0', audit(0, 1)],
      ['12\n8\n?\n7\n', stop(3)],
      ['12\n8\n3\n7\n', audit(30, 4)],
      [' 12\r\n 8 \r\n3\r\n7', audit(30, 4)],
      ['\n9', stop(1)],
      ['9\n\n', stop(2)],
      ['1\n2x', stop(2)],
      ['4294967296\n0', stop(1)],
      ['4294967294\n1\n0', audit(4294967295, 3)],
      ['4294967294\n1\n1\n?', stop(3, 'total too large')],
      ['2\n?\n4294967295', stop(2)],
    ]) {
      const program = source.replace(/^let rows := .*$/m, 'let rows := ' + JSON.stringify(rows))
      const result = await full('run', program)
      assert.ok(result.ok, result.error)
      assert.equal(result.output, expected, JSON.stringify(rows))
    }
    const missing = source.replace('load : str -> u32 / get, put, stop', 'load : str -> u32 / get, put')
    const reply = await full('check', missing)
    assert.equal(reply.ok, false)
    assert.equal(reply.diagnostics[0].code, 'N30')
  })
}
