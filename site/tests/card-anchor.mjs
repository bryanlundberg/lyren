import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

test('a name removed while its card loads does not open a tooltip', async () => {
  const script = readFileSync(new URL('../public/cards.js', import.meta.url), 'utf8')
  let appended = 0
  const card = {
    style: { setProperty() {} }, classList: { toggle() {} },
    setAttribute() {}, addEventListener() {}, remove() {}
  }
  const context = {
    document: { documentElement: { lang: 'en' }, createElement: () => card,
      body: { append() { appended++ } } },
    TextEncoder, TextDecoder, Uint8Array, setTimeout, clearTimeout,
    innerWidth: 800, innerHeight: 600, addEventListener() {},
    WebAssembly: { compile: async () => null },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }),
    run: () => new TextEncoder().encode('<p>card</p>')
  }
  runInNewContext(script.replace(/^import .*$/m, '').replaceAll('export ', ''), context)
  const view = context.createCard()
  const node = { setAttribute() { throw Error('Detached name described') } }
  await view.show({ name: 'size', source: '', node, rect: () => undefined })
  assert.equal(appended, 0)
})
