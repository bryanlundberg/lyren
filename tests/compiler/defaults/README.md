# Construction scenario replay

Suite 39 checks the [construction scenarios](../../../lyren/.x/tests/defaults.jsonl)
with the [next-dialect checker](../../../lyren/elaborate/) and runs them
in the [reference evaluator](../../../lyren/interpret/), in the shape of
the [guard replay](../guards/README.md). [replay.lyr](replay.lyr) builds the
parse filter, the checker's two filters and the evaluator's two. All
but the first load the parse filter's tree image instead of parsing. For every
[scenario program](../../../lyren/.x/tests/defaults/) and every
[adjacent program](cases/) the [request filter](request.lyr) writes `I`
and copies the fixture bytes to the parser in chunks of up to 65536 bytes.
The checker reads the image with request `C`. For each accepted scenario program,
request `E` of the settling filter then writes the resolutions of its `default`
calls. The [full observation program](observe.lyr) runs the evaluator
on request `L` with that image and those resolutions, piping its binary
trace to the observer through [`process.pipe`](../../../lyren/std/next/process.md).
A separate comparator reads those verdicts and runs, the rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs. Its listing must
match [rows.txt](rows.txt). The [pinned programs](#pinned-cases) are
listed the same way and must match [pins.txt](pins.txt).

For [#4409](https://github.com/ubugeeei-prod/lyren/issues/4409), the entire
[comparator](check.lyr) runs as a full Lyren program. It reads from
[standard input](../../../lyren/std/next/host.md) up to 196608 bytes,
probing for one more byte at the limit. It prints the listing as it goes,
including the id before a failing verdict, and exits with status 1 on a
comparison failure. The S0 suite driver builds it from the same parser and
checker as the fixtures, [generator request P](../../../lyren/generate/program.md),
the host runtime, a wide binder and the process linker. The comparator no
longer links the parser or the shared guard reader.

The driver assembles the request filter first. The filter then writes
the parser request for each other full program with `--unit NAME`.
All four start with `I` and the comparison, list and host modules.
`check` needs only these modules. `controls`, `groups` and `observe`
also use time and process. The observer and controls import the
observation plan.
The filter closes each package source with its module header. An unknown
name fails before the first byte. A failed read stops the build before
the parser can consume a partial unit.

The same four builds use `request P TABLE SOLUTIONS` with the tree on
stdin. The filter writes `P`, the byte 0x18 (16 MiB), the tree, its
declaration table and the checker's solutions. Only the request filter
itself uses the seed writer in [replay.lyr](replay.lyr). The driver
checks the exit status and stderr before passing the bytes to the generator.

After building the request filter and the observer, the native driver
runs `observe --generate DIR/ NAME` for `check`, `controls` and `groups`.
The observer waits for the complete parser input, then uses the same
checker and solver as the fixtures. The verdict must be exactly
`accepted` followed by LF. It collects declarations and stages request
`P` before starting the generator. The driver binds the generated source
only on a zero exit with empty stderr. A failed generator can still have
written a partial source.

For these three programs `observe --bind DIR/` takes that source on
stdin. It pipes `request --runtime PATH` into the same wide binder as
the seed builds. The filter writes the runtime, one LF and the generated
source, even when the runtime already ends in LF. Only the seed builds
write the combined source to disk. A failed copy or binder prevents
linking, even if the other stage succeeds.

The [group program](groups.lyr) runs `observe --scenario DIR/ ID` for scenarios and pins and
`observe --adjacent DIR/ ID` for adjacent cases, with the fixture on stdin.
The program writes the tree to `defaults-image` and the checked
image to `next-checked` under that directory. The first `C` request carries
the tree. The second carries the checked image followed by the same tree,
read in chunks through [`env.std.fs`](../../../lyren/std/fs/README.md).
Each pipeline must succeed before the next one starts. The settling
filter prints the verdict. Both images remain available for request `E`.

For an accepted scenario or pin, the same program runs the evaluator.
Request `E` takes the checked
image and tree, in that order. The settling filter writes its solutions
to `defaults-solved`. Request `L` takes the tree and those solutions. The
request filter, evaluator and observer form one pipeline. Failure of
any stage fails the fixture.

The full program imports the [observation plan](plan/plan.lyr) as
`env.plan`. It captures the verdict and rejects an empty reply or one
longer than 256 bytes. The plan requires exactly one LF at the end of
the reply before removing it. Only the complete line `accepted` followed
by LF permits a run. Previously a reply of `accepted!` without LF lost
the last byte and ran the fixture. The controls check this reply, an
extended acceptance with LF and a reply containing two lines. The driver appends the whole
line only after success. For separate checks, `observe --check DIR/`
prints the verdict and `observe --run DIR/` runs the last checked image.

With one argument, `rows`, `cases` or `pins`, the comparator writes that
group's fixture ids in replay order. With no argument the comparator
reads the stream produced by `groups DIR/ --input`. The group program
asks for `rows` and `cases` once each. It writes the verdicts and runs,
then both JSONL files, then the sources in the original group order.
The request filter's `--copy` mode reads stdin or copies the paths in its
arguments in order, without a prefix or an extra newline. The group
program passes up to 16 source paths at once. The filter reuses one
buffer across files so the arena need only hold one chunk at a time.
An unreadable path stops the batch before any later file is read.

`groups DIR/` reads `pins` and checks the pinned fixtures in order.
Spaces and line breaks separate names. An empty list or one longer
than 65536 bytes fails. The program waits for each child before starting
the next one because the filters share image files.
[`controls --pins DIR/`](listings.md#pin-collection) stages the result in
`DIR/defaults-pins.out` and verifies it against `pins.txt`. The driver checks
the status, stderr and both listings. A pin list containing only
separators produces no lines and fails the comparison with `pins.txt`.

For each row the replay reads `expect`, finds the program whose first
line names that id and lists the verdict. The fixture lists supply no
expected answers.

- The verdict's word must equal the status. A recovered tree, a missing
  feature and an exhausted limit never pass as a rejection.
- An accepted scenario row must also complete its run. The listing shows
  the run whole, as in `direct accepted entries 0 body - drops end value
  retry_count 3`: `main` returned a `retry_count` that holds 3, and it was
  dropped once after `main` ended. A run that logged lists its entries
  after `logs`, as row order's `logs a,c,b,d`.
- A scenario row states its observation in words, which the replay does
  not parse. The listing keeps the rule of each verdict and each run, so
  rows.txt pins them, and each rejected row has an accepted neighbor below
  that differs in one place.
- An adjacent case names the rule of its rejection in `rule` and the
  missing feature of an unsupported program in `feature`. Adjacent cases
  are only checked.
- A row without a program is listed as pending, and a program without
  a row fails the replay. The full module counts lines beginning with
  `// row ` followed by at least one byte. It looks for the whole id up to
  a colon, space or line end, independently of fixture order. A marker in
  the middle of a line does not open a fixture.
  Each matched id can claim a fixture only once. Comparing totals alone
  let a second row for `x` mask an unclaimed fixture for `xy`, or even
  a second header for `x`. Both inputs must fail after the second verdict,
  including when a pending row separates the two claims.
  Each fixture also requires exactly one verdict. A second line for
  the same id fails even if both agree. Taking only the first line
  previously let a later acceptance of `byte` go unnoticed after its
  expected rejection. A longer id with the same prefix stays distinct.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [config_value](cases/config_value.lyr) | order | Forward a bound record by position. |
| [config_inline](cases/config_inline.lyr) | order | Pass the same constructor directly. |
| [ordered](cases/ordered.lyr) | order | Same-name fields require explicit labels. |
| [reversed](cases/reversed.lyr) | order | Swapping two u32 fields fails. |
| [bare_names](cases/bare_names.lyr) | order | Positional names cannot fill labeled fields. |
| [compact](cases/compact.lyr) | direct | Both constructor clauses work on one line. |
| [edge](cases/edge.lyr) | range | 255 still fits the u8 constructor. |
| [byte](cases/byte.lyr) | scalar | `u8 256` is rejected as a type. |
| [kept](cases/kept.lyr) | apply_scalar | The u8 value itself can be used. |
| [representation](cases/representation.lyr) | plain | A plain `new u8` still takes a u8. |
| [unit_entry](cases/unit_entry.lyr) | bypass | A unit-only type still takes `()`. |
| [distinct](cases/distinct.lyr) | duplicate | A unit entry and a bool entry coexist. |
| [identity](cases/identity.lyr) | alias | Another `new u8` with the same clauses is another type. |
| [twin](cases/twin.lyr) | literal | A bare numeral cannot choose between u8 and u32 inputs. |
| [marked](cases/marked.lyr) | literal | `u8 7` names its type and selects the u8 input. |
| [body](cases/body.lyr) | direct | A constructor body of 300 does not fit u8. |
| [widen](cases/widen.lyr) | scalar | The u8 that `u8 3` gives is not returned as a u32. |
| [unimported](cases/unimported.lyr) | generic | Without its import `default` is an unknown name. |
| [no_entry](cases/no_entry.lyr) | generic | A plain `new u8` has no unit entry, so no default. |
| [no_zero](cases/no_zero.lyr) | unknown | `u32` has no implicit zero. |
| [optional](cases/optional.lyr) | generic | `some (default ())` at `option retry_count` resolves after the call. |
| [through_alias](cases/through_alias.lyr) | generic | An alias leads `default ()` to the same unit entry. |
| [argument](cases/argument.lyr) | generic | `default 5` is rejected, since default takes unit. |
| [generalized](cases/generalized.lyr) | unknown | A function that leaves the target open needs generalization: unsupported. |
| [logged_entry](cases/logged_entry.lyr) | effects | A result annotation fixes the target before the body, so the call resolves where it stands and the entry's log falls within `main`'s `/ log`. |
| [logged_signature](cases/logged_signature.lyr) | effects | The signature of `main` fixes the target before the body too, and its `/ log` admits the entry's log. |
| [logged_later](cases/logged_later.lyr) | effects | A logging entry whose target only a later argument fixes, after the call: unsupported. |
| [other_path](cases/other_path.lyr) | generic | The unit has no module `env.std.random`: an unsupported import. |
| [awaited](cases/awaited.lyr) | generic | A value read with `.await` is checked, not imported: a top-level await is an effect. |
| [calm](cases/calm.lyr) | guard | A pure unit entry may run in a guard. |
| [reused](cases/reused.lyr) | owned | One default value passed twice is a second use of a moved value. |
| [logged_argument](cases/logged_argument.lyr) | effects | An argument fixes the target at the call, so the entry's log belongs to `main`. |
| [silent_bound](cases/silent_bound.lyr) | effects | A bound without `log` rejects that log. |
| [filled](cases/filled.lyr) | missing | `coord ()` with an initializer for every field. |
| [supplied](cases/supplied.lyr) | missing | Giving the required field explicitly. |
| [earlier](cases/earlier.lyr) | cycle | An initializer reads the field before it. |
| [unknown_label](cases/unknown_label.lyr) | missing | A label the record does not declare. |
| [twice_given](cases/twice_given.lyr) | missing | One field given twice. |
| [wrong_field](cases/wrong_field.lyr) | missing | A `bool` for a `u32` field. |
| [self_read](cases/self_read.lyr) | cycle | An initializer that reads its own field. |
| [untyped_field](cases/untyped_field.lyr) | cycle | Fields whose initializers give their types. |
| [moved_field](cases/moved_field.lyr) | cycle | An initializer that moves an earlier `handle` field away. |
| [suppressed](cases/suppressed.lyr) | override | An explicit field skips its logging initializer under `/ fail`. |
| [initialized](cases/initialized.lyr) | override | An omitted field runs it, so `/ fail` rejects the log. |
| [rolled](cases/rolled.lyr) | override | An omitted seed runs the random initializer, outside `/ log`. |
| [record_required](cases/record_required.lyr) | derive | A record with a required field has no default. |
| [record_logged](cases/record_logged.lyr) | derive | A default record's logging initializer runs at the call, outside `/ fail`. |
| [record_target](cases/record_target.lyr) | derive | A record whose fields all have initializers is a default target. |

## Pinned cases

The `config` pins exercise the
[expected record type](../../../lyren/.x/spec/07-defaults.md#expected-record-type)
at a call or a binding. The typed and anonymous bindings have the same
initializer. Only the typed binding supplies a target for construction.
Returning the record makes both fields visible in each successful run.

The `fill` pins check [initializer order and effects](../../../lyren/.x/spec/07-defaults.md#products).
The height initializer logs once and uses the supplied width. The
`bound` log marks the point after construction and before forwarding.
An explicit height suppresses the initializer, including its effect
on the enclosing function's signature.

The `make` pins count record initializers through explicit constructor
calls and a transparent alias. The field sums are identical for a
shared binding and two calls, so compare the logs too. These pins do
not exercise generic `default ()` resolution.

The `import` and `reexport` pins use [closed modules](../../../lyren/elaborate/modules.md#scopes).
Renaming a public type preserves its unit entry and gives no raw entry.
The public re-export must still log once and return the original nominal
type. A hidden declaration fails at the import, and a local import fails
at the next module's use of the alias. These check access to the type
itself. They leave the private unit dictionary scenario pending.

The `stop` pins distinguish the two
[construction phases](../../../lyren/.x/spec/07-defaults.md#products).
Failure of the explicit middle argument leaves only its own log.
When omitted, that field fails after the first initializer and the last
one never runs. Passing 9 instead keeps the function within `/ log`,
and both neighboring initializers run after the argument.

The `release` pins keep the fourth field omitted in every call.
An explicit failure leaves zero, one or two temporaries for `main`
to release. A failing third initializer instead leaves two fields for
`batch`. In both cases `end` accounts for the failure value. The
trace identifies the frame and the number of drops. It cannot
distinguish the order of two drops in the same frame.

The `choose` pins cover `application_overload` in the
[product scenarios](../../../lyren/.x/tests/defaults/products.jsonl).
Two nominal inputs have the same labels. A fresh literal has no single
[expected record type](../../../lyren/.x/spec/07-defaults.md#expected-record-type).
Binding it without an annotation leaves it anonymous. Explicit
construction chooses the initializer (3 or 7) and the clause (only the
remote clause adds 10).

The `custom` pins exercise `application_custom` from the same scenarios.
An expected `server` cannot turn a literal into the wrapped record.
Even an explicit `settings` value cannot pass through a unit-only
constructor. The unit clause and a plain wrapper over the same payload
return identical records with one drop each.

The `scope` pins compare value labels and field declarations at
[module scope](../../../lyren/.x/spec/07-defaults.md#values-at-module-scope).
The value of `y` comes from the outer `x` at module scope, in a block and
with an expected record type. A typed field makes the earlier `x` visible
to the next initializer. Without an outer binding the value must fail at
the reference to `x`.

cases.jsonl takes no new rows, since new test data stays out of JSONL.
A pinned program in [pins/](pins/) has no expect field. Its line in
pins.txt states the whole observation instead: the checker's verdict
with its offset and, once the checker accepts the program, the
evaluator's run, as a scenario row shows it.
[Suite 70](../soundness/corpora.lyr) also compares the native log and
result with the evaluator for programs in this directory. Check both
suites when adding a pin.

| Pin | Next to | Shows |
| --- | --- | --- |
| [concealed](pins/concealed.lyr) | effects | A signature without `log` cannot hide the log of a constructor clause that the body runs, an effect error at the signature. |
| [admitted](pins/admitted.lyr) | effects | The same body under `/ log` is accepted, and the run logs `made` once. |
| [widened](pins/widened.lyr) | effects | A signature may name `log` over a pure body, and nothing logs. |
| [self_looped](pins/self_looped.lyr) | self | A function that comes before the type takes the default of an entry that calls it, a circular derivation: unsupported, never accepted. |
| [diverged](pins/diverged.lyr) | self | An entry that runs a recursion whose check has ended still gives a default, which runs. |
| [self_other](pins/self_other.lyr) | self | The same program with the alias of another type. |
| [self_direct](pins/self_direct.lyr) | self | The entry takes its own default without an alias or a function between. |
| [self_optional](pins/self_optional.lyr) | self | Only an `option` around the call fixes its target. |
| [self_guard](pins/self_guard.lyr) | self | The guard of the entry takes it. |
| [self_named](pins/self_named.lyr) | self | A function that the entry uses can name the type. |
| [self_clause](pins/self_clause.lyr) | self | Another clause takes the default: unsupported, never rejected. |
| [self_built](pins/self_built.lyr) | self | The entry constructs its own type: unsupported. |
| [self_mutual](pins/self_mutual.lyr) | self | Two entries take each other's default: unsupported. |
| [self_mention](pins/self_mention.lyr) | self | The entry only names a type whose own entry takes the default: unsupported, never rejected. |
| [self_field](pins/self_field.lyr) | self | The default stands in an initializer that the entry leaves out: unsupported, never rejected. |
| [config_literal](pins/config_literal.lyr) | order | The parameter fixes the fresh literal's type. |
| [config_typed](pins/config_typed.lyr) | order | The binding fixes the target before the call. |
| [config_anonymous](pins/config_anonymous.lyr) | order | A bound product stays anonymous. |
| [config_defaults](pins/config_defaults.lyr) | order | Explicit construction fills both fields. |
| [config_unit](pins/config_unit.lyr) | order | Bare unit cannot stand for a record. |
| [fill_call](pins/fill_call.lyr) | depend | The supplied width runs before height. |
| [fill_binding](pins/fill_binding.lyr) | depend | Height is filled once before forwarding. |
| [fill_override](pins/fill_override.lyr) | override | Only the explicit width logs. |
| [fill_effect](pins/fill_effect.lyr) | effects | Omitting height requires `log`. |
| [fill_pure](pins/fill_pure.lyr) | override | Giving both fields keeps the call pure. |
| [make_unused](pins/make_unused.lyr) | shared | Declaring a record runs no initializer. |
| [make_shared](pins/make_shared.lyr) | shared | Two reads share one construction. |
| [make_alias](pins/make_alias.lyr) | alias | Calling the alias twice logs twice. |
| [make_direct](pins/make_direct.lyr) | alias | Two direct calls give the same trace. |
| [alias_unit](pins/alias_unit.lyr) | alias | The alias runs the original unit entry. |
| [wrap_unit](pins/wrap_unit.lyr) | alias | A new wrapper does not inherit that entry. |
| [wrap_value](pins/wrap_value.lyr) | alias | Wrapping the inner value adds a second drop. |
| [import_unit](pins/import_unit.lyr) | alias | The renamed type runs its unit entry. |
| [import_raw](pins/import_raw.lyr) | bypass | Renaming gives no raw entry. |
| [import_hidden](pins/import_hidden.lyr) | private | A private type cannot be renamed by a client. |
| [reexport_unit](pins/reexport_unit.lyr) | alias | The public import keeps the original constructor. |
| [reexport_hidden](pins/reexport_hidden.lyr) | private | A local rename is hidden from the client. |
| [stop_given](pins/stop_given.lyr) | failure | The explicit argument fails before any defaults. |
| [stop_fill](pins/stop_fill.lyr) | failure | The middle initializer fails after the first. |
| [stop_bound](pins/stop_bound.lyr) | effects | The log-only signature excludes failure. |
| [stop_skip](pins/stop_skip.lyr) | override | An override removes the failure effect. |
| [release_none](pins/release_none.lyr) | failure | No temporary exists yet. |
| [release_one](pins/release_one.lyr) | failure | One argument needs cleanup. |
| [release_two](pins/release_two.lyr) | failure | Two arguments need cleanup. |
| [release_fields](pins/release_fields.lyr) | failure | The record owns both fields at failure. |
| [choose_literal](pins/choose_literal.lyr) | order | A label cannot pick a nominal overload. |
| [choose_saved](pins/choose_saved.lyr) | order | An anonymous binding still has no target. |
| [choose_local](pins/choose_local.lyr) | order | The local clause reads 3. |
| [choose_remote](pins/choose_remote.lyr) | order | The remote clause adds 10 to 7. |
| [custom_literal](pins/custom_literal.lyr) | bypass | A literal cannot skip a unit-only entry. |
| [custom_value](pins/custom_value.lyr) | bypass | An explicit payload is also refused. |
| [custom_unit](pins/custom_unit.lyr) | direct | The unit entry constructs the payload. |
| [custom_plain](pins/custom_plain.lyr) | plain | A plain wrapper takes the same record. |
| [scope_file](pins/scope_file.lyr) | depend | Module labels leave x at 9. |
| [scope_local](pins/scope_local.lyr) | depend | Block labels also leave x at 9. |
| [scope_target](pins/scope_target.lyr) | depend | The record target preserves lookup. |
| [scope_field](pins/scope_field.lyr) | depend | A declared field makes y read 1. |
| [scope_missing](pins/scope_missing.lyr) | depend | A label cannot define x. |

## Controls

[controls.lyr](controls.lyr) runs the comparator as a child through
[`env.std.process`](../../../lyren/std/next/process.md). The suite builds
the programs with the same tools. Each control checks the exit status
and the entire output, and the driver requires empty error output on success.
With just the comparator path, the program stops after the controls.
An input path adds the real replay. A third path selects the request filter.
Suite 39 uses `controls --suite DIR/` to find these tools in the build
directory. It runs `groups DIR/ --input` into `DIR/defaults-input` first.
If the group fails, the program returns its status without comparing
the incomplete file. A signal that terminates the group becomes 128
plus the signal number. The group passes through the status of each
fixture and copy command, including signals. A host error without a
child status gives 1 and names the command that could not run.
The driver reports this status under
`defaults replay failed`. It also rejects unexpected stderr when the
program exits successfully, even if every row matches.

For both `E` and `L`, omitting the second file must fail with no output.
An empty second file must preserve the first part, including a NUL byte.
For `P`, a missing solutions argument also fails before the first byte.
Two empty files leave the two header bytes and the entire tree.
Once the controls pass, the program feeds the input file to the comparator.
In suite mode the [listing verifier](listings.md) compares the result
with rows.txt before the controls print it. The native driver still checks
both captured listings independently.
The program writes the listing to stdout
on success or sends the partial listing to stderr on failure, so the log
includes the failing row and reason.
The inputs distinguish a pending row from a missing verdict and a
checked neighbor from a scenario with a missing or completed run.
The adjacent controls change the observed rule of `byte` or omit it.
For `generalized` they substitute another feature or report a rejection
in place of an unsupported feature. Each must fail on the named row
with the expected reason.
They also check ids with a shared prefix, repeated headers and reordered
fixtures with a marker in the middle of a line. In the input of exactly
196608 bytes, the last byte completes the fixture id. Dropping it would
leave the row pending. Adding a newline must fail before any row prints.

A quoted word such as `"status"` used as a value before the key does not
select the field. A key needs a following colon, with optional spaces.
A missing key gives the empty span. An empty verdict word cannot match
a missing or empty status, even if the rule agrees. An empty header id
also cannot claim a row with a missing or empty id.
A number in place of the string,
a backslash or a missing closing quote fails the replay on that row.
The escape controls put a pending row first. An escaped id leaves only
that row before the diagnostic. An escaped status or rule also leaves
the current id and its following space.

Each of these changes made the comparison fail.

- Leaving only the id on a verdict line, even when the next line spells
  the expected verdict: `verdict: differs from the status`. The full program repeats
  the [native bare id input](../native/checker.lyr) and requires both
  exit status 1 and that exact diagnostic after the id.

- Expecting `rejected` for case edge: `verdict: differs from the status`.
- Expecting rule `ownership` for case byte: `verdict: names another rule`.
- The checker from before constructor clauses: row direct is
  `unsupported type`, rows scalar and plain are `rejected scope` at
  `u8`, and row range is `unsupported type`.
- A run of row direct that stops at `unsupported 4@0`: `run: did not
  complete`.
- The evaluator from before constructor clauses: row direct reports
  `value other` and row scalar `unsupported 1@63`.
- The checker from before the generic default: rows generic and unknown
  are `unsupported expression` at the import, `verdict: differs from the
  status`.
- Row generic run without its resolutions stops at `unsupported 1@238`,
  the name `default`: `run: did not complete`.
- Expecting feature `import` for case generalized: `verdict: names
  another rule`.
- The checker that resolves every default call at the end of its
  declaration: row guard is `unsupported effects`, `verdict: differs from
  the status`.
- The checker from before records: rows missing and cycle are
  `unsupported expression` at the record, `verdict: differs from the
  status`.
- The evaluator from before records: row depend stops at
  `unsupported 1@73`, `run: did not complete`. Row order run with
  request `R` lacks `logs a,c,b,d` and differs from rows.txt.
- The checker whose default needs a unit entry: row derive is
  `rejected type`, `verdict: differs from the status`.
- The checker whose selected constructor clause adds no effects to the
  call: every row and case still passes, while pin concealed is accepted
  and its run logs `made`, so the listing differs from pins.txt.
- The checker without the recursion test of a default call: pin
  self_looped is `accepted`, and its run stops at `limit 7@305`.
- The one that leaves every default unsupported whose entry may diverge,
  and the one that never lowers the count of recursive uses when a check
  ends: pin diverged is `unsupported recursion@479`.
- The checker that never rejects a default taken while the clauses of its
  type are checked: row self and pins self_direct, self_optional and
  self_guard are `unsupported recursion`.
- The checker that resolves such a call only at the end of the type's
  declaration: pin self_optional is accepted.
- The one that always rejects it: pins self_clause, self_mutual,
  self_mention and self_field are `rejected type`. Keeping the clause
  while a record's initializers are checked rejects self_field alone.

## Run on Apple silicon

Take the parse filter, the checker and the evaluator from the
[last boot](../../../lyren/elaborate/README.md#run-the-filters-by-hand). Write each
program's image with request `I` of the parse filter, run the checker's
filters on it with request `C` and prefix each verdict with the program's
id. For an accepted scenario program, write its resolutions with request
`E` of the settling filter, run the evaluator's run filter on request
`L`, the same image and the resolutions, and put the line that its
observer prints of the run after `accepted`.
The comparator reads those lines, `defaults.jsonl`, `cases.jsonl` and
the programs, in the order printed by `compare rows` and `compare cases`.
List the pinned programs of `compare pins` the same way, each
accepted one with its run, and compare those lines with pins.txt.

Set `w` to the private directory under `.work` holding the comparator
input as `input` and the pin listing as `pins`. Run from the repository
root using the packed driver and its adjacent tools.

```bash
set -eo pipefail
lyr=${LYREN:-$(cat .work/boot-path)}
d=tests/compiler/defaults
"$lyr" check --dialect full "$d/check.lyr"
"$lyr" build --dialect full "$d/check.lyr" --out "$w/compare"
"$w/compare" < "$w/input" > "$w/rows"
cmp "$d/rows.txt" "$w/rows"
cmp "$d/pins.txt" "$w/pins"
"$lyr" build --dialect full "$d/controls.lyr" --out "$w/controls"
"$w/controls" "$w/compare"
"$w/controls" "$w/compare" "$w/input" > "$w/listing"
cmp "$d/rows.txt" "$w/listing"
```

Use the same filters for a direct comparison of one observation. With
a solved request on stdin, the full program takes the two filter paths
and pipes the evaluator's binary output into the observer. Either
filter failing makes the program fail.

```bash
set -eo pipefail
lyr=${LYREN:-$(cat .work/boot-path)}
"$lyr" build --dialect full tests/compiler/defaults/observe.lyr --out "$w/observe"
"$lyr" build --dialect full tests/compiler/defaults/request.lyr --out "$w/request"
{
  printf I
  cat lyren/std/next/{cmp,list,host}.lyr
  cat tests/compiler/defaults/check.lyr
} > "$w/check-source"
"$w/request" --unit check | cmp - "$w/check-source"
status=0
"$w/request" --unit request > "$w/unit" 2> "$w/error" || status=$?
test "$status" = 1
test ! -s "$w/unit"
printf 'cannot assemble unknown defaults program\n' | cmp - "$w/error"
"$w/controls" "$w/compare" "$w/input" "$w/request" > "$w/listing"
cmp tests/compiler/defaults/rows.txt "$w/listing"
tools=$(dirname "$lyr")/workspace-tools
fixture=lyren/.x/tests/defaults/direct.lyr
printf 'runtime\n' > "$w/runtime"
printf 'a\000b' | "$w/request" --runtime "$w/runtime" > "$w/joined"
printf 'runtime\n\na\000b' | cmp - "$w/joined"
printf 't\000b' > "$w/table"
printf 's\000d' > "$w/solved"
printf 'i\000m' | "$w/request" P "$w/table" "$w/solved" > "$w/generator-input"
printf 'P\030i\000mt\000bs\000d' | cmp - "$w/generator-input"
status=0
printf 'i\000m' | "$w/request" P "$w/table" "$w/absent" \
  > "$w/partial" 2> "$w/error" || status=$?
test "$status" = 1
printf 'P\030i\000mt\000b' | cmp - "$w/partial"
printf 'cannot copy %s\n' "$w/absent" | cmp - "$w/error"
printf I | cat - "$fixture" | "$tools/lsp_parse" > "$w/expected-tree"
"$w/observe" "$w/request" "$tools/lsp_parse" < "$fixture" > "$w/tree"
cmp "$w/expected-tree" "$w/tree"
printf C | cat - "$w/tree" | "$tools/lsp_check" > "$w/known"
"$w/request" C < "$w/tree" | "$tools/lsp_check" > "$w/checked"
cmp "$w/known" "$w/checked"
printf C | cat - "$w/known" "$w/tree" | "$tools/lsp_settle" > "$w/expected-verdict"
"$w/request" C "$w/tree" < "$w/known" | "$tools/lsp_settle" > "$w/verdict"
cmp "$w/expected-verdict" "$w/verdict"
printf E | cat - "$w/known" "$w/tree" | "$tools/lsp_settle" > "$w/resolutions"
"$w/request" E "$w/tree" < "$w/known" | "$tools/lsp_settle" > "$w/solutions"
cmp "$w/resolutions" "$w/solutions"
printf L | cat - "$w/tree" "$w/resolutions" > "$w/run-input"
"$w/request" L "$w/solutions" < "$w/tree" > "$w/evaluation"
cmp "$w/run-input" "$w/evaluation"
"$tools/next_run" < "$w/run-input" | "$tools/next_observe" > "$w/reference"
"$w/observe" "$tools/next_run" "$tools/next_observe" < "$w/run-input" > "$w/actual"
cmp "$w/reference" "$w/actual"
```

Run both group commands with the same tools in a fresh directory. The
trailing slash separates the directory from each tool name.

```bash
set -eo pipefail
"$lyr" build --dialect full tests/compiler/defaults/groups.lyr --out "$w/groups"
dir=$(mktemp -d "$w/group.XXXXXXXX")
for pair in compare:compare request:prefix observe:run; do
  ln -s "$(cd "$w" && pwd)/${pair%:*}" "$dir/defaults-${pair#*:}"
done
for pair in lsp_parse:parse lsp_check:check lsp_settle:settle \
            next_run:evaluate next_observe:observe; do
  ln -s "$(cd "$tools" && pwd)/${pair%:*}" "$dir/defaults-${pair#*:}"
done
"$w/groups" "$dir/" --input > "$dir/input"
cmp "$w/input" "$dir/input"
ln -s "$(cd "$w" && pwd)/groups" "$dir/defaults-groups"
"$w/controls" --suite "$dir/" > "$dir/listing"
cmp "$dir/input" "$dir/defaults-input"
cmp tests/compiler/defaults/rows.txt "$dir/listing"
"$w/groups" "$dir/" > "$dir/pins"
cmp tests/compiler/defaults/pins.txt "$dir/pins"
"$w/controls" --pins "$dir/"
cmp "$dir/pins" "$dir/defaults-pins.out"
printf 'a\000b' > "$dir/binary"
: > "$dir/empty"
"$w/request" --copy "$dir/binary" "$dir/empty" "$dir/binary" > "$dir/joined"
cat "$dir/binary" "$dir/binary" | cmp - "$dir/joined"
```

A failed collector must stop generation. Use a separate directory so
the fixture tools remain available. The generator here would leave a
marker even if it received empty input.

```bash
set -eo pipefail
build=$(mktemp -d "$w/generation.XXXXXXXX")
for tool in prefix parse check settle; do
  ln -s "$(cd "$dir" && pwd)/defaults-$tool" "$build/defaults-$tool"
done
printf '%s\n' '#!/bin/sh' 'printf partial' 'exit 37' > "$build/defaults-collect"
printf '%s\n' '#!/bin/sh' 'echo reached' > "$build/defaults-generate"
chmod 700 "$build/defaults-collect" "$build/defaults-generate"
status=0
"$w/observe" --generate "$build/" check > "$build/out" 2> "$build/err" || status=$?
test "$status" = 37
printf partial | cmp - "$build/defaults-table"
test ! -s "$build/out"
test ! -s "$build/err"
```

A failed collection must stop the suite even if it wrote a complete
input. Give the group a distinct exit status and check both streams.

```bash
set -eo pipefail
mkdir "$dir/failed"
for tool in compare prefix; do
  ln -s "../defaults-$tool" "$dir/failed/defaults-$tool"
done
printf '%s\n' '#!/bin/sh' 'cat "$1/../input" || exit 1' 'exit 37' \
  > "$dir/failed/defaults-groups"
chmod 700 "$dir/failed/defaults-groups"
status=0
"$w/controls" --suite "$dir/failed/" > "$dir/out" 2> "$dir/err" || status=$?
test "$status" = 37
cmp "$dir/input" "$dir/failed/defaults-input"
test ! -s "$dir/out"
test ! -s "$dir/err"
```

Check the status of a fixture through both the group and controls.
The second fixture must never start.

```bash
set -eo pipefail
trial=$(mktemp -d "$w/fixture.XXXXXXXX")
ln -s "$(cd "$w" && pwd)/groups" "$trial/defaults-groups"
printf '%s\n' '#!/bin/sh' 'echo direct literal' > "$trial/defaults-compare"
printf '%s\n' '#!/bin/sh' 'echo "$3" >> "$2/calls"' 'exit 37' > "$trial/defaults-run"
chmod 700 "$trial/defaults-compare" "$trial/defaults-run"
status=0
"$w/controls" --suite "$trial/" > "$trial/out" 2> "$trial/err" || status=$?
test "$status" = 37
test ! -s "$trial/out"
echo direct | cmp - "$trial/calls"
echo 'defaults fixture failed: direct' | cmp - "$trial/err"
```

The observer names the pipeline that failed. The `settle` pipeline checks
a verdict and `solve` collects solutions. The `evaluate` pipeline includes
the trace observer. The status belongs to the last failing command in
that pipeline. To reproduce a failing verdict request, leave the parser
and checker in place and substitute a settler that exits with 37.

```bash
set -eo pipefail
trial=$(mktemp -d "$w/settle.XXXXXXXX")
for tool in prefix parse check; do
  ln -s "$(cd "$dir" && pwd)/defaults-$tool" "$trial/defaults-$tool"
done
printf '%s\n' '#!/bin/sh' 'cat >/dev/null' 'exit 37' > "$trial/defaults-settle"
chmod 700 "$trial/defaults-settle"
status=0
"$w/observe" --adjacent "$trial/" other_path \
  < tests/compiler/defaults/cases/other_path.lyr \
  > "$trial/out" 2> "$trial/err" || status=$?
test "$status" = 37
test ! -s "$trial/out"
echo 'defaults settle pipeline failed' | cmp - "$trial/err"
```

Check the copy filter at the last path of a full batch and the first
path beyond it. Each preceding file contributes three bytes, including
a NUL. The missing path must stop the copy before the final file.

```bash
set -eo pipefail
(
  set --
  : > "$dir/before"
  for ((i = 1; i <= 16; i++)); do
    set -- "$@" "$dir/binary"
    cat "$dir/binary" >> "$dir/before"
    if ((i < 15)); then continue; fi
    status=0
    "$w/request" --copy "$@" "$dir/absent" "$dir/binary" \
      > "$dir/partial" 2> "$dir/error" || status=$?
    test "$status" = 1
    cmp "$dir/before" "$dir/partial"
    printf 'cannot copy %s\n' "$dir/absent" | cmp - "$dir/error"
  done
)
```
