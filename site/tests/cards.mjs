import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const script = readFileSync(new URL('../public/cards.js', import.meta.url), 'utf8')
const settled = () => new Promise(resolve => setImmediate(resolve))

class Element extends EventTarget {
  textContent = 'size'
  dataset = {}
  style = { setProperty() {} }
  classList = { toggle() {} }
  setAttribute(key, value) { this[key] = value }
  removeAttribute(key) { delete this[key] }
  contains(node) { return node === this }
  remove() {}
  getClientRects() { return [{ left: 0, top: 0, bottom: 9, width: 9 }] }
}

// A name in a listing, as far as word() and listing() look at it.
class Name extends Element {
  closest(selector) { return selector === 'pre' ? { textContent: '' } : this }
}

function page(signal) {
  const window = new EventTarget()
  const document = Object.assign(new EventTarget(), {
    documentElement: { lang: 'en' }, body: { append() {} },
    createElement: () => new Element()
  })
  const context = {
    document, TextEncoder, TextDecoder, setTimeout, clearTimeout,
    innerWidth: 800, innerHeight: 600,
    addEventListener: window.addEventListener.bind(window),
    WebAssembly: { compile: async () => null },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }),
    run: () => new TextEncoder().encode('<p>card</p>')
  }
  runInNewContext(script.replace(/^import .*$/m, '').replaceAll('export ', ''), context)
  context.connectCards(signal)
  // The target of an event is where it starts, not the document that hears it.
  async function send(type, target) {
    document.dispatchEvent(Object.defineProperty(new Event(type), 'target', { value: target }))
    await settled()
  }
  return { window, send }
}

test('an aborted page cannot open a card from a pending hover', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const controller = new AbortController()
  const { send } = page(controller.signal)
  const name = new Name()
  await send('pointerover', name)
  controller.abort()
  t.mock.timers.tick(120)
  await settled()
  assert.equal(name['aria-describedby'], undefined)
})

test('a name refers to its card only while that card is on the page', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { window, send } = page()
  const [first, second, elsewhere] = [new Name(), new Name(), new Element()]
  elsewhere.closest = () => null
  await send('focusin', first)
  assert.equal(first['aria-describedby'], 'card')

  await send('focusin', elsewhere)
  assert.equal(first['aria-describedby'], 'card', 'the card waits for the pointer')
  t.mock.timers.tick(180)
  assert.equal(first['aria-describedby'], undefined)

  await send('focusin', first)
  await send('focusin', elsewhere)
  second.textContent = 'get'
  await send('focusin', second)
  assert.equal(first['aria-describedby'], undefined, 'the card is about another name')
  assert.equal(second['aria-describedby'], 'card')

  window.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }))
  assert.equal(second['aria-describedby'], undefined)
})
