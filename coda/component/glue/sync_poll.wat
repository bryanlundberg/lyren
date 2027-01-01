;; All the waits of a Preview 2 command share this list in lookup_room.
;; At 8 is its head and at 12 its length. An event holds the next event,
;; the address of the link to itself and its pollable. The caller owns
;; the event and the resource behind the pollable, even after a wake. The
;; link is 0 for an event that is not in the list, and 1 once it has come.
(module
  (import "x" "m" (memory 1))
  (import "x" "a" (func $alloc (param i32 i32 i32 i32) (result i32)))
  (import "x" "f" (func $free (param i32)))
  (import "x" "p" (func $poll (param i32 i32 i32)))
  (import "x" "t" (func $timer (param i64) (result i32)))
  (import "x" "d" (func $drop (param i32)))

  (func (export "w") (param $at i32) (param $handle i32) (result i32)
    (local $next i32)
    (local.set $next (i32.load (i32.const 8)))
    (if (local.get $next) (then
      (i32.store offset=4 (local.get $next) (local.get $at))))
    (i32.store (local.get $at) (local.get $next))
    (i32.store offset=4 (local.get $at) (i32.const 8))
    (i32.store offset=8 (local.get $at) (local.get $handle))
    (i32.store (i32.const 8) (local.get $at))
    (i32.store (i32.const 12) (i32.add (i32.load (i32.const 12)) (i32.const 1)))
    (local.get $at))

  (func $remove (export "c") (param $at i32)
    (local $link i32) (local $next i32)
    (local.set $link (i32.load offset=4 (local.get $at)))
    (if (i32.lt_u (local.get $link) (i32.const 2)) (then (return)))
    (local.set $next (i32.load (local.get $at)))
    (if (local.get $next) (then
      (i32.store offset=4 (local.get $next) (local.get $link))))
    (i32.store (local.get $link) (local.get $next))
    (i32.store offset=4 (local.get $at) (i32.const 0))
    (i32.store (i32.const 12) (i32.sub (i32.load (i32.const 12)) (i32.const 1)))
    (call $drop (i32.load offset=8 (local.get $at))))

  ;; A finite deadline adds a last element. Zero means a nonblocking
  ;; poll. Prefer an event to the clock when both are ready.
  (func (export "9") (param $when i64) (result i32)
    (local $n i32) (local $list i32) (local $at i32) (local $p i32)
    (local $finite i32) (local $timer i32) (local $result i32) (local $i i32)
    (local.set $n (i32.load (i32.const 12)))
    (local.set $finite (i64.lt_u (local.get $when) (i64.const 2305843009213693952)))
    (if (i32.eqz (i32.add (local.get $n) (local.get $finite)))
      (then (return (i32.const 0))))
    (local.set $list (call $alloc (i32.const 0) (i32.const 0) (i32.const 4)
      (i32.shl (i32.add (local.get $n) (local.get $finite)) (i32.const 2))))
    (local.set $p (local.get $list))
    (local.set $at (i32.load (i32.const 8)))
    (loop
      (if (local.get $at) (then
        (i32.store (local.get $p) (i32.load offset=8 (local.get $at)))
        (local.set $p (i32.add (local.get $p) (i32.const 4)))
        (local.set $at (i32.load (local.get $at)))
        (br 1))))
    (if (local.get $finite) (then
      (local.set $timer (call $timer (local.get $when)))
      (i32.store (local.get $p) (local.get $timer))))
    (call $poll (local.get $list) (i32.add (local.get $n) (local.get $finite))
      (i32.const 16))
    (if (local.get $finite) (then (call $drop (local.get $timer))))
    (call $free (local.get $list))
    (local.set $result (i32.load (i32.const 16)))
    (local.set $i (i32.load (local.get $result)))
    (if (i32.eq (local.get $i) (local.get $n)) (then
      (if (i32.gt_u (i32.load (i32.const 20)) (i32.const 1))
        (then (local.set $i (i32.load offset=4 (local.get $result)))))))
    (call $free (local.get $result))
    (if (i32.ge_u (local.get $i) (local.get $n)) (then (return (i32.const 0))))
    (local.set $at (i32.load (i32.const 8)))
    (loop
      (if (local.get $i) (then
        (local.set $at (i32.load (local.get $at)))
        (local.set $i (i32.sub (local.get $i) (i32.const 1)))
        (br 1))))
    (call $remove (local.get $at))
    (i32.store offset=4 (local.get $at) (i32.const 1))
    (local.get $at)))
