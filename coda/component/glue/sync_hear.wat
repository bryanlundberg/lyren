;; The standard input of WASI 0.2 beside the connections, names and times of sync_poll.wat.
;; `=` gives what has come and never waits: how many bytes, 0 at the end, -11 if there are
;; none yet, or -5 for a failure. `>` with 0 gives the event to wait for before one asks
;; again, or 0 if it has come. 1 says that nobody waits for it any more. 2 waits here for the
;; input alone, for a read that holds up the whole program.
;;
;; All tasks share one event of that list, a block of lookup_room with a 0 at 12, since the
;; event is no lookup.
(module
  (import "x" "m" (memory 1))
  (import "x" "a" (func $alloc (param i32 i32 i32 i32) (result i32)))
  (import "x" "w" (func $watch (param i32 i32) (result i32)))
  (import "x" "c" (func $cancel (param i32)))
  (import "x" "b" (func $block (param i32)))
  (import "x" "p" (func $unwatch (param i32)))
  (import "x" "g" (func $get (result i32)))
  (import "x" "s" (func $subscribe (param i32) (result i32)))
  (import "x" "r" (func $read (param i32 i32 i32) (result i32)))
  ;; The event, or 0 before the first use. The stream can have any number.
  (global $event (mut i32) (i32.const 0))
  (global $stream (mut i32) (i32.const 0))

  (func $open
    (if (i32.eqz (global.get $event)) (then
      (global.set $event
        (call $alloc (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 16)))
      (memory.fill (global.get $event) (i32.const 0) (i32.const 16))
      (global.set $stream (call $get)))))

  (func (export "=") (param $to i32) (param $count i32) (result i32)
    (call $open)
    (call $read (global.get $stream) (local.get $to) (local.get $count)))

  (func (export ">") (param $which i32) (result i32)
    (local $link i32)
    (call $open)
    (if (i32.eq (local.get $which) (i32.const 1)) (then
      (call $cancel (global.get $event))
      (return (i32.const 0))))
    (if (local.get $which) (then
      (call $block (local.tee $which (call $subscribe (global.get $stream))))
      (call $unwatch (local.get $which))
      (return (i32.const 0))))
    (local.set $link (i32.load offset=4 (global.get $event)))
    (if (i32.eq (local.get $link) (i32.const 1)) (then
      (i32.store offset=4 (global.get $event) (i32.const 0))
      (return (i32.const 0))))
    (if (local.get $link) (then (return (global.get $event))))
    (call $watch (global.get $event) (call $subscribe (global.get $stream)))))
