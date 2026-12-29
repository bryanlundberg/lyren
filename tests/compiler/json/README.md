# JSON replay

[Suite 24](replay.lyr) exercises the [JSON example](../../../lyren/.x/examples/json/).
Its [limit checks](bounds.lyr) run one request per process. Success writes
one byte, `A`. The [full Lyren fixture writer](nesting/nesting.lyr) fills
the exact buffer passed to the parser. The S0 driver checks the root kind,
array length or diagnostic against the contract.

| Request | Input | Expected result |
| --- | --- | --- |
| A, B | 128 or 129 arrays | One root element or a depth error at byte 128 |
| C, D | 128 or 129 objects | An object or a depth error at byte 512 |
| E | 64 KiB array | 32,767 elements |
| F | 64 KiB string | A string of escaped newlines |
| G | Arrays enclosing objects | Check all 127 mixed splits |
| H | Objects enclosing arrays | Check all 127 mixed splits |

For each split, wrap the scalar 0 in 128 collections. Check the valid
input, change the first outer close to the other delimiter and require
`comma or end` there. Then add an innermost collection. Each array opener
occupies one byte and each object prefix `{"":` occupies four. Their sum
gives the exact position of the rejected 129th opener.

Reusing stack slots modulo 64 passes A through F. G and H expose the lost
delimiter as the parser unwinds. The display checks have their own A
through F requests and do not take the mixed inputs.
