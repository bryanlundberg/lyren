// Synchronous imports for a file-reading module. See files.md for opcodes.
export type PollOperation = 1 | 14 | 15 | 16 | 17 | 18 | 19 | 20

export type PollImports = {
  env: {
    control(op: PollOperation, a: number, b: number): number
    write(byte: number): void
  }
}

export type PollExports = {
  /** Start with 0. Resume with the last positive ticket. 0 succeeds, -1 fails. */
  poll(ticket: number): number
}
