# Inspection, debugging and profiling

[Contents](README.md) · [Cases](../tests/inspection.jsonl)

Use the same immutable query as [cost preview](31-cost.md). Internal
driver contract: lyr inspect followed by a view and an optional resolved
subject. Default to the configured root target. Ambiguous target or
subject requires a selection. Queries read existing snapshots only.
A separate explicit build or measurement produces missing evidence.
These commands are design targets.

| View | Required observations |
| --- | --- |
| size | deployed ranges, retention edges, unique and shared bytes, padding |
| layout | fields, stride, validity and selected tag codec |
| cost | phase, guarantees, estimates, measurements and unknowns |
| asm | linked instruction ranges, relocations and source origins |
| ir | checked, erased and optimized bodies with stable correspondence |
| optimization | applied and rejected rules, evidence and missed obligations |
| build | invalidations, cache decisions, dependency chain and bytes rewritten |

A record includes schema revision, snapshot, target, artifact identity
when known, subject, view, phase, assumptions, units, status and origin
list. Sort by logical declaration identity then phase and address range.
Distinguish unavailable from zero and suppressed private data. The same
snapshot gives the same semantic rows in text, machine output and editor.
Separate volatile samples and wall-clock times from deterministic results.

## Source correspondence

Carry a many-to-many relation from original byte spans through macro calls,
inlining, specialization, suspension states, instructions and final ranges.
A native `lyr build --origins` requests this relation in a separate
`PROGRAM.origins` beside the executable. A successful request produces
both files. A build unable to supply the relation must report that
limitation. Recording origins must preserve the program bytes. Project
the same relation into debug formats and inspection views.

`asm` reads the finished image and its origins. `ir` joins the same
origins to the retained bodies of each phase. Neither view reruns a pass.
Check the schema, target, image identity and source snapshot before
combining evidence. A comment can move every source span without changing
a single instruction. A matching image digest alone therefore cannot
authorize a source lookup. Reject mismatches and report unavailable for
missing evidence, leaving independently established facts usable.

### Spans and instances

Count bytes in the original file before joining or rewriting. A span
starts at the first byte of its first token and stops just past its last
token. Include interior spaces and comments, exclude surrounding ones.
Retain both the source of a generated expression and its expansion or
inline call chain, innermost first. An instance keeps its generic body's
spans and its resolved substitution. Associate all requesting sites with
that instance, independent of discovery order. A request for shared code
does not by itself put a call site on an inline stack.

### Places and ranges

A place identifies a function, or an instruction or terminator in a
block, within one phase. Compose the recorded relations across passes.
Native code ranges are half-open byte offsets in the finished file.
When a linker places code, resolve ranges against the final linked
image before reporting addresses. Object offsets alone cannot answer
that query. Several places can share bytes and one place can have
several ranges.

| Observation | Meaning |
| --- | --- |
| `gone` | A place existed before optimization and has no surviving counterpart. A removed function can still have inlined copies of its body. |
| Never lowered | A checked span such as an erased proof never had a place. No `gone` entry. Require phase evidence to establish this. |
| `none` | A known place has no source origin, for example a generated wrapper. It may have executable bytes. |
| No code of its own | A surviving place emits no separate bytes in a complete mapping. |
| Unavailable | The requested evidence was not recorded, for example final ranges for an unresolved link. An absent row alone proves no elimination. |

A breakpoint maps to all executable ranges for its span. If none remain,
report the reason above. Never bind to the next statement. The
[version 1 list](../../coda/origins.md#beside-a-program) records only
part of the relation.

### Variable locations

Track variable locations by half-open instruction range and initialized pieces.
At a gap report unavailable. Reconstruct only with a checked, pure,
nontrapping expression over recorded live pieces. Never invoke user code,
read padding, touch a device or revive moved storage to display a value.

Emit optional DWARF 5 sidecars for ELF and source maps for generated
browser code. Use separate Wasm instruction offsets and generated text
coordinates. Match build identity, load bias and target before symbolizing.
Keep original and expansion locations. Omit physical checkout paths by
default. Separate physical stacks from reconstructed await chains. Mark
missing parents and unknown frames. A stripped image must run without its
sidecar. A debug sidecar alone cannot change deployed instruction bytes.

## Measurement

Sampling and tracing are explicit sessions. Record workload, exact image,
hardware, clock, warmup, repetitions, sample period, unit and dropped event
counts. Report counts with their denominator. Never infer zero allocations
or a hard bound from sampling. An instrumented build has its own identity.
Use bounded caller storage on freestanding targets. On overflow count loss
without allocating or blocking an interrupt. Distinguish allocation attempts,
live bytes, peaks, inclusive samples, self samples, build work and elapsed
time. Attribute shared code to all retaining roots but count each physical
range once in the union. Never sum parallel durations to claim latency.
