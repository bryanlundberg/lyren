// The worker test owns the browser stand-ins. Reuse it for workshops
// whose sample is a multiline string in the program.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

module.exports = function workshops({ test, example, load, full }) {
  async function workshop(name) {
    const { lessonDialect } = await import('../../public/playground/lessons.js')
    assert.equal(lessonDialect(name), 'full')
    assert.equal(load('examples/' + name + '.in').length, 0)
    const source = example(name)
    const sample = source.match(/let input := """[^]*?"""/)[0]
    async function execute(code) {
      const reply = await full('run', code)
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.written, Buffer.byteLength(reply.output))
      return reply.output
    }
    function run(input) {
      return execute(source.replace(sample, () => 'let input := ' + JSON.stringify(input)))
    }
    const file = path.join(__dirname, '../../guide/examples', name + '.out')
    assert.equal(await execute(source), fs.readFileSync(file, 'utf8'))
    return { run, execute }
  }

  test('the browser lesson rebuilds links and preserves forward history until a visit', async () => {
    const { run } = await workshop('ex-browser')
    const a = '<a href="B">boat</a> <a href="C">town</a>'
    const pages = 'A ' + a + '\nB <a href="C">bus</a>\nC town\n\n'
    const versions = await run(pages + '1 b f 1 q w')
    assert.deepEqual([...versions.matchAll(/^--- (.) /gm)].map(m => m[1]), ['A', 'B', 'A', 'B', 'C'])
    assert.ok(versions.endsWith('> 1\n--- C / 32 cols ---\ntown\n'))
    const failed = await run('A ' + a + '\r\nB boat\r\n\r\n1b2f')
    assert.ok(failed.endsWith('> 2\nPage missing.\n> f\n--- B / 32 cols ---\nboat\n'))
    const title = '--- A / 32 cols ---\n'
    assert.equal(await run('A <p>&lt;x&gt; &amp; <b>a</b>z<br>hey<'), title + '<x> & az\nhey<\n')
    assert.equal(await run('A ' + '<a href="B">x</a>'.repeat(10)),
      title + '[1]x[2]x[3]x[4]x[5]x[6]x[7]x[8]x\n[9]xx\n')
    // A tokenizer chunk can end in the middle of a word. Only layout wraps it.
    for (const length of [31, 32, 33, 63, 64]) {
      const word = 'a'.repeat(length) + '&xy'
      const input = 'A' + 'a'.repeat(length) + '&amp;<i>x</i>y<br>end'
      const wrap = width => word.match(new RegExp('.{1,' + width + '}', 'g')).join('\n')
      assert.equal(await run(input + '\n\nw'), title + wrap(32) + '\nend\n' +
        '> w\n--- A / 20 cols ---\n' + wrap(20) + '\nend\n')
    }
    const visits = await run('A <a href="A">x</a>\n\n' + '1'.repeat(64))
    assert.equal(visits.split(title).length - 1, 64)
    assert.ok(visits.endsWith('> 1\nHistory full.\n'))
    assert.equal(await run('A' + 'a'.repeat(511)),
      title + ('a'.repeat(32) + '\n').repeat(15) + 'a'.repeat(31) + '\n')
    for (const bad of ['A' + 'a'.repeat(512), 'a test', 'A é']) {
      assert.equal(await run(bad), 'Bad page or line too long.\n')
    }
    assert.equal(await run('A old\nA'), 'Missing page A.\n')
  })

  test('the JavaScript lesson parses both arms and scopes each loop iteration', async () => {
    const { run, execute } = await workshop('ex-js')
    assert.ok(Buffer.byteLength(example('ex-js')) <= 12 * 1024)
    const edit = example('ex-js').replace('let rate = 2;', 'rate = 2;')
    assert.equal(await execute(edit), '5\n13\n35\n55\n2\n')
    const count = 'let i=0;while(i<254){i=i+1;}console.log(i);console.log(i);'
    for (const [input, expected] of [
      ['console.log(20-(5-2)*3);console.log(20-5*2-3);', '11\n7\n'],
      ['let A0_9=9;let z1=0;console.log(A0_9);console.log(z1);', '9\n0\n'],
      ['let j=0;while(j<3){let x=7-j;console.log(2*(x-j)-x);j=j+1;}', '7\n4\n1\n'],
      ['console.log(0-(1-2));console.log(3<2<1);', '1\n1\n'],
      ['console.log(1+(2*unknown));', 'Unknown name\n'],
      ['console.log(20 - 5 - 2);console.log(2+3*4<15);', '13\n1\n'],
      ['console.log(0-1);console.log(4294967296);', '4294967295\n0\n'],
      ['let x = 7; { console.log(x); let x = 9; }', 'Uninitialized name\n'],
      ['let x=2;let x=missing;', 'Duplicate declaration\n'],
      ['console.log(1);console.log(bad);', '1\nUnknown name\n'],
      ['console.log(2); if (0) { console.log(2 + ); }', 'Syntax error at byte 41\n'],
      ['if(0){let x=0;let x=9;}else{console.log(123);}', '123\n'],
      ['let x=7;if(1){if(0){x=1;}else{x=2;}}else{x=3;}console.log(x);', '2\n'],
      ['console.log(' + '('.repeat(92) + '3' + ')'.repeat(92) + ');', '3\n'],
      ['console.log(' + Array(93).fill(1).join('+') + ');', '93\n'],
      ['{'.repeat(96) + '}'.repeat(96), ''],
      ['{}'.repeat(96) + ';', 'Too many tokens\n'],
      ['console.log(0);' + ' '.repeat(2033), '0\n'],
      [' '.repeat(2049), 'Input too long\n'],
      [count, '254\n254\n'],
      [count + 'console.log(i);', '254\n254\nStep limit\n'],
      ['while(1){}', 'Step limit\n'],
      ['while(1){console.log(1);}', '1\n'.repeat(100) + 'Output limit\n']
    ]) {
      assert.equal(await run(input), expected)
    }
  })
}
