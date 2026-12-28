// The scanner resets at each LF, but not in a text between three quotes.
// Ask the scanner for DOM offsets with a leading FF outside the UTF-8 stream.
const encode = new TextEncoder()

export function tokenize(module, source) {
  const input = encode.encode(source)
  if (input.length > 81919) throw RangeError('Source exceeds 81,919 bytes')
  const classes = new Uint8Array(source.length)
  let cursor = -1, unit = 0
  const read = () => ++cursor === 0 ? 0xff : input[cursor - 1] ?? -1
  const write = kind => { classes[unit++] = kind }
  const { exports } = new WebAssembly.Instance(module, { env: { read, write } })
  ;(exports.main || exports.run)()
  if (cursor !== input.length + 1 || unit !== source.length) throw Error('Invalid token stream')
  return classes
}

// Undo and redo often revisit exactly the same row. Bound both entry count
// and retained text. Transfer a copy so the cached buffer stays attached.
export function createTokenizer(module) {
  const recent = new Map()
  return source => {
    if (source.length > 512) return tokenize(module, source)
    if (recent.has(source)) return recent.get(source).slice()
    const result = tokenize(module, source)
    if (recent.size === 32) recent.delete(recent.keys().next().value)
    recent.set(source, result.slice())
    return result
  }
}

// Whether the row behind this one starts in a text between three quotes. The scanner
// tokens.lyr goes over quotes, backslashes, comments and ${ } in the same way.
export function leavesText(row, inside) {
  if (!inside && !row.includes('"')) return false
  const code = 0, short = 1, long = 2
  const around = []
  let mode = inside ? long : code
  for (let i = 0; i < row.length; i++) {
    const char = row[i]
    const quotes = row.startsWith('"""', i)
    if (mode === code) {
      if (row.startsWith('//', i)) break
      if (quotes) mode = long
      else if (char === '"') mode = short
      else if (char === '}' && around.length) mode = around.pop()
      if (quotes) i += 2
    } else if (char === '\\') i++
    else if (row.startsWith('${', i) && around.length < 16) {
      around.push(mode)
      mode = code
      i++
    } else if (mode === short ? char === '"' : quotes) {
      if (mode === long) i += 2
      mode = code
    }
  }
  return mode === long || around.includes(long)
}

// Preserve line identities around one contiguous edit. If a line becomes
// the last line, or ceases to be, its displayed line break also changes.
export class LineIndex {
  rows = []
  starts = []

  update(source) {
    const text = source.split('\n')
    const old = this.rows
    const limit = Math.min(text.length, old.length)
    let from = 0
    while (from < limit && text[from] === old[from].text) from++
    if (from && from === limit && text.length !== old.length) from--
    let end = text.length, stop = old.length
    while (end > from && stop > from && text[end - 1] === old[stop - 1].text) {
      end--
      stop--
    }
    const removed = old.slice(from, stop)
    for (const row of removed) row.active = false
    const added = text.slice(from, end).map((value, i) => ({
      text: value, active: true, last: from + i === text.length - 1, classes: null,
      inside: false
    }))
    const anchor = old[stop]
    this.rows = old.slice(0, from).concat(added, old.slice(stop))
    let offset = from ? this.starts[from - 1] + text[from - 1].length + 1 : 0
    this.starts.length = text.length
    for (let i = from; i < text.length; i++) {
      this.starts[i] = offset
      offset += text[i].length + 1
    }
    let inside = false
    for (const row of this.rows) {
      if (row.inside !== inside) row.classes = null
      row.inside = inside
      inside = leavesText(row.text, inside)
    }
    return { removed, added, anchor }
  }

  // Combine outstanding edits into one worker transfer. LF separates the rows. A row of
  // three quotes stands between two rows if the first one does not lead to the second one.
  pending() {
    const rows = this.rows.filter(row => !row.classes)
    if (!rows.length) return null
    const lines = []
    const parts = []
    let inside = false
    let start = 0
    for (const row of rows) {
      if (row.inside !== inside) {
        lines.push('"""')
        start += 4
      }
      parts.push({ row, start, inside: row.inside })
      lines.push(row.text)
      start += row.text.length + 1
      inside = leavesText(row.text, row.inside)
    }
    return { rows, parts, source: lines.join('\n') }
  }

  // A late worker response is useful for lines still present, even when
  // surrounding text was edited while the worker was running.
  apply(job, classes) {
    if (classes.length !== job.source.length) throw Error('Invalid highlight reply')
    const updated = []
    for (const { row, start, inside } of job.parts) {
      if (row.active && row.inside === inside) {
        row.classes = classes.slice(start, start + row.text.length)
        updated.push(row)
      }
    }
    return updated
  }
}
