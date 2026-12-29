const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

module.exports = ({ test, example, full }) => {
  async function run(source, expected) {
    const reply = await full('run', source)
    assert.ok(reply.ok, reply.error)
    assert.equal(reply.output, expected)
  }

  async function rejected(source, word, position) {
    const reply = await full('check', source)
    assert.equal(reply.ok, false)
    const [d] = reply.diagnostics
    assert.equal(d.code, 'N30')
    assert.equal(source.slice(d.start, d.end), word)
    assert.equal(d.start, position)
  }

  test('a title view keeps the book on loan until its last read', async () => {
    const book = example('full/owners')
    const file = path.resolve(__dirname, '../../../lyren/compiler/examples/next/owners.lyr')
    assert.equal(book, fs.readFileSync(file, 'utf8'))
    await run(book, 'Lyra\nLyra\nvalue 212\n')
    for (const lang of ['en', 'ja']) {
      const guide = path.resolve(__dirname, '../../guide/ownership.' + lang + '.md')
      const blocks = fs.readFileSync(guide, 'utf8').matchAll(/^```lyren\n([^]*?)^```/gm)
      const source = [...blocks].slice(0, 2).map(m => m[1]).join('\n')
      await run(source, 'Lyra\nLyra\nvalue 212\n')
    }
    const owned = book.replace('book -> str :=', 'book -> string :=')
      .replace('string.view b.title', 'b.title')
    await rejected(owned, 'title', owned.indexOf('b.title') + 2)
    const twice = book.replace('shred novel', 'shred novel + shred novel')
    await rejected(twice, 'novel', twice.lastIndexOf('novel'))
    const saved = book.replace('    shred novel', [
      '    let label := title novel',
      '    let pages := shred novel',
      '    println "${label}"',
      '    pages + pages'
    ].join('\n'))
    await rejected(saved, 'novel', saved.lastIndexOf('novel'))
    await run(saved.replace('label := title novel', 'label := "${title novel}"'),
      'Lyra\nLyra\nLyra\nvalue 424\n')
  })

  test('a failed turn leaves the pair empty until the replacement', async () => {
    const turns = example('full/turns')
    const refill = '    p := pair (left := box 4, right := box 5, n := 6);\n'
    const empty = turns.replace(refill, '')
    await rejected(empty, 'p', empty.lastIndexOf('eat p') + 4)
    const both = 'failed 2\nreplacement 456\n'
    const first = '(1, 2, 3)\n'
    const once = first + '(2, 1, 4)\n'
    const twice = once + '(1, 2, 5)\n'
    const step = '    p := turn p\n    report p\n'
    await run(turns, twice + '(2, 1, 6)\nscore 216\n' + both)
    await run(turns.replace(step, ''), twice + 'score 125\n' + both)
    await run(turns.replaceAll(step, ''), first + 'score 123\n' + both)
    await run(turns.replace('| _ -> fail (u8 2)', '| p -> p'),
      twice + '(2, 1, 6)\nscore 216\ncompleted 1\nreplacement 456\n')
  })
}
