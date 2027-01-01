import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, inflateSync } from 'node:zlib'

const read = file => readFileSync(new URL('../' + file, import.meta.url))
const root = join(process.env.LYREN_SITE ?? 'site', 'public')
const chapters = ['index', 'static'].flatMap(name => JSON.parse(read('guide/' + name + '.json')))
const top = [
  ['', 'The fabric of computation', '計算の織物'],
  ['playground/', 'Playground', 'プレイグラウンド'],
  ['ui/', 'UI components', 'UI コンポーネント'],
  ['contributors/', 'Core Team', 'コアチーム']
]
const plate = read('art/sky.bin')

// Independently count the paper pixels each character should contribute.
// A missing mask, an empty non-space, a blank plate or a substituted title
// must fail even if the PNG dimensions and all metadata are correct.
function coverage() {
  const type = read('art/type.bin')
  const ink = [new Map(), new Map()]
  for (let i = 0; i < type.length;) {
    const face = type[i]
    const char = String.fromCodePoint(type.readUInt16LE(i + 1))
    const end = i + 6 + type.readUInt16LE(i + 4)
    let total = 0, bright = 0
    for (i += 6; i < end; i++) {
      const run = (type[i] >> 4) + 1
      total += run
      if ((type[i] & 15) >= 8) bright += run
    }
    assert.equal(total, 112 * 112)
    assert.equal(bright === 0, char === ' ')
    assert.ok(!ink[face].has(char))
    ink[face].set(char, bright)
  }
  return ink
}

function pixels(png) {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  let at = 8
  function chunk(name) {
    const n = png.readUInt32BE(at)
    const start = at + 4
    const end = start + 4 + n
    assert.equal(png.toString('ascii', start, start + 4), name)
    assert.equal(png.readUInt32BE(end), crc32(png.subarray(start, end)))
    at = end + 4
    return png.subarray(start + 4, end)
  }
  const header = chunk('IHDR')
  assert.equal(header.readUInt32BE(0), 1200)
  assert.equal(header.readUInt32BE(4), 630)
  assert.deepEqual([...header.subarray(8)], [8, 3, 0, 0, 0])
  assert.deepEqual(chunk('PLTE'), plate.subarray(0, 768))
  const rows = inflateSync(chunk('IDAT'), { maxOutputLength: 630 * 1201 })
  assert.equal(rows.length, 630 * 1201)
  assert.equal(chunk('IEND').length, 0)
  assert.equal(at, png.length)
  return rows
}

function checkInk(file, title, font) {
  const rows = pixels(readFileSync(file))
  let bright = 0
  for (let y = 0; y < 630; y++) {
    assert.equal(rows[y * 1201], 0)
    for (let x = 0; x < 1200; x++) {
      const i = y * 1201 + 1 + x
      if (rows[i] === plate[i + 768]) continue
      assert.ok(x >= 64 && x < 824 && y >= 150 && y < 490, file)
      assert.ok(rows[i] <= 15)
      if (rows[i] >= 8) bright++
    }
  }
  const expected = [...title].reduce((sum, c) => sum + font.get(c), 0)
  assert.ok(expected > 0, title)
  assert.equal(bright, expected, title)
  return crc32(rows)
}

test('every canonical page publishes its localized cover in the initial HTML', () => {
  const ink = coverage()
  const urls = new Set(), images = new Set()
  const expected = new Set()
  for (const lang of ['en', 'ja']) {
    const ja = lang === 'ja'
    const pages = top.map(([route, en, jp]) => [route, ja ? jp : en])
    for (const { slug } of chapters) {
      const md = read('guide/' + slug + '.' + lang + '.md').toString()
      pages.push(['learn/' + slug + '/', /^# (.+)$/m.exec(md)[1]])
    }
    for (const [route, title] of pages) {
      const path = (ja ? 'ja/' : '') + route
      expected.add(path + 'index.html')
      const canonical = 'https://lyren.cc/' + path
      const html = readFileSync(join(root, path, 'index.html'), 'utf8').split('</head>')[0]
      assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'))
      const tags = new Map()
      for (const [, key, value] of html.matchAll(
        /<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)">/g
      )) {
        assert.ok(!tags.has(key), key)
        tags.set(key, value)
      }
      const picture = tags.get('og:image')
      const name = (route || 'home/').replaceAll('/', '-')
      const prefix = 'https://lyren.cc/og/v3-' + lang + '-' + name
      assert.ok(picture.startsWith(prefix), picture)
      assert.match(picture.slice(prefix.length), /^[0-9a-f]{8}\.png$/)
      assert.equal(tags.get('og:url'), canonical)
      assert.equal(tags.get('og:locale'), ja ? 'ja_JP' : 'en_US')
      assert.equal(tags.get('og:image:secure_url'), picture)
      assert.equal(tags.get('og:image:type'), 'image/png')
      assert.equal(tags.get('og:image:width'), '1200')
      assert.equal(tags.get('og:image:height'), '630')
      assert.equal(tags.get('twitter:card'), 'summary_large_image')
      assert.equal(tags.get('twitter:image'), picture)
      for (const service of ['og', 'twitter']) {
        assert.equal(tags.get(service + ':title'), title + ' · Lyren')
        assert.equal(tags.get(service + ':image:alt'), 'Lyren · ' + title)
      }
      urls.add(picture)
      images.add(checkInk(join(root, new URL(picture).pathname), title, ink[+ja]))
    }
  }
  // The design book is a record with a page of its own, and no cover.
  const actual = readdirSync(root, { recursive: true })
    .filter(x => x.endsWith('index.html') && x !== 'book/index.html')
  assert.deepEqual(new Set(actual), expected)
  assert.equal(urls.size, expected.size)
  assert.equal(images.size, expected.size)
})

test('only the cover directory overrides the default policy for new PNGs', () => {
  const headers = read('public/_headers').toString()
  const block = headers.split('/og/*\n')[1].split('\n\n')[0]
  assert.match(block, /! Cross-Origin-Resource-Policy\n  Cross-Origin-Resource-Policy: cross-origin/)
  assert.match(block, /Access-Control-Allow-Origin: \*/)
  assert.match(block, /Cache-Control: public, max-age=31536000, immutable/)
  assert.match(headers, /^\/\*\n[^]*?Cross-Origin-Resource-Policy: same-origin/)
})
