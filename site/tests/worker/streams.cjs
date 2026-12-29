// The reader's fetched sample, edited listing and shared URL all run
// through the same full worker. Exercise the old S0 loop separately.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

module.exports = function streams({ test, example, ask, full }) {
  test('a stream response becomes data in the editable full program', async () => {
    const { lessonProgram, programFragment } = await import('../../public/playground/lessons.js')
    const source = example('streams')
    for (const input of [
      '', 'A.B', 'A.B.', 'Vega..Lyra.\n', '列.é😀', 'x.\r\n\t.\r',
      'a"\\.${total}\x00b', 'あ'.repeat(180) + '.'
    ]) {
      const program = lessonProgram('streams', source, input)
      assert.equal(program.input, '')
      const link = new URLSearchParams(programFragment('full', program.source, '').slice(1))
      const reply = await ask('run', link.get('code'), '', link.get('dialect'))
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.output, input.replaceAll('.', '#'))
      assert.equal(reply.written, Buffer.byteLength(input))
    }
    const edit = lessonProgram('streams', source, 'あ.').source
      .replace('print "#"', 'print "!"')
      .replace('    ()\n', '    print "${count}"\n')
    const reply = await full('run', edit)
    assert.ok(reply.ok, reply.error)
    assert.equal(reply.output, 'あ!4')
  })

  test('the S0 reference still reads stdin and rejects a double equals sign', async () => {
    const source = fs.readFileSync(path.join(__dirname, '../../guide/s0/streams.lyr'), 'utf8')
    const lint = await ask('lint', source)
    assert.ok(lint.ok, lint.error)
    assert.equal(lint.total, 0)
    const run = await ask('run', source, 'Vega..Lyra.\n')
    assert.ok(run.ok, run.error)
    assert.equal(run.output, 'Vega##Lyra#\n')
    const bad = await ask('run', 'let main :=\n  | () -> 1 == 2\n')
    assert.equal(bad.ok, false)
    assert.equal(bad.diagnostics[0].code, 'E8')
  })
}
