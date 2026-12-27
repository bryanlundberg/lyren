// Run after ./x boot. Both checkouts come from committed sources only.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import {
  mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync
} from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '../..')
const manifest = 'lyren/.x/runner/shards.txt'
const issues = '.x/progress/issues.txt'

test('Watch keeps the last good snapshot of main', {timeout:180_000}, async t => {
  const lyr = realpathSync(readFileSync(join(root, '.work/boot-path'), 'utf8').trim())
  const dir = mkdtempSync(join(root, '.work/watch-test-'))
  const origin = join(dir, 'origin')
  const client = join(dir, 'client')
  const work = join(client, '.work')
  const env = {
    PATH:process.env.PATH, TMPDIR:dir, LYREN:lyr, GIT_ALLOW_PROTOCOL:'file',
    GIT_CONFIG_GLOBAL:'/dev/null', GIT_CONFIG_NOSYSTEM:'1'
  }
  let watch
  t.after(async () => {
    if (watch?.kill('SIGKILL')) await once(watch, 'close')
    rmSync(dir, {recursive:true, force:true})
  })

  function git(cwd, ...args) {
    return execFileSync('git', args, {cwd, env, encoding:'utf8'}).trim()
  }

  function publish(path, content, message) {
    writeFileSync(join(origin, path), content)
    git(origin, 'add', '--', path)
    git(origin, '-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
      'commit', '-q', '-m', message)
    return git(origin, 'rev-parse', 'HEAD')
  }

  git(dir, 'clone', '-q', '--no-local', '--depth=1', pathToFileURL(root).href, origin)
  git(origin, 'remote', 'remove', 'origin')
  git(origin, 'switch', '-qC', 'main')
  git(dir, 'clone', '-q', origin, client)
  git(client, 'switch', '-qc', 'topic')
  const head = git(client, 'rev-parse', 'HEAD')
  writeFileSync(join(client, manifest), 'staged')
  git(client, 'add', '--', manifest)
  const index = git(client, 'write-tree')
  writeFileSync(join(client, manifest), 'unstaged')
  mkdirSync(work)
  writeFileSync(join(work, 'dashboard.html'), 'local HTML')
  writeFileSync(join(work, 'progress.json'), 'local JSON')

  function checkClient() {
    assert.equal(git(client, 'branch', '--show-current'), 'topic')
    assert.equal(git(client, 'rev-parse', 'HEAD'), head)
    assert.equal(git(client, 'write-tree'), index)
    assert.equal(git(client, 'status', '--porcelain'), 'MM ' + manifest)
    assert.equal(readFileSync(join(client, manifest), 'utf8'), 'unstaged')
    assert.equal(readFileSync(join(work, 'dashboard.html'), 'utf8'), 'local HTML')
    assert.equal(readFileSync(join(work, 'progress.json'), 'utf8'), 'local JSON')
  }

  // Keep the first 503 independent of how quickly the collector runs.
  const shards = readFileSync(join(origin, manifest))
  publish(manifest, 'missing final LF', 'test: start without a valid snapshot')
  watch = spawn('./x', ['dashboard', '--watch', '--interval', '1', '--port', '0'], {
    cwd:client, env, stdio:['ignore', 'pipe', 'inherit']
  })
  const closed = once(watch, 'close')
  const lines = createInterface({input:watch.stdout})
  const [line] = await Promise.race([once(lines, 'line'), closed])
  const open = /^Open (http:\/\/127\.0\.0\.1:[1-9]\d*\/)$/.exec(line)
  assert.ok(open, `Expected a listening URL, got ${line}`)

  async function request(path, status, method = 'GET', tag) {
    const headers = {Origin:'https://example.invalid'}
    if (tag) headers['If-None-Match'] = tag
    const response = await fetch(open[1] + path, {
      method, headers, redirect:'error', signal:AbortSignal.timeout(5000)
    })
    assert.equal(response.status, status, `${method} /${path}`)
    assert.equal(response.headers.has('Access-Control-Allow-Origin'), false)
    return {headers:response.headers, body:await response.text()}
  }

  async function snapshot(revision, stale = null) {
    const tag = `"${revision}"`
    await t.waitFor(async () => {
      const head = await request('progress.json', 200, 'HEAD')
      assert.equal(head.headers.get('ETag'), tag)
      assert.equal(head.headers.get('X-Lyren-Stale'), stale)
    }, {interval:200, timeout:45_000})
    const {headers, body} = await request('progress.json', 200)
    assert.equal(headers.get('ETag'), tag)
    assert.equal(headers.get('X-Lyren-Stale'), stale)
    assert.equal(JSON.parse(body).revision, revision)
    const same = await request('progress.json', 304, 'GET', tag)
    assert.equal(same.headers.get('X-Lyren-Stale'), stale)
    return body
  }

  await request('progress.json', 503)
  const initial = publish(manifest, shards, 'test: supply a valid corpus')
  await snapshot(initial)
  assert.match((await request('', 200)).body, /<title>.*Lyren/)
  await request('', 200, 'HEAD')
  await request('', 405, 'POST')
  await request('progress.json', 405, 'POST')
  await request('.git/config', 404)
  await request('.work/progress.json', 404)

  const fresh = publish(issues, 'R001 #123456\n', 'test: link a rule')
  const body = await snapshot(fresh)
  assert.deepEqual(JSON.parse(body).issueLinks[0],
    {number:123456, kind:'rule', target:'R001'})
  publish(manifest, 'missing final LF', 'test: break the corpus')
  assert.ok(await snapshot(fresh, '1') === body, 'The last good snapshot changed')
  await snapshot(publish(manifest, shards, 'test: repair the corpus'))
  checkClient()

  watch.kill('SIGTERM')
  const [code, signal] = await closed
  assert.ok(code === 0 || signal === 'SIGTERM', `Watch exited with ${code ?? signal}`)
  assert.deepEqual(readdirSync(dir).sort(), ['client', 'origin'])
  assert.deepEqual(readdirSync(work).sort(), ['dashboard.html', 'progress.json'])
  checkClient()
})
