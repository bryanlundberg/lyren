// Optional integration runner. The build and normal tests have no dependency
// on Playwright or a PNG codec.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { copyFile, mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { runJourney } from '../lyren/std/probe/adapter.js'
import { comparePixels } from '../lyren/std/probe/compare.js'

const site = dirname(fileURLToPath(import.meta.url))
const generated = process.env.LYREN_GENERATED || join(site, '.generated')
const assets = process.env.LYREN_PUBLIC || join(site, 'public')
const require = createRequire(import.meta.url)
const string = { type: 'string' }
const { values: options } = parseArgs({ options: {
  record: string, compare: string, origin: string, executable: string,
  tolerance: string, 'max-changed': string, help: { type: 'boolean' }
} })

function limit(name, max) {
  const value = Number(options[name] ?? 0)
  if (!Number.isSafeInteger(value) || value < 0 || value > max) {
    throw Error('Invalid --' + name)
  }
  return value
}

function loopback(address) {
  const url = new URL(address)
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw Error('Use a loopback HTTP origin, such as http://127.0.0.1:8787')
  }
  return url.origin
}

async function serve() {
  const root = await realpath(assets)
  const types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
    '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml',
    '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'
  }
  const server = createServer(async (request, response) => {
    try {
      let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
      if (path.endsWith('/')) path += 'index.html'
      const file = await realpath(resolve(root, '.' + path))
      if (!file.startsWith(root + sep)) throw Error('Not a public file')
      const bytes = await readFile(file)
      response.setHeader('content-type', types[extname(file)] ?? 'text/plain; charset=utf-8')
      response.end(bytes)
    } catch {
      response.writeHead(404).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server
}

function outsideCheckout(path) {
  const repo = dirname(site)
  if (path === repo || path.startsWith(repo + sep)) {
    throw Error('Choose a screenshot directory outside the checkout')
  }
  return path
}

async function checkSkipLink(page, origin) {
  for (const [path, name] of [['/', 'Skip to content'], ['/ja/', '本文へ']]) {
    await page.goto(origin + path)
    const link = page.getByRole('link', { name, exact: true })
    // Clipping preserves the accessible name and the box Playwright sees.
    const hidden = async () => {
      const style = await link.evaluate(el => {
        const { position, clipPath, pointerEvents } = getComputedStyle(el)
        return [position, clipPath, pointerEvents]
      })
      assert.deepEqual(style, ['fixed', 'inset(50%)', 'none'], path)
    }
    await hidden()
    await page.keyboard.press('Tab')
    assert.ok(await link.evaluate(el => {
      const box = el.getBoundingClientRect()
      const mast = document.querySelector('.mast').getBoundingClientRect()
      return el.matches(':focus-visible') && box.top > mast.bottom &&
        document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el
    }), name)
    await page.keyboard.press('Tab')
    await hidden()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await page.waitForSelector('main#main:target')
    await hidden()
    await page.keyboard.press('Tab')
    assert.ok(await page.locator('main :focus').count(), name)
    const box = await link.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await hidden()
  }
}

async function checkTutorialColors(page, origin) {
  // A color transition can leave the native text invisible on the first IME frame.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(origin + '/ja/learn/hello/')
  await page.locator('.learn-edit').click()
  const code = page.locator('.learn-code')
  const marks = page.locator('.learn-marks')
  await marks.locator('.t1').first().waitFor()
  const text = 'let word := "日本語"'
  await code.fill(text)
  await marks.locator('.t4').filter({ hasText: '日本語' }).waitFor()
  assert.equal(await marks.textContent(), text)
  const visible = await code.evaluate(field => {
    const style = getComputedStyle(field)
    const before = style.color
    field.dispatchEvent(new CompositionEvent('compositionstart'))
    return style.color !== before && style.color !== 'rgba(0, 0, 0, 0)'
  })
  assert.ok(visible, 'native text must appear as soon as composition starts')
  assert.ok(await marks.isHidden())
  await code.dispatchEvent('compositionend')
  await marks.waitFor()
  page.once('dialog', dialog => dialog.accept())
  await page.locator('.learn-edit').click()
  assert.ok(await marks.isHidden())
  assert.ok(await code.isHidden())
}

async function main() {
  if (options.help) {
    console.log('node site/browser.mjs [--record NEW_DIR | --compare DIR] ' +
      '[--tolerance 0..255] [--max-changed N] [--origin http://127.0.0.1:8787] ' +
      '[--executable PATH]')
    return
  }
  if (options.record !== undefined && options.compare !== undefined) {
    throw Error('Choose either --record or --compare')
  }
  const tolerance = limit('tolerance', 255)
  const allowed = limit('max-changed', 1280 * 800)
  const origin = options.origin === undefined ? null : loopback(options.origin)
  const temp = outsideCheckout(await realpath(tmpdir()))
  let record
  if (options.record !== undefined) {
    const target = resolve(options.record)
    outsideCheckout(target)
    outsideCheckout(await realpath(dirname(target)))
    record = target
  }
  let chromium, PNG
  try {
    ;({ chromium } = require('playwright'))
    ;({ PNG } = require('pngjs'))
  } catch {
    throw Error('Install the optional playwright and pngjs packages. See probe/journeys.md.')
  }
  const scenario = await readFile(join(generated, 'scenario.wasm'))
  const probe = new WebAssembly.Module(await readFile(join(generated, 'pixel_probe.wasm')))
  const browser = await chromium.launch({ headless: true, executablePath: options.executable })
  let server
  try {
    const output = await mkdtemp(join(temp, 'lyren-captures-'))
    console.log('Captures in ' + output)
    if (!origin) server = await serve()
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1,
      locale: 'en-US', timezoneId: 'UTC', colorScheme: 'dark',
      reducedMotion: 'reduce', serviceWorkers: 'block'
    })
    const page = await context.newPage()
    const failures = []
    page.on('pageerror', error => failures.push(error.message))
    async function snapshot(name, bytes) {
      const file = name + '.png'
      await writeFile(join(output, file), bytes)
      if (options.compare === undefined) return
      const expected = PNG.sync.read(await readFile(join(options.compare, file)))
      const current = PNG.sync.read(bytes)
      const diff = comparePixels(probe, expected, current, { tolerance })
      console.log(file + ' changed pixels ' + diff.changed + '/' + diff.mask.length)
      if (diff.changed > allowed) failures.push(file + ' exceeds limit ' + allowed)
      if (diff.changed) {
        const mask = new PNG({ width: diff.width, height: diff.height })
        for (let i = 0; i < diff.mask.length; i++) {
          mask.data.writeUInt32BE(diff.mask[i] ? 0xff4080ff : 0x101020ff, 4 * i)
        }
        await writeFile(join(output, name + '.diff.png'), PNG.sync.write(mask))
      }
    }
    const base = origin ?? 'http://127.0.0.1:' + server.address().port
    const report = await runJourney(page, scenario, { origin: base, snapshot })
    const reader = await readFile(join(generated, 'reader_journey.wasm'))
    const journey = await runJourney(page, reader, { origin: base })
    console.log(JSON.stringify(journey))
    await checkSkipLink(page, base)
    await checkTutorialColors(page, base)
    await context.close()
    if (failures.length) throw Error(failures.join('\n'))
    if (record) {
      // Refuse to replace an existing baseline. Commit only after all checks.
      await mkdir(record)
      for (const name of report.screenshots) {
        const file = name + '.png'
        await copyFile(join(output, file), join(record, file))
      }
      console.log('Recorded ' + record)
    }
    console.log(JSON.stringify(report))
  } finally {
    server?.close()
    await browser.close()
  }
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
