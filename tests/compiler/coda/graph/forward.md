# When a stored word can replace a byte load

The `byte_forward` rows of [suite 52](README.md#passes) extend
[#4072](https://github.com/ubugeeei-prod/lyren/issues/4072) to [loads](../../../../coda/graph/loads.lyr).
After storing `x & mask` with `store8`, a [load from the same address](../../../../coda/.x/spec/semantics.md)
returns only the low byte. Returning the whole word gives a different
answer as soon as any higher bit survives the mask.

[forward.lyr](forward.lyr) computes the masked value one bit at a time.
The masks in [passes.txt](passes.txt) fit ten bits, so inputs 0 through
1023 cover every possible masked word. The last column records the
first input where the two answers differ, or `safe` if they always agree.

| Mask | Expected answer | Input to replay | Reloaded byte | Whole word |
| --- | --- | --- | --- | --- |
| 0 | `safe` | 1023 | 0 | 0 |
| 255 | `safe` | 1023 | 255 | 255 |
| 256, 511 | 256 | 256 | 0 | 256 |
| 512 | 512 | 512 | 0 | 512 |

The suite checks the exact output of `loads` and runs three modules
in both wire formats. At the last byte of a page it runs the original,
the optimized module and the proposed replacement on the first differing
input and its predecessor. For safe masks it uses 1023. All three must
still trap one byte past the page because the store remains.
