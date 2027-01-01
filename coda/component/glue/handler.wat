;; Between a program and wasi:http/handler. A request reads its body and writes its reply a
;; part at a time and gives its turn back wherever it has to wait, so a slow client holds
;; up no other one. Only the call of the program keeps the turn. The memory of the
;; program, 0, is empty before and after it. What a request keeps while it waits is in
;; memory 1, in blocks of whole pages.
(module
  (import "a" "3" (memory 1))
  (import "m" "m" (memory 1))
  (import "a" "0" (func $program (param i32 i32 i32 i32 i32 i32 i32 i32) (result i32)))
  (import "a" "1" (func $room (param i32 i32 i32 i32) (result i32)))
  (import "a" "2" (func $clear (param i32)))
  (import "h" "0" (func $method (param i32 i32)))
  (import "h" "1" (func $target (param i32 i32)))
  (import "h" "2" (func $authority (param i32 i32)))
  (import "h" "3" (func $headers (param i32) (result i32)))
  (import "h" "4" (func $all (param i32 i32)))
  (import "h" "5" (func $consume (param i32 i32 i32)))
  (import "h" "6" (func $fields (result i32)))
  (import "h" "7" (func $append (param i32 i32 i32 i32 i32 i32)))
  (import "h" "8" (func $response (param i32 i32 i32 i32 i32)))
  (import "h" "9" (func $status (param i32 i32) (result i32)))
  (import "h" "a" (func $drop_fields (param i32)))
  (import "h" "b" (func $answer (param i32 i32 i32 i64 i32 i32 i32 i32)))
  (import "h" "c" (func $own (result i32)))
  (import "h" "d" (func $let_own (param i32)))
  (import "h" "e" (func $set (result i32)))
  (import "h" "f" (func $drop_set (param i32)))
  (import "h" "g" (func $join (param i32 i32)))
  (import "h" "h" (func $bytes (result i64)))
  (import "h" "i" (func $read (param i32 i32 i32) (result i32)))
  (import "h" "j" (func $write (param i32 i32 i32) (result i32)))
  (import "h" "k" (func $drop_source (param i32)))
  (import "h" "l" (func $drop_sink (param i32)))
  (import "h" "m" (func $taken (result i64)))
  (import "h" "n" (func $tell_taken (param i32 i32) (result i32)))
  (import "h" "o" (func $drop_sent (param i32)))
  (import "h" "p" (func $drop_taken (param i32)))
  (import "h" "q" (func $last (result i64)))
  (import "h" "r" (func $tell_last (param i32 i32) (result i32)))
  (import "h" "s" (func $drop_trailers (param i32)))
  (import "h" "t" (func $drop_last (param i32)))

  ;; What a request keeps, at the start of its first block:
  ;;   0 step   4 set   8 what it waits for   12 bytes of the body
  ;;   16 head  20 pages of it  24 bytes of the target  28 bytes of the fields
  ;;   32 method  36 1 if the head is no UTF-8  40 body  44 its trailers
  ;;   48 end that says the body is taken  52 end for the trailers of the reply
  ;;   56 reply  60 pages of it  64 and 68 what is left of it  72 end that it goes to
  ;; The body of the request stands behind these, at 128.

  ;; Memory 1 has a byte for each of its pages from 1024 on. Those of the first page say
  ;; nothing else, and the 64 bytes in front of them are zeros, which is `ok` and `none`.
  (func $pages (param $bytes i32) (result i32)
    (i32.shr_u (i32.add (local.get $bytes) (i32.const 65535)) (i32.const 16)))

  (func $take (param $count i32) (result i32) (local $first i32) (local $n i32)
    (local.set $first (i32.const 1))
    (block $found (loop $next
      (br_if $found (i32.eq (local.get $n) (local.get $count)))
      (if (i32.ge_u (i32.add (local.get $first) (local.get $n)) (memory.size 1)) (then
        (if (i32.eq (memory.grow 1 (i32.sub (local.get $count) (local.get $n))) (i32.const -1))
          (then (unreachable)))
        (br $found)))
      (if (i32.load8_u 1 offset=1024 (i32.add (local.get $first) (local.get $n)))
        (then
          (local.set $first (i32.add (i32.add (local.get $first) (local.get $n)) (i32.const 1)))
          (local.set $n (i32.const 0)))
        (else (local.set $n (i32.add (local.get $n) (i32.const 1)))))
      (br $next)))
    (if (i32.gt_u (i32.add (local.get $first) (local.get $count)) (i32.const 64512)) (then
      (unreachable)))
    (memory.fill 1 (i32.add (local.get $first) (i32.const 1024)) (i32.const 1) (local.get $count))
    (i32.shl (local.get $first) (i32.const 16)))

  (func $give (param $at i32) (param $count i32)
    (memory.fill 1 (i32.add (i32.shr_u (local.get $at) (i32.const 16)) (i32.const 1024))
      (i32.const 0) (local.get $count)))

  ;; Copy from the program and give where the copy ends.
  (func $keep (param $to i32) (param $from i32) (param $n i32) (result i32)
    (memory.copy 1 0 (local.get $to) (local.get $from) (local.get $n))
    (i32.add (local.get $to) (local.get $n)))

  (func $lend (param $from i32) (param $n i32) (result i32) (local $to i32)
    (local.set $to (call $room (i32.const 0) (i32.const 0) (i32.const 1) (local.get $n)))
    (memory.copy 0 1 (local.get $to) (local.get $from) (local.get $n))
    (local.get $to))

  ;; The target and the fields as lines NAME: VALUE. The authority is the Host of the first.
  (func $head (param $s i32) (param $request i32)
    (local $w i32) (local $list i32) (local $row i32) (local $stop i32) (local $n i32)
      (local $at i32)
    (local.set $w (call $room (i32.const 0) (i32.const 0) (i32.const 8) (i32.const 64)))
    (memory.fill 0 (local.get $w) (i32.const 0) (i32.const 64))
    (call $method (local.get $request) (local.get $w))
    (i32.store 1 offset=32 (local.get $s) (i32.load8_u 0 (local.get $w)))
    (call $target (local.get $request) (i32.add (local.get $w) (i32.const 16)))
    (call $authority (local.get $request) (i32.add (local.get $w) (i32.const 32)))
    (local.set $list (call $headers (local.get $request)))
    (call $all (local.get $list) (i32.add (local.get $w) (i32.const 48)))
    (call $drop_fields (local.get $list))
    (local.set $row (i32.load 0 offset=48 (local.get $w)))
    (local.set $stop (i32.add (local.get $row) (i32.shl (i32.load 0 offset=52 (local.get $w))
      (i32.const 4))))
    (local.set $n (i32.add (i32.const 8) (i32.add (i32.load 0 offset=24 (local.get $w)) (i32.load 0
      offset=40 (local.get $w)))))
    (block $end (loop $next
      (br_if $end (i32.eq (local.get $row) (local.get $stop)))
      (local.set $n (i32.add (i32.add (local.get $n) (i32.const 4))
        (i32.add (i32.load 0 offset=4 (local.get $row)) (i32.load 0 offset=12 (local.get $row)))))
      (local.set $row (i32.add (local.get $row) (i32.const 16)))
      (br $next)))
    (local.set $n (call $pages (local.get $n)))
    (i32.store 1 offset=20 (local.get $s) (local.get $n))
    (local.set $at (call $take (local.get $n)))
    (i32.store 1 offset=16 (local.get $s) (local.get $at))
    (i32.store 1 offset=24 (local.get $s) (i32.load 0 offset=24 (local.get $w)))
    (local.set $n (local.get $at))
    (local.set $at (call $keep (local.get $at) (i32.load 0 offset=20 (local.get $w)) (i32.load 0
      offset=24 (local.get $w))))
    (if (i32.load 0 offset=32 (local.get $w)) (then
      (i64.store 1 (local.get $at) (i64.const 0x203a74736f48)) ;; Host and a colon
      (local.set $at (call $keep (i32.add (local.get $at) (i32.const 6)) (i32.load 0 offset=36
        (local.get $w)) (i32.load 0 offset=40 (local.get $w))))
      (local.set $at (call $line (local.get $at)))))
    (local.set $row (i32.load 0 offset=48 (local.get $w)))
    (block $end (loop $next
      (br_if $end (i32.eq (local.get $row) (local.get $stop)))
      (local.set $at (call $keep (local.get $at) (i32.load 0 (local.get $row)) (i32.load 0 offset=4
        (local.get $row))))
      (i32.store16 1 (local.get $at) (i32.const 0x203a))
      (local.set $at (call $keep (i32.add (local.get $at) (i32.const 2)) (i32.load 0 offset=8
        (local.get $row)) (i32.load 0 offset=12 (local.get $row))))
      (local.set $at (call $line (local.get $at)))
      (local.set $row (i32.add (local.get $row) (i32.const 16)))
      (br $next)))
    (i32.store 1 offset=28 (local.get $s) (i32.sub (i32.sub (local.get $at) (local.get $n)) (i32.load
      1 offset=24 (local.get $s))))
    (i32.store 1 offset=36 (local.get $s) (call $broken (local.get $n) (local.get $at)))
    (call $clear (i32.const 0)))

  (func $line (param $at i32) (result i32)
    (i32.store16 1 (local.get $at) (i32.const 0x0a0d))
    (i32.add (local.get $at) (i32.const 2)))

  ;; 1 if these bytes of memory 1 are no UTF-8. $low and $high are what the next byte of
  ;; a character can be, and $left how many it has.
  (func $broken (param $at i32) (param $end i32) (result i32)
    (local $c i32) (local $left i32) (local $low i32) (local $high i32)
    (loop $next
      (if (i32.eq (local.get $at) (local.get $end)) (then (return (i32.ne (local.get $left)
        (i32.const 0)))))
      (local.set $c (i32.load8_u 1 (local.get $at)))
      (local.set $at (i32.add (local.get $at) (i32.const 1)))
      (if (local.get $left) (then
        (if (i32.or (i32.lt_u (local.get $c) (local.get $low)) (i32.gt_u (local.get $c)
          (local.get $high))) (then (return (i32.const 1))))
        (local.set $left (i32.sub (local.get $left) (i32.const 1)))
        (local.set $low (i32.const 0x80)) (local.set $high (i32.const 0xbf))
        (br $next)))
      (br_if $next (i32.lt_u (local.get $c) (i32.const 0x80)))
      (if (i32.or (i32.lt_u (local.get $c) (i32.const 0xc2)) (i32.gt_u (local.get $c)
        (i32.const 0xf4))) (then (return (i32.const 1))))
      (local.set $low (i32.const 0x80)) (local.set $high (i32.const 0xbf))
      (local.set $left (i32.add (i32.const 1) (i32.add (i32.ge_u (local.get $c) (i32.const 0xe0)) (i32.ge_u
        (local.get $c) (i32.const 0xf0)))))
      (if (i32.eq (local.get $c) (i32.const 0xe0)) (then (local.set $low (i32.const 0xa0))))
      (if (i32.eq (local.get $c) (i32.const 0xed)) (then (local.set $high (i32.const 0x9f))))
      (if (i32.eq (local.get $c) (i32.const 0xf0)) (then (local.set $low (i32.const 0x90))))
      (if (i32.eq (local.get $c) (i32.const 0xf4)) (then (local.set $high (i32.const 0x8f))))
      (br $next))
    (unreachable))

  ;; Where a byte stands in the reply, which has it.
  (func $find (param $at i32) (param $byte i32) (result i32)
    (loop $next
      (if (i32.ne (i32.load8_u 0 (local.get $at)) (local.get $byte)) (then
        (local.set $at (i32.add (local.get $at) (i32.const 1)))
        (br $next))))
    (local.get $at))

  ;; Ask the program. Its reply is three digits, a line NAME: VALUE for each field, an
  ;; empty line and the body.
  (func $ask (param $s i32)
    (local $n i32) (local $end i32) (local $at i32) (local $line i32) (local $colon i32)
    (local $head i32) (local $more i32) (local $out i32) (local $code i32) (local $pair i64)
    (local.set $n (i32.load 1 offset=12 (local.get $s)))
    (local.set $at (i32.add (local.get $s) (i32.const 128)))
    (local.set $code (i32.const 1))
    (if (i32.eqz (i32.load 1 offset=36 (local.get $s))) (then
      (local.set $code (if (result i32) (i32.gt_u (local.get $n) (i32.const 65536))
        (then (i32.const 2))
        (else (i32.mul (i32.const 3) (call $broken (local.get $at) (i32.add (local.get $at)
          (local.get $n)))))))))
    ;; No text that is broken or too long goes to the program.
    (if (local.get $code) (then (local.set $n (i32.const 0))))
    (if (i32.eq (local.get $code) (i32.const 1)) (then
      (i32.store 1 offset=24 (local.get $s) (i32.const 0))
      (i32.store 1 offset=28 (local.get $s) (i32.const 0))))
    (local.set $at (call $program
      (i32.load 1 offset=32 (local.get $s)) (local.get $code)
      (call $lend (i32.load 1 offset=16 (local.get $s)) (i32.load 1 offset=24 (local.get $s))) (i32.load
        1 offset=24 (local.get $s))
      (call $lend (i32.add (i32.load 1 offset=16 (local.get $s)) (i32.load 1 offset=24
        (local.get $s))) (i32.load 1 offset=28 (local.get $s))) (i32.load 1 offset=28 (local.get $s))
      (call $lend (local.get $at) (local.get $n)) (local.get $n)))
    (local.set $end (i32.load 0 offset=4 (local.get $at)))
    (local.set $at (i32.load 0 (local.get $at)))
    (local.set $end (i32.add (local.get $at) (local.get $end)))
    (local.set $head (call $fields))
    ;; A program without room for its reply gives none.
    (local.set $code (i32.const 503))
    (if (i32.ne (local.get $at) (local.get $end)) (then
      (local.set $code (i32.sub (i32.add (i32.mul (i32.load8_u 0 (local.get $at)) (i32.const 100))
        (i32.add (i32.mul (i32.load8_u 0 offset=1 (local.get $at)) (i32.const 10)) (i32.load8_u 0
          offset=2 (local.get $at))))
        (i32.const 5328)))
      (local.set $at (i32.add (local.get $at) (i32.const 3)))
      (block $last (loop $next
        (local.set $line (call $find (local.get $at) (i32.const 13)))
        (br_if $last (i32.eq (local.get $line) (local.get $at)))
        (local.set $colon (call $find (local.get $at) (i32.const 58)))
        (local.set $n (i32.add (local.get $colon) (i32.const 2)))
        (call $append (local.get $head) (local.get $at) (i32.sub (local.get $colon) (local.get $at))
          (local.get $n) (i32.sub (local.get $line) (local.get $n))
          (call $room (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 24)))
        (local.set $at (i32.add (local.get $line) (i32.const 2)))
        (br $next)))
      (local.set $at (i32.add (local.get $at) (i32.const 2)))))
    (local.set $n (i32.sub (local.get $end) (local.get $at)))
    (i32.store 1 (local.get $s) (i32.const 2))
    (if (local.get $n) (then
      (i32.store 1 (local.get $s) (i32.const 1))
      (local.set $pair (call $bytes))
      (local.set $out (i32.wrap_i64 (local.get $pair)))
      (i32.store 1 offset=72 (local.get $s) (i32.wrap_i64 (i64.shr_u (local.get $pair)
        (i64.const 32))))
      (i32.store 1 offset=60 (local.get $s) (call $pages (local.get $n)))
      (local.set $more (call $take (call $pages (local.get $n))))
      (i32.store 1 offset=56 (local.get $s) (local.get $more))
      (i32.store 1 offset=64 (local.get $s) (local.get $more))
      (i32.store 1 offset=68 (local.get $s) (call $keep (local.get $more) (local.get $at)
        (local.get $n)))))
    (local.set $pair (call $last))
    (i32.store 1 offset=52 (local.get $s) (i32.wrap_i64 (i64.shr_u (local.get $pair) (i64.const 32))))
    (local.set $line (call $room (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 8)))
    (call $response (local.get $head) (i32.ne (local.get $n) (i32.const 0)) (local.get $out) (i32.wrap_i64
      (local.get $pair)) (local.get $line))
    (local.set $head (i32.load 0 (local.get $line)))
    (call $drop_sent (i32.load 0 offset=4 (local.get $line)))
    (drop (call $status (local.get $head) (local.get $code)))
    (call $clear (i32.const 0))
    (call $answer (i32.const 0) (local.get $head) (i32.const 0) (i64.const 0) (i32.const 0)
      (i32.const 0) (i32.const 0) (i32.const 0)))

  ;; Begin what the step of a request does: 0 reads, 1 writes, 2 and 3 end both bodies.
  (func $begin (param $s i32) (param $step i32) (result i32) (local $n i32) (local $end i32)
    (if (i32.eqz (local.get $step)) (then
      (local.set $n (i32.load 1 offset=12 (local.get $s)))
      (i32.store 1 offset=8 (local.get $s) (local.tee $end (i32.load 1 offset=40 (local.get $s))))
      (return (call $read (local.get $end) (i32.add (i32.add (local.get $s) (i32.const 128))
        (local.get $n))
        (i32.sub (i32.const 65537) (local.get $n))))))
    (if (i32.eq (local.get $step) (i32.const 1)) (then
      (i32.store 1 offset=8 (local.get $s) (local.tee $end (i32.load 1 offset=72 (local.get $s))))
      (return (call $write (local.get $end) (i32.load 1 offset=64 (local.get $s))
        (i32.sub (i32.load 1 offset=68 (local.get $s)) (i32.load 1 offset=64 (local.get $s)))))))
    (if (i32.eq (local.get $step) (i32.const 2)) (then
      (i32.store 1 offset=8 (local.get $s) (local.tee $end (i32.load 1 offset=52 (local.get $s))))
      (return (call $tell_last (local.get $end) (i32.const 960)))))
    (i32.store 1 offset=8 (local.get $s) (local.tee $end (i32.load 1 offset=48 (local.get $s))))
    (call $tell_taken (local.get $end) (i32.const 960)))

  ;; What came of it: how many bytes times 16, and 0 if more can follow.
  (func $done (param $s i32) (param $got i32) (local $step i32) (local $n i32)
    (local.set $step (i32.load 1 (local.get $s)))
    (local.set $n (i32.shr_u (local.get $got) (i32.const 4)))
    (local.set $got (i32.and (local.get $got) (i32.const 15)))
    (if (i32.eqz (local.get $step)) (then
      (i32.store 1 offset=12 (local.get $s) (local.tee $n (i32.add (local.get $n) (i32.load 1
        offset=12 (local.get $s)))))
      (if (i32.or (local.get $got) (i32.gt_u (local.get $n) (i32.const 65536))) (then
        (call $drop_source (i32.load 1 offset=40 (local.get $s)))
        (call $drop_trailers (i32.load 1 offset=44 (local.get $s)))
        (call $ask (local.get $s))))
      (return)))
    (if (i32.eq (local.get $step) (i32.const 1)) (then
      (i32.store 1 offset=64 (local.get $s) (local.tee $n (i32.add (local.get $n) (i32.load 1
        offset=64 (local.get $s)))))
      (if (i32.or (local.get $got) (i32.eq (local.get $n) (i32.load 1 offset=68 (local.get $s)))) (then
        (call $drop_sink (i32.load 1 offset=72 (local.get $s)))
        (i32.store 1 (local.get $s) (i32.const 2))))
      (return)))
    (if (i32.eq (local.get $step) (i32.const 2))
      (then (call $drop_last (i32.load 1 offset=52 (local.get $s))))
      (else (call $drop_taken (i32.load 1 offset=48 (local.get $s)))))
    (i32.store 1 (local.get $s) (i32.add (local.get $step) (i32.const 1))))

  ;; Go on until the request has to wait, or 0 at its end.
  (func $go (param $s i32) (result i32) (local $got i32)
    (loop $next
      (if (i32.lt_u (i32.load 1 (local.get $s)) (i32.const 4)) (then
        (local.set $got (call $begin (local.get $s) (i32.load 1 (local.get $s))))
        (if (i32.eq (local.get $got) (i32.const -1)) (then
          (call $join (i32.load 1 offset=8 (local.get $s)) (i32.load 1 offset=4 (local.get $s)))
          (return (call $wait (local.get $s)))))
        (call $done (local.get $s) (local.get $got))
        (br $next))))
    (call $drop_set (i32.load 1 offset=4 (local.get $s)))
    (call $give (i32.load 1 offset=16 (local.get $s)) (i32.load 1 offset=20 (local.get $s)))
    (call $give (i32.load 1 offset=56 (local.get $s)) (i32.load 1 offset=60 (local.get $s)))
    (call $give (local.get $s) (i32.const 2))
    (i32.const 0))

  (func $wait (param $s i32) (result i32)
    (i32.or (i32.const 2) (i32.shl (i32.load 1 offset=4 (local.get $s)) (i32.const 4))))

  (func (export "0") (param $request i32) (result i32) (local $s i32) (local $pair i64)
    (local $w i32)
    (local.set $s (call $take (i32.const 2)))
    (memory.fill 1 (local.get $s) (i32.const 0) (i32.const 128))
    (call $let_own (local.get $s))
    (i32.store 1 offset=4 (local.get $s) (call $set))
    (call $head (local.get $s) (local.get $request))
    (local.set $pair (call $taken))
    (i32.store 1 offset=48 (local.get $s) (i32.wrap_i64 (i64.shr_u (local.get $pair) (i64.const 32))))
    (local.set $w (call $room (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 8)))
    (call $consume (local.get $request) (i32.wrap_i64 (local.get $pair)) (local.get $w))
    (i32.store 1 offset=40 (local.get $s) (i32.load 0 (local.get $w)))
    (i32.store 1 offset=44 (local.get $s) (i32.load 0 offset=4 (local.get $w)))
    (call $clear (i32.const 0))
    (call $go (local.get $s)))

  ;; A caller that gives up gets its answer as any other does.
  (func (export "1") (param $event i32) (param $end i32) (param $got i32) (result i32)
    (local $s i32)
    (local.set $s (call $own))
    (if (i32.eq (local.get $event) (i32.const 6)) (then (return (call $wait (local.get $s)))))
    (call $join (local.get $end) (i32.const 0))
    (call $done (local.get $s) (local.get $got))
    (call $go (local.get $s))))
