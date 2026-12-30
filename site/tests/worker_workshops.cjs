const { test } = require('node:test')
const { example, full, load } = require('./worker/client.cjs')

require('./worker/workshops.cjs')({ test, example, load, full })
require('./worker/fragments.cjs')({ test, example, full })
require('./worker/previews.cjs')({ test, example, full })
require('./worker/bitmaps.cjs')({ test, example, full })
