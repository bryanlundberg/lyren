const { test } = require('node:test')
const { ask, example, full } = require('./worker/client.cjs')

require('./worker/poll.cjs')({ test, example, full })
require('./worker/streams.cjs')({ test, example, ask, full })
require('./worker/import_rows.cjs')({ test, example, full })
require('./worker/tutorial.cjs')({ test, example, ask, full })
require('./worker/ownership.cjs')({ test, example, full })
require('./worker/header.cjs')({ test, example, full })
