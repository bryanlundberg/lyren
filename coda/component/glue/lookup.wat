;; One lookup holds the result at 0, the host task at 20, the length of
;; the name at 24 and the name at 32. The task can finish before resolve
;; returns. Only a task that still waits needs an event or cancellation.
(module
  (import "x" "m" (memory 1))
  (import "x" "a" (func $alloc (param i32 i32 i32 i32) (result i32)))
  (import "x" "f" (func $free (param i32)))
  (import "x" "d" (func $track (param i32 i32)))
  (import "x" "r" (func $resolve (param i32 i32 i32) (result i32)))

  ;; A count, or the negative number of a cause from env.std.host.
  (func $count (param $p i32) (result i32)
    (local $cause i32)
    (if (i32.eqz (i32.load8_u (local.get $p)))
      (then (return (i32.load offset=8 (local.get $p)))))
    (local.set $cause (i32.load8_u offset=4 (local.get $p)))
    (if (i32.eqz (local.get $cause)) (then (return (i32.const -13))))
    (if (i32.le_u (local.get $cause) (i32.const 2)) (then (return (i32.const -200))))
    (if (i32.eq (local.get $cause) (i32.const 3)) (then (return (i32.const -111))))
    (i32.const -5))

  ;; A list is at 4. In the other case only other(some(message))
  ;; owns memory, at 12. An unfinished call starts with an empty list.
  (func $release (param $p i32)
    (if (i32.eqz (i32.load8_u (local.get $p))) (then
      (call $free (i32.load offset=4 (local.get $p))))
      (else
        (if (i32.eq (i32.load8_u offset=4 (local.get $p)) (i32.const 5))
          (then (if (i32.load8_u offset=8 (local.get $p))
            (then (call $free (i32.load offset=12 (local.get $p)))))))))
    (call $free (local.get $p)))

  (func (export "<") (param $p i32) (param $op i32) (result i32)
    (local $n i32) (local $task i32)
    (if (i32.eqz (local.get $p)) (then
      (local.set $p (call $alloc (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 288)))
      (memory.fill (local.get $p) (i32.const 0) (i32.const 32))
      (return (local.get $p))))
    (local.set $n (i32.load offset=24 (local.get $p)))
    (if (i32.lt_u (local.get $op) (i32.const 256)) (then
      (if (i32.ge_u (local.get $n) (i32.const 254)) (then (unreachable)))
      (i32.store8 offset=32 (i32.add (local.get $p) (local.get $n)) (local.get $op))
      (i32.store offset=24 (local.get $p) (i32.add (local.get $n) (i32.const 1)))
      (return (i32.const 0))))
    (if (i32.eq (local.get $op) (i32.const 256)) (then
      (local.set $task
        (i32.shr_u
          (call $resolve (i32.add (local.get $p) (i32.const 32)) (local.get $n) (local.get $p))
          (i32.const 4)))
      (i32.store offset=20 (local.get $p) (local.get $task))
      (if (local.get $task) (then (call $track (local.get $task) (i32.const 0))))
      (return (local.get $task))))
    (if (i32.eq (local.get $op) (i32.const 257)) (then (return (call $count (local.get $p)))))
    (if (i32.le_u (local.get $op) (i32.const 259)) (then
      (if (i32.eq (local.get $op) (i32.const 258))
        (then (call $track (i32.load offset=20 (local.get $p)) (i32.const 1))))
      (call $release (local.get $p))
      (return (i32.const 0))))
    ;; ip-address has alignment two, a tag and 16 bytes of payload.
    (local.set $n (i32.sub (local.get $op) (i32.const 260)))
    (if (i32.load8_u (local.get $p)) (then (unreachable)))
    (if (i32.ge_u (i32.div_u (local.get $n) (i32.const 18)) (i32.load offset=8 (local.get $p)))
      (then (unreachable)))
    (i32.load8_u (i32.add (i32.load offset=4 (local.get $p)) (local.get $n)))))
