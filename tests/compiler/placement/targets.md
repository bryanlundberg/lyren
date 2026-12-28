# Targets

The [value programs](values.md) of a unit without `main`, which a test starts at its
value [`target`](../../../lyren/generate/README.md#values). The checker accepts each
unit, and the reference evaluator gives the same value.

| Program | Shows | Observed |
| --- | --- | --- |
| target_first | A tuple of two calls, in each of which the last argument chooses a clause of the overload set in front of it. | `value (7, true)` |
| target_input | A function named `target` is no value to start at. | unsupported entry at the end |
| target_main | A unit with a `main` starts there. | `value 4` |
| target_typed | A target with a written type. | `value some 200` |
