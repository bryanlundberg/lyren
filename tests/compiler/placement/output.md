# Programs that print

The [value programs](values.md) of `print` and `println`, see
[chapter 30](../../../lyren/.x/spec/30-execution.md#output). A test spells what they
write as an entry of `log`, and [tests/next/io](../../next/io/transcript.txt) shows the
octets.

| Program | Shows | Observed |
| --- | --- | --- |
| float_carried | Only a sum says that the program has floating numbers. A match reads them, and `main` gives an array of it. | `log true false`, then the three values |
| println_chosen | Arms that both give `print`, and a pair of `println` and `log`. | four entries, then `value 5` |
| println_order | `print` and `println` of a `str` and of a string, between two entries of `log`. | `log a`, `log b`, `log b`, `log b\ta`, `log c\n`, then `value 5` |
| println_value | `println`, `print` and `log` as functions that another one calls. | eight entries, then `value 5` |
