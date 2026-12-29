// Compare both routes to a workshop. S0 reads the selected input from
// stdin, while the full program carries a string literal in its source.
const assert = require('node:assert/strict')

module.exports = function tutorial({ test, example, ask, full }) {
  async function output(code, expected) {
    const reply = await full('run', code)
    assert.ok(reply.ok, reply.error)
    assert.equal(reply.output, expected)
    assert.equal(reply.written, Buffer.byteLength(expected))
  }

  async function compare(name, cases) {
    const source = example('full/' + name)
    for (const [input, expected] of cases) {
      const original = await ask('run', example(name), input)
      assert.ok(original.ok, original.error)
      assert.equal(original.output, expected)
      const edit = source.replace(/^let input := ".*"$/m, () => 'let input := ' + JSON.stringify(input))
      await output(edit, expected)
    }
  }

  test('tutorial workshops preserve gaps, partial words and ASCII case', async () => {
    await compare('count', [
      ['', '0 0 0\n'], ['A B\nC\n', '2 3 6\n'], ['A  B\nC\n', '2 3 7\n'],
      ['A,B\nC\n', '2 2 6\n'], ['one t', '0 2 5\n'], ['wo\nthree\n', '2 2 9\n'],
      ['red.blue', '0 1 8\n'], ['red\tblue', '0 2 8\n'], ['あ\r\n', '1 1 5\n']
    ])
    await compare('uppercase', [
      ['', ''], ['az-19 B', 'AZ-19 B'], ['`az{', '`AZ{'], ['あéx', 'あéX']
    ])
    const name = example('full/uppercase').replace('hello, playground\\n', 'ax 3x4 3xa')
    const first = name.replace('  | byte when', '  | 120 -> 120\n  | byte when')
    const last = name.replace('  | byte -> byte', '  | 120 -> 120\n  | byte -> byte')
    await output(first, 'Ax 3x4 3xA')
    await output(last, 'AX 3X4 3XA')
  })

  test('tutorial workshops stop at the first refused frame and count bytes', async () => {
    await compare('frames', [
      ['', ''], ['0:,', '\n'], ['9:cut short,', 'cut short\n'],
      ['3:a,b,1:X,', 'a,b\nX\n'], ['3:a\nb,1:X,', 'a\nb\nX\n'],
      ['3:あ,', 'あ\n'], ['1:あ,', 'error at byte 3: no comma\n'],
      ['1:A,\n4:xx,', 'A\nerror at byte 7: frame past the input\n'],
      [':', 'error at byte 0: no length\n'], ['a', 'error at byte 0: not a digit\n'],
      ['33', 'error at byte 2: no colon\n'], ['2:ab!', 'error at byte 4: no comma\n'],
      ['1025:', 'error at byte 0: length over the buffer\n'],
      ['1:A,' + '\n'.repeat(1020), 'A\n'],
      ['1:A,' + '\n'.repeat(1021), 'input over 1024 bytes\n']
    ])
  })

  test('tutorial workshops distinguish a supplied length and a typed identifier', async () => {
    const messages = example('full/clauses')
    await output(messages.replace('(body "lyren")', '(length 5)'), 'zero\nsome bytes\n')
    const one = messages.replace('  | _ ->', '  | 1 -> "one byte"\n  | _ ->')
    await output(one.replace('(body "")', '(body "0")').replace('(body "lyren")', '(length 0)'),
      'one byte\nzero\n')
    const byline = example('full/identifiers')
    await output(byline.replace('user 7', 'user 9'), 'post 42 by user 9\n')
    await output(byline.replace('by ${show_user author}', 'by ${show_user author} / ${show_post reply}'),
      'post 42 by user 7 / post 42\n')
    for (const bad of [
      messages.replace('  | _ -> "some bytes"\n', ''),
      byline.replace('show_user author', 'show_user reply')
    ]) {
      const result = await full('check', bad)
      assert.equal(result.ok, false)
      assert.equal(result.diagnostics[0].code, 'N30')
    }
  })

  test('postfix pops the right operand first and discards only a refused line', async () => {
    await compare('postfix', [
      ['', ''], ['   \n\n 8 ', '8\n'], ['1 7 3 * +\n10 2-\n7 2/', '22\n8\n3\n'],
      ['0 1 -\n999999999 9 *', '4294967295\n410065399\n'],
      ['000000009\n1 2+3*\n7 0/ignored\n8', '9\n9\nerror: division by zero\n8\n'],
      ['0 /\n0 0 /\n1234567890', 'error: missing operand\nerror: division by zero\n' +
        'error: number over nine digits\n'],
      ['0000000000 1 +\n9', 'error: number over nine digits\n9\n'],
      ['1 2 0 / 3 +\n4\n+ 5\n6', 'error: division by zero\n4\nerror: missing operand\n6\n'],
      ['1 2\nx\n3\t4 +\n5', 'error: missing operator\nerror: unexpected byte\n' +
        'error: unexpected byte\n5\n']
    ])
  })

  test('shared rows count once per edge and only refer backwards', async () => {
    const rows = example('full/tree')
    await output(rows, 'A')
    await output(rows.replace('leaf 1,', 'leaf 2,'), 'B')
    await output(rows.replace('leaf 15', 'leaf 16'), 'C')
    await output(rows.replace('leaf 1,', 'leaf 63,'), '\x7f')
    await output(rows.replace('leaf 1,', 'leaf 64,'), '128')
    await output(rows.replace('branch (2, 3)', 'branch (4, 3)'), 'expected an earlier row')
    await output(rows.replace('rows[0..6]', 'rows[0..0]'), 'empty tree')
  })

  test('a selected byte needs valid text and a call needs a known name', async () => {
    const pick = example('full/example')
    await output(pick, 'A\n')
    await output(pick.replace('choose true', 'choose false'), 'B\n')
    await output(pick.replace('-> 65', '-> 195'), 'incomplete character\n')
    const bad = example('full/unknown')
    const reply = await full('check', bad)
    assert.equal(reply.ok, false)
    const { code, line, column, start, end } = reply.diagnostics[0]
    assert.deepEqual([code, line, column], ['N30', 11, 18])
    assert.equal(bad.slice(start, end), 'total')
    await output(bad.replace('total 64', 'next 64'), 'A')
  })
}
