const { test } = require('node:test')
const { example, full, read } = require('./worker/client.cjs')

require('./worker/chapters.cjs')({ test, example, full })
require('./worker/standard.cjs')({ test, example, read, full })
require('./worker/line_count.cjs')({ test, example, full, read })
