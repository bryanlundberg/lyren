;; The memory for all that a command of WASI 0.3 waits for, which grows in events.wat. The host
;; puts one text at a time into it, the name of a failure that WASI has no word for:
;;
;;   64      the text
;;   32768   what hear.wat reads ahead
(module
  (memory (export "m") 2)
  (func (export "a") (param i32) (param i32) (param i32) (param $count i32) (result i32)
    (if (i32.gt_u (local.get $count) (i32.const 32704)) (then (unreachable)))
    (i32.const 64)))
