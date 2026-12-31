import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { lessonDialect, programFragment } from '../public/playground/lessons.js'

const file = new URL('../public/playground/editor.js', import.meta.url)
const script = readFileSync(file, 'utf8').replace(/^import .*$/gm, '')
const tick = () => new Promise(resolve => setImmediate(resolve))

class Node extends EventTarget {
  constructor(id = '') {
    super()
    Object.assign(this, {id, value:'', textContent:'', dataset:{view:id}, options:[]})
    this.children = id === 'tabs' ? ['output', 'errors'].map(view => new Node(view)) : []
    this.classList = {toggle() {}}
  }
  append(...nodes) { this.options.push(...nodes) }
  replaceChildren() {}
  setAttribute() {}
  setSelectionRange() {}
}

// The page with its address. Only the parts that a shared link reaches are real.
async function open(hash) {
  const nodes = new Map()
  const at = id => nodes.get(id) ?? nodes.set(id, new Node(id)).get(id)
  const location = {pathname:'/playground/', search:'', hash}
  const window = new EventTarget()
  const page = {asked:0, accept:true, source:at('source'), example:at('example')}
  page.address = () => location.pathname + location.search + location.hash
  page.follow = next => {
    location.hash = next
    window.dispatchEvent(new Event('hashchange'))
    return tick()
  }
  page.choose = name => {
    page.example.value = name
    page.example.onchange()
    return tick()
  }
  runInNewContext(`(async () => {${script}})()`, {
    window, location, lessonDialect, programFragment, standard:{}, performance,
    URLSearchParams, setTimeout() {}, clearTimeout() {}, hideBinary() {}, showBinary() {},
    connect: () => ({refresh() {}, setSymbols() {}, setWords() {}}),
    confirm() { page.asked++; return page.accept },
    fetch: async url => url.endsWith('index.json') ?
      Response.json([]) : new Response('let other := 0'),
    Option: class { constructor(text, value) { Object.assign(this, {text, value}) } },
    history: {replaceState(_, title, url) {
      const next = new URL(url, 'https://lyren.test')
      Object.assign(location, {search:next.search, hash:next.hash})
    }},
    document: {
      documentElement:{lang:'en'}, getElementById:at, createElement:() => new Node(),
      querySelector:() => new Node(), querySelectorAll:() => []
    }
  })
  await tick()
  await tick()
  return page
}

const one = programFragment('full', 'let one := 1')
const two = programFragment('full', 'let two := 2')

test('a shared program keeps its address after a look at an example', async () => {
  const page = await open(one)
  assert.equal(page.source.value, 'let one := 1')
  await page.choose('full/order')
  assert.equal(page.source.value, 'let other := 0')
  assert.equal(page.address(), '/playground/?example=full/order')
  await page.choose('shared')
  assert.equal(page.source.value, 'let one := 1')
  assert.equal(page.address(), '/playground/' + one)
})

test('another shared link in the same tab opens its program', async () => {
  const page = await open(one)
  await page.follow(two)
  assert.equal(page.source.value, 'let two := 2')
  assert.equal(page.address(), '/playground/' + two)
  assert.equal(page.asked, 0)
})

test('edits stay, with their address, when the reader keeps them', async () => {
  const page = await open(one)
  page.source.value = 'let mine := 3'
  page.accept = false
  await page.follow(two)
  assert.equal(page.source.value, 'let mine := 3')
  assert.equal(page.address(), '/playground/' + one)
  page.accept = true
  await page.follow(two)
  assert.equal(page.source.value, 'let two := 2')
  assert.equal(page.asked, 2)
})
