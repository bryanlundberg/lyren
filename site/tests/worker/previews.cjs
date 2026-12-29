const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const read = file => fs.readFileSync(path.resolve(__dirname, '../../..', file), 'utf8')
const folder = 'lyren/std/examples/'

module.exports = ({ test, example, full }) => {
  async function run(source, expected) {
    const reply = await full('run', source)
    assert.ok(reply.ok, reply.error)
    assert.equal(reply.output, expected)
    assert.equal(reply.written, Buffer.byteLength(expected))
  }

  test('file previews use the standard library programs and CLI transcripts', async () => {
    const transcript = read(folder + 'transcript.txt')
    for (const name of ['ignored', 'photos', 'setting']) {
      const source = example('full/' + name)
      assert.equal(source, read(folder + name + '.lyr'))
      const block = transcript.split('$ exec --interpret ' + name + '.lyr\n')[1]
      const expected = block.split('[0]\n')[0]
      await run(source, expected)
      for (const lang of ['en', 'ja']) {
        const guide = read('site/guide/std-file.' + lang + '.md')
        const prefix = lang === 'en' ? '' : '/ja'
        assert.ok(guide.includes('](' + prefix + '/playground/?example=full/' + name + ')'))
      }
    }
  })

  test('file previews apply the last matching rule to the right part of the path', async () => {
    const source = example('full/ignored')
    const rules = text => source.replace(/^let rules := .*/m, 'let rules := ' + JSON.stringify(text))
    const other = 'out/a.txt\nout/old copy.txt\nlogs/x/y.log\n'
    await run(rules('*.o\n!keep.o\n'), 'main.c\nkeep.o\n' + other)
    await run(rules('!keep.o\n*.o\n'), 'main.c\n' + other)
    await run(rules('*.o\n!src/*.o\n'), 'main.c\n' + other + 'src/util.o\n')
    await run(rules('out/*\nlogs/*\n'), 'main.c\nmain.o\nkeep.o\nlogs/x/y.log\nsrc/util.o\n')
  })

  test('file previews preserve directory bytes and check the calendar', async () => {
    const source = example('full/photos')
    const name = 'trip/24.12.2026 tree.jpg'
    const rest = '31.02.2026 lake.jpg has no such day\n1.5.2027 party.png -> 2027-05-01 party.png\n'
    const leap = '旅//29.2.2000 木.jpg'
    await run(source.replace(name, leap), leap + ' -> 旅//2000-02-29 木.jpg\n' + rest)
    await run(source.replace(name, '29.2.1900.jpg'), '29.2.1900.jpg has no such day\n' + rest)
    await run(source.replace(name, '29.2.20000.jpg'), rest)
  })

  test('file previews change only the first matching setting and show no diff on replay', async () => {
    const source = example('full/setting')
    const file = text => source.replace(/^let file : str := .*/m, 'let file : str := ' + JSON.stringify(text))
    const header = '--- a/server.conf\n+++ b/server.conf\n'
    await run(file('port = 80\nport = 81\n'),
      header + '@@ -1,2 +1,2 @@\n-port = 80\n+port = 8080\n port = 81\n')
    await run(file('port = 8080\nport = 81\n'), '')
    await run(file('report = 80\n'), header + '@@ -1 +1,2 @@\n report = 80\n+port = 8080\n')
    await run(file(''), header + '@@ -0,0 +1 @@\n+port = 8080\n')
  })
}
