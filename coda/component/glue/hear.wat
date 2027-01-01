;; The standard input of WASI 0.3 for a program whose tasks wait for it beside other things.
;; `=` gives what has come and never waits: how many bytes, 0 at the end, -11 if there are
;; none yet, or -5 for a failure, which comes behind the bytes in front of it. `>` with 0
;; gives the handle whose event says that it is worth to ask again, or 0 if that is so
;; already. 1 says that nobody waits for it any more. 2 waits here for this stream alone, for
;; a read that holds up the whole program.
;;
;; The host reads ahead into the memory of notes.wat, and the bytes go to the program once it
;; asks for them. So a task that is given up has taken nothing, and nothing has to end. A
;; read of no bytes would also say when some are there, but Wasmtime answers it at once.
;;
;; The stream is an end of events.wat in the 64 bytes of its own handle. The first page has
;;
;;   0       an event, or the stream and the future that says how it ended
;;   8       whether it failed
;;   32768   the bytes of the last read
(module
  (import "x" "m" (memory 2))
  (import "y" "m" (memory 1))
  (import "x" "i" (func $open (param i32)))
  (import "x" "r" (func $read (param i32 i32 i32) (result i32)))
  (import "x" "l" (func $drop_read (param i32)))
  (import "x" "t" (func $end (param i32 i32) (result i32)))
  (import "x" "u" (func $drop_end (param i32)))
  (import "x" "v" (func $new_set (result i32)))
  (import "x" "w" (func $join (param i32 i32)))
  (import "x" "x" (func $events (param i32 i32) (result i32)))
  (import "x" "S" (func $slot (param i32) (result i32)))
  (import "x" "E" (func $watch (param i32 i32)))
  ;; 0 before the first use, and -1 behind the end.
  (global $stream (mut i32) (i32.const 0))
  (global $future (mut i32) (i32.const 0))
  ;; What every read gives behind the end.
  (global $why (mut i32) (i32.const 0))
  ;; Whether the host still reads, or has done so without a look at it here.
  (global $asked (mut i32) (i32.const 0))
  (global $from (mut i32) (i32.const 0))
  (global $left (mut i32) (i32.const 0))
  (global $alone (mut i32) (i32.const 0))

  ;; Whether there is something for the program: bytes, the end or a failure.
  (func $there (result i32)
    (local $at i32)
    (if (global.get $left) (then (return (i32.const 1))))
    (if (i32.eqz (global.get $stream))
      (then
        (call $open (i32.const 0))
        (global.set $stream (i32.load (i32.const 0)))
        (global.set $future (i32.load offset=4 (i32.const 0)))
        (i64.store offset=16 (call $slot (global.get $stream)) (i64.const 0))))
    (if (i32.eq (global.get $stream) (i32.const -1)) (then (return (i32.const 1))))
    (local.set $at (call $slot (global.get $stream)))
    (if (i32.load offset=16 (local.get $at)) (then (return (i32.const 0))))
    (if (global.get $asked)
      (then
        (global.set $asked (i32.const 0))
        (if (call $came (i32.load offset=20 (local.get $at))) (then (return (i32.const 1))))))
    (local.set $at
      (call $read (global.get $stream) (i32.const 32768) (i32.const 32768)))
    (if (i32.ne (local.get $at) (i32.const -1)) (then (return (call $came (local.get $at)))))
    (global.set $asked (i32.const 1))
    (call $watch (global.get $stream) (call $slot (global.get $stream)))
    (i32.const 0))

  ;; Take what a read gives in the end, which can be that of the stream as well.
  (func $came (param $given i32) (result i32)
    (global.set $from (i32.const 32768))
    (global.set $left (i32.shr_u (local.get $given) (i32.const 4)))
    (if (i32.eq (i32.and (local.get $given) (i32.const 15)) (i32.const 1))
      (then
        (call $over)
        (return (i32.const 1))))
    (global.get $left))

  (func $over
    (call $drop_read (global.get $stream))
    (global.set $stream (i32.const -1))
    (if (i32.eq (call $end (global.get $future) (i32.const 8)) (i32.const -1))
      (then (call $settle (global.get $future))))
    (call $drop_end (global.get $future))
    (if (i32.load8_u (i32.const 8)) (then (global.set $why (i32.const -5)))))

  ;; Wait for the next event of a handle and no other.
  (func $settle (param $handle i32)
    (if (i32.eqz (global.get $alone)) (then (global.set $alone (call $new_set))))
    (call $join (local.get $handle) (global.get $alone))
    (drop (call $events (global.get $alone) (i32.const 0)))
    (call $join (local.get $handle) (i32.const 0)))

  (func (export "=") (param $to i32) (param $count i32) (result i32)
    (if (i32.eqz (call $there)) (then (return (i32.const -11))))
    (if (i32.eqz (global.get $left)) (then (return (global.get $why))))
    (if (i32.gt_u (local.get $count) (global.get $left))
      (then (local.set $count (global.get $left))))
    (memory.copy 1 0 (local.get $to) (global.get $from) (local.get $count))
    (global.set $from (i32.add (global.get $from) (local.get $count)))
    (global.set $left (i32.sub (global.get $left) (local.get $count)))
    (local.get $count))

  (func (export ">") (param $which i32) (result i32)
    (local $at i32)
    ;; The host goes on, and the next read finds what comes.
    (if (i32.eq (local.get $which) (i32.const 1)) (then (return (i32.const 0))))
    (if (call $there) (then (return (i32.const 0))))
    (if (i32.eqz (local.get $which)) (then (return (global.get $stream))))
    ;; A task that waited as well asks again by itself.
    (call $settle (global.get $stream))
    (local.set $at (call $slot (global.get $stream)))
    (i32.store offset=16 (local.get $at) (i32.const 0))
    (i32.store offset=20 (local.get $at) (i32.load offset=4 (i32.const 0)))
    (i32.const 0)))
