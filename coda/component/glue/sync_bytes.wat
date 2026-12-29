;; Only these two calls use the command's first twelve bytes. The read
;; writes into the caller's buffer through the allocator in shared.wat.
;; Zero bytes on an open stream mean that the caller must wait.
(module
  (import "x" "m" (memory 1))
  (import "x" "r" (func $read (param i32 i64 i32)))
  (import "x" "w" (func $write (param i32 i32 i32 i32)))
  (import "x" "d" (func $drop (param i32)))

  (func $error (param $closed i32) (result i32)
    (if (i32.load8_u (i32.const 4)) (then (return (local.get $closed))))
    (call $drop (i32.load (i32.const 8)))
    (i32.const -5))

  (func (export "r") (param $h i32) (param $p i32) (param $n i32) (result i32)
    (if (i32.eqz (local.get $n)) (then (return (i32.const 0))))
    (i32.store (i32.const 4) (local.get $p))
    (call $read (local.get $h) (i64.extend_i32_u (local.get $n)) (i32.const 0))
    (if (i32.load8_u (i32.const 0)) (then (return (call $error (i32.const 0)))))
    (local.set $n (i32.load (i32.const 8)))
    (select (local.get $n) (i32.const -11) (local.get $n)))

  (func (export "w") (param $h i32) (param $p i32) (param $n i32) (result i32)
    (call $write (local.get $h) (local.get $p) (local.get $n) (i32.const 0))
    (if (i32.load8_u (i32.const 0)) (then (return (call $error (i32.const -32)))))
    (local.get $n)))
