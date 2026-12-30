# C boundary records

[abi.lyr](../abi.lyr) implements C profile 1 of [35-abi.md](../../../../.x/spec/35-abi.md#native) for records on two native targets; sibling modules implement the rest of the profile. Each file is a module named by its path (`env.package.backends` locally, or `env.deps.(compiler.backends.native.abi, compiler.backends.native.abi.records)` from other members), joined via [join.sh](../../../../../.x/join.sh) with [module headers](../../../../.x/spec/s0/modules.md). Callers construct records and contracts directly (no front end emits them yet):

```lyren
let env.core.num.(u32)

let header : u32 -> abi.members :=
  | _ ->
    abi.member ("tag", abi.unsigned 8,
      abi.member ("count", abi.unsigned 32, abi.no_members))
```

| Target | Convention | Member types | Address |
| --- | --- | --- | --- |
| `abi.linux` (`x86_64-linux-none`) | `sysv64` | 8/16/32/64-bit ints, `f32`, `f64`, `abi.boolean` (`u8`) | 8 bytes |
| `abi.board` (`thumbv7m-none-eabi`, [board contract](../../../../.x/spec/36-freestanding.md#board-contract)) | `aapcs32-base` | 8/16/32-bit ints, `abi.boolean` (`u8`) | 4 bytes |

## Layout, contracts, and images

* **Layout** (`abi.lay_out (target, members)`): places members in declaration order at multiples of their alignment (= size), aligns record to widest member, rounds size up. Returns `abi.laid_out` (size, alignment, offsets) or `abi.refused` with `abi.empty_record`, `abi.outside_profile` (unsupported type or width not in `{8, 16, 32, 64}`), or `abi.too_many_members` (`> 1023`, C17 struct limit; keeps offsets/sizes `< 2^14`, stopping 1 past limit).
* **Contracts** ([records.lyr](records.lyr), `records.check (members, laid, contract)`): validates an [interface contract](../../../../.x/spec/18-interfaces.md#interface-contracts) claiming every member offset exactly once by name (any order), plus alignment and size (`O(N^2)` bounded). Reports first breach: unknown member, excess claims, duplicate/missing member, moved offset, wrong alignment/size.
* **Images** (`records.read_image`, `records.write_image`): decode/encode one exact-size record reading/writing only member bytes (padding untouched; zero padding before exporting). Booleans must be `0`/`1` (`records.lift_boolean`); each value is two words `(low, high)` preserving signed bits. `write_image` validates all values before writing anything.

## Calls

[calls.lyr](calls.lyr) (`calls.lower (target, result, params)`) lowers scalars (as 1-member records) and records into byte pieces `[from, from + count)` in core registers (by encoding number), FP registers, or stack offsets. Returns `calls.lowered` or `calls.unlowered` (position `0` = result, or C parameter index; `calls.too_many_params` above C17 limit of 127 C params, counting span/callback as 2, owned span as 4, C string as 1).

| Target | Arguments | Result |
| --- | --- | --- |
| `abi.linux` | Each eightbyte is INTEGER (`rdi, rsi, rdx, rcx, r8, r9`) if it has an integral member, else SSE (`xmm0..xmm7`). Values `> 16` bytes or not fitting remaining regs copy whole to stack; later args still use remaining regs. | `rax`/`rdx`, `xmm0`/`xmm1`. `> 16` bytes: caller passes address in `rdi`, callee returns it in `rax`. |
| `abi.board` | Words go to `r0..r3` if all fit (C.4); first overflowing arg splits across remaining regs + stack (C.5); all later args go to stack (`>= 1` word). | `r0` (`<= 4` bytes); larger result uses address in `r0` and args start at `r1` (A.4). |

Special parameter/result descriptors:

* **`calls.bytes_param`** (borrowed `u8` span): lowered as 2 consecutive params `(ptr, len)` (so on `abi.linux` with 1 int reg left, `ptr` takes the reg and `len` goes to stack).
* **`calls.owned_param`** (owned `u8` span): 4 consecutive params `(ptr, len, context, release_fn)` where `release_fn` has `void (void*, void*, size_t)` (`calls.release_params t`). Ownership transfers only on receiver success (released once); caller keeps and releases on failure.
* **`calls.callback_param (lifetime, result, params, later)`**: `calls.borrowed` (call duration) or `calls.registered` (until revoked and in-flight calls drain); lowered as 2 consecutive params `(code_ptr, context)`. `calls.invocation_params params` prepends `context` when lowering the callback's own signature.
* **`calls.string_param (encoding, accessible, policy, later)`** / **`calls.returning_string (encoding, length, policy)`**: 1 address param/return with `calls.nullable` (null -> empty) or `calls.never_null`. `accessible = 0` always fails as unterminated; export adapter traps above `1 MiB`. Fingerprint distinguishes all three fields and plain addresses. `calls.lower_status` refuses string results.

## Spans, status results, and C strings

* **Spans** ([spans.lyr](spans.lyr), `spans.lift (target, element, regions, permission, address, length)`): validates `(address, length)` (`spans.wide` high/low words) without touching memory: (1) both fit target width (32-bit on board); (2) empty (`length = 0`, null or not) -> `spans.empty_view`, non-empty null refused; (3) element lays out and address is aligned; (4) `length * size` and last-byte address do not wrap; (5) one region covers all bytes with matching permission (RAM serves read-only; device serves device only). Returns `spans.bytes_at` or `spans.refused`.
* **Status results** ([status.lyr](status.lyr), `calls.lower_status (target, payload, params)`): fallible functions return signed `i32` (`0` = ok) and append an output pointer (counted in the 127-param limit) if a payload exists. `status.take` reads payload via `records.read_image` on `0` (skips slot on nonzero); `status.give` writes via `records.write_image` and returns `0` on success, or returns nonzero without writing (refuses failure with status `0`).
* **C strings** ([strings.lyr](strings.lyr), per [36-freestanding.md](../../../../.x/spec/36-freestanding.md#one-foreign-contract)): explicit encoding (`abi.utf8` or `abi.raw`), accessible byte bound (including NUL), and interior-NUL policy; scans never read past accessible bytes (spans remain preferred). `strings.lift (image, encoding)` returns `strings.text_of length` or refuses with `strings.unterminated` / `strings.ill_formed at` (RFC 3629 UTF-8: lead `c2..f4`, valid 2nd byte rejecting overlong/surrogate/`> U+10FFFF`, continuations `80..bf`). `strings.lower (text, encoding, out)` writes text + NUL or refuses without writing (`strings.interior_nul at`, `strings.ill_formed at`, `strings.no_room`). Export adapters copy exactly `accessible` bytes into the arena; import adapters require a NUL within `min(len, accessible)` (passing null for empty if nullable); import string results copy from `rax` before resuming Lyren (null traps unless nullable; exports never return C strings).

## Registered callbacks and owned spans

* **Registry** ([callbacks.lyr](callbacks.lyr)): `callbacks.create slots` allocates 28-byte slots in the arena (overflowing `2^32 - 1` bytes yields an empty table). `callbacks.register (reg, code, ctx)` returns `callbacks.registered (slot, generation)` or `callbacks.unregistered callbacks.full`. Generations start at `1`; slots reaching `2^32 - 1` retire permanently so handles never repeat (all ops bounds-check `slot` and run in `O(1)` except `register`).

| Op | Live | Revoked | Unknown |
| --- | --- | --- | --- |
| `callbacks.enter` | `admitted (code, ctx)` (+1 in flight) | `rejected revoked` | `rejected unknown` |
| `callbacks.leave` | `live` (or `not_in_flight`) | `draining n` -> `quiescent ctx` at last return | `refused unknown` |
| `callbacks.revoke` | `quiescent ctx` (if 0 in flight) else `draining n` | `refused revoked` | `refused unknown` |

`quiescent ctx` returns the context only once no calls remain in flight (draining slots stay non-vacant).

* **Owned spans** ([transfers.lyr](transfers.lyr)): `transfers.offer (addr, len, ctx, release)` allocates a 36-byte arena `transfers.span` (`O(1)` ops). Receiver decides once: `transfers.take` -> `transferred`, `transfers.give_back` -> `kept_by_caller` (re-deciding -> `refused decided`). `transfers.admit_release` yields `release_with (release, ctx, addr, len)` once on a taken span, else `release_refused` (`not_taken`, `given_back`, `released`, `moved_on`). `transfers.pass_on` forwards an offered/taken span (`onward_with (addr, len, ctx, release)`); while in flight other ops return `passing_on` until `transfers.pass_returned owned status` (success -> `transferred`/`moved_on`; failure -> `kept_by_caller` restoring prior state; no active pass -> `nothing_passed`).

## Peer declarations and binding selection

* **Peer checks** ([peers.lyr](peers.lyr), `peers.check` per [36-freestanding.md](../../../../.x/spec/36-freestanding.md#one-foreign-contract)): validates a `peers.function` in order: (1) C linkage (`callconv(.C)` / `extern "C"`) -> `peers.not_extern_c`; (2) no escaping C++ exception or Rust unwind -> `peers.escapes peers.throws` / `panics_unwind` (wrap with status or abort); (3) C layout on result (`0`) and params -> `peers.no_c_layout (pos, type)` (handles for classes/containers/`Vec`/trait objects/refs/non-fixed enums; spans for slices; status for error unions; `extern struct`/`repr(C)` records); (4) `<= 127` params -> `peers.too_many_params`. Passing yields `peers.binds (result, params)`.
* **Binding selection** ([selection.lyr](selection.lyr), `selection.resolve (target, bindings)` per [35-abi.md](../../../../.x/spec/35-abi.md#binding-and-target-selection)): checks every binding across all targets (1-based position): `<= 255` bindings (`too_many_bindings`), target convention (`not_its_convention`), signature lowers under `plain_result` or `status_result` (`not_lowered`), nonempty ASCII C identifier (`not_an_identifier`), unique `(target, direction, symbol)` (`bound_twice`), and matching import/export fingerprint on the selected target (`fingerprints_differ`). Returns `selection.resolved (selected, excluded)`. Fingerprints compare protocol (`plain` vs. `status`), unnamed result/param shapes (scalars distinct from 1-field records; borrowed vs. owned spans; borrowed vs. registered callbacks and their own signatures); unmatched imports bind to foreign definitions.

## Adapters on x86-64

[x64.lyr](x64.lyr) defines B0 machine helpers and flattened signature word counts (`x64.input_words`, `x64.result_words`; 8-byte members = 2 words `(low, high)`; empty C params and `void` results use 1 dummy `u32` word since S0 has no `()`: exports push `0` / drop result; imports drop arg / push `0`). Static images from [linux_x64.lyr](../linux_x64.lyr) have 1 MiB of [memory](../../../../bootstrap/b0/README.md#memory) starting at `0x1000000`; `x64.machine_state` (`0x1108000`, 8 bytes mapped by [Suite 44](../../../../../tests/compiler/abi/)'s linker) saves operand/return stack tops across nested C <-> Lyren re-entry.

* **Exports** ([x64/exports.lyr](x64/exports.lyr), `exports.emit (result, params, entry, base, out)`): (1) saves `rbx`/`rbp`; resumes above saved stack tops if re-entering from an import, else initializes `elf_registers`, `r10` (exit-1 stub), and [frame zero](../../../../bootstrap/c0/core/calling-convention.md) arena cursor `65536` + `64,512` free frame bytes if unset; (2) unpacks args from regs (`movq rax, xmmN` for FP) or caller stack (`rsp + 24`) to operand stack (booleans `0`/`1`), aligns `rsp` to 16 bytes (pushing `rdi` for memory results else `sub rsp, 8`), sets fuel in `r8`; (3) pushes return address and jumps to `entry`; (4) verifies exact result word count/ranges, packs into `rax`/`rdx`/`xmmN` (via `r8`) or caller result area (leaving padding untouched), restores `rbp`/`rbx`, returns. Spans copy `<= 1 MiB` via `rep movsb` into the arena (empty -> `(0, 0)` without reading; non-empty null/`> 1 MiB`/wrap traps; saves `rdi`/`rsi`/`rcx`). Owned spans become 10 words (2 copy + 8 original descriptor). Callbacks become 4 words `(code, ctx)` unchecked until invocation. Traps exit `1`; rejects `x64.unlowered` or `> 32` result words (`x64.unsupported`).
* **Imports** ([x64/imports.lyr](x64/imports.lyr), [x64/pack.lyr](x64/pack.lyr), `imports.emit (result, params, callee, out)`): (1) checks arg words, reserves 16-byte-aligned result area if needed, saves `r8`, `r10`, and outer 16-byte machine state; (2) clears `rdi..r9`, reserves 16-byte-aligned outgoing stack, validates/packs args using `r11`/`rax`/`movq xmmN` (spans pass `0x1000000 + offset` and `len`; owned spans forward their last 8 words; callbacks forward their 4 words; memory result addr goes in `rdi`); (3) pops args, saves stack tops to `x64.machine_state`, calls `callee`, restores stack/state/`r10`/`r8`; (4) unpacks results (`movq r11, xmmN`, booleans `0`/`1`) and returns. Rejects `> 32` arg words.
* **Callbacks**: `imports.invoke (result, params, out)` lowers `calls.invocation_params params`, checks non-null code pointer in `r11`, and calls `r11`. `imports.code_pointer (address, out)` emits a 57-byte B0 stub replacing its `u32` arg with `(address, 0)` for linker-placed export stubs. Floating values cross as raw bits (`f32` = 1 word, `f64` = 2 words).

## Objects, checks, and limits

* **Objects** ([objects.lyr](objects.lyr), `objects.offer (target, object)`): validates ELF header only (`objects.serves` or `objects.refused`): little-endian v1 static relocatable/executable (`ELF64` 64-byte header + `EM_X86_64 (62)` for Linux; `ELF32` 52-byte header + `EM_ARM (40)` + EABI v5 soft-float for board; shared objects refused).
* **Checks**: [Suite 44](../../../../../tests/compiler/abi/) replays [abi.jsonl](../../../../.x/tests/abi.jsonl) and documents manual probe commands.
* **Limits**: Flat records only (no nested records, arrays, unions, bitfields, packing, varargs, 128-bit ints, long double, vectors, small-scalar extension, or `> 8`-byte stack alignment; board has no 64-bit/float so AAPCS C.3/C.7 never apply). Adapters exist only for x86-64 (not board, not integrated into builds yet), are single-threaded (global `machine_state`, unsynchronized registry, no S0 globals for shared cross-export revocation), reset B0 state on fresh export entry with per-entry fuel, never free arena allocations, trust psABI result-area pointers, and ignore [layout](../../../layout/) native choices. Owned-span release discipline, callback registry/lifetime checks, `strings.lift`/`strings.lower` encoding alignment, and peer/binding truthfulness are caller-enforced (not checked automatically; no C/C++/Zig/Rust header parser or sidecar format; fingerprint omits failure policy; code pointers cannot be record members; Lyren cannot originate owned spans without a release function; exact byte-for-byte name comparison).
