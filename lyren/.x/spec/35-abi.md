# External boundaries, profile 1

[34 · Development artifacts and incremental reuse](34-artifacts.md) · [Contents](README.md) · [36 · Foreign interoperability and freestanding systems](36-freestanding.md)

Keep internal calling conventions private and rebuildable. External
exports use the [interface record](18-interfaces.md) with subject, symbol,
convention, target, layout and failure policy. A symbol is an explicit
nonempty ASCII C identifier, exact and case sensitive at the C API.
Apply only the object format's prescribed platform decoration. Reject
colliding definitions, implicit exports and incompatible imports before
linking whenever signatures are available. Require a checked adapter or
explicit unsafe declaration for untyped external symbols.

## Native

The first native C profile is Linux x86-64, little-endian, System V AMD64
LP64. Use the [processor ABI](https://gitlab.com/x86-psABIs/x86-64-ABI)
for argument classification, return registers, stack, alignment and
callee-saved state. Permit fixed 8/16/32/64-bit integers, f32, f64,
thin pointers in the declared address space and nonempty C-layout
records of those fields. No varargs, implicit closures, untagged unions,
bitfields, packed references or uninstantiated generics. Other targets
need their own checked profile. An explicit C boundary does not authorize
linking libc into the freestanding distribution.

Natural alignment equals scalar byte size. Pointers occupy eight bytes.
Place fields in declaration order at the next multiple of their alignment.
Use maximum field alignment and round total size up to it. Check claimed
offsets and sizes. Reject overflow. Ignore padding on input and in equality.
Zero any padding before exporting a serialized byte image. Do not treat
native call padding as serialized data. Use a u8 for Boolean interchange
and check 0 or 1 before constructing a Boolean. Validate tags, lengths,
alignment, validity, initialization and authority before safe access.
No automatic transmutation between domains.

Pass slices as pointer and unsigned target-sized length in elements.
A null address is permitted only for an empty foreign descriptor. Convert
that case to the canonical empty view without dereference. Check scaling,
address overflow and the full accessible range. Borrowed storage expires
at return unless a longer loan is explicit. An owning transfer passes
a context and matching release operation. Transfer only on success.
The recipient must release exactly once. No implicit allocator matching.
Fallible functions return signed i32 status (zero success) and initialize
an output slot only on success. Catch permitted failures in the adapter.
No exception, unwind, suspension or cancellation crosses the boundary.
Reject exports whose reachable effects cannot meet that contract.

### Native signature agreement

Use one resolved contract for declaration checking, object generation,
peer declarations and the linker. Keep two projections of that contract.

1. The call layout describes how to move the bits. Expand the arguments
   in source order, including spans and callbacks as specified below.
   Add the status output parameter last when required. Only then apply
   the target ABI, including its own rules for indirect record returns.
   A hidden result pointer is never a source parameter.
2. The interface describes what each party may do with those bits.
   Compare expanded slots in order. Resolve transparent aliases. Keep signedness,
   pointer depth, pointee identity, access mode, address space, nullability,
   lifetime, transfer and release duties. Keep the unit of a span length
   and the callback convention and lifetime. Local names, source offsets
   and the spelling of a transparent alias do not identify slots.

Require both projections to agree for a known import and export. A peer may
spell a span as a matching pointer and target-sized unsigned element
count. Carry the span obligations to those slots in either direction.
A raw signature supplies no evidence that the range is valid. Require
an unsafe assumption or checked adapter for that fact. Reject conflicting
units or permissions even when the registers match. Compare contracts
before erasure, across packages and under LTO. Changing either projection
invalidates the binding fingerprint. Emit no descriptor or runtime type
test for this comparison. An unsafe declaration can supply missing facts
for an untyped peer. It cannot override a known contradiction.

### Pointers and records

A raw data pointer to a closed, sized object occupies one address slot.
The object need not have C layout. In particular, `ptr str` addresses an
opaque text object. It does not point to its first byte.
Expose a private representation through an incomplete C object type with
a stable identity in the interface. A peer can round-trip the address.
It cannot infer a stride, inspect the object, free it or keep it beyond
the loan. Use an explicit byte span for text access. Reject a pointer that
requires unrepresented metadata.

Thus `ptr u8` and `ptr u32` have the same call layout and distinct
contracts. So do `ptr u8` and `ptr_mut u8`. To change the contract, name
a separate adapter and establish the new range, alignment, validity and
authority. Casting an address supplies none of these facts.

By value, require an explicit [C layout](24-layout.md) at each record
boundary, including nested records. Resolve any package layout evidence
before the final verdict. A standalone plain record with no such evidence
fails even if the current compiler happens to choose matching offsets.
Reconstruct the fields in an explicit C record to adapt a private layout.

### Borrowed results

Use the [result region](26-destruction.md#loans-of-results-callbacks-and-failures).
A region is a bound on use. It never creates storage or proves where a
foreign address came from. Resolve the loan relation in the signature
before erasing regions. No lifetime string or extra C argument is needed.

```lyren
let env.core.(
  array.(slice),
  mem.(ref),
  num.(u8),
)

let tail : ref {r} (slice u8) -> ref {r} (slice u8) := foreign (
  symbol     := "ly_tail",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

For a byte span the matching C surface is

```c
typedef struct { const uint8_t *data; uint64_t len; } ly_bytes;
ly_bytes ly_tail(const uint8_t *data, uint64_t len);
```

1. An input alone grants access until return. For a borrowed result,
   including the success of a status call, require an explicit region
   shared with a compatible input. A bare slice, an unbound result region,
   a raw pointer and a temporary callback cannot supply that relation.
   Reject a bare `slice u8 -> slice u8` even for an identity export.
   Ordinary internal functions retain the inference rules of chapter 26.
2. Collect candidate input slots by the declared region, before substituting
   caller lifetimes. Compare these slot sets across peers up to renaming.
   Equal lifetimes at one call cannot make two different contracts equal.
   For a shared result keep all candidates borrowed until last use. The
   common region cannot outlive any candidate. An unrelated input can be
   released at return. An exclusive result needs one exclusive source.
   Reborrow it, suspending conflicting access through the parent. A shared
   result may weaken an exclusive loan. Never strengthen a shared loan.
3. A span result must be a subrange of one candidate of the same element
   type in the same address space. Require evidence of that particular
   live origin, not just membership in the union of numeric ranges.
   An export proves this on every success path. For imports the declaration
   vouches for facts the adapter cannot check. An untrusted address alone
   requires an unsafe adapter. Where possible return offsets and reconstruct
   the subview from the retained origin instead.
4. Validate the range before constructing a Lyren loan. For a nonempty
   view check alignment, exact element offset, offset at most source length,
   then length at most source length minus offset. Check byte arithmetic
   without wrap. Preserve initialization and element validity. Accept a
   nonnull empty view at a valid boundary including one past the end.
   Canonicalize null with zero length without pointer arithmetic. Keep
   the static loan obligations even for an empty result.
5. A borrowed `ref str` uses a shared UTF-8 byte span. Check scalar
   boundaries for a subview of valid text. Arbitrary bytes need validation.
   Never expose `mut str` as writable bytes. A `mut` input grants exclusive
   access. An actual write into caller storage requires the corresponding
   `state r` in the contract, including on error. This describes observable
   mutation, not a request to a host handler. Omitting it promises no such
   write. Retain the separate unsafe obligations of foreign code.
6. Input spans expand to adjacent pointer and element count. A returned
   span occupies one natural C record in that order, with a target-sized
   unsigned count. Use a writable pointer for an exclusive result. A status
   call takes one output pointer to that record. No record is read on
   failure. Only a success retains the result loan, subject to ordinary
   control-flow joins. A peer cannot retain a separate alias after return.

### Ownership across a call

Use `env.core.abi.owned a` for a transferable span of ABI elements a.
This opaque, noncopyable library owner keeps the original pointer, count,
context and matching release operation of the [native profile](#native).
It cannot be copied or forged from an address. Borrowing a subview never
changes the original release arguments. The owner must keep the storage,
context and release code alive. Moving it requires all conflicting loans
to have ended. Ordinary destruction invokes release exactly once.
Suppressing destruction never discharges a release duty. Propagate
that duty through moves and require explicit discharge when automatic
destruction cannot do so. A release that can fail or suspend needs a
separate explicit close protocol. There is no implicit conversion from
a vector or an arena.

```lyren
let env.core.(
  abi.(owned, status),
  num.(u8),
  result.(result),
)

let submit : owned u8 -> result () (status, owned u8) := foreign (
  symbol     := "ly_submit",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "status",
)
```

The argument moves once into the call. Keep its release duty in the
adapter until the success edge. On success the receiver alone owns it.
On failure the sender still owns it. For a Lyren caller this means the
error returns the original owner. The old variable stays moved. Thus
matching the error permits retry or ordinary destruction, never both
with the same owner. The foreign peer may neither release nor retain a
failed input. Preserve its validity even if authorized writes occurred.

For k owning inputs, a status signature carries the error code followed
by exactly those k owners in input order in one product. For zero inputs
use status alone. These fields restore local values and add no C slots.
An export must prove each returned owner is the original by identity,
including its release duty, on every error edge. A same-typed replacement
or a permutation is insufficient. Hand the originals back to the C sender
without dropping them. Reject a partial transfer protocol unless an
explicit adapter resolves it before this boundary.

A fresh owned result uses a C record of the four input components in
order, by value or through the final status output pointer. Establish
fresh authority and a valid release operation before safe use. Even a
zero-length owner carries one release duty. No failure initializes a
fresh owner. Do not manufacture a release from the caller's allocator.

### Admission and completion

Check a foreign call in three steps.

1. Before entry establish every input obligation, including exclusivity
   between writable ranges, the output slot and callback captures.
   Check lengths in elements before multiplying by stride. A numeric
   bounds check cannot establish liveness or provenance. Require the
   remaining facts from a checked owner or an explicit unsafe obligation.
2. During the call keep the backing owners alive and stationary. Preserve
   the call even when its result is unused. An imported function cannot
   contribute a proof by evaluation. Keep ABI assumptions visible in the
   trust report. Stop an exception or panic inside the originating peer.
3. On status zero, validate the initialized payload before exposing it as
   a safe value. Finish each agreed transfer exactly once at the success
   edge. On nonzero status leave the output untouched, never read or
   destroy it, and leave ownership with the sender. Ordinary writes through
   other mutable inputs are not rolled back. A malformed success violates
   the peer contract. Do not retry the call or transfer ownership twice.

For a [registered callback](36-freestanding.md#registered-callbacks)
retain its linear owner until admission closes and all invocations end.

See the [loan cases](../tests/abi/link/loans.lyr),
[signature cases](../tests/abi/link/gaps.lyr) and
[peer requirements](36-freestanding.md#one-foreign-contract). These are
requirements for conformance. Peer behavior and the unsafe assumptions
of an adapter need independent review and replay before a safety claim.

## WebAssembly

Select profiles explicitly. Core32 uses memory 0, 32-bit offsets, i32
for integers through 32 bits, i64 for 64 bits and matching float lanes.
Define extension by signedness and check narrow incoming ranges. Use
checked offset/length pairs for byte spans. Offset zero is an ordinary
linear-memory offset. Revalidate bounds after memory growth and never
retain a host view across reentry. Each function import needs
a grant by module, name and signature. The synchronous library profile
also permits one explicit memory grant under the
[Web host contract](36-freestanding.md#web-hosts). Reject other imports.
A native import resolves
to a symbol of a linked object and needs no such grant.
Preview 1 uses explicit wasm32 preview1 imports and no component types.

The component profile uses version-locked WIT worlds, Wasm32, UTF-8 and
the [Canonical ABI](https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md).
Pin the ABI revision with the world in build inputs. Validate lifted
strings, lists, discriminants, resource identity and borrow scope. Require
the selected realloc and post-return functions where the lowering needs
them. Copy retained borrowed data before post-return. Consume own handles
once. Use WIT result for recoverable failures. Bind WASI interfaces
only when imported by fully versioned name. An import binds only to the
interface of the world with the same name and version. Refuse any other
version, a later patch included. Do not infer host services from a target.
Select one WASI family per world. The wasip2 profile uses 0.2 and
excludes async component calls. The wasip3 profile uses 0.3 and admits
the [supported async functions and streams](../../../coda/component/README.md#streams-of-wasi-03).
Pin each concrete patch version. Neither profile admits memory64, mixed
families or automatic downgrade to Preview 1. The choice of direct
emission or adapter cannot expand the granted world.

## Foreign functions

A function of another language has a signature and a body that names its symbol:

```lyren
let env.core.(num.(u8, u32), ptr.(ptr, unsafe))

let ly_add : u32 -> u32 -> u32 := foreign (
  symbol     := "ly_add",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let load : ptr u8 -> u8 / unsafe := foreign (
  symbol     := "ly_load",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

Such a function is called, passed and named like any other. The declaration
form `foreign` needs [no import](17-library.md#declared-words). It is contextual.
An ordinary binding can still use that name. Its descriptor supplies the
metadata of a [binding](#binding-and-target-selection) without a subject
or direction. See [sharing a profile](#sharing-a-binding-profile).

1. `foreign` is the whole body of a declaration with a signature. For several
   targets it is the body of each arm of a match over the target, which is decided
   before code generation. Anywhere else it is an error, since the linker resolves a
   declaration and no value that a program computes.
2. The inputs and the result need a place in the C signature of the target, and the
   effects need to meet the failure policy. A declared [write](#borrowed-results)
   can name `state r`.
   The row names no effect of the host and no
   operation of a program, which is an effect error at the row otherwise: they stand for
   requests, which a [handler](28-computation.md#handlers-by-clauses) or the host
   answers, and a foreign function asks nobody. One that reads or writes by itself
   names `unsafe`.
3. Check known contracts as described in [native agreement](#native-signature-agreement).
   A symbol alone proves no signature. The word `foreign` is the explicit
   unsafe declaration: its author vouches that the symbol keeps the signature and the
   rules of memory. So all that a program trusts outside of itself stands behind one
   word.
4. An author can only vouch for what holds at every call. Whether a raw pointer is
   valid depends on the call, so a signature with one among its inputs must name
   `unsafe`, and the caller takes the obligation with `with unsafe`. Any other
   signature may name it as well.
5. A call for a target that no arm names is an error before code generation. A
   declaration that nobody calls is none.
6. `comptime` and the reference evaluator run no foreign code. A call there is
   refused, never replaced.
7. `with unsafe` takes an obligation. It does not say that its block does nothing, so an
   empty row is no proof of that. Each call of foreign code runs as often as the source
   says and in that order. No implementation drops one, joins it with an equal one,
   moves it over another one or runs it while it builds, also in a guard and in a
   top-level value.
8. No compiler puts the result of a routine in assembly into its register. So a
   declaration may end with the number of the low bits that the routine defines, as in
   `defines := 8` for one whose last instruction is `setb al`. A caller reads as many bits
   as the result has, so a smaller number is a type error at the number: such a routine
   gives a `u8` and no `u64`. A result without a value needs no bit. The author vouches for
   the number, and without one for every bit.

A row is an upper bound. So a wrapper tells its callers that it reaches the outside if
its own signature names the effect, although its body asks nobody:

```lyren
let env.core.(num.(u32), ptr.(unsafe))

let ly_put : u32 -> u32 / unsafe := foreign (
  symbol     := "ly_put",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let put : u32 -> u32 / io :=
  | n -> with unsafe
    ly_put n
```

A caller of `put` has `io` in its row, too. But a handler of `io` around that caller
does not see the call of `ly_put`. It answers requests, and this is none, so the C
function runs under the handler as it does without one. A wrapper whose work a test
should replace asks for an operation of its own, and a handler runs the foreign call.

A `let` that ends after its type declares an
[operation](28-computation.md#operations), which a handler or the host answers, and
no foreign function.

### Why `foreign`

The word comes from *foreign function interface*. In Lyren it identifies
who supplies the implementation and which obligations the declaration
takes on trust. The common term `extern` suggests linkage. Linkage alone
cannot tell a reviewer which assumptions the checker had to accept.

For example, calling another Lyren package may require linking a separate
object while keeping a checked Lyren interface. Conversely, a hand-written
assembly routine linked into the same static image still needs a foreign
contract. The first call requires no `foreign`. The second does. This is
also why `{pub}`, a C export binding and a foreign body are independent.
A type without a body declares a request, as described above.

### Sharing a binding profile

A profile is an ordinary named product. A descriptor is a compile-time
input. Use [spread](02-language.md#labels-spread-and-assignment) and
[staging](09-types.md) to share its fields.

```lyren
let env.core.num.(u32)

let sysv := (
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let add : u32 -> u32 -> u32 := foreign (symbol := "ly_add", ..sysv)

let sub : u32 -> u32 -> u32 := foreign (symbol := "ly_sub", ..sysv)
```

The spread contributes three fields in order. The result has exactly the
meaning of the corresponding four literal fields above. An export can use
the same tail after its subject, direction and symbol. A product on its
own never requests a binding merely by naming a target and convention.

1. Resolve names normally. At each foreign body or explicit export, require
   the metadata fields to be known at compile time. The export subject is
   a resolved declaration identity. Never evaluate the function to get it.
   A helper can construct data. It cannot manufacture a foreign declaration
   at runtime or move the trust boundary inside an ordinary expression.
2. Apply ordinary product order and override rules before validating the
   final fields. An override replaces a slot once. Unknown, missing or
   ambiguous fields are errors. Check every target arm independently.
   Keep symbol, target, convention and failure policy mandatory. No host
   defaults, inferred symbol spelling or ambient profile enter resolution.
3. Compare the resulting field values, including decoded symbol bytes.
   Equivalent inline and shared forms have one fingerprint and collide
   under the same duplicate rules. Record dependencies on the contributing
   constants. Attribute errors to their contributing expressions and keep
   the use site available. Sharing adds no runtime object or indirection.

### Native status results

Use `failure := "infallible"` for a direct ABI result and
`failure := "status"` for a returned `result T status` without owning inputs.
For owning inputs use the [recovery product](#ownership-across-a-call). Here `status`
is the opaque library type in `env.core.abi`. Its values correspond
one-to-one to nonzero signed 32-bit codes. Its checked constructor
`from_code : i32 -> option status` gives none exactly at zero. Its
observer `code : status -> i32` recovers the original bits, including
negative and unknown codes. These ordinary library operations need no
allocator or host. A transparent alias preserves the identity of status.
An arbitrary i32 or a user type with the same layout does not.

```lyren
let env.core.(
  abi.(status),
  num.(u32),
  result.(result),
)

let lookup : u32 -> result u32 status := foreign (
  symbol     := "ly_lookup",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "status",
)
```

The corresponding C declaration is
`int32_t ly_lookup(uint32_t key, uint32_t *out);`. The status word
is the entire C return value. A unit success omits the output parameter.
For other successes require a direct ABI payload or the checked
span record of a borrowed or owned result. Reject `defines` on this policy.
All 32 status bits must be defined.

On import, branch on zero before reading the output. On export, write the
payload for ok before returning zero. For err, return its code without
touching the output. Follow [admission and completion](#admission-and-completion)
in both directions. No Lyren sum tag crosses the boundary. The result is
data. A wrapper must handle any escaping failure request before export.
Use an explicit adapter for errno, sentinel values or different error
domains. A plain i32 return under the infallible policy remains plain data.

## Binding and target selection

A declaration can have multiple bindings with distinct public symbols.
Resolve one binding per (target, direction, symbol). For example, given
the checked header layout in [interfaces](18-interfaces.md) and a pure
function change from header to header, the following metadata selects an
export. Strings identify manifest values, never a lookup in the host.

```lyren
let change_export := (
  subject    := change,
  direction  := "export",
  symbol     := "ly_change",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

A binding exports. A function that comes from outside is
[declared with `foreign`](#foreign-functions). Match the lowered signatures of
both for one symbol and target, ignoring local names. Require a separate binding
for a different calling convention. Select board profile thumbv7m-none-eabi with
convention aapcs32-base as described in [board startup](36-freestanding.md).
The target names are Lyren keys, independent of foreign compiler flags.
Emit ELF64 x86-64 or ELF32 Arm EABI5 respectively, little endian, with
static relocation for the default image. Use relocatable objects for
libraries. Keep external symbol names intact even with full LTO.

Resolve target configuration before instantiating target-specific code.
Check well-formed generic signatures and bodies under their declared
feature assumptions. A static target selection can exclude a specialization.
A runtime branch alone cannot license an unavailable instruction. Require
a checked feature test dominating dispatch into an isolated implementation,
a baseline fallback and a target permitting detection. Keep feature
requirements on functions through inlining, cloning and LTO. Reject
unsupported reachable operations before code emission. Repeat the audit
on imported objects and final code.

### Foreign target arms and callback loans

Use `match env.target.name with` for the static dispatch of rule 5.
Its subject is the canonical build target as a str, for example
`"x64_linux"`. Require disjoint literal arms and no runtime guards.
The target field of each foreign descriptor remains the explicit C
environment key, such as `"x86_64-linux-none"`. Check compatibility
with the selected build target and convention. Do not compare the two
spellings for equality. Validate every descriptor, link only the selected
one. A missing reachable binding fails before emission. Ordinary matches
retain their normal coverage rule.

A parenthesized arrow in an input of a foreign signature explicitly
declares a synchronous callback. Lower that input to a C function pointer
followed by a context pointer. The thunk takes context first. The nested
inputs and result must themselves be ABI-safe. Permit a pure row or
unsafe. No failure, unwind, suspension or host request crosses the boundary.
Capture by loan for the dynamic extent of this call. The importer vouches
for same-thread, non-overlapping, zero or more invocations and quiescence
before return. Require reusable captures and exclude conflicting aliases
through other inputs. Never store or return the pair. An escaping callback
requires a separate owning registration and checked quiescence under
[foreign loans](23-provenance.md#three-sources). A C function taking only
a code pointer cannot receive this pair.

### Code pointers

The address of code that another language calls has a type of its own. It names the
calling convention of that code, its inputs and its result, as `code.entry sysv64 u32 u32`
of [the library](../../std/next/code.md) does.

1. Two such types agree only if all three do. So an address of one convention goes into no
   place for another one, and nothing converts it. Whoever needs both takes the address of
   an adapter that follows the other convention.
2. Only an unsafe operation makes one from a number. Its caller vouches that such code is
   there as long as the program runs.
3. It is no data pointer, so nothing reads the code through it, and no function of the
   program, so no call takes it.

### Names of targets

A target of machine code is a processor and a system. They are two choices, and the
name has both, the processor first, as in `aarch64_macos` and `x64_linux`.

1. The processor decides about instructions, registers, the order of bytes and the
   [features](#features-of-the-processor) that each program may use. The system decides
   how a program starts and ends, how it asks for something, and the format of its file.
   What one has to know about the other is in one module for the pair. A program that has
   a [board](36-freestanding.md) for itself has no system. The second part of its target is
   `board`, as in `thumbv7m_board`.
2. [One table](../../build/targets.lyr) has the names. The build tool, its errors and
   the tools that write machine code take them from there. A profile names a target by
   the constructor of the same name in `env.std.build`, so an unknown target is a scope
   error, as any other name. `native` stands for the target of the machine that builds.
3. A target is *supported* when the toolchain has built itself there and that build
   gives the same bytes again. Until then its state is *programs only*, and no profile
   can name it. The [page of the targets](../../../coda/targets/README.md) has the states.
   No board can run the toolchain, and what makes the target of a board supported is not
   decided yet.
4. The choice is made during the build. A program holds nothing of other targets and does
   not ask at run time which one it has.

The key in a binding, such as `x86_64-linux-none`, also names an environment of C and is
not one of these names.

For imports on `aarch64_macos`, the key is `aarch64-macos` and the convention
is `aapcs64` with the Apple platform rules. The C environment is little-endian
LP64. A declaration for this environment cannot select `sysv64`, or bind the
same symbol on `x64_linux` without a separate arm for `x86_64-linux-none`.
The [hosted integer subset](../../coda/README.md#native-calls) requires an
infallible function that makes no callback and uses at most 32,768 bytes of
C stack. The author of the declaration vouches for those bounds as well as
the signature. Selecting an environment supplies no library to a freestanding
build.

### Features of the processor

A function that needs an instruction which not every processor of the target has asks
for evidence. Two functions give it, and a program chooses with an ordinary match:

```lyren
let env.core.array.(slice)
let env.core.mem.(ref)
let env.core.num.(f32)
let env.core.option.(none, some)
let env.std.cpu
let env.std.cpu.(avx2, has)

let sum_avx2 : has avx2 -> ref (slice f32) -> f32 := …

let sum : ref (slice f32) -> f32 :=
  | xs -> match cpu.find avx2 with
    | some proof -> sum_avx2 proof xs
    | none       -> sum_portable xs
```

1. `cpu.find f` asks the processor that runs the program. `env.target.find f` asks the
   build alone and is a constant of it. Both have the type `option (has f)`.
2. `has f` has no constructor outside of the library, so a program cannot call
   `sum_avx2` without a test. The value takes no room and may be passed on and kept,
   and it opens no other feature than those that `f` includes.
3. A profile states what its target guarantees, as in
   `x64_linux (features := [avx2])`, and vouches for it. There both functions give
   `some`, and no test is left at run time. On a target that permits no detection
   `cpu.find` answers what the target guarantees.
4. The answer of `cpu.find` is the same for a whole run, so it is no effect. It is no
   input of a build, so `comptime` refuses it, and nothing can be proved about it. The
   reference evaluator has no feature and gives `none`.
5. A feature is a constructor of the type `feature` in `env.std.cpu`. An unknown name is
   a scope error, as any other. A name arrives with the first function that needs it.
6. A function whose body has such an instruction names the evidence among its inputs.
   Refuse the function otherwise, also after inlining.

For native profile 1 use a single flat data address space with separate
RAM, read-only and device permissions. Code pointers have their own
call signatures. No implicit conversion to data pointers. Pass a span as
two consecutive parameters, pointer then length. Pass an owned span as
those parameters followed by context and a nonthrowing C function pointer
taking context, original pointer and original length and returning void.
Pass callbacks as function then context, with context the first parameter
of each invocation. Keep distinct resources separate. A status result
uses the final parameter for a nonnull, writable, aligned, exclusive output
pointer when a payload exists. On failure leave its bytes untouched.
Validate these preconditions or require them as explicit unsafe assumptions.
No pointer metadata, proof or dictionary is added to this signature.

### Portable lane access

`simd.load` and `simd.store` take a complete typed slice of the stated
extent. Require only element alignment. No separate unaligned operation
or feature argument is needed. Use a stronger alignment only from a
checked fact at that access. Preserve lane order, permissions, initialized
range and bounds, including a short tail. Never overread adjacent storage.
Scalar lowering is valid. An explicitly instruction-specific operation
still requires the corresponding `has f` even on a machine that can
execute the instruction.

### Lane operations

Each works lane by lane beside `+`, `-`, `*` and, for floats, `/`. A mask has a lane for
each lane that was compared.

| Operation | Inputs | Result |
| --- | --- | --- |
| simd.min, simd.max | lanes[A,N], lanes[A,N] | lanes[A,N], in each lane the second input if it is less or greater, else the first |
| simd.sqrt | lanes[A,N] of floats | lanes[A,N], the [square root](15-numeric.md#square-root) in each lane's format |
| simd.lt, simd.le | lanes[A,N], lanes[A,N] | mask[N], false for a NaN |
| simd.and, simd.or | mask[N], mask[N] | mask[N] |
| simd.any, simd.all | mask[N] | bool |
| simd.lane | literal below N, lanes[A,N] | A |
| simd.shuffle | M literals below 2N, lanes[A,N], lanes[A,N] | lanes[A,M], those of the second input counted from N on |
| simd.bits, simd.from_bits | lanes[f32,N] or lanes[f64,N], and back | lanes[u32,N] or lanes[u64,N] with the same bits |
