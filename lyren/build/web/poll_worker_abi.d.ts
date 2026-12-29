// Synchronous imports for --wasm-poll --workers. See workers.md for opcodes.
export type PollOperation = 1 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13
  | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26

export type PollImports = {
  env: {
    control(op: PollOperation, a: number, b: number): number
    write(byte: number): void
  }
}

export type PollExports = {
  /** Start with 0. Resume with the last positive ticket. 0 succeeds, -1 fails. */
  poll(ticket: number): number
  /** Copy these four fields together at operation 3, before returning the job ID. */
  memory: WebAssembly.Memory
  pc: WebAssembly.Global<'i32'>
  sp: WebAssembly.Global<'i32'>
  rp: WebAssembly.Global<'i32'>
}
