// Exercise the child protocol without a TTY, a painter or a changing snapshot.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'

const lyr = process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim()
const sources = ['core/filter', 'core/keys', 'core/layout', 'screen', 'tui']
  .map(name => `.x/dashboard/${name}.lyr`)

function words(...values) {
  const data = Buffer.alloc(4 * values.length)
  values.forEach((value, i) => data.writeUInt32LE(value, i * 4))
  return data
}

const table = Buffer.from('Report\n12\t\tAlpha\t\n12\t\tBeta\t\n20\t#42\tCase\tMessage\n')
const header = words(table.length, 0, 0)

function check(parts, status, output, error = '') {
  const input = Buffer.concat(parts)
  const child = spawnSync(lyr, ['exec', ...sources], {input, timeout:30_000})
  assert.ifError(child.error)
  assert.equal(child.status, status, child.stderr.toString())
  assert.deepEqual(child.stderr, Buffer.from(error))
  assert.deepEqual(child.stdout, Buffer.from(output))
}

test('The first two overview rows pluck different strings before reload', () => {
  // At 48 x 12 the tabs have one space between them and the list has four lines.
  const nl = '\x1b[0m\x1b[K\r\n'
  const heading = '\x1b[H  \x1b[1mLyren\x1b[0m  Report' + nl +
    '  *\x1b[1m Overview\x1b[0m \x1b[2m2 Cases\x1b[0m \x1b[2m3 Rules\x1b[0m' +
    ' \x1b[2m4 Areas\x1b[0m \x1b[2m5 Issues\x1b[0m' + nl
  const footer = nl.repeat(2) + '   \x1b[2mEnter to explore this group' + nl +
    '\x1b[J\x1b[2m  j/k move   / search   Enter open   d detail\r\n' +
    '  i issue   Esc back   r reload   q quit\x1b[0m\0'
  const first = heading + '  1 / 2    ' + nl +
    '\x1b[1m > Alpha' + nl + '   Beta' + nl + footer + '\x02'
  const second = heading + '  2 / 2    ' + nl +
    '   Alpha' + nl + '\x1b[1m > Beta' + nl + footer + '\x03'
  check([header, table, words(0, 48, 12, 106, 48, 12, 114, 48, 12)], 42, first + second)
})

test('A resize below the minimum turns off the picture and quit adds no frame', () => {
  const small = '\x1b[H\x1b[JResize to 48 x 12 or larger.  q quit\0\0'
  check([header, table, words(0, 47, 12, 0, 48, 11, 113, 48, 12)], 0, small + small)
})

test('Only EOF between events ends the stream cleanly', () => {
  check([header, table], 0, '')
  for (const input of [[header.subarray(0, 11)], [header, table.subarray(0, -1)],
                       [header, table, words(0, 80)]]) {
    check(input, 1, '', 'Short report input.\n')
  }
})
