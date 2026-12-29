# Repository lint rules

See the [workspace protocol](../../lyren/lint/README.md) for the input and
output of the three rules. Use the packed driver from the repository root.

## Replay long Markdown batches

The [width rule](code_width.lyr) must finish a batch in one process.
Allocating a variant for each space or each letter of a fence tag can
exhaust the arena even when no file has a finding. Run this in Bash to
check both paths. Each invocation must exit successfully and write exactly
one zero byte per file.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v spaces '%79s\n' {1..125}
printf -v tags '~~~lyren\n~~~\n%.0s' {1..750}
printf -v limit '%65535s' ''
for text in "$spaces" "$tags" "$limit"; do
  for i in {1..100}; do
    printf 'notes.md\0%s\0' "$text"
  done | "$lyr" exec .x/lint/code_width.lyr | cmp - <(printf '\0%.0s' {1..100})
done
```

For individual transitions run
`"$lyr" exec --dialect full .x/lint/core/check_width.lyr`.
The [order rule](order.lyr) has a corresponding
[reader test](core/check_tokens.lyr).
