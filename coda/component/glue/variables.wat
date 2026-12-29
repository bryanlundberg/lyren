;; Each pair on the shelf is two successive strings. A first index of -1
;; asks for the number of pairs. An offset of -1 asks for the byte length.
;; The host need only lower the list once, even for an empty environment.
(module
  (import "x" "m" (memory 1))
  (import "x" "g" (func $get (param i32)))
  (global $ready (mut i32) (i32.const 0))
  (func (export "y") (param $k i32) (param $at i32) (result i32)
    (local $count i32) (local $row i32) (local $length i32)
    (if (i32.eqz (global.get $ready)) (then
      (call $get (i32.const 0))
      (global.set $ready (i32.const 1))))
    (local.set $count (i32.load offset=4 (i32.const 0)))
    (if (i32.eq (local.get $k) (i32.const -1)) (then (return (local.get $count))))
    (if (i32.ge_u (i32.shr_u (local.get $k) (i32.const 1)) (local.get $count))
      (then (unreachable)))
    (local.set $row
      (i32.add (i32.load (i32.const 0)) (i32.shl (local.get $k) (i32.const 3))))
    (local.set $length (i32.load offset=4 (local.get $row)))
    (if (i32.eq (local.get $at) (i32.const -1)) (then (return (local.get $length))))
    (if (i32.ge_u (local.get $at) (local.get $length)) (then (unreachable)))
    (i32.load8_u (i32.add (i32.load (local.get $row)) (local.get $at)))))
