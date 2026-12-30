// Run after building the site. Node provides the WebAssembly engine and a
// local stand-in for the browser's asset fetch and postMessage APIs.
// Each test file gets a separate process. Keep requests within a file
// serial because the next one replaces the worker's reply callback.
const fs = require('node:fs')
const path = require('node:path')

const base = process.env.LYREN_PLAYGROUND ?? path.resolve(__dirname, '../../public/playground')
const load = file => fs.readFileSync(path.join(base, file))
const example = name => load('examples/' + name + '.lyr').toString()
global.self = {}
global.fetch = async url => new Response(load(url))
require(path.join(base, 'worker.js'))

function ask(action, source, input = '', dialect) {
  return new Promise(resolve => {
    self.postMessage = resolve
    self.onmessage({ data: { action, source, input, dialect } })
  })
}

const full = (action, source) => ask(action, source, '', 'full')

// The transcript of the folder has what lyr exec --interpret prints. A program without all of its
// imports gets them first, as the button of the page adds them.
const folder = path.resolve(__dirname, '../../guide/examples/std')
const read = name => fs.readFileSync(path.join(folder, name), 'utf8')

module.exports = { ask, example, full, load, read }
