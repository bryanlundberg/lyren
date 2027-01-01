;; Preview 2 resolves a name to a stream. A lookup is an event at 0,
;; marked as a lookup at 12, the stream at 16, a count or error at 20
;; and the name at 32. The first 32 addresses replace that name.
(module
  (import "x" "m" (memory 1))
  (import "x" "a" (func $alloc (param i32 i32 i32 i32) (result i32)))
  (import "x" "f" (func $free (param i32)))
  (import "x" "w" (func $watch (param i32 i32) (result i32)))
  (import "x" "c" (func $cancel (param i32)))
  (import "x" "9" (func $next (param i64) (result i32)))
  (import "x" "n" (func $network (result i32)))
  (import "x" "d" (func $drop (param i32)))
  (import "x" "r" (func $resolve (param i32 i32 i32 i32)))
  (import "x" "i" (func $read (param i32 i32)))
  (import "x" "s" (func $subscribe (param i32) (result i32)))
  (import "x" "e" (func $end (param i32)))

  (func $error (param $code i32) (result i32)
    (if (i32.eq (local.get $code) (i32.const 1)) (then (return (i32.const -13))))
    (if (i32.eq (local.get $code) (i32.const 3)) (then (return (i32.const -200))))
    (if (i32.eq (local.get $code) (i32.const 18)) (then (return (i32.const -200))))
    (if (i32.eq (local.get $code) (i32.const 19)) (then (return (i32.const -111))))
    (i32.const -5))

  ;; result<option<ip-address>, error-code> has alignment two. A
  ;; would-block at any position keeps both the count and the stream.
  (func $more (param $at i32) (result i32)
    (local $stream i32) (local $n i32) (local $code i32)
    (local.set $stream (i32.load offset=16 (local.get $at)))
    (local.set $n (i32.load offset=20 (local.get $at)))
    (loop
      (call $read (local.get $stream) (i32.const 32))
      (if (i32.load8_u (i32.const 32))
        (then
          (local.set $code (i32.load8_u (i32.const 34)))
          (if (i32.eq (local.get $code) (i32.const 8)) (then
            (i32.store offset=20 (local.get $at) (local.get $n))
            (return (call $watch (local.get $at) (call $subscribe (local.get $stream))))))
          (local.set $n (call $error (local.get $code))))
        (else
          (if (i32.load8_u (i32.const 34)) (then
            (memory.copy (i32.add (i32.add (local.get $at) (i32.const 32))
              (i32.mul (local.get $n) (i32.const 18))) (i32.const 36) (i32.const 18))
            (local.set $n (i32.add (local.get $n) (i32.const 1)))
            (if (i32.lt_u (local.get $n) (i32.const 32)) (then (br 3))))))))
    (call $end (local.get $stream))
    (i32.store offset=20 (local.get $at) (local.get $n))
    (i32.const 0))

  ;; A readiness notification need not complete the list. Keep the
  ;; caller's absolute deadline while waiting for the rest of it.
  (func (export "9") (param $when i64) (result i32)
    (local $at i32)
    (loop
      (local.set $at (call $next (local.get $when)))
      (if (i32.eqz (local.get $at)) (then (return (i32.const 0))))
      (if (i32.load offset=12 (local.get $at))
        (then (if (call $more (local.get $at)) (then (br 2))))))
    (local.get $at))

  (func (export "<") (param $at i32) (param $op i32) (result i32)
    (local $n i32) (local $net i32)
    (if (i32.eqz (local.get $at)) (then
      (local.set $at (call $alloc (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 608)))
      (i32.store offset=4 (local.get $at) (i32.const 0))
      (i32.store offset=12 (local.get $at) (i32.const 1))
      (i32.store offset=20 (local.get $at) (i32.const 0))
      (return (local.get $at))))
    (local.set $n (i32.load offset=20 (local.get $at)))
    (if (i32.lt_u (local.get $op) (i32.const 256)) (then
      (if (i32.ge_u (local.get $n) (i32.const 254)) (then (unreachable)))
      (i32.store8 offset=32 (i32.add (local.get $at) (local.get $n)) (local.get $op))
      (i32.store offset=20 (local.get $at) (i32.add (local.get $n) (i32.const 1)))
      (return (i32.const 0))))
    (if (i32.eq (local.get $op) (i32.const 256)) (then
      (local.set $net (call $network))
      (call $resolve (local.get $net) (i32.add (local.get $at) (i32.const 32))
        (local.get $n) (i32.const 32))
      (call $drop (local.get $net))
      (if (i32.load8_u (i32.const 32)) (then
        (i32.store offset=20 (local.get $at) (call $error (i32.load8_u (i32.const 36))))
        (return (i32.const 0))))
      (i32.store offset=16 (local.get $at) (i32.load (i32.const 36)))
      (i32.store offset=20 (local.get $at) (i32.const 0))
      (return (call $more (local.get $at)))))
    (if (i32.eq (local.get $op) (i32.const 257)) (then (return (local.get $n))))
    (if (i32.le_u (local.get $op) (i32.const 259)) (then
      (if (i32.gt_u (i32.load offset=4 (local.get $at)) (i32.const 1)) (then
        (call $cancel (local.get $at))
        (call $end (i32.load offset=16 (local.get $at)))))
      (call $free (local.get $at))
      (return (i32.const 0))))
    (local.set $op (i32.sub (local.get $op) (i32.const 260)))
    (if (i32.gt_u (local.get $n) (i32.const 32)) (then (unreachable)))
    (if (i32.ge_u (i32.div_u (local.get $op) (i32.const 18)) (local.get $n))
      (then (unreachable)))
    (i32.load8_u offset=32 (i32.add (local.get $at) (local.get $op)))))
