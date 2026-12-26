;; The page through which `input` and `output` pass bytes to the host. The host asks for
;; room only for what one read gives, and that always gets the second half of the page.
(module
  (memory (export "m") 1)
  (func (export "a") (param i32 i32 i32 i32) (result i32)
    (if (i32.gt_u (local.get 3) (i32.const 4096)) (then (unreachable)))
    (i32.const 4096)))
