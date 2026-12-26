;; `run` of a command. The program says nothing about success beside its traps, so the
;; result is always 0, which the Canonical ABI reads as `ok`.
(module
  (import "p" "main" (func $main))
  (func (export "run") (result i32)
    (call $main)
    (i32.const 0)))
