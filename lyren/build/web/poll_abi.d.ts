// Type-only declarations for one Lyren poll instance.
export type PollImports = {
  env: {
    /** Records a delay synchronously. Interpret seconds as unsigned (s >>> 0). */
    wait(seconds: number, nanos: number): void
    write(byte: number): void
  }
}

export type PollExports = {
  /** Start with 0. Resume with the last positive ticket. 0 succeeds, -1 fails. */
  poll(ticket: number): number
}
