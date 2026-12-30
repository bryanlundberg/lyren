import { readFileSync } from 'node:fs'

// The first four-byte scalar straddles byte 64 after the "log " prefix.
// Each line takes 1023 bytes including the prefix and newline.
export const line = 'a'.repeat(57) + '𠮷あ' + 'b'.repeat(950) + '𠮷'
export const program = readFileSync(new URL('heartbeat.lyr', import.meta.url), 'utf8')
  .replace('effect.(diverge)', 'effect.(diverge, log)')
  .replace('io, diverge :=', 'io, log, diverge :=')
  .replace('frames (n + 1)', `(log "${line}"; frames (n + 1))`)
