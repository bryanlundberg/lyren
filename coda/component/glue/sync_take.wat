;; The read of sync_bytes.wat alone, for a command that has its input from sync_hear.wat and
;; no connections.
(module
  (import "x" "m" (memory 1))
  (import "x" "r" (func $read (param i32 i64 i32)))
  (import "x" "d" (func $drop (param i32)))

  (func (export "r") (param $h i32) (param $p i32) (param $n i32) (result i32)
    (if (i32.eqz (local.get $n)) (then (return (i32.const 0))))
    (i32.store (i32.const 4) (local.get $p))
    (call $read (local.get $h) (i64.extend_i32_u (local.get $n)) (i32.const 0))
    (if (i32.load8_u (i32.const 0)) (then
      (if (i32.load8_u (i32.const 4)) (then (return (i32.const 0))))
      (call $drop (i32.load (i32.const 8)))
      (return (i32.const -5))))
    (local.set $n (i32.load (i32.const 8)))
    (select (local.get $n) (i32.const -11) (local.get $n))))
