# Share B0 builds between workspaces

The [workspace driver](README.md#native-workspace-driver) can reuse the B0
programs and suites of another checkout. This experimental cache is off by
default. Give it an absolute directory on a shared mount or the origin of
an [HTTP store](#http-store). Only the latter makes network requests.

**Trust every writer as you trust the compiler.** A test can execute the
restored code. A checksum detects damage but cannot establish who published
it. Build only stable, trusted sources. Allow only trusted CI jobs to write.
Enforce read-only access for consumers on the mount or at the server.

## Try two checkouts

Use the same packed toolchain for both. Start with separate workspaces with
no local products. From the producer run

```sh
lyr --write-shared-cache /mnt/lyren-cache build //bootstrap:compiler
```

From the consumer run

```sh
lyr --shared-cache /mnt/lyren-cache build //bootstrap:compiler
cmp .work/dev/bootstrap/compiler.b0 lyren/bootstrap/c0/core/compiler.b0
lyr build //bootstrap:compiler
```

Expect `Built` on an empty store, `Restored` on the consumer and `Reused`
on its next build. Under `--ai` a restore has `"build":"hit"` and
`"through":"shared"`. The shared flag follows any `--ai`, `--linked` and
`--cache SIZE` flags and precedes `build`, `test` or `run`. Only newly
compiled images populate the store. A local hit never writes there.

## HTTP store

Use the same flags with an HTTPS origin. For example, in separate clean
workspaces using the same toolchain, run the first line in trusted CI and
the second on a developer machine.

```sh
lyr --write-shared-cache https://cache.example build //bootstrap:compiler
lyr --shared-cache https://cache.example build //bootstrap:compiler
```

The [client](http_cache.lyr) accepts `https://HOST[:PORT]` or, for
[local tests](tests/README.md#replay-an-http-cache-on-macos),
`http://127.0.0.1:PORT`. A trailing slash is optional. Use a DNS name or
IPv4 address. No path prefix, URL credentials, query or fragment is accepted.
The prototype has no credential or signature support. Use a private service
with access controls outside the driver. Do not expose anonymous writes.

The service needs GET and PUT on two kinds of objects. Use lowercase
SHA-256 hex throughout. This is a Lyren protocol.

| Path | Bytes |
| --- | --- |
| `/lyren-b0-v1/ac/A` | 64 bytes of action digest A followed by 64 bytes of blob digest B, no newline |
| `/lyren-b0-v1/cas/B` | Raw B0 image with digest B, 1 byte to 16 MiB |

On a local miss, [the helper](native/tools/http.lyr) hashes the inputs
locally to get A, fetches its index row, checks A and the spelling of B,
then fetches the blob and checks its digest before installation. Multiple
actions can name the same blob. The server should return 200 for a GET,
404 for a missing object and 200, 201 or 204 after a complete PUT. Support
repeated PUTs of identical content. A writer uploads the blob first.
An unsuccessful blob PUT leaves the index untouched.

The adapter uses `/usr/bin/curl` with a one-second connect timeout and a
three-second total timeout **per request**. It follows no redirects.
Missing tools, transfer failures and invalid entries fall back to a local
build. Failed transfers other than a 404 suppress publication for that
lookup. The driver sends only digests and images. The service can see
request timing and retain images, including literals from the program.
Omit the flag to stop contacting it. A local hit does no HTTP work.

## Action key and directory format

[shared_cache.lyr](shared_cache.lyr) handles S0 targets with backend B or T.
It checks the local product first. On a miss the action digest A is the
lowercase SHA-256 of `lyren-b0-v1`, a NUL byte, the target label and the
[product inputs](body_keys.lyr). Each field starting with the label has a
little-endian u32 byte length. The inputs include the plan, framed source
bytes and tool identities. Mixed targets include the joined sources of
full-dialect modules and their [translation tools](written.lyr).

For a directory, use an existing absolute path with trusted parents,
atomic rename on the same filesystem and access to mode 0600 files.
One file named A holds the 64 lowercase hex digits of SHA-256 over the filename
bytes followed by the B0 image, then the image itself (up to 16 MiB).
The local `.key`, source files and logs stay local. Program literals and
other data in the image can still be private. Publication uses a private
temporary sibling and a rename after a complete write and close. Readers
verify the bytes they will install before taking the usual local output lock.
An unreadable, oversized or damaged entry is a miss. Writers can replace
damaged entries. A failed cache write leaves the local build usable.

Omit the flags to stop using the store. Its operator controls retention,
including cleanup of abandoned temporary files. The local `--cache` budget
does not cover it. There is no durability guarantee or timeout on a stalled
mount. The [bootstrap hash adapter](native/tools/README.md#process-contract)
starts a process per hash, so small builds can cost more than recompiling.
Native executables, standalone files, library products, configuration rows
and test results stay outside this cache. See the [regression cases](tests/budget.lyr)
and the [longer-term artifact contract](../.x/spec/34-artifacts.md).

## Whole workspace replay on a shared directory

On 28 December 2026, on an Apple M5 running macOS 26.6.2 with this driver
on `7c6dfca98`, one `lyr --write-shared-cache DIR build --jobs 4` took
1.484 s and left 95 files totaling 16,007,580 bytes. With a second copy of
the checkout on the same disk, time `lyr build --jobs 4` and
`lyr --shared-cache DIR build --jobs 4` in alternating order, starting
each with no `.work`. Repeat the latter immediately with its local products.
Keep the driver, shared directory and OS caches in place. Compare SHA-256
for every `.work/dev/**/*.b0` against the producer after each command.

| Seven runs each, all 95 images identical | Median wall time | Range |
| --- | ---: | ---: |
| Built | 1.105 s | 1.070–1.499 s |
| Restored | 0.792 s | 0.759–0.951 s |
| Reused | 0.153 s | 0.145–0.208 s |

These times exclude toolchain boot and network transfer.

## Whole workspace replay over HTTP

On the same machine on 28 December 2026, with the HTTP prototype on
`5ba725290`, the [loopback fixture](tests/cache_httpd.conf) used macOS
httpd 2.4.67 in single-process mode and curl 8.7.1. Repeat the procedure
above with the loopback URL. The first publication took 2.259 s. Each
restore made 190 GETs and each warm build made none. Rotate the order of
cold builds and restores, immediately repeating each restore locally.
The measured run also included a second client with separate helper
invocations for each hash and GET. Its median restore took 1.537 s.

| Seven runs each, all 95 images identical | Median wall time | Range |
| --- | ---: | ---: |
| Built | 1.437 s | 1.220–2.018 s |
| Restored | 1.407 s | 1.248–1.538 s |
| Reused | 0.211 s | 0.162–0.268 s |

The ranges overlap. This measures reuse on one host. It does not establish
a speedup over compilation or predict the cost of a remote TLS connection.
