// A lesson keeps its URL when it moves to the full dialect. The reader and
// the Playground must choose the same worker even after the source is edited.
export function lessonDialect(slug) {
  if (['hello', 'functions', 'wrappers', 'ex-tree'].includes(slug)) return 'full'
  if (['ex-count', 'ex-run', 'ex-pair', 'ex-buffer'].includes(slug)) return 'full'
  if (['ex-letter', 'ex-hex', 'ex-rotate'].includes(slug)) return 'full'
  if (slug === 'ex-compiler') return 'full'
  if (['guards', 'streams', 'packets'].includes(slug)) return 'full'
  if (slug.startsWith('repair-')) return 'full'
  if (slug === 'ex-galois') return 'full'
  if (slug === 'ex-os') return 'full'
  if (slug === 'ex-browser') return 'full'
  if (slug === 'ex-js') return 'full'
  return 's0'
}

// The stream chapter fetches a sample so a reader can replay a different
// response. Full programs keep their input in the editable source. Apply
// this only to a fresh listing, before the reader starts editing.
export function lessonProgram(slug, source, input) {
  if (slug !== 'streams') return {source, input}
  const sample = /^let input := "[^\n]*"$/m
  if (!sample.test(source)) throw Error('Missing stream sample')
  const quoted = input.replace(/["\\$\x00-\x1f\x7f]/gu, char => {
    if (char === '\n') return '\\n'
    if (char === '\r') return '\\r'
    if (char === '\t') return '\\t'
    return '\\u{' + char.codePointAt(0).toString(16) + '}'
  })
  return {source:source.replace(sample, () => 'let input := "' + quoted + '"'), input:''}
}

// Links without a dialect predate the full Playground and still carry S0.
export function programFragment(dialect, code, input) {
  return '#' + new URLSearchParams(dialect === 'full' ? {code, dialect} : {code, input})
}
