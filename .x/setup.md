# Set up a machine

Run setup and builds only in a checkout that you trust or in an isolated environment.
Even the [frozen mode](../lyren/build/packages.md) does not put tasks in a sandbox.
Every command runs from the root of the repository.

`./x boot` builds `lyr` and its tools from the [native
seeds](../lyren/bootstrap/b0/native/README.md) of the repository and writes the path of
the new `lyr` to `.work/boot-path`. `./x` uses it from then on. Run `./x boot` again
after a pull, or set `LYREN` to the absolute path of another driver.

## With Nix

### Use the compiler

Enable `nix-command` and `flakes`. The [root flake](../flake.nix) builds the compiler
and its standard library on Apple silicon and Linux x86-64. On a Mac, native builds
need the Command Line Tools of Xcode. From any directory:

```sh
lyren=tarball+https://github.com/ubugeeei-prod/lyren/archive/refs/heads/main.tar.gz
nix run "$lyren" -- --help
nix shell "$lyren" -c lyr new hello
cd hello
nix shell "$lyren" -c lyr check
nix shell "$lyren" -c lyr build
nix shell "$lyren" -c lyr run
nix shell "$lyren" -c lyr test
```

The repository uses SHA-256 Git objects. Nix versions that expect a SHA-1 revision
for `github:` inputs can still fetch the source archive. Another project can pin
that archive and the compiler's dependencies with its own `flake.lock`:

```nix
{
  inputs.lyren.url = "tarball+https://github.com/ubugeeei-prod/lyren/archive/refs/heads/main.tar.gz";

  outputs = { lyren, ... }: {
    packages.aarch64-darwin.default = lyren.packages.aarch64-darwin.lyren;
  };
}
```

Use `x86_64-linux` in both places on Linux. Run `nix run . -- --help` in that
project. Commit its lock file and run `nix flake update lyren` to change the pin.
Both `packages.<system>.default` and `packages.<system>.lyren` install `bin/lyr`.
Keep it with its private tools and standard library under `libexec/lyren`.

To build with the nixpkgs of the other project instead, call the root
[package.nix](../package.nix) from its outputs. It needs no further arguments and
brings its own [linker for the Mac](nix/mold.nix):

```nix
pkgs.callPackage "${lyren}/package.nix" { }
```

### Work on Lyren

`./x dev` opens the development shell on Apple silicon or Linux x86-64. On a Mac,
install the Command Line Tools of Xcode first. Run `./x boot` in the shell, or
`./x dev -c ./x boot` from the repository root. A successful boot prints the path to
`lyr`. The shell includes Node 24 for `./x tui` and `gh` for `./x progress --github`.

The [flake](../flake.nix) and its [lock file](../flake.lock) live at the root.
If `nix develop` reports an unknown Git object format, use `./x dev`. It reads
the same locked nixpkgs through [shell.nix](../shell.nix) without asking Nix to
open the Git repository or copy local build outputs into the store.

With direnv hooked into your shell, review [`.envrc`](../.envrc),
[`shell.nix`](../shell.nix), [the tool list](nix/dev-shell.nix), [the
linker](nix/mold.nix) and the root lock before running `direnv allow .` in a
trusted checkout. Both standard direnv and nix-direnv load the pinned shell directly.
Run `direnv deny .` to opt out.

To test a committed revision locally, export its tracked files to a clean directory.
This is also useful when Nix cannot open the checkout.

```sh
src=$(mktemp -d)
git archive HEAD | tar -xf - -C "$src"
nix flake check --no-update-lock-file "path:$src"
nix run "path:$src" -- --help
```

The [package check](../package.nix) checks an S0 unit outside the source tree.
It runs the packet example through the installed interpreter and native compiler
and checks both outputs.
The [Nix workflow](../.github/workflows/nix.yml) also builds a new project on Linux.

Run `nix fmt` or `./x dev -c treefmt` to format Nix files. Add `--ci` to the latter
to check formatting. The [autofix.ci workflow](../.github/workflows/autofix.yml)
runs the same formatter and `lyr fmt --write` on pull requests. Applying fixes to
them requires the [autofix.ci GitHub App](https://autofix.ci/).

## On Apple silicon

Install the Command Line Tools of Xcode for the SDK, Clang and the linker:

```sh
xcode-select --install
./x boot
```

`./x` links with [mold](https://github.com/rui314/mold) if `ld64.mold` is on the path,
as in the shell of Nix. Its linker for the Mac is a beta. `LYREN_LD=` selects Apple's
linker and `LYREN_LD=/path/to/linker` another one. The [Mac
guide](../lyren/build/native_darwin.md#workspace-integration) has every step of the
boot.

## On Linux

An x86-64 system needs Bash, procfs, Git and GNU coreutils, findutils, grep, sed and awk.
The [Linux guide](checks.md) shows how to compare the compiler with its seed and how to
run the [corpus](../tests/README.md).

Only `/bin/sh` and `/usr/bin/env` have fixed places, as on NixOS. The boot and the tests
find every other program on `PATH`. An installed `lyr`
[looks into the directories of the system first](../lyren/build/native/README.md#programs-of-the-system),
so a project that extends `PATH` cannot replace one of its programs. The
[Nix workflow](../.github/workflows/nix.yml) boots and checks the repository in an image
that has no other program in `/bin` and `/usr/bin`.

## On Windows

1. Run `wsl --install` as administrator and restart.
2. Open Ubuntu once and choose a user. This
   [WSL](https://learn.microsoft.com/windows/wsl/install) distribution has all that a
   boot needs.
3. Run `./x.ps1 boot` in PowerShell. `./x.ps1` takes the same commands as `./x` and runs
   them in the default distribution, which has to use WSL 2.

If PowerShell refuses scripts, allow those of your own computer with
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. A checkout in the home
directory of Ubuntu is much faster: start `./x` there, and a check takes 3 seconds
instead of about a minute on a Windows drive. [CI](../.github/workflows/windows.yml)
runs `./x.ps1`.

## Tasks

`./x` lists the tasks of [.config.lyr](../.config.lyr).

| Command | What it does |
| --- | --- |
| `./x check` | Lint and tests, as many at a time as there are processors, printed in the order of the plan |
| `./x check --jobs 1` | The same, one after the other |
| `./x check --explain` | Show what depends on what |
| `./x build` | Every binary in the dev profile, without those that are up to date |
| `./x build --dry-run` | Show the labels |
| `./x build //editor:server` | One of them |
| `./x stage` | The bootstrap compiler alone |

`.work/x.log` has the full output of the last run. Look there first if a boot fails.

## The strings

On a terminal each step is a string of a lyre. A thin string waits, a vibrating one
runs, a solid one is done and a broken one has failed. Each finished tool or test
plucks the strings, so a string that hangs falls quiet.

On Apple silicon the first boot compiles a small painter as soon as the new tools can,
and the strings fly into a lyre that stands in space. It sways while the work runs,
turns around once after a success, and loses its color after a failure. A larger window
gets a larger lyre, and a terminal that sets `COLORTERM=truecolor` the full colors.

With Bash 5 you can play it during the boot: the mouse strums the strings, and the
number keys pluck them. A click or the wheel leaves the mouse to the terminal until the
next number. Text that you type goes to the next prompt.

`LYREN_MOTION=reduced` keeps the strings plain and still. The launcher prints plain
lines in CI, with `NO_COLOR=1` or `TERM=dumb`, and if its output goes to a file.
