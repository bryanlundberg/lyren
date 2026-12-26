// Node supplies WebAssembly and SQLite. Lyren owns the requests and verdicts.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

if (process.argv[2] === 'sqlite') {
  const { DatabaseSync } = await import('node:sqlite')
  const { createInterface } = await import('node:readline')
  const db = new DatabaseSync(':memory:')
  const decode = hex => Buffer.from(hex, 'hex').toString()
  const bindings = []
  for await (const line of createInterface({ input: process.stdin })) {
    const [index, value] = line.slice(1).split(' ')
    if (line === 'C') bindings.length = 0
    else if (line[0] === 'I') bindings[index - 1] = Number(value)
    else if (line[0] === 'T') bindings[index - 1] = decode(value)
    else if (line[0] === 'Q') {
      const sql = decode(index)
      const args = bindings.splice(0)
      try {
        const rows = db.prepare(sql).all(...args)
        for (const row of rows) process.stdout.write(Object.values(row).join('|') + '\n')
      } catch (error) {
        process.exitCode = 1
        process.stdout.write(error.message + '\n')
      }
    } else throw Error('Invalid SQLite host request')
    process.stdout.write('!\n')
  }
  db.close()
} else if (process.argv[2]) {
  const module = new WebAssembly.Module(readFileSync(process.argv[2]))
  const input = readFileSync(0)
  let i = 0
  const output = []
  const read = () => input[i++] ?? -1
  const write = b => output.push(b)
  const instance = new WebAssembly.Instance(module, { env: { read, write } })
  try {
    instance.exports.run()
    writeFileSync(1, Buffer.from(output))
  } catch (error) {
    if (!(error instanceof WebAssembly.RuntimeError)) throw error
    process.exitCode = 70
  }
} else {
  const site = resolve(process.env.LYREN_SITE || 'site')
  const work = mkdtempSync(join(site, '.work/sql-'))
  execFileSync(join(site, '.work/sql'), [
    work, site, process.execPath, import.meta.filename
  ], { stdio: 'inherit', timeout: 30000 })
}
