;; Preview 2 descriptor.read returns (list<u8>, eof) or an error. The
;; allocator reads the destination at 4. A short read still returns its
;; bytes even if the same call reported EOF.
(module
  (import "x" "m" (memory 1))
  (import "x" "K" (func $read (param i32 i64 i64 i32)))
  (import "x" "O" (func $type (param i32 i32)))
  (func (export "f")
    (param $file i32) (param $from i64) (param $at i32) (param $n i32) (result i32)
    (i32.store (i32.const 4) (local.get $at))
    (call $read (local.get $file) (i64.extend_i32_u (local.get $n))
      (local.get $from) (i32.const 1024))
    (if (i32.load8_u (i32.const 1024))
      (then
        (local.set $n (i32.load8_u (i32.const 1028)))
        ;; Some hosts give bad-descriptor for a directory. Preserve the
        ;; read error unless get-type confirms that this is a directory.
        (call $type (local.get $file) (i32.const 1040))
        (if (i32.eqz (i32.load8_u (i32.const 1040)))
          (then
            (if (i32.eq (i32.load8_u (i32.const 1041)) (i32.const 3))
              (then (local.set $n (i32.const 14))))))
        (i32.store (i32.const 1028)
          (select (i32.const 36)
            (i32.sub (local.get $n) (i32.gt_u (local.get $n) (i32.const 1)))
            (i32.eq (local.get $n) (i32.const 1))))
        (return (i32.const 0))))
    (i32.load (i32.const 1032))))
