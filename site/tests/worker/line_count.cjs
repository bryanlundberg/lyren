const assert = require('node:assert/strict')

module.exports = ({ test, example, full, read }) => {
  test('line counting keeps failures and counts the last unterminated line', async () => {
    const source = example('full/line_count')
    assert.equal(source, read('line_count.lyr'))
    assert.equal(source.split('let count_files :=\n')[1], read('lines.lyr').split('let main :=\n')[1])
    const mon = 'mon.txt has 3 lines\n'
    const tue = 'tue.txt has 2 lines\n'
    const missing = 'warning: wed.txt: there is no such file\n'
    const names = { m: 'mon.txt', t: 'tue.txt', w: 'wed.txt' }
    function withFiles(order) {
      const list = [...order].reduceRight((tail, name) => 'cons ("' + names[name] + '", ' + tail + ')', 'nil')
      return source.replace(/let names : list string := .*/, 'let names : list string := ' + list)
    }
    async function check(program, expected) {
      const result = await full('run', program)
      assert.ok(result.ok, result.error)
      assert.equal(result.output, expected)
    }
    for (const [order, output, status] of [
      ['', '', 0],
      ['mm', mon + mon, 0],
      ['mtw', mon + tue + missing, 1],
      ['mwt', mon + missing + tue, 1],
      ['wmt', missing + mon + tue, 1],
      ['wtw', missing + tue + missing, 1],
    ]) {
      await check(withFiles(order), output + 'status ' + status + '\n')
    }
    for (const [contents, count] of [
      ['', 0], ['\n', 1], ['a', 1], ['a\n', 1], ['a\n\n', 2],
      ['水\r\n風', 2], ['\r\n\r\n', 2], ['a\nb\nc', 3],
    ]) {
      const changed = withFiles('t').replace('"Ada: 8\\nMio: 6"', JSON.stringify(contents))
      const noun = count === 1 ? 'line' : 'lines'
      await check(changed, 'tue.txt has ' + count + ' ' + noun + '\nstatus 0\n')
    }
  })
}
