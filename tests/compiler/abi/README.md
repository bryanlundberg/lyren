# C boundary probes

Suite 44 of the [native replay](../native/) runs [replay.lyr](replay.lyr) with helpers
in [tools.lyr](tools.lyr). It builds 12 programs from the
[C profile modules](../../../lyren/compiler/backends/native/abi/README.md) and
[Wasm boundary modules](../../../lyren/compiler/backends/wasm/abi/README.md) using the
suite's C0, running each once with [abi.jsonl](../../../lyren/.x/tests/abi.jsonl) on
stdin. The object program appends one NUL byte and the checked-in ELF64 x86-64 seed
[linux0.static](../../../lyren/bootstrap/b0/native/#first-boot-on-linux); capability and
view programs append one NUL byte plus the two Wasm emitters' single-Halt modules
(each preceded by its 4-byte length). Every run must exit 0 with empty stderr and match
its listing file. Separate units keep each below C0's source limit.

[join.sh](../../../.x/join.sh) wraps each profile file as its path-named module; files
after `--` form one module (program `main` and imports first, [words.lyr](words.lyr) last):

| Program | Modules | Files before `words.lyr` | Listing |
| --- | --- | --- | --- |
| Records and calls | `abi`, `abi/records`, `abi/calls` | [probes.lyr](probes.lyr), [calls.lyr](calls.lyr) | [rows.txt](rows.txt) |
| Spans and status results | `abi`, `abi/records`, `abi/spans`, `abi/status` | [spans.lyr](spans.lyr), [status.lyr](status.lyr) | [spans.txt](spans.txt) |
| Objects | `abi`, `abi/objects` | [objects.lyr](objects.lyr) | [objects.txt](objects.txt) |
| Callbacks | `abi`, `abi/callbacks` | [callbacks.lyr](callbacks.lyr) | [callbacks.txt](callbacks.txt) |
| Transfers | `abi`, `abi/transfers` | [transfers.lyr](transfers.lyr) | [transfers.txt](transfers.txt) |
| Peer declarations | `abi`, `abi/calls`, `abi/peers` | [bindings.lyr](bindings.lyr) | [bindings.txt](bindings.txt) |
| Binding selection | `abi`, `abi/calls`, `abi/selection` | [resolutions.lyr](resolutions.lyr) | [resolutions.txt](resolutions.txt) |
| C strings | `abi`, `abi/strings` | [strings.lyr](strings.lyr) | [strings.txt](strings.txt) |
| Host capabilities | `abi`, `abi/calls`, `abi/selection`, wasm `abi/sections`, `abi/imports` | [capabilities.lyr](capabilities.lyr) | [capabilities.txt](capabilities.txt) |
| Views of a memory | `abi`, wasm `abi/sections`, `abi/views` | [views.lyr](views.lyr) | [views.txt](views.txt) |
| Resource handles | `abi`, wasm `abi/handles` | [handles.lyr](handles.lyr) | [handles.txt](handles.txt) |
| Component worlds | `abi`, wasm `abi/worlds` | [worlds.lyr](worlds.lyr) | [worlds.txt](worlds.txt) |

Each program prints every row ID as `checked` or `pending` (checked by one program,
pending in the rest). Checked rows must match `expect` verbatim or trap after printing
the observation; probes run on both native targets (`x86_64-linux-none` and
`thumbv7m-none-eabi`), printing one observation when they agree or one per target.
Each program then prints adjacent cases and its checked-row count.

| Row | Program | Probe and passing condition |
| --- | --- | --- |
| `abi_record` | Records | Offsets, size, alignment of `header(u8, u32)` |
| `abi_layout` | Records | `header` contract claiming `count` at offset 1 |
| `abi_padding` | Records | `header` image `01ffffff28000000` (padding `ff`) |
| `abi_bad_bool` | Records | Byte 2 lifted as Boolean |
| `abi_reg` | Records | `ly_change` on `x86_64-linux-none`: register bits and padding at call/return using `change` in [calls.lyr](calls.lyr) (S0 provider of [peer fixtures](../../../lyren/.x/tests/interop/README.md): flips low bit of tag, adds 2 to count, so tag 1 count 40 -> tag 0 count 42) |
| `abi_sret` | Records | `ly_change` on `thumbv7m-none-eabi`: result home and argument member locations |
| `abi_pointer` | Spans | 1 `u32` at board peripheral `0x40000000` requested as RAM (must refuse as device region) |
| `abi_length` | Spans | Null span of 1 `u8` (must refuse by null rule, not read-only flash) |
| `abi_empty` | Spans | Null span of 0 `u8` |
| `abi_overflow` | Spans | 1,073,741,824 `u32` at board SRAM `0x20000000` (byte length > 32 bits) |
| `abi_status` | Spans | Status `-1` on `header` slot filled with `0xa5`: sentinel intact, no value out |
| `abi_target` | Objects | `linux0.static` (`x86_64-linux-none`) offered to `thumbv7m-none-eabi` (refused by class/machine, not flags) |
| `abi_callback` | Callbacks | Revoke idle registration, then call handle (must reject for revocation) |
| `abi_quiesce` | Callbacks | Call begins, revoke in flight (draining), second call rejected, first returns and releases context |
| `abi_owner` | Transfers | Receiver fails, returns span to caller, then asks to release (refused) |
| `abi_release` | Transfers | Receiver takes span, releases once (exact fn/ctx/addr/len), second release refused as released |
| `abi_throw` | Peers | C++ `extern "C"` `u32 -> u32` letting exception escape (rejected at `peers.check`) |
| `abi_panic` | Peers | Same in Rust with unwinding panic (`expect: invalid`; refused at `peers.check`) |
| `abi_zig` | Peers | Zig C-ABI function taking a slice (rejected at param 1) |
| `abi_cpp` | Peers | C++ `extern "C"` function taking `std::string` by value (rejected at param 1) |
| `abi_excluded` | Selection | `ly_change` exported for Linux + board specialization importing `ly_board_read`, resolved for Linux (selects export, excludes 1) |
| `abi_mismatch` | Selection | `ly_take` exported with owned span, imported as borrowed span + callback (both use 8 bytes in `rdi`–`rcx` on Linux; refused by fingerprint) |
| `abi_wasm` | Views | 4 bytes at offset 0 of 1-page memory (offset 0 must not be treated as null) |
| `abi_grow` | Views | View used after growth 1 -> 2 pages (refused as stale though still in bounds), then re-taken |
| `abi_wit` | Handles | Call receives borrow handle and returns without dropping it (refused for live borrow at its index) |
| `abi_version` | Worlds | Import v2.4.2 vs world-locked v1.4.2 alongside valid v1.4.2 import (refused naming locked version) |

Expected values follow `expect`, [35-abi.md](../../../lyren/.x/spec/35-abi.md#native), the
[board contract](../../../lyren/.x/spec/36-freestanding.md#board-contract), SysV AMD64
psABI §3.2.3 ([spec](https://gitlab.com/x86-psABIs/x86-64-ABI)), and
[AAPCS32](https://github.com/ARM-software/abi-aa/blob/main/aapcs32/aapcs32.rst) stages A–C
(peer-fixture C declarations assert matching header size, alignment, and offset).

### Adjacent cases by program

- **Records & calls**: tail padding; flat `(u8, u8, u32)` vs 12-byte nested pairs; address
  width; board-unsupported `u64`, `f32`, `f64`; empty record; unsupported width; 1023/1024
  member limit. Contracts accept `header` claims in either order and reject moved,
  repeated, unknown, unclaimed, extra, or misaligned/wrong-sized claims. Images read
  zero-padded `header`, reject ±1 byte, read/reject Bool, read `u64 > 2^32` and negative
  `i32`, lift bytes 0, 1, 255. Calls cover `ly_add`, `header` both ways, 2/3-eightbyte,
  SSE/mixed eightbytes, 7 ints, spilling record + register int, 9 doubles, sret before 6
  ints, `header` split across `r3`/stack and following stack, `header` after 4 words,
  4/5-byte results, Booleans, addresses, and 127/128 param limit (board rejects 64-bit and
  floats). Fallible signatures place output pointer after 1 `u32`, omit without payload,
  spill after 6 `u32` on x86-64, and reject 127 + pointer. Spans (addr, len) and callbacks
  (code, ctx; invoked with ctx in `rdi`/`r0` first) split across `r9`/stack after 5 `u32`
  and hit the limit at 125 vs 126 `u32`; owned spans take 4 params (`rdi`–`rcx`/`r0`–`r3`,
  splitting after 4 `u32`, limit 123 vs 124 `u32`, release takes ctx, addr, target-width
  len). C strings lower as 1 address param, return in `rax`/`r0`, and are refused as status
  payloads.
- **Spans & status**: freestanding board (64 KiB RO flash at `0`, 16 KiB SRAM at
  `0x20000000`, peripheral at `0x40000000`) and 4 GiB mapping at `0x7f0000000000` on
  x86-64: nonnull empty, null of `2^32 - 1`, first/last SRAM word, misaligned, fitting
  length with overflowing last byte, SRAM-crossing, top address-space word, device as
  device/RAM, flash as RO/RAM, board `u64`, >32-bit addr, 4 GiB x86-64 view, `2^61` `u64`,
  last byte > `2^64`, misaligned `u64`. Status cases: status 0 with `header` (keeping
  `0xa5` padding; tag 255, count `0x89cd0aef`), statuses 1 and `-2^31` with sentinel, Bool
  payload 2, short/long slots, failures 22 and 0, tag 256, and `(u32, bool)` with Bool 2
  (valid count stays unwritten).
- **Objects**: `linux0.static` on both targets, patched to shared object, truncated to 63
  bytes; hand-built Arm ELF32 headers (relocatable/executable EABI5, soft/hard-float,
  EABI4, big-endian, i386, shared object, version 0, Mach-O magic).
- **Callbacks**: live call/return, idle revoke (immediate release), double revoke, stray
  return, slot 1 of 1-slot registry and slot `2^32 - 1` (unknown), full/draining
  registration refused, reused slot invalidates old handle and admits generation 2, 2
  in-flight calls release only on second return, gen-0 unused slot is unknown (not
  revoked), slot retires after gen `2^32 - 1` (never wraps to 0), and 153,391,691-slot
  overflowing registry refuses all registrations.
- **Transfers**: release before decision (not taken), double decision, 2nd/3rd release
  (released), independent two-span state, >`2^32` high words preserved. Pass-on passes C
  parts in order: callee take refuses release as moved on; callee refusal restores prior
  state (offered vs taken); in-flight pass refuses decision/release/re-pass as passing on;
  moved-on refuses decision (decided) and pass (moved on); stray return refused (nothing
  passed); returned/released spans cannot pass; >`2^32` high words preserved.
- **Peers & selection**: accepts catching C++ wrapper, standard-layout header, aborting
  Rust panic, void/0-arg, and 127 params (128 refused); refuses C++ linkage (before
  exception), C++ class, Rust `Vec`/ref/non-repr enum/trait-object result, Zig error-union
  result and default-layout struct, exception before slice, slice at param 2 after `u32`.
  Selection resolves `abi_excluded` for board; refuses board `u64` (even on Linux), wrong
  convention, digit-leading/empty symbol, duplicate `ly_change` export, `u32` vs 1-`u32`
  record/`i32`, registered vs borrowed callback, import before export, 256 bindings (255
  distinct symbols pass), status/non-status mismatches, and payload status after 127
  params (126 passes). Accepts matching `ly_change`, Linux export + board import, lone
  import, matching owned spans, registered callbacks, and `ly_poll` status. C-string
  selection accepts 32-byte UTF-8 and C-string results; refuses raw bytes, 16-byte,
  plain address, and nullable-as-nonnull imports.
- **C strings** (no `abi.jsonl` row): from C lifts ASCII, lone NUL, 2/3/4-byte UTF-8
  (never reading past NUL); refuses unterminated/0-accessible, lone continuation,
  2/3/4-byte overlong, surrogate, NUL-cut sequence, >`U+10FFFF` (raw bytes unchecked).
  Into C writes NUL-terminated text; refuses interior NUL, ill-formed UTF-8, 1-byte-short
  buffer (`aa` fill confirms nothing written).
- **Host capabilities** (no `abi.jsonl` row): `ly_add` resolves with nothing granted
  (`selection.resolve` takes no capability list). WASI Preview 1 command requires both
  declared imports (fails with none, one, core byte I/O, renamed module/fn, 1 input, or
  `i64`); core module needs `env.read`/`env.write` only. Synthetic modules: 0-import and
  all-lane imports between ignored sections resolve; imported memory is not a function;
  malformed cases cover out-of-range type/import, non-function type, truncated/overflowing
  module name, duplicate import/unknown section, overflowing/>32-bit count, cut
  module/header, component/bad magic, and 1- or 2-byte reference-typed params before an
  import.
- **Views**: spans around 1-page, max, and 0-page memories; 4 bytes at `2^32 - 2` wraps
  outside; `4 GiB - 1` inside; stale after any growth (including +0 pages) or guest run;
  failed growth past limit keeps view valid; age caps at `2^32 - 1` (no further views).
  Refuses shared, 64-bit, or 2 memories (outside Core32), limit < min, >65,536 pages,
  ±1 byte, empty section. WASI command starts at 17 pages (max 32, I/O vec `0x108000`
  inside, byte past last page valid only after growth); core module cannot grow.
- **Handles** ([Canonical ABI](https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md),
  2-slot table): dropped borrow lets call return; undropped borrow blocks only its call;
  borrows cannot transfer or double-drop; own handles survive return and transfer/drop
  once (not while lent, so cannot borrow and transfer in one call); borrows can re-lend
  once; rejects wrong resource type, index 0 (tried beside a live handle), empty/OOB
  indices, and 3rd handle (full); freed indices reuse LIFO.
- **Worlds**: 6-name world binds exact locked semver only (rejects other patch/minor/major;
  supports 2 locked versions of one interface; prerelease/build must match wholly);
  shorter/longer names differ; unversioned names (missing 3 numbers, leading 0, 4th
  number, Preview 1 module) never bind even if listed.

## Calls across the SysV boundary on x86-64

After the listings, replay executes SysV x86-64 calls in both directions. A test binder
(C0 core + [export_entry.lyr](export_entry.lyr)) prepends 7 words (28 bytes: relocated B0
index of the defined subject, input/result widths, and indices of `inner`, `callback`,
`callback_code`, `inner_release` or 0); `lower3` builds a static ELF;
[callers.lyr](callers.lyr) + [peers.lyr](peers.lyr) emit psABI peers independently of
`calls.lower`; [adapter.lyr](adapter.lyr) verifies widths and links peers outside the
linker's unit. Each pair's second run proves the check/provider actually runs; traps exit 1.

| Dir | Program | Peer and subject behavior | Runs |
| --- | --- | --- | --- |
| Exp | [change.lyr](change.lyr) | 99-byte caller: tag 1 count 40 (`0xffffff` padding) in `rdi`, `rbx`/`rbp` sentinels -> `exports.emit` | Exp 42: exit 0; 43: exit 3 |
| Imp | [call.lyr](call.lyr) | 25-byte `ly_change` (+inc) via `imports.emit`; prints tag, count low byte | Inc 2: `00 2a`; inc 3: `00 2b` |
| Exp | [add.lyr](add.lyr) | 91-byte caller: `2^32 - 1` in `edi`, `2` in `esi`, sentinels | Exp 1: exit 0; 2: exit 3 |
| Imp | [add_call.lyr](add_call.lyr) | 5-byte `lea eax, [rdi+rsi+inc]` | Inc 0: `01`; inc 1: `02` |
| Exp | [seven.lyr](seven.lyr) | 125-byte caller: 1–6 in regs, 7 on aligned stack (`sub rsp, 8`); sum `a+2b+...+7g` | Exp 140: exit 0; 141: exit 3 |
| Imp | [seven_call.lyr](seven_call.lyr) | 39-byte provider weighing 7th arg above retaddr + inc | Inc 0: `8c`; inc 1: `8d` |
| Exp | [measure.lyr](measure.lyr) | 182-byte caller: 32-byte `a5` stack buffer in `rdi`, 30, 7; checks `rax == rdi`, 6 fields, 4 tail `a5` | Exp 210: exit 0; 211: exit 3 |
| Imp | [measure_call.lyr](measure_call.lyr) | 48-byte provider storing 6 fields (+inc, `mov [rdi+16], dx`, `setb`), returns `rdi`; also `mov al, 2` variant | Inc 0/1: `25`/`26 e9 d2 00 07 00 01`; bad Bool: exit 1 |
| Exp | [tally.lyr](tally.lyr) | 130-byte caller: `measure` record (`ff` padding) on stack; weighs 1–6 | Exp `e9`: exit 0; `ea`: exit 3 |
| Imp | [tally_call.lyr](tally_call.lyr), [tally_wide.lyr](tally_wide.lyr) | 52-byte provider (`movzx` half/Bool, +inc); wide variant passes remainder 65536 | Inc 0/1: `e9`/`ea`; wide: exit 1, empty |
| Exp | [keep.lyr](keep.lyr) | 88-byte caller (1000); allocates 4 B without Lyren startup (`main` prints `M`) | Exp `0x3ec`: exit 0, empty; `0x3ed`: exit 3 |
| Both | [outer.lyr](outer.lyr) | 88-byte caller (20) + 19-byte `inner` checking `(rsp+8)%16==0` (2x else 1000); +1 | Exp 41: exit 0; 42: exit 3 |
| Exp | [grow.lyr](grow.lyr) | 129-byte caller: `(3, 5, 100)` in `rdi`, `200` (`ff` pad) in `rsi`, `7` (`ff` pad) in `rdx`; also `y=65535` | Exp `d6`/`d7`: exit 0/3; overflow `y`: exit 1 |
| Imp | [grow_call.lyr](grow_call.lyr) | 28-byte provider returning updated `rax`/`edx` (+inc) | Inc 0/1: `03 06 6b d6`/`d7` |
| Exp | [add64.lyr](add64.lyr) | 106-byte caller: `2^32 + 2^32 - 1` in `rdi`, `1` in `rsi` (carry into high word) | Exp 2: exit 0; 3: exit 3 |
| Imp | [add64_call.lyr](add64_call.lyr) | 9-byte `lea rax, [rdi+rsi]` + inc | Inc 0/1: `00 02` / `01 02` |
| Exp | [negate.lyr](negate.lyr) | 111-byte caller: `1.5` in `xmm0` -> `-1.5` (adds `2^31` to high word) | Exp `bf`: exit 0; `c0`: exit 3 |
| Imp | [negate_call.lyr](negate_call.lyr) | 20-byte `xorpd xmm0, xmm1` (+inc in low byte) | Inc 0/1: `00 bf` / `01 bf` |
| Exp | [swap.lyr](swap.lyr) | 111-byte caller: floats `1, 2` in `xmm0` -> `2, 1` | Exp `3f`: exit 0; `3e`: exit 3 |
| Imp | [swap_call.lyr](swap_call.lyr) | 19-byte `rol` by 32 via `rax` + inc | Inc 0/1: `00 40 3f` / `01 40 3f` |
| Imp | [digest_call.lyr](digest_call.lyr) | 24-byte `digest(seed, data)` (`edi`, `rsi`, `rdx`) + inc on `"Lyren"`, `[200,100]`, empty | Inc 0/1: `0d 02 2c 01 07 00` / `0e 02 2d 01 08 00` |
| Exp | [digest.lyr](digest.lyr) | 114-byte caller: `"Lyren"`+3×`ff`, seed 3, len 5 (arena copy); also null len 0 (seed 7) and null len 1 | `0x20d`/`0x20e`: exit 0/3; null 0: 7, exit 0; null 1: exit 1 |
| Imp | [digest_late.lyr](digest_late.lyr) | 38-byte provider: span after 5 `u32` (addr in `r9`, len on stack) + inc | Inc 0/1: `19 02 0f 00` / `1a 02 10 00` |
| Exp | [note.lyr](note.lyr), [ready.lyr](ready.lyr) | 81-byte `void(u32)` caller (`4c`/`4d` -> `L`/`M`); 86-byte `u32(void)` (`edi=0xffffffff`, sees 0 -> 42) | `4c`/`4d`: `L`/`M`; exp 42/43: exit 0/3 |
| Imp | [bell_call.lyr](bell_call.lyr) | 29-byte `void(void)` writing `edi+0x41+inc` (sees `edi=0`, leaves `rax=1`, main sees 0) | Inc 0/1: `41 00` / `42 00` |
| Both | [each.lyr](each.lyr) | 133-byte caller + 24-byte callback (`ctx=10`, checks stack align, `n=4`); also null code `n=4` and `n=0` | Exp 64/65: exit 0/3; null `n=4`: exit 1; null `n=0`: 0, exit 0 |
| Both | [ingest.lyr](ingest.lyr) | 201-byte caller + 11-byte release on `05 "Lyren"` (`abi/transfers`, double-close); also bad count `06` | Exp 0/22: exit 0/3; `06`: 22, caller-only release, exit 0 |
| Both | [again.lyr](again.lyr) | 141-byte caller + 28-byte re-entrant callback (`n=4` recursing back into export 4 times) | Exp 10: exit 0; 11: exit 3 |
| Both | [relay.lyr](relay.lyr) | `each` caller + 10-byte `ly_apply` forwarding callback from C to C (+1) | Exp 42: exit 0; 43: exit 3 |
| Both | [forward.lyr](forward.lyr) | `ingest` caller + 25-byte `ly_store` (releases, returns 0) or 6-byte refusing `ly_store` (returns 22) | Exp 0/22: exit 0/3; refuse: caller-only release, exit 0 |
| Both | [lend.lyr](lend.lyr) | `outer` caller (20) + `ly_apply` + 57-byte `callback_code` stub passing Lyren `callback` (`3x+1`, +1) | Exp 62: exit 0; 63: exit 3 |
| Both | [settle.lyr](settle.lyr) | `ingest` caller + accepting/refusing `ly_store`; on refusal releases via 2nd adapter `inner_release` | Exp 0/22: exit 0/3; refuse: 1 release, exit 0 |
| Exp | [greet.lyr](greet.lyr) | 104-byte `u32(const char*)` (UTF-8, 8 B): `"Lyren\0\xff\xff"`, `"Lyren!!!"`, `0xff` at 2, null, nullable `"Lyren"`/null | 5/6: exit 0/3; unterminated: 200; bad UTF-8: 102; null: exit 1; nullable: 5 / 0 |
| Imp | [greet_call.lyr](greet_call.lyr), [greet_bare.lyr](greet_bare.lyr), [greet_none.lyr](greet_none.lyr) | 16-byte counter (+inc) on lowered 8 B/16 B + past-8 B trap; bare literal trap; 27-byte nullable (null->99) | Inc 0/1: `05 07`/`06 08` + exit 1; bare: exit 1; nullable: `05 63`/`06 63` |
| Both | [spell.lyr](spell.lyr) | 119-byte caller + 15-byte callback (`ctx=10`) scanning lowered `"Lyren"` while preserving `rdi` (+1) | Exp 16: exit 0; 17: exit 3 |
| Imp | [label_call.lyr](label_call.lyr) | 16-byte `const char*(void)` (8 B copy stops before code byte `0x81`), param 0/1; 3-byte null; nullable variants | Param 0/1: `05`/`c8`; null: exit 1; nullable: `05` / `00` |
| Both | [hook.lyr](hook.lyr) | 118-byte caller + 5-byte callback (`abi/callbacks`, `n=3`): event 0 runs, revoke blocks events 1–2 | Exp 1: exit 0; 3: exit 3 |

Hardware invariants verified across these runs:
- Register/stack layout and alignment: `change` (`abi_reg`), `seven`/`measure`/`tally`
  (stack arg, `rdi`/`rax` sret, stack record), `outer` (16-byte stack alignment across
  export -> B0 -> import), `keep` (`abi_archive`: export adapter initializes the arena
  cursor with no Lyren startup), `add64` (two-word `u64`), `note`/`ready`/`bell` (dummy
  S0 `()` word never crosses).
- Memory, callbacks, transfers, and strings: `digest`/`digest_late` (arena copy, null
  len 0/1, `r9`/stack split), `each`/`again`/`relay`/`lend`/`hook` (ctx-first invocation,
  re-entrant operand/return stacks preserved, callback forwarding, Lyren-to-C code
  pointer, post-revocation block), `ingest`/`forward`/`settle` (exact single release on
  both paths, two adapters in one subject), `greet`/`spell`/`label` (copy/scan bounded by
  declared 8 bytes and value length, `rdi` restored after scan).
- Every step shares one 64 KiB scratch buffer. Because C0 never frees its 983,040-byte
  arena (OOM also exits 1 silently), each run copies only the binder's 28 header bytes.

## Run the probes by hand

On Apple silicon, build `c0` from `compiler.b0` as in
[Darwin ARM64 object generation](../../../lyren/compiler/backends/native/darwin_arm64.md),
then run from the repository root:

```bash
n=lyren/compiler/backends/native t=tests/compiler/abi
bash .x/join.sh $n/abi.lyr $n/abi/records.lyr $n/abi/calls.lyr \
  -- $t/probes.lyr $t/calls.lyr $t/words.lyr > "$work/abi.lyr"
"$work/c0" < "$work/abi.lyr" > "$work/abi.b0"
"$tools/lower" < "$work/abi.b0" > "$work/abi.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/abi" "$work/abi.o"
"$work/abi" < lyren/.x/tests/abi.jsonl | cmp - $t/rows.txt
```

Join other programs from the first table in the same order (Wasm modules live under
`lyren/compiler/backends/wasm`). Feed `objects` `abi.jsonl` + NUL +
`lyren/bootstrap/b0/native/linux0.static`; feed `capabilities` and `views` `abi.jsonl` +
NUL + 4-byte little-endian length and bytes for each of `wasi1` and `wasm1` (built per
[the Wasm backend](../../../lyren/compiler/backends/wasm/) on `LB0\x01` + five zero bytes).

Linked executables run only on Linux x86-64, but their bytes can be built and compared
anywhere. Build the test binder (C0 core + `$t/export_entry.lyr`), peers
(`$t/callers.lyr` + `$t/peers.lyr`), test linker (`abi`, `abi/calls`, `abi/x64`,
`abi/x64/exports`, `abi/x64/pack`, `abi/x64/imports` + `$t/adapter.lyr`), and Linux
lowerer (`linux_x64.lyr` + `lower_entry.lyr`). With mode, subject, and parameter bytes as
in `$t/replay.lyr`:

```bash
"$work/binder" < $t/grow.lyr > "$work/grow.bound"
tail -c +29 "$work/grow.bound" | "$work/lower-linux" > "$work/grow.elf"
printf 'eg\326' > "$work/lead"
"$work/peers" < "$work/lead" > "$work/peers.out"
head -c 28 "$work/grow.bound" | cat "$work/lead" - "$work/peers.out" \
  "$work/grow.elf" | "$work/linker" > "$work/grow-exported"
od -A d -t x1 -j "$(( $(wc -c < "$work/grow.elf") + 129 ))" "$work/grow-exported"
```

The `od` line dumps the export adapter after the 129-byte caller (`cmp` checks
byte-stability). Join `abi` + `abi/callbacks`, `abi/transfers`, or `abi/strings` before
`$t/{hook,ingest,forward,settle,greet,greet_call,spell,label_call}.lyr`. For `lend`, the
linker appends `callback`'s export adapter and the 57-byte stub; for `settle`, it appends
the release-invocation adapter after `inner`'s.

## Pending rows

- `abi_archive`: needs a library accepted by a foreign linker. The Linux lowerer emits
  static executables only (no relocatable object or archive); this suite appends adapters
  to an image still carrying startup (`keep` covers what can be tested this way).
- `abi_lto`: needs a transform that could break the rule. Functions do not record
  required CPU features, so [B0](../../../lyren/compiler/inspect/README.md#inlining) and
  [Coda](../../../coda/graph/README.md#passes-on-calls) inliners have no feature guard
  to preserve, and no pass runs across linked units.
