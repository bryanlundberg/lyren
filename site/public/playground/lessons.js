// A lesson keeps its URL when it moves to the full dialect. The reader and
// the Playground must choose the same worker even after the source is edited.
export function lessonDialect(slug) {
  if (['hello', 'functions', 'wrappers', 'ex-tree'].includes(slug)) return 'full'
  if (['ex-count', 'ex-run'].includes(slug)) return 'full'
  if (slug.startsWith('repair-')) return 'full'
  if (slug === 'ex-galois') return 'full'
  if (slug === 'ex-os') return 'full'
  return 's0'
}

// Links without a dialect predate the full Playground and still carry S0.
export function programFragment(dialect, code, input) {
  return '#' + new URLSearchParams(dialect === 'full' ? {code, dialect} : {code, input})
}
