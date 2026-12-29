;; The memory of a command that leaves its first bytes to the host, here one page of it. A
;; program that does not read has no `a`.
;;
;;   4  where the bytes go that the host reads, which `fd_read` of inner.lyr stores first
(module
  (memory (export "m") 1 1)
  (func (export "a") (param i32 i32 i32 i32) (result i32)
    (i32.load offset=4 (i32.const 0))))
