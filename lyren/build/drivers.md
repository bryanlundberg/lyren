# Drivers of one's own

[Driver](README.md) · [Build library](../std/build/README.md)

A profile with the backend `custom` has a target that lyr does not know: a board, another
processor or a file format. lyr compiles the program as far as a format that is written
down, and a program of the project makes the product of it.

```lyren
let env.std.build.(custom, full, member, profile, wasi_module, workspace)

let board := custom (
  driver := ["tools/to_hex", "--board", "uno"],
  reads  := wasi_module,
  suffix := ".hex",
  starts := ":",
)

let {pub} root := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [profile (name := "uno", backend := board)],
  dialect  := full,
)
```

`lyr build //app:main --profile uno` writes `.work/uno/app/main.hex`.

| Field | Meaning |
| --- | --- |
| `driver` | A program and its arguments. It runs like a [`run` task](README.md#local-toolchains): in the root of the workspace, with the pinned tools on its `PATH` and without a shell |
| `reads` | What it gets on stdin: `b0_image`, the default, or `wasi_module` |
| `suffix` | What the name of the product ends with. Without one the product is a program and can be started |
| `starts` | The bytes with which the product has to start, 1 to 64 of them, such as `"\x7fELF"` |

## What a driver reads

| `reads` | Format | Dialect |
| --- | --- | --- |
| `b0_image` | A [B0 image](../bootstrap/b0/) with the calls that its S0 program uses | `s0` |
| `wasi_module` | A WebAssembly core module for [WASI Preview 1](wasm.md#webassembly-profiles), which exports `_start` | both |

These two do not change with the machine that builds. lyr promises no other form between
its steps, so a driver cannot ask for one.

## What a driver writes

The whole product goes to stdout, and what it has to say to stderr. lyr publishes the
product only if the driver ends with the status 0 and the product begins with `starts`. So
a tool that prints a message or nothing does not replace a good product. lyr does not know
the format and checks nothing else about it.

A driver runs in every build, since lyr cannot see what it reads besides its input. Binaries
have such a profile. A library or a suite is refused, and so are `lyr run` with the profile
and `optimize := true`.

For an x86-64 program of Linux use `x64_linux (linker := [...])`. Its
[check](README.md#a-linker-of-a-profile) reads the whole header of the program.

The [checks](tests/driver_checks.lyr) build a program of each dialect with drivers that
copy, change and lose it.
