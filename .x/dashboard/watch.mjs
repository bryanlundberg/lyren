// Host for the progress collector. Only data comes from origin/main. The viewer,
// reader, coverage program and driver belong to the checkout that started it.
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { parseArgs, promisify } from 'node:util'
import model from './snapshot.js'

const [dir, driver, ...args] = process.argv.slice(2)
if (!/^\.work\/progress\.[a-zA-Z0-9]{8}$/.test(dir)) {
  throw new Error('Run ./x dashboard --watch.')
}
const work = resolve(dir)
const tree = resolve(work, 'tree')
const archive = resolve(work, 'data.tar')
const run = promisify(execFile)
const stopping = new AbortController()
const { signal } = stopping
const options = { signal, timeout: 120_000, maxBuffer: 32 * 1024 * 1024 }
const branch = 'refs/remotes/origin/main'
const inputs = [
  '.github/START_HERE.md', '.x/progress/issues.txt', 'lyren/.x/runner/shards.txt',
  'lyren/.x/spec', 'lyren/.x/tests', 'tests/corpus/laws.txt',
  'tests/compiler/*/cases.jsonl', 'tests/compiler/*/rows.txt'
]

function settings() {
  const { values } = parseArgs({ args, options: {
    port: { type: 'string', default: '4173' },
    interval: { type: 'string', default: '30' }
  } })
  function number(value, min, max) {
    if (!/^\d+$/.test(value) || +value < min || +value > max) {
      throw new Error(`Expected an integer in ${min}..${max}.`)
    }
    return Number(value)
  }
  return { port: number(values.port, 0, 65535), interval: number(values.interval, 1, 86400) }
}

async function collect(revision) {
  await rm(tree, { recursive: true, force: true })
  await mkdir(tree)
  await run('git', ['archive', '--format=tar', '--output', archive, revision, '--', ...inputs], options)
  await run('tar', ['-xf', archive, '-C', tree], options)
  for (const file of ['coverage.lyr', 'laws.lyr']) {
    await copyFile(resolve(work, file), resolve(tree, '.x', file))
  }
  const { stdout } = await run(resolve(work, 'report'), [work, resolve(driver), revision],
    { ...options, cwd: tree })
  if (model.readSnapshot(stdout).revision !== revision) throw new Error('Wrong revision.')
  return { body: stdout, tag: '"' + revision + '"' }
}

let snapshot, stale = false
async function update() {
  let step = 'fetch origin/main'
  try {
    await run('git', ['fetch', '--quiet', '--no-tags', '--no-recurse-submodules',
      '--no-write-fetch-head', '--refmap=', 'origin', '+refs/heads/main:' + branch],
      { ...options, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
    const { stdout } = await run('git', ['rev-parse', '--verify', branch + '^{commit}'], options)
    const revision = stdout.trim()
    if (snapshot?.tag !== '"' + revision + '"') {
      step = 'collect ' + revision
      snapshot = await collect(revision)
      console.log('Showing origin/main at ' + revision)
    }
    stale = false
  } catch (err) {
    if (signal.aborted) return
    stale = true
    console.error(`Could not ${step} (${err.code ?? 'invalid snapshot'}). Will retry.`)
  }
}

async function watch({ port, interval }) {
  const html = await readFile(resolve(work, 'index.html'))
  const server = createServer((req, res) => {
    const send = (status, body) => {
      res.writeHead(status)
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    if (req.headers.host !== '127.0.0.1:' + server.address().port) return send(403)
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405)
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      return send(200, html)
    }
    if (req.url !== '/progress.json') return send(404)
    if (!snapshot) return send(503)
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('ETag', snapshot.tag)
    if (stale) res.setHeader('X-Lyren-Stale', '1')
    if (req.headers['if-none-match'] === snapshot.tag) return send(304)
    send(200, snapshot.body)
  })
  try {
    server.listen(port, '127.0.0.1')
    await once(server, 'listening')
    console.log(`Open http://127.0.0.1:${server.address().port}/`)
    while (!signal.aborted) {
      await update()
      await delay(1000 * interval, null, { signal })
    }
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

for (const name of ['SIGINT', 'SIGTERM']) process.on(name, () => stopping.abort())
try {
  await watch(settings())
} catch (err) {
  if (!signal.aborted) {
    console.error(err.message)
    process.exitCode = err.code?.startsWith('ERR_PARSE_ARGS') ? 2 : 1
  }
} finally {
  await rm(work, { recursive: true, force: true })
}
