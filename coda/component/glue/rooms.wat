;; The memory of a command with files, here one page of it. A name that the host gives needs
;; room of its own. A program reads one before it asks for the next, so they go around in the
;; part of the first page that begins here:
;;
;;   2048   the names of the folders that the host has opened, which all stay, and then the
;;          other ones
(module
  (memory (export "m") 1 1)
  (global $next (mut i32) (i32.const 2048))
  (global $first (mut i32) (i32.const 2048))
  (func $room (export "a")
    (param $at i32) (param i32) (param i32) (param $count i32) (result i32)
    (if (i32.gt_s (local.get $count) (i32.sub (i32.const 65532) (global.get $next)))
      (then (global.set $next (global.get $first))))
    (global.set $next
      (i32.add
        (local.tee $at
          (i32.and (i32.add (global.get $next) (i32.const 3)) (i32.const -4)))
        (local.get $count)))
    (if (i32.gt_u (global.get $next) (i32.const 65536)) (then (unreachable)))
    (local.get $at))
  ;; For the folders. Nothing goes around here, since the names before would be lost.
  (func (export "l") (param i32) (param i32) (param i32) (param i32) (result i32)
    (global.set $first (i32.const 65536))
    (call $room (local.get 0) (local.get 1) (local.get 2) (local.get 3))
    (global.set $first (global.get $next))))
