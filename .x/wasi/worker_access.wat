;; Probe the first possible WASI directory, in a private fixture with a
;; file called canary. With --dir . the module prints "open". On denial
;; it writes 105 zero bytes. Only that response is long enough to reach
;; the driver's ticket comparison, which must reject it.
(module
  (import "wasi_snapshot_preview1" "path_open"
    (func $open (param i32 i32 i32 i32 i32 i64 i64 i32 i32) (result i32)))
  (import "wasi_snapshot_preview1" "fd_write"
    (func $write (param i32 i32 i32 i32) (result i32)))
  (memory (export "memory") 1)
  (data (i32.const 32) "canary")
  (data (i32.const 48) "open")
  (func (export "_start")
    (if (call $open (i32.const 3) (i32.const 0) (i32.const 32) (i32.const 6)
          (i32.const 0) (i64.const 2) (i64.const 0) (i32.const 0) (i32.const 16))
      (then
        (i32.store (i32.const 0) (i32.const 64))
        (i32.store (i32.const 4) (i32.const 105)))
      (else
        (i32.store (i32.const 0) (i32.const 48))
        (i32.store (i32.const 4) (i32.const 4))))
    (drop (call $write (i32.const 1) (i32.const 0) (i32.const 1) (i32.const 8)))))
