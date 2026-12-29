;; A name and the result of a lookup stay here until the task takes its
;; answer or cancels it. A block of 1024 bytes also suffices for 56 addresses.
;; A longer list or message gets a whole page. Each has its own free list.
(module
  (memory (export "m") 1 1024)
  (global $next (mut i32) (i32.const 1024))

  (func $page (result i32)
    (local $p i32)
    (local.set $p (memory.grow (i32.const 1)))
    (if (i32.eq (local.get $p) (i32.const -1)) (then (unreachable)))
    (i32.shl (local.get $p) (i32.const 16)))

  ;; The free list at 0 holds blocks within pages, that at 4 whole pages.
  (func $take (param $size i32) (result i32)
    (local $head i32) (local $p i32)
    (if (i32.gt_u (local.get $size) (i32.const 65536)) (then (unreachable)))
    (local.set $head (i32.shl (i32.gt_u (local.get $size) (i32.const 1024)) (i32.const 2)))
    (if (local.tee $p (i32.load (local.get $head))) (then
      (i32.store (local.get $head) (i32.load (local.get $p)))
      (return (local.get $p))))
    (if (local.get $head) (then (return (call $page))))
    (if (i32.eqz (i32.and (global.get $next) (i32.const 65535)))
      (then (global.set $next (i32.add (call $page) (i32.const 1024)))))
    (local.set $p (global.get $next))
    (global.set $next (i32.add (local.get $p) (i32.const 1024)))
    (local.get $p))

  (func $free (export "f") (param $p i32)
    (local $head i32)
    (if (i32.eqz (local.get $p)) (then (return)))
    (local.set $head
      (i32.shl (i32.eqz (i32.and (local.get $p) (i32.const 65535))) (i32.const 2)))
    (i32.store (local.get $p) (i32.load (local.get $head)))
    (i32.store (local.get $head) (local.get $p)))

  (func (export "a") (param $old i32) (param $length i32)
    (param $align i32) (param $size i32) (result i32)
    (local $p i32)
    (if (i32.eqz (local.get $old)) (then (return (call $take (local.get $size)))))
    (if (i32.le_u (local.get $size) (local.get $length)) (then (return (local.get $old))))
    (local.set $p (call $take (local.get $size)))
    (memory.copy (local.get $p) (local.get $old) (local.get $length))
    (call $free (local.get $old))
    (local.get $p)))
