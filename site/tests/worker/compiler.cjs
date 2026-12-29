// Replay edited source and proposed stack programs in the same worker
// as the compiler workshop. Check the complete output for each session.
module.exports = async function translations(check) {
  // At x = 2 both subtractions give zero. The trees still differ.
  const reject = 'test reject different tree\n'
  await check('2!-x2|2x-\n2!+x2|2x+\n7!+1*x3|1x3*+',
    'emit x2- ok peak=2 value=0\n' + reject +
    'emit x2+ ok peak=2 value=4\ntest ok peak=2 value=4\n' +
    'emit x3*1+ ok peak=2 value=22\ntest ok peak=3 value=22\n')
  // Swapping children is allowed. Regrouping additions is not.
  await check('9!+1+2+3x|12+3x++', 'emit 3x+2+1+ ok peak=2 value=15\n' + reject)
  // A digit, 30 operators with their left leaves, x and the separator
  // occupy exactly 63 bytes. Supplying one opcode crosses the limit.
  const chain = '9' + '+1'.repeat(30) + 'x'
  const code = '1'.repeat(30) + 'x' + '+'.repeat(30)
  await check(chain + '|\n' + chain + '|x\n0-01|01--',
    'emit ' + code + ' ok peak=31 value=39\ntest reject empty\nline too long\n' +
    'emit 01- ok peak=2 value=4294967295\ntest reject underflow\n')
  await check('\n \t\r\n' + '3x\n'.repeat(6) + '4x', 'emit x ok peak=1 value=3\n'.repeat(6))
  await check('x\n3+1\n2x2\n0x|x?\n0x|xx',
    'expected digit for x\nbad expression\ntrailing source\n' +
    'emit x ok peak=1 value=0\ntest reject bad opcode\n' +
    'emit x ok peak=1 value=0\ntest reject extra values\n')
}
