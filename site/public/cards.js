import { run } from './abi.js'

// The card of a name comes from site/ui/card.lyr. This module only finds the name under
// the pointer or the focus and puts the card beside it.
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const zero = Uint8Array.of(0)
let parts

async function load() {
  const get = async path => {
    const response = await fetch(path)
    if (!response.ok) throw Error('Missing ' + path)
    return response.arrayBuffer()
  }
  const [code, words] = await Promise.all([get('/card.wasm'), get('/words.txt')])
  return { module: await WebAssembly.compile(code), words: new Uint8Array(words) }
}

function join(chunks) {
  const all = new Uint8Array(chunks.reduce((n, chunk) => n + chunk.length, 0))
  let at = 0
  for (const chunk of chunks) { all.set(chunk, at); at += chunk.length }
  return all
}

export function createCard(signal) {
  const card = document.createElement('aside')
  card.className = 'card'
  card.id = 'card'
  card.setAttribute('role', 'tooltip')
  card.popover = 'manual'
  let timer, shown = '', turn = 0, named

  // Only the name whose card is on the page refers to it.
  function describe(node) {
    named?.removeAttribute('aria-describedby')
    named = node
    named?.setAttribute('aria-describedby', card.id)
  }

  function hide() {
    clearTimeout(timer)
    turn++
    if (!shown) return
    shown = ''
    describe()
    card.hidePopover?.()
    card.remove()
  }

  // Leave time to move the pointer from the name to a link in the card.
  function leave() {
    clearTimeout(timer)
    timer = setTimeout(hide, 180)
  }

  // Prefer the room above the name, where the card hides no later line.
  function place(rect) {
    const { offsetWidth: width, offsetHeight: height } = card
    const middle = rect.left + rect.width / 2
    const left = Math.max(12, Math.min(rect.left - 24, innerWidth - width - 12))
    const above = rect.top - height - 14
    const below = above < 8 && rect.bottom + height + 14 < innerHeight
    card.classList.toggle('below', below)
    card.style.setProperty('--left', left + 'px')
    card.style.setProperty('--top', (below ? rect.bottom + 14 : Math.max(8, above)) + 'px')
    card.style.setProperty('--string', Math.max(10, Math.min(middle - left, width - 10)) + 'px')
  }

  async function show({ name, type = '', source, rect, node }) {
    clearTimeout(timer)
    const mine = ++turn
    const key = [name, type, source].join('\0')
    let html = ''
    if (key !== shown) {
      try {
        const { module, words } = await (parts ??= load())
        const lang = Uint8Array.of(document.documentElement.lang === 'ja' ? 1 : 0)
        html = decoder.decode(run(module, join([
          lang, encoder.encode(name), zero, encoder.encode(type), zero, words, zero,
          encoder.encode(source)
        ]), 65536))
      } catch {
        // The page stays readable without its cards. The next name asks again.
        parts = undefined
      }
      if (mine !== turn) return
      if (!html) return hide()
    }
    const bounds = rect()
    if (!bounds) return hide()
    if (key !== shown) {
      const fresh = !shown
      card.innerHTML = html
      card.classList.toggle('fresh', fresh)
      if (fresh) document.body.append(card)
      card.showPopover?.()
      shown = key
    }
    describe(node)
    place(bounds)
  }

  card.addEventListener('pointerenter', () => clearTimeout(timer))
  card.addEventListener('pointerleave', leave)
  addEventListener('scroll', event => {
    if (!card.contains(event.target)) hide()
  }, { passive: true, capture: true, signal })
  addEventListener('keydown', event => { if (event.key === 'Escape') hide() }, { signal })
  return { card, show, hide, leave }
}

// A name in a listing, or a single word of std in the text beside one.
function word(target) {
  const inner = target.closest?.('.language-lyren :is(.typed, .t1, .t2, .t3)')
  if (inner) return inner
  const code = target.closest?.('article code:not(pre code, .card code)')
  return code && !code.closest('a') && /^[a-z_][a-z_0-9]*$/.test(code.textContent)
    ? code : null
}

function listing(node) {
  const own = node.closest('pre')
  if (own) return own
  const all = [...document.querySelectorAll('article pre:has(> .language-lyren)')]
  const before = pre => pre.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
  return all.findLast(before) ?? all[0]
}

export function connectCards(signal) {
  const view = createCard(signal)
  let node, timer

  function open(next) {
    clearTimeout(timer)
    node = next
    view.show({
      name: next.textContent, type: next.dataset.type,
      source: listing(next)?.textContent ?? '',
      rect: () => next.getClientRects()[0], node: next
    })
  }
  function close() {
    clearTimeout(timer)
    node = null
    view.leave()
  }
  document.addEventListener('pointerover', event => {
    const next = word(event.target)
    clearTimeout(timer)
    if (next && next === node) return
    if (next && !event.buttons) timer = setTimeout(open, view.card.isConnected ? 40 : 120, next)
    else if (node && !view.card.contains(event.target)) close()
  }, { signal })
  document.addEventListener('pointerout', event => {
    if (event.pointerType !== 'mouse' || event.relatedTarget) return
    if (node?.contains(document.activeElement) || view.card.contains(document.activeElement)) return
    close()
  }, { signal })
  document.addEventListener('focusin', event => {
    const next = word(event.target)
    if (next) open(next)
    else if (node && !view.card.contains(event.target)) close()
  }, { signal })
  document.addEventListener('pointerdown', event => {
    const next = word(event.target)
    if (next && event.pointerType !== 'mouse') open(next)
    else if (!view.card.contains(event.target)) { node = null; view.hide() }
  }, { signal })
  signal?.addEventListener('abort', () => {
    clearTimeout(timer)
    view.hide()
  }, { once: true })
}
