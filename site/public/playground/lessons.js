// A lesson keeps its URL when it moves to the full dialect. The reader and
// the Playground must choose the same worker even after the source is edited.
export function lessonDialect(slug) {
  return slug === 'hello' || slug === 'functions' ? 'full' : 's0'
}

// Links without a dialect predate the full Playground and still carry S0.
export function programFragment(dialect, code, input) {
  return '#' + new URLSearchParams(dialect === 'full' ? {code, dialect} : {code, input})
}
