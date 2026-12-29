# Pinned construction cases

[Suite 39](README.md#pinned-cases) checks the complete verdicts and runs
in [pins.txt](pins.txt). The [case list](#case-list) links each program
to a related [construction scenario](../../../lyren/.x/tests/defaults.jsonl).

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

The `nested` pins follow an expected record type into the `bounds`
field of a frame. Giving a width skips the outer log but still fills
height. Supplying both fields makes the construction pure. In each
case depth reads the actual height of the completed inner record.
An anonymous binding loses the expected type at the field. With an
annotation, height is filled before the `saved` log and the frame call.

The `loan` pins check
[borrowing an earlier field](../../../lyren/generate/owners.md#fields-with-a-default).
The count initializer reads the handle already in the packet, including
an explicitly supplied handle. Supplying count skips that call and its
log. The two final drops belong to the packet and its handle. Changing
the helper to consume the handle would leave the packet incomplete.

The `unwind` pins distinguish the order of two drops in the same frame.
The [normal listing](pins.txt) reports `pair,pair,end` in all three.
The [destruction checks](groups.lyr) compare the declaration names reported by
[evaluator request D](../../../lyren/interpret/README.md). If both
fields are explicit or both are omitted, construction acquires left
then right. Supplying just the second field acquires right before the
first initializer constructs left. When the final initializer fails,
[cleanup](../../../lyren/.x/spec/07-defaults.md#products) must reverse
each order. The failure value is always dropped last.

With three owners, a failing explicit argument leaves only the earlier
arguments for `main` to drop. If the last initializer fails instead,
`packet` drops the filled fields before the supplied ones. With only
`c` supplied, `a` then `b` are filled. With `a` and `c` supplied, only
`b` is filled. The frame lists coincide but the last two owners switch
places in the destruction trace.

The `entry` pins check [constructor selection](../../../lyren/.x/spec/07-defaults.md#direct-construction)
through an alias. Both `alias ()` and `alias 3` produce `count 3`.
Only the log distinguishes the unit clause from the byte clause.
The latter accepts 255. At 256 the checker must report a type error
at the literal, with no fallback to the unit clause.

The last pair removes the log from the byte clause and gives `main`
a pure signature. The numeric call still returns `count 3`, now silently.
Selecting unit instead would run the log, so the checker rejects that
signature. The unselected clause contributes no effect to the call.

The `result` pins put the [expected record type](../../../lyren/.x/spec/07-defaults.md#expected-record-type)
on the function returning the literal. Its height initializer must
run before the caller logs `returned`. Supplying both fields keeps the
producer pure. If it omits height, allowing logs in the caller alone
cannot cover that effect. Without the result annotation, the returned
product stays anonymous even when its caller must return a `size`.

The `gate` constructors all return `count 3` for the three tested
inputs. With unit the numeric pattern misses and its guard never runs.
Both 2 and 3 enter the guard once. Only 2 selects its body, while 3
falls through to the next byte clause. The log identifies each body.
The [guard purity rule](../../../lyren/.x/spec/06-guards.md) still
applies to the numeric clause when the only call supplies unit.

The `target` pins repeat the failure in [unwind_gap](#case-list) with
a fresh literal. The [expected record type](../../../lyren/.x/spec/07-defaults.md#expected-record-type)
comes from a parameter, a binding or a result. In each case the explicit
fields acquire `early` and `late` before the initializer acquires
`middle`. Request D must show the reverse order on failure. No log
marks a call, completed binding or return. With the final field supplied,
the callee logs once and returns the whole packet. Its fields then drop
in reverse declaration order.

The `reach` pins change the [visibility](../../../lyren/.x/spec/18-interfaces.md#binding-visibility)
of a constructor type in `kit.data.counters`. A sibling under `kit.data`
can use a `{super}` binding, while `kit.run` needs `{package}` to reach
it. The external `app.run` client needs `{pub}`. Every successful
import calls the same unit entry once and returns a `count`. Each
rejection points at `count` in the import. This checks access to the
type itself and leaves the private dictionary case pending.

The `prefix` pins check that grants follow complete module path
components. The parent scope covers `kit.data.child.run` but stops
before `kit.datax.run`. A package grant reaches `kit.datax.run`.
It stops before `kit2.run`, where a public grant succeeds. All five
clients use the same import and the same renamed unit call.

The `stack` pins distinguish two places where a nested construction can
[fail](../../../lyren/.x/spec/07-defaults.md#products). If the default
for `box.item` fails, the box already owns the seal. If the caller
supplies the same failing book explicitly, the seal is still a temporary
in `main`. In both cases the book releases the page first. Overriding
the last field lets the caller return a box with both owners intact.

The `twin` pins run the two numeric entries from [marked](cases/marked.lyr)
alongside a [unit entry](../../../lyren/.x/spec/07-defaults.md#direct-construction).
For the same number 7 the typed arguments choose different clauses.
Only the selected clause logs. Both 7 and 256 without a type leave
the choice ambiguous. Writing `u8 256` makes the range error explicit
even though the other entry takes a wider number.

The `origin` pins import two constructors named `count` through
[renamed imports](../../../lyren/elaborate/modules.md). Both results
print as `count 3`, so only the logs show which entry ran first.
A value from the west module cannot be returned as the east type.
Two local names for the same east declaration can be interchanged.

The `catch` pins handle [construction failures](../../../lyren/.x/spec/07-defaults.md#products)
in the caller. The declared failure type stays the same across all three
makers. A failed initializer releases the handle inside `item` and keeps
the two earlier logs. A failed argument reaches the handler before any
initializer runs. An explicit limit suppresses the failure and lets
the caller read the completed item. Only the success arm logs `ok`.
Request D distinguishes the two drops in `main` on success. The item
drops before its handle. In the failure arms, `main` drops the reason
instead. Only the failed initializer drops a handle in `item`.

The `reread` pins lend the same owner to two
[field initializers](../../../lyren/generate/owners.md#fields-with-a-default).
Reading the supplied handle twice gives 8 plus 8. Supplying a count of 5
leaves only the second read and gives 5 plus 8. Both completed packets
still contain the original handle. In a pure call, both reads must be
overridden. Supplying just the count leaves the log effect on the total.

The `clause` pins combine [argument order](../../../lyren/.x/spec/07-defaults.md#products)
with [constructor selection](../../../lyren/.x/spec/07-defaults.md#direct-construction).
All three successful calls return the same batch. When size is omitted,
the tag and size initializers log before the unit clause. An explicit
`alias ()` logs before the tag and skips the size initializer. A pure
caller can supply both fields with `alias 3` for size. Replacing that
call with `alias ()` still needs the log effect.

The `retry` pins [build a fresh product](../../../lyren/.x/spec/07-defaults.md#products)
after catching a failure. A failed initializer has already acquired a
handle. It must drop that handle and log the acquisition again on retry.
A failed argument never gets as far as the first acquisition. Both
handlers supply the failure payload as the new limit, so the final field
reads 7 or 8. A successful first call returns 9 for both fields and
skips the handler. Only the completed item and its handle survive to
the end of each run.

The `ahead` pins supply the third field of a
[product](../../../lyren/.x/spec/07-defaults.md#products) whose second
initializer fails. The third argument logs `arg` before the first default
logs `first`. Both owners must be released even though the failure comes
before the third field in declaration order. Supplying the first field
as well reverses acquisition order. The [destruction checks](groups.lyr)
require `early,late` in the first case and `late,early` in the second.
A failure in the argument leaves just the first owner in the caller.
Overriding the failing initializer reaches the final field and returns
the whole packet.

The `residual` pins [move fields](../../../lyren/.x/spec/26-destruction.md)
after a successful construction. Only the left initializer runs. The right
owner comes from the argument. Moving either field leaves the other in
the pair, so the two runs have the same drop frames but different
[declaration names](groups.lyr). Moving both into a tuple leaves
nothing behind. A failure after moving the left field drops that local
before the pair and its right field.

Reading the moved field again or returning the incomplete pair fails
the ownership check. Assigning a fresh owner to the hole allows the
whole pair to escape. Its left field now holds 7 and the log still shows
just one initialization.

The `parcel` pins exercise [recursive cleanup](../../../lyren/.x/spec/26-destruction.md)
when the third argument is itself a constructed book. The book finishes
before the parcel's size initializer fails. Its position relative to the
mark depends on whether the mark was supplied or initialized. In both
orders, the [destruction trace](groups.lyr) must show the complete
book followed by its seal and page. Failure inside the book instead
releases just the seal and page before either outer default runs.
Overriding both failures returns the parcel and drops its fields in
reverse declaration order.

The `replace` pins construct a new book on the right side of a
[field assignment](../../../lyren/.x/spec/26-destruction.md). The old book
already has both fields. Only its replacement logs `page`, and only a
failing initializer logs `seal`. The enclosing box never repeats `tag`.

The ordinary [listing](pins.txt) agrees on both successful returns.
The [destruction checks](groups.lyr) place a marker between any move
and the assignment. Replacing a live field releases the old book and
both fields before the marker. Repairing a hole has nothing to release
at the store. The marker then drops before the saved book. A failed
initializer drops just the new page before unwinding the caller. The
original book still belongs either to the box or to the saved binding.

The `recover` pins catch that initializer failure and return the box.
Only the new page has been acquired when the seal fails. It drops before
the caught reason and the marker. The returned book still has page 1 and
seal 2. After moving the old book out, the handler must put it back to
return a complete box. Both versions restore the field on success, so
the rejection of `recover_lost` isolates the failure branch.
Supplying seal 8 through a fallible helper instead returns page 3 and
drops the old book before the marker. The catch log stays absent.

The `pure` pins measure
[sharing](../../../lyren/.x/spec/07-defaults.md) in the reference evaluator
without adding a log effect to the initializer. Its helper has one guard.
The [observer](../../../lyren/interpret/observe.lyr) counts guard entries
and names the selected body. The result stays 6 with zero entries for an
override, one for a shared binding and two for separate constructions.
Even the unused binding enters the guard once. A record with a ticket
cannot be passed twice. These are direct record calls. The count describes
the reference run and makes no claim about optimized code.

The [destruction checks](groups.lyr) distinguish lending one sample
twice from passing two fresh owners. Two loans leave one sample and
one ticket for the caller to release. Two moves give the callee both
samples and both tickets. Each sample drops before its ticket.

The `bind` pins combine [partial application](../../../lyren/interpret/calls.md)
with an [expected type](../../../lyren/.x/spec/07-defaults.md#expected-record-type).
In `bind_early` the first argument already needs a complete record.
The initializer logs before `bound`. Both uses of the saved function
share the same limit of 5. With the record in second position, each
fresh literal instead supplies a limit of 5 or 6 after `bound`. Each
override removes one log. The four successful runs all return 15.
Omitting one limit still needs the log effect, and a saved anonymous
record cannot acquire the missing limit at the call.

The `carry` pins add a ticket to the record in the `bind` calls.
The [partial application](../../../lyren/interpret/calls.md) now owns
the first argument, including its default ticket. An uncalled function
drops the record and ticket in `main`. Calling it directly or after a
move transfers both drops to `add`. All three log `fill,bound` and
return 7, so compare the frames and declaration names too.

The capture consumes the record, moving the function consumes the old
binding, and the first call consumes the function. Putting the record
in the second position lets both calls supply fresh owners. The two
limits are 5 and 6, and adding 2 to each gives a total of 15.

The [call rule](../../../lyren/.x/spec/28-computation.md#functions)
evaluates the later argument before entering the body. If `later ()`
fails, the saved owner still drops in `main`. Supplying 2 instead
enters `add`, which fails with the same payload (5 + 2) and drops
both owners there. In both cases the failure keeps its own `reason`
until the end. The separate argument function also lets the generator
handle the failure where an inline `fail` is still unsupported.

An [allocating unit entry](../../../lyren/.x/spec/07-defaults.md#generic-default)
builds a ticket and then [requests a box](../../../lyren/interpret/storage.md).
Returning the parcel transfers all three drops to the end. With no slot,
the entry drops only the ticket it just made. With one slot, the second
request fails. Its ticket drops before the first parcel, whose ticket
drops before the box releases its slot. Two slots hold both parcels
until scope exit.

Both the direct call and `default ()` need `alloc` and `fail oom`.
Dropping either from the signature is an effect error. The successful
allocation pins use the direct entry. The generic `effects` scenario
remains pending while generation cannot lower that call.

The [arena](../../../lyren/interpret/storage.md) keeps a slot spent
even after the parcel, ticket and box have dropped in `take`. The next
call under the same one-slot provider fails in the constructor, leaving
only its ticket to drop. Copying the provider shares that limit.
Two slots or two fresh providers let both calls finish.

The inner call in `retry` either returns 7 or fails before it can make
the box. The handler adds 3 on failure. In both arms the next call uses
the outer arena. It succeeds with one outer slot and fails with none,
even if the inner arena had a spare slot. Catching the inner failure
does not handle the outer request or remove the allocation effect.

## Case list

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
| [nested_fill](pins/nested_fill.lyr) | depend | Log bounds, then height. |
| [nested_inner](pins/nested_inner.lyr) | override | Only height logs. |
| [nested_pure](pins/nested_pure.lyr) | override | An explicit height sets depth. |
| [nested_bound](pins/nested_bound.lyr) | effects | Omitted height requires log. |
| [nested_saved](pins/nested_saved.lyr) | depend | A saved product stays anonymous. |
| [nested_typed](pins/nested_typed.lyr) | depend | Fill height once at the binding. |
| [loan_fill](pins/loan_fill.lyr) | owned | Borrow the default handle. |
| [loan_given](pins/loan_given.lyr) | owned | Read the supplied handle. |
| [loan_skip](pins/loan_skip.lyr) | override | An explicit count suppresses the call. |
| [loan_take](pins/loan_take.lyr) | owned | Consuming the earlier field fails. |
| [unwind_fill](pins/unwind_fill.lyr) | failure | Drop right before left. |
| [unwind_given](pins/unwind_given.lyr) | failure | Drop left before supplied right. |
| [unwind_both](pins/unwind_both.lyr) | failure | Reverse explicit acquisition. |
| [unwind_arg](pins/unwind_arg.lyr) | failure | Drop the two arguments in main. |
| [unwind_gap](pins/unwind_gap.lyr) | failure | Drop the filled middle owner first. |
| [unwind_last](pins/unwind_last.lyr) | failure | Drop supplied c last in packet. |
| [entry_unit](pins/entry_unit.lyr) | direct | The unit clause logs once. |
| [entry_same](pins/entry_same.lyr) | literal | Equal values have different logs. |
| [entry_top](pins/entry_top.lyr) | literal | The largest byte fits. |
| [entry_over](pins/entry_over.lyr) | range | The next numeral fails at the call. |
| [entry_pure](pins/entry_pure.lyr) | effects | The unused unit log stays silent. |
| [entry_noisy](pins/entry_noisy.lyr) | effects | Unit requires the log effect. |
| [result_fill](pins/result_fill.lyr) | depend | Fill height before returning. |
| [result_given](pins/result_given.lyr) | override | Only the caller logs. |
| [result_bound](pins/result_bound.lyr) | effects | The producer needs log. |
| [result_saved](pins/result_saved.lyr) | order | The inferred result stays anonymous. |
| [gate_unit](pins/gate_unit.lyr) | direct | Unit enters no numeric guard. |
| [gate_low](pins/gate_low.lyr) | literal | The guard selects the low clause. |
| [gate_high](pins/gate_high.lyr) | literal | The guard fails at the boundary. |
| [gate_effect](pins/gate_effect.lyr) | guard | A skipped guard must still be pure. |
| [target_call](pins/target_call.lyr) | failure | Fail before entering the callee. |
| [target_bound](pins/target_bound.lyr) | failure | Fail before the binding completes. |
| [target_result](pins/target_result.lyr) | failure | Fail before returning. |
| [target_complete](pins/target_complete.lyr) | override | Drop a complete packet. |
| [reach_sibling](pins/reach_sibling.lyr) | alias | A sibling can call the alias. |
| [reach_parent](pins/reach_parent.lyr) | private | The parent scope ends at data. |
| [reach_package](pins/reach_package.lyr) | alias | The package includes kit.run. |
| [reach_foreign](pins/reach_foreign.lyr) | private | The app cannot import count. |
| [reach_public](pins/reach_public.lyr) | alias | The public type reaches the app. |
| [prefix_child](pins/prefix_child.lyr) | alias | A descendant can call the entry. |
| [prefix_datax](pins/prefix_datax.lyr) | private | The data grant excludes datax. |
| [prefix_kit](pins/prefix_kit.lyr) | alias | The kit grant includes datax. |
| [prefix_kit2](pins/prefix_kit2.lyr) | private | The kit grant excludes kit2. |
| [prefix_export](pins/prefix_export.lyr) | alias | A public entry reaches kit2. |
| [stack_fill](pins/stack_fill.lyr) | failure | Release the seal in the box. |
| [stack_arg](pins/stack_arg.lyr) | failure | Release the seal in the caller. |
| [stack_done](pins/stack_done.lyr) | override | Destroy the complete box. |
| [twin_unit](pins/twin_unit.lyr) | direct | Unit chooses its own clause. |
| [twin_byte](pins/twin_byte.lyr) | literal | The byte clause keeps 7. |
| [twin_wide](pins/twin_wide.lyr) | literal | The wide clause returns 0. |
| [twin_bare](pins/twin_bare.lyr) | literal | A bare 7 is ambiguous. |
| [twin_large](pins/twin_large.lyr) | literal | A bare 256 is also ambiguous. |
| [twin_range](pins/twin_range.lyr) | range | An explicit byte cannot hold 256. |
| [origin_pair](pins/origin_pair.lyr) | alias | Call east before west. |
| [origin_reverse](pins/origin_reverse.lyr) | alias | Call west before east. |
| [origin_cross](pins/origin_cross.lyr) | alias | Distinct counts cannot mix. |
| [origin_shared](pins/origin_shared.lyr) | alias | Both names denote the east count. |
| [catch_fill](pins/catch_fill.lyr) | failure | Catch 7 after releasing the handle. |
| [catch_arg](pins/catch_arg.lyr) | failure | Catch 8 before acquiring the handle. |
| [catch_done](pins/catch_done.lyr) | override | Keep the supplied limit of 9. |
| [reread_both](pins/reread_both.lyr) | owned | Lend the same handle twice. |
| [reread_once](pins/reread_once.lyr) | depend | Add the supplied count to one read. |
| [reread_skip](pins/reread_skip.lyr) | override | Skip both reads. |
| [reread_bound](pins/reread_bound.lyr) | effects | The second read needs log. |
| [clause_fill](pins/clause_fill.lyr) | order | Run the unit clause after both fields log. |
| [clause_given](pins/clause_given.lyr) | order | Run the unit clause before the tag. |
| [clause_pure](pins/clause_pure.lyr) | override | Select the pure clause. |
| [clause_bound](pins/clause_bound.lyr) | effects | Attribute the explicit log to the caller. |
| [retry_fill](pins/retry_fill.lyr) | failure | Acquire another handle on retry. |
| [retry_arg](pins/retry_arg.lyr) | failure | Acquire the first handle on retry. |
| [retry_done](pins/retry_done.lyr) | override | Keep the first item. |
| [ahead_fill](pins/ahead_fill.lyr) | failure | Drop the first default before the third argument. |
| [ahead_both](pins/ahead_both.lyr) | failure | Drop both arguments in reverse order. |
| [ahead_arg](pins/ahead_arg.lyr) | failure | Release the first argument in the caller. |
| [ahead_done](pins/ahead_done.lyr) | override | Drop the completed packet. |
| [residual_left](pins/residual_left.lyr) | owned | Return the initialized field. |
| [residual_right](pins/residual_right.lyr) | owned | Return the supplied field. |
| [residual_both](pins/residual_both.lyr) | owned | Move both fields out. |
| [residual_again](pins/residual_again.lyr) | owned | Refuse a second move. |
| [residual_whole](pins/residual_whole.lyr) | owned | Refuse the incomplete pair. |
| [residual_repair](pins/residual_repair.lyr) | owned | Replace the moved field. |
| [residual_fail](pins/residual_fail.lyr) | failure | Drop the local before the pair. |
| [parcel_fill](pins/parcel_fill.lyr) | failure | Drop the later mark before the book. |
| [parcel_both](pins/parcel_both.lyr) | failure | Drop the book before the earlier mark. |
| [parcel_arg](pins/parcel_arg.lyr) | failure | Release only the incomplete book's fields. |
| [parcel_done](pins/parcel_done.lyr) | override | Deliver the book in a complete parcel. |
| [replace_live](pins/replace_live.lyr) | owned | Drop the old book at the store. |
| [replace_gap](pins/replace_gap.lyr) | owned | Repair a hole after a move. |
| [replace_fail](pins/replace_fail.lyr) | failure | Preserve the old field. |
| [replace_hole](pins/replace_hole.lyr) | failure | Leave the moved field absent. |
| [replace_fixed](pins/replace_fixed.lyr) | owned | Require a writable field. |
| [recover_kept](pins/recover_kept.lyr) | failure | Return the original book. |
| [recover_fixed](pins/recover_fixed.lyr) | owned | Restore the saved field. |
| [recover_new](pins/recover_new.lyr) | override | Return the new book. |
| [recover_lost](pins/recover_lost.lyr) | owned | Reject a hole on failure. |
| [pure_given](pins/pure_given.lyr) | override | Skip the guard. |
| [pure_shared](pins/pure_shared.lyr) | shared | Enter one guard for two reads. |
| [pure_twice](pins/pure_twice.lyr) | shared | Enter the guard for each call. |
| [pure_unused](pins/pure_unused.lyr) | shared | Evaluate the unused binding. |
| [pure_owned](pins/pure_owned.lyr) | owned | Reject a second move. |
| [pure_lent](pins/pure_lent.lyr) | owned | Lend one sample twice. |
| [pure_fresh](pins/pure_fresh.lyr) | owned | Drop both samples in the callee. |
| [bind_early](pins/bind_early.lyr) | shared | Keep one completed first argument. |
| [bind_late](pins/bind_late.lyr) | effects | Fill each remaining argument. |
| [bind_one](pins/bind_one.lyr) | override | Skip only the second initializer. |
| [bind_none](pins/bind_none.lyr) | override | Suppress both effects. |
| [bind_effect](pins/bind_effect.lyr) | effects | Require the remaining effect. |
| [bind_plain](pins/bind_plain.lyr) | direct | Reject a saved anonymous argument. |
| [carry_idle](pins/carry_idle.lyr) | owned | Drop an unused capture. |
| [carry_call](pins/carry_call.lyr) | owned | Transfer the owner on call. |
| [carry_move](pins/carry_move.lyr) | owned | Call after transfer. |
| [carry_old](pins/carry_old.lyr) | owned | Reject the moved function. |
| [carry_again](pins/carry_again.lyr) | owned | Reject a second call. |
| [carry_item](pins/carry_item.lyr) | owned | Reject a moved field read. |
| [carry_fresh](pins/carry_fresh.lyr) | owned | Supply a fresh owner per call. |
| [carry_arg](pins/carry_arg.lyr) | owned | Fail before entering the saved call. |
| [carry_body](pins/carry_body.lyr) | owned | Fail after transfer to the body. |
| [slot_heap](pins/slot_heap.lyr) | effects | Return a box from a unit entry. |
| [slot_none](pins/slot_none.lyr) | effects | Release the first payload on failure. |
| [slot_one](pins/slot_one.lyr) | effects | Fail while holding the first box. |
| [slot_two](pins/slot_two.lyr) | effects | Keep both boxes alive. |
| [slot_alloc](pins/slot_alloc.lyr) | effects | Require allocation on a direct call. |
| [slot_oom](pins/slot_oom.lyr) | effects | Require failure on a direct call. |
| [derive_alloc](pins/derive_alloc.lyr) | effects | Require allocation through default. |
| [derive_oom](pins/derive_oom.lyr) | effects | Require failure through default. |
| [spent_one](pins/spent_one.lyr) | effects | Catch the second request after a drop. |
| [spent_two](pins/spent_two.lyr) | effects | Spend two slots in succession. |
| [restore_full](pins/restore_full.lyr) | effects | Retry with the outer slot after a refusal. |
| [restore_empty](pins/restore_empty.lyr) | effects | Restore the empty outer arena on failure. |
| [return_full](pins/return_full.lyr) | effects | Use the outer slot after success. |
| [return_empty](pins/return_empty.lyr) | effects | Leave the spare inner slot behind. |
| [spent_copy](pins/spent_copy.lyr) | effects | Share the spent slot across a copy. |
| [spent_fresh](pins/spent_fresh.lyr) | effects | Get a second slot from a fresh provider. |
| [spent_alloc](pins/spent_alloc.lyr) | effects | Require allocation even after catching failure. |
| [restore_oom](pins/restore_oom.lyr) | effects | Require the outer failure effect. |

## Checking destruction

The [group program](groups.lyr) visits every index in the
[destruction table](traces/traces.lyr) before checking the staged requests.
Each entry gives the pin name, guard count
and selected bodies, frames, destructor names, optional logs, result tag
and result. The loop compares both lines including their final LFs.
When adding a trace, extend the loop bound with the table. A missing
index or a repeated pin name fails the suite. The controls try both
prefix directions and a repeat of the first name after two other pins.

The last combined trace must leave a complete E request. The
[standalone control](groups.lyr) then checks
`pure_lent` with `observe --check DIR/`. Its one ticket distinguishes
the saved image from the two tickets of the preceding `pure_fresh`.
It requires exactly `accepted` and LF. Running `observe --destroy DIR/`
on the saved image must print the same destruction line and leave E
staged. Check both exit statuses independently.

After checking the early settler exit, the group submits
`pure_owned` to `observe --trace DIR/`. It must
exit 1 and print just the ownership rejection. The group checks that
the complete C request remains staged. Solving would replace it with E.
