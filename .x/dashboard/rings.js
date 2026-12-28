// The rings of the overview. Each one shows a share by its angle, and the largest one
// has a string for each file of cases around it. dashboard.js loads after this file.
'use strict'

// A ring starts at the top and goes with the clock. Turns count from 0 to 1.
const named = topic => topic === 'abi' ? 'ABI' : topic[0].toUpperCase() + topic.slice(1)
const spot = (radius, turn) =>
  [radius * Math.sin(turn * 2 * Math.PI), -radius * Math.cos(turn * 2 * Math.PI)]
const xy = point => point.map(v => v.toFixed(2)).join(' ')

function arc(radius, from, to) {
  const half = (from + to) / 2, bow = `A${radius} ${radius} 0 0 1 `
  return `M${xy(spot(radius, from))}${bow}${xy(spot(radius, half))}
    ${bow}${xy(spot(radius, to))}`
}

// Where the solid part of a ring ends, and the dots behind it, one for each turn of
// `step`. A gap too small to see grows to `least`, so no pending claim gets lost.
function ring(counts, radius, step, least) {
  if (!counts.pending) return { done: 1, dots: '' }
  const open = counts.pending / total(counts)
  const done = counts.pass ? 1 - Math.min(1 - least, Math.max(least, open)) : 0
  const count = Math.round((1 - done) / step) - (done ? 1 : 0)
  const dots = Array.from({ length: Math.max(0, count) }, (_, i) =>
    `M${xy(spot(radius, done + (1 - done) * (i + 1) / (count + (done ? 1 : 0))))}h0`)
  return { done, dots: dots.join('') }
}

// Never round to a full ring or to an empty one.
const rate = counts => {
  const share = counts.pass / total(counts) * 1000
  const shown = counts.pending ? Math.min(999, share) : share
  return (Math.round(counts.pass ? Math.max(1, shown) : 0) / 10) + '%'
}

// Where the share stood in the snapshot that this one is compared with.
const mark = (was, from, to) => was === null ? '' :
  `<path class="was" d="M${xy(spot(from, was))}L${xy(spot(to, was))}"/>`

// A small ring for one part of the claims, with its share inside.
function medal(name, counts, base, href) {
  const all = total(counts), { done, dots } = ring(counts, 42, .036, .014)
  const was = base && total(base) ? base.pass / total(base) : null
  const left = !all ? 'No claims' : !counts.pending ? 'Complete' :
    fmt(counts.pending) + ' to go'
  return `<a class="medal" href="${esc(href)}">
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
    ${all && done ? `<path class="done" d="${arc(42, 0, done)}"/>` : ''}
    <path class="${all ? 'open' : 'void'}" d="${all ? dots : arc(42, 0, 1)}"/>
    ${mark(was, 34, 50)}
    <text y="7">${all ? rate(counts).replace('%', '') : '—'}<tspan>${
      all ? '%' : ''}</tspan></text></svg>
    <b>${name}</b><span>${left}${delta(counts.pending, base?.pending)}</span></a>`
}

// A star has two sides, like a rule: what it accepts and what it rejects.
const rays = 'M0-6Q.6-.6 5 0Q.6.6 0 6Q-.6.6-5 0Q-.6-.6 0-6Z'
const glyphs = {
  both: `<path d="${rays}"/>`,
  one: `<path class="ray" d="${rays}"/><path d="M0-6V6Q-.6.6-5 0Q-.6-.6 0-6Z"/>`,
  model: '<circle class="model" r="3"/>',
  none: '<circle class="none" r="1.3"/>'
}
const star = key =>
  `<svg class="star" viewBox="-7 -7 14 14" aria-hidden="true">${glyphs[key]}</svg>`

// Each file of cases is a string from the inner edge of the wheel to the outer one, and
// the files of a topic stand together. A string is solid for the claims that pass, and
// each pending one is a star.
const gap = .006
function strings() {
  const topics = [...data.topics.keys()]
  const files = topics.flatMap(topic => data.shards
    .filter(s => s.source.split('/')[0] === topic).map(file => [topic, file]))
  const step = (1 - gap * topics.length) / files.length
  return files.map(([topic, file], i) => {
    const turn = (i + .5) * step + (topics.indexOf(topic) + .5) * gap
    const counts = empty()
    for (const c of file.cases) for (const s of Object.values(c.claims)) counts[s]++
    return { path: file.source, topic, turn, ...counts,
      from: spot(222, turn), to: spot(288, turn) }
  })
}

const at = ({ from, to }, t) =>
  from.map((v, i) => (v + (to[i] - v) * t).toFixed(1)).join(' ')

function wheel() {
  const { summary } = data, all = total(summary)
  let threads = '', stars = ''
  const sectors = new Map()
  for (const s of strings()) {
    const solid = total(s) ? s.pass / total(s) : 0
    if (s.pass) threads += `M${at(s, 0)}L${at(s, solid)}`
    for (let i = 0; i < s.pending; i++) {
      stars += `M${at(s, solid + (1 - solid) * (i + .5) / s.pending)}h0`
    }
    if (!sectors.has(s.topic)) sectors.set(s.topic, [s.turn, s.turn])
    sectors.get(s.topic)[1] = s.turn
  }
  const labels = [...sectors].map(([topic, [from, to]]) => {
    const middle = (from + to) / 2, [x, y] = spot(304, middle)
    const side = Math.abs(x) < 60 ? 'middle' : x < 0 ? 'end' : 'start'
    return `<a tabindex="-1" href="${esc(url('cases', { topic }))}"><text
      x="${x.toFixed(1)}" y="${(y + 4 + y / 60).toFixed(1)}"
      text-anchor="${side}">${esc(named(topic))}</text></a>`
  }).join('')
  const { done, dots } = ring(summary, 172, .0125, .01)
  let ticks = ''
  for (let i = 0; i < 100; i++) {
    ticks += `M${xy(spot(i % 5 ? 142 : 138, i / 100))}L${xy(spot(147, i / 100))}`
  }
  const steps = 90
  const band = !all ? '' : Array.from({ length: steps }, (_, i) => `<path
    d="${arc(172, done * i / steps, Math.min(done, done * (i + 1.3) / steps))}"
    style="--at:${(i / (steps - 1)).toFixed(3)}"/>`).join('')
  const was = previous && total(previous.summary) ?
    previous.summary.pass / total(previous.summary) : null
  return `<div class="wheel"><svg viewBox="-390 -330 780 660" role="img"
    aria-label="${all ? rate(summary) : 'None'} of ${fmt(all)} claims pass">
    <path class="ticks" d="${ticks}"/>
    <g class="band">${band}</g><path class="open" d="${dots}"/>
    ${done && done < 1 ? `<path class="head" d="${rays}"
      transform="translate(${xy(spot(172, done))}) scale(3.4)"/>` : ''}
    ${mark(was, 150, 194)}
    <path class="thread" d="${threads}"/><path class="open close" d="${stars}"/>
    <path class="picked" d=""/><g class="names">${labels}</g>
    <text class="share" y="22">${all ? rate(summary) : '—'}</text>
    <text class="of" y="58">of ${fmt(all)} claims pass</text>
    </svg><p class="eyebrow"></p></div>`
}

// Name the string under the pointer and lead to its cases. The search on the page
// Cases does the same for the keyboard.
function pluck(art) {
  const caption = art.querySelector('p'), picked = art.querySelector('.picked')
  const rows = strings(), svg = art.querySelector('svg')
  let near = null
  if (!rows.length) return
  const rest = () => {
    near = null
    picked.setAttribute('d', '')
    caption.innerHTML = `${fmt(rows.length)} files, one string each.
      Each star is a pending claim.`
  }
  const distance = ({ from: [x, y], to }, p) => {
    const dx = to[0] - x, dy = to[1] - y
    const along = ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy)
    const t = Math.max(0, Math.min(1, along))
    return Math.hypot(x + t * dx - p.x, y + t * dy - p.y)
  }
  art.onpointermove = event => {
    const p = new DOMPoint(event.clientX, event.clientY)
      .matrixTransform(svg.getScreenCTM().inverse())
    const best = rows.reduce((a, b) => distance(b, p) < distance(a, p) ? b : a)
    if (distance(best, p) > 6) return rest()
    if (best === near) return
    near = best
    picked.setAttribute('d', `M${at(near, 0)}L${at(near, 1)}`)
    caption.innerHTML = `<b>${esc(near.path)}</b><br>
      ${near.pass} pass, ${near.pending} pending`
  }
  art.onpointerleave = rest
  art.onclick = () => {
    if (near) location.hash = url('cases', { q: near.path }).slice(1)
  }
  rest()
}

// The rules go around a ring in the order of their evidence. As in a star, evidence on
// both sides fills the ring and evidence on one side half of it.
function ruleRing() {
  const { rules, groups } = data
  let from = 0
  const parts = Object.keys(evidence).map(key => {
    const share = groups[key] / rules.length, to = from + share
    const [a, b] = [from + Math.min(.002, share / 4), to - Math.min(.002, share / 4)]
    from = to
    if (!share) return ''
    if (key === 'both') return `<path class="both" d="${arc(82, a, b)}"/>`
    if (key === 'one') return `<path class="one" d="${arc(87, a, b)}"/>`
    const count = Math.max(1, Math.round(share / .016))
    return `<path class="${key}" d="${Array.from({ length: count }, (_, i) =>
      `M${xy(spot(82, a + (b - a) * (i + .5) / count))}h0`).join('')}"/>`
  })
  const pass = groups.both + groups.one
  const covered = { pass, pending: rules.length - pass }
  return `<svg class="rule-ring" viewBox="-100 -100 200 200" role="img"
    aria-label="${rate(covered)} of ${rules.length} rules have compiler evidence">
    ${parts.join('')}<text class="share" y="10">${rate(covered)}</text>
    <text class="of" y="30">${fmt(covered.pass)} of ${rules.length} rules</text></svg>`
}
