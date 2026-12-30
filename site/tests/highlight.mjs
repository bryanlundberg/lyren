// Run after building the site. LYREN_BENCH=1 also prints medians.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { LineIndex, tokenize, createTokenizer } from '../../lyren/std/web/highlight.js'

const wasm = new WebAssembly.Module(readFileSync(
  process.env.LYREN_TOKENS_WASM ?? new URL('../public/playground/wasm/tokens.wasm', import.meta.url)
))

function apply(index, source) {
  const patch = index.update(source)
  const job = index.pending()
  if (job) index.apply(job, tokenize(wasm, job.source))
  return { patch, job }
}

function combined(index) {
  const out = []
  index.rows.forEach((row, i) => {
    assert.equal(row.active, true)
    assert.equal(row.last, i === index.rows.length - 1)
    assert.equal(index.starts[i], out.length)
    assert.equal(row.text.length, row.classes.length)
    out.push(...row.classes)
    if (!row.last) out.push(0)
  })
  return Uint8Array.from(out)
}

test('only changed lines are scanned and old worker replies cannot paint replaced rows', () => {
  const index = new LineIndex()
  index.update('let x\nlet y\nlet z')
  const first = index.pending()
  const [left, , right] = first.rows
  index.update('let x\n// 新しい\nlet z')
  assert.deepEqual(index.apply(first, tokenize(wasm, first.source)), [left, right])
  const edit = index.pending()
  assert.equal(edit.source, '// 新しい')
  index.apply(edit, tokenize(wasm, edit.source))
  assert.equal(index.pending(), null)
  const source = 'let x\nlet z'
  const result = apply(index, source)
  assert.equal(result.job, null)
  assert.deepEqual(index.rows, [left, right])
  assert.deepEqual(combined(index), tokenize(wasm, source))
})

test('UTF-16 ranges include both surrogate units and preserve keyword boundaries', () => {
  const text = 'let a := "琴𠮷" // hi\r\nu32 let_more'
  const kinds = tokenize(wasm, text)
  assert.equal(kinds.length, text.length)
  assert.deepEqual([...kinds.slice(0, 4)], [1, 1, 1, 0])
  const pos = text.indexOf('琴')
  assert.deepEqual([...kinds.slice(pos, pos + 4)], [4, 4, 4, 4])
  assert.equal(kinds[text.indexOf('hi')], 5)
  assert.equal(kinds[text.indexOf('u32')], 2)
  assert.equal(kinds[text.lastIndexOf('let')], 0)
  assert.throws(() => tokenize(wasm, '琴'.repeat(27307)), RangeError)
})

test('incremental matches whole-file after 512 seeded Unicode insertions and deletions', () => {
  let seed = 812831
  const random = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  let text = 'let r := "quote\\\n// test\n'
  const index = new LineIndex()
  const inserts = ['"""', '"""\n', '\n"""', 'raw ', '${', '}', '𠮷', '\r\n', '\n', '\n\n', '"', 'let', ' // ', 'λ', '漢',
    '\\', 'true', ' ', 'b', '\udc00', '\ud800', '1', '', '->', 'u32', '\0']
  for (let i = 0; i < 512; i++) {
    const from = random(text.length + 1)
    const insert = inserts[random(inserts.length)]
    text = text.slice(0, from) + insert + text.slice(from + random(4))
    apply(index, text)
    assert.equal(index.rows.map(r => r.text).join('\n'), text)
    assert.deepEqual(combined(index), tokenize(wasm, text), 'edit ' + i)
  }
})

if (process.env.LYREN_BENCH === '1') {
  test('warm single-line edit, including line diff, encoding, Wasm and class update', t => {
    const row = 'let observe := | (n : u32) -> n + 42  // プレイグラウンド'
    const source = (row + '\n').repeat(Math.floor(60000 / Buffer.byteLength(row + '\n')))
    const mid = source.indexOf('42', source.length >> 1)
    const other = source.slice(0, mid) + '43' + source.slice(mid + 2)
    const index = new LineIndex()
    apply(index, source)
    const full = [], edits = []
    const median = values => values.sort((a,b) => a-b)[values.length >> 1]
    for (let i = 0; i < 36; i++) {
      const text = i % 2 ? source : other
      const start = performance.now()
      const all = tokenize(wasm, text)
      const middle = performance.now()
      const { job } = apply(index, text)
      const stop = performance.now()
      assert.equal(job.rows.length, 1)
      assert.equal(Buffer.byteLength(job.source), Buffer.byteLength(row))
      assert.deepEqual(combined(index), all)
      if (i >= 5) {
        full.push(middle - start)
        edits.push(stop - middle)
      }
    }
    t.diagnostic(JSON.stringify({
      node: process.version, samples: full.length, lines: index.rows.length,
      fullBytes: Buffer.byteLength(source), editBytes: Buffer.byteLength(row),
      wholeMs: median(full), editMs: median(edits)
    }))
  })
}

test('a text between three quotes goes over rows, and code in ${ } has texts of its own', () => {
  const index = new LineIndex()
  apply(index, 'let a := 1\nlet b := 2\nlet c := 3')
  const { job } = apply(index, 'let a := """\nlet b := 2\n"""')
  assert.equal(job.rows.length, 3)
  assert.deepEqual([...index.rows[1].classes], Array(10).fill(4))
  assert.equal(apply(index, 'let a := """\nlet b := "\n"""').job.source, '"""\nlet b := "')
  assert.equal(index.rows[1].classes[0], 4)
  apply(index, 'let a := 1\nlet b := "\n"""')
  assert.equal(index.rows[1].classes[0], 1)
  const text = 'println "${left 6 "${name}"} let"'
  const kinds = tokenize(wasm, text)
  assert.deepEqual([kinds[text.indexOf('6')], kinds[text.indexOf('name')]], [3, 0])
  assert.equal(kinds[text.indexOf('let')], 4)
  assert.equal(tokenize(wasm, 'option.map')[0], 0)
})

test('a raw text has no code in it, and three quotes end a text only where a row begins', () => {
  const kinds = text => tokenize(wasm, text)
  const at = (text, word) => kinds(text)[text.indexOf(word)]
  assert.equal(at('let a := raw "${true} \\" + 7', 'true'), 4)
  assert.equal(at('let a := raw "${true} \\" + 7', '7'), 3)
  assert.equal(at('let a := draw "${true}"', 'true'), 3)
  assert.equal(at('let a := raw """\n${true}\n"""\n7', 'true'), 4)
  assert.equal(at('let a := raw """\n${true}\n"""\n7', '7'), 3)
  assert.equal(at('let a := """\nb"""c\n  """\n7', 'c'), 4)
  assert.equal(at('let a := """\nb"""c\n  """\n7', '7'), 3)
  assert.equal(at('let a := """b""" + 7', '7'), 3)
  const index = new LineIndex()
  const rows = (a, b) => `raw """\n${a}\n"""\n7\n"""\n${b}\n"""`
  apply(index, rows('${true}', '${true}'))
  index.update(rows('${false}', '${true}'))
  const { job } = apply(index, rows('${false}', '${false}'))
  assert.equal(job.source, 'raw """\n${false}\n"""\n"""\n${false}')
  assert.deepEqual([index.rows[1].classes[2], index.rows[5].classes[2]], [4, 3])
})

test('undo cache survives transfer and distinguishes equal-width edits', () => {
  const scan = createTokenizer(wasm)
  const first = scan('let x')
  structuredClone(first, { transfer: [first.buffer] })
  assert.equal(first.byteLength, 0)
  assert.deepEqual(scan('let x'), tokenize(wasm, 'let x'))
  assert.notDeepEqual(scan('get x'), scan('let x'))
})

// The editor of the Playground on a small DOM, with the scanner in place of its worker.
function playground(text) {
  class Node {
    constructor(value = '') { this.value = value; this.children = []; this.style = {} }
    get textContent() { return this.value + this.children.map(c => c.textContent).join('') }
    set textContent(value) { this.value = value }
    append(child) { this.insertBefore(child, null) }
    insertBefore(child, anchor) {
      const pos = anchor ? this.children.indexOf(anchor) : this.children.length
      const entries = child.fragment ? child.children : [child]
      this.children.splice(pos, 0, ...entries)
      for (const el of entries) el.parent = this
    }
    replaceChildren(child) { this.children = []; if (child) this.append(child) }
    remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1) }
    addEventListener() {}
  }
  const nodes = {}
  const get = id => nodes[id] ??= new Node()
  const document = {
    getElementById: get, querySelector: get, documentElement: { lang: 'ja' },
    createTextNode: value => new Node(value), createElement: () => new Node(),
    createDocumentFragment: () => Object.assign(new Node(), { fragment: true })
  }
  const requests = []
  class Worker {
    postMessage(source) {
      requests.push(() => this.onmessage({ data: tokenize(wasm, source) }))
    }
  }
  const source = get('source'), marks = get('marks')
  source.value = text
  source.selectionStart = source.selectionEnd = 0
  const path = new URL('../public/playground/insight.js', import.meta.url)
  const script = readFileSync(path, 'utf8').replace(/^import .*$/gm, '')
    .replace('export function connect', 'function connect').replace('import.meta.url', '""')
  const createCard = () => ({ show() {}, hide() {}, leave() {} })
  const context = {
    document, window: new Node(), Event, Worker, LineIndex, createTokenizer, createCard
  }
  runInNewContext(script, context)
  const controls = context.connect({ onEdit() {} })
  const edit = text => { source.value = text; controls.refresh() }
  return { source, marks, requests, edit }
}

test('Playground edits retain untouched DOM and recover from the plain-text fallback', () => {
  const { source, marks, requests, edit } = playground(
    'let a := 1\nlet b := 2\nlet c := 3\n'
  )
  requests.shift()()
  const first = marks.children[0], third = marks.children[2]
  edit('let a := 1\n// 琴\nlet c := 3\n')
  edit('let a := 1\n// 𠮷\nlet c := 3\n')
  while (requests.length) requests.shift()()
  assert.equal(marks.textContent, source.value + '\u200b')
  assert.equal(first, marks.children[0])
  assert.equal(third, marks.children[2])
  assert.equal(marks.children[1].children[0].className, 't5')
  edit('a\n'.repeat(9000))
  assert.equal(marks.textContent, source.value)
  edit('let x := 2')
  requests.shift()()
  assert.equal(marks.textContent, source.value)
})

test('Escape lets the next Tab leave the editor in either direction', () => {
  const { source } = playground('  let a := 1')
  source.focus = () => {}
  source.selectionStart = source.selectionEnd = 5
  source.setSelectionRange = (from, to) => {
    source.selectionStart = from
    source.selectionEnd = to
  }
  source.setRangeText = (text, from, to) => {
    source.value = source.value.slice(0, from) + text + source.value.slice(to)
  }
  source.dispatchEvent = () => source.oninput()
  // Whether the editor takes the last of these keys for itself.
  const taken = (...keys) => keys.map(key => {
    let held = false
    source.onkeydown({ key, shiftKey: keys.includes('Shift'), preventDefault() { held = true } })
    return held
  }).at(-1)
  assert.equal(taken('Escape', 'Tab'), false)
  assert.equal(taken('Escape', 'Shift', 'Tab'), false)
  assert.equal(source.value, '  let a := 1')
  assert.equal(taken('Shift', 'Tab'), true)
  assert.equal(source.value, 'let a := 1')
  assert.equal(taken('Escape', 'a', 'Tab'), true)
})
