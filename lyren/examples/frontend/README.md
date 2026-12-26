# Soundline

Plan a weekday crossing between four fictional ferry piers. Open the generated
`index.html` directly. Choose the two piers, an earliest departure and whether
to require a direct boat. **Swap piers** keeps the time and service settings.
Choosing the opposite pier swaps them too. Use Back to undo a change, bookmark
a trip, or print the current board.

## How it works

* [State](state.lyr) maps a selection and an action to the next selection.
  The fragment `#f14080` means pier 1 to pier 4, from 08:00, all routes.
  The last digit becomes 1 for direct service.
* [The timetable](timetable.lyr) turns local HHMM values into minutes on one
  day. [Search](search.lyr) tries direct boats and pairs with a common pier
  and a wait of 10 through 60 minutes. It orders journeys by arrival, then
  by shortest elapsed time. A later departure can appear first.
* [Controls](controls.lyr) render actions as links. [The board](board.lyr)
  shows both legs and the wait. When nothing matches it checks alternatives
  before offering a link. [The page](main.lyr) uses the
  [web server writers](../../std/web/server.lyr) and the
  [template filter](../../compiler/macros/web.md) to escape pier names.
* [The stylesheet](theme.lyr) shows the targeted article. The last one is
  home and remains visible when no fragment matches. Each target is focusable
  and named. On narrow screens a summary precedes the controls.

Lyren computes the 4 x 3 x 3 x 2 boards at build time. The browser stores the
selection in the URL and applies CSS `:target`. There is no JavaScript, client
adapter, server process or network request. This trades page size for offline
navigation. Keep the data small, the pier codes between 1 and 9 and all
crossings within one day. Rebuild after editing the timetable.

## Assemble and run

Use the repository's native [site tools](../../../site/BOOT.md) and the S0
wide compiler. The commands below use a private Darwin tool layout. Start in
the repository root with these executables already installed under
`.work/ferry/` in this checkout.

```text
darwin
link
host/join
host/web
host/c0_wide
host/filter
```

The Darwin filter used here looks up `../darwin` and `../link` from its
working directory. It writes intermediate files there. Use a new directory
for each build and run one filter at a time. Run the commands individually,
stopping at any nonzero exit.

```text
host="$PWD/.work/ferry/host"
out=.work/ferry/run
src=lyren/examples/frontend
mkdir -m 700 "$out"
"$host/join" "$host" --raw -- "$src/main.lyr" > "$out/main.join"
"$host/join" "$host" --raw -- "$src/spec.lyr" > "$out/spec.unit"
cd "$out"
../host/web < main.join > main.unit
../host/c0_wide < main.unit > main.b0
../host/filter ../host < main.b0 > main
chmod 700 main
./main > index.html
../host/c0_wide < spec.unit > spec.b0
../host/filter ../host < spec.b0 > spec
chmod 700 spec
./spec < index.html
```

The resolver reads the root workspace configuration. The `--` after `--raw`
opens the entry point. Before that entry point the resolver closes each
dependency with its own `let env.module := env.name` declaration.

| Entry | Closed modules in order, relative to `lyren/` |
| --- | --- |
| Page | `std/web/server.lyr`, then the local modules below |
| Tests | `std/web/server.lyr`, `std/io/input.lyr`, `std/doc/markup.lyr`, then 1–3 |

1. `examples/frontend/state.lyr`
2. `examples/frontend/timetable.lyr`
3. `examples/frontend/search.lyr`
4. `examples/frontend/controls.lyr`
5. `examples/frontend/board.lyr`
6. `examples/frontend/theme.lyr`

The page ends with `main.lyr`. Expand its templates and styles with `web`
after joining. The test unit ends with `spec.lyr` and goes straight to C0.
If compilation fails, inspect the redirected output for a diagnostic before
using any later stage.

## Check the result

[The suite](spec.lyr) expects the whole rendered page on stdin, up to 128 KiB.
It checks state changes, sorting, time boundaries, an empty search and the
[markup rules](../../std/doc/markup.md), including local fragment targets.
It also checks selected labels, links and escaping. Expect exit 0 and
`Soundline checks passed.` A failed assertion prints a diagnostic and traps.

Try these interactions in a browser with the file open.

1. Old Port to Beacon offers 08:00 to 08:50 via Reed & Bell. Landing at
   08:20 leaves only nine minutes for the 08:29 boat, so reboard at 08:30.
2. Choose **Direct only**. The first boat now leaves at 08:15 and arrives
   at 09:15. Choose **16:00** and only the 16:00 to 17:00 boat remains.
3. Choose Reed & Bell as the origin and East Bank as the destination.
   The empty board offers **All routes from 08:00**. Follow it and check the
   first arrival at 09:40 via Beacon. Back should restore the empty board.
4. Activate **Reset** with the keyboard. Check the default route and try
   reloading a bookmarked selection. Print preview should omit the filters.

### Check narrow screens

A headless window can lay out a wider page than its screenshot shows.
Save the following as `frames.html` beside the generated page and open it
locally in a window at least 1160 pixels wide. For `large.html`, copy
`index.html` and insert `:root { font-size: 200% }` just before `</style>`.

```html
<!doctype html>
<style>iframe { border: 0; vertical-align: top }</style>
<iframe width="390" height="844" src="index.html"></iframe>
<iframe width="320" height="2540" src="large.html#f14081"></iframe>
<iframe width="390" height="2540" src="large.html"></iframe>
```

At normal size, all three hours fit on one line and **Reset** stays visible.
With larger text at 320 pixels, the hours can wrap onto another line. Both
edges of the filters and the entire 08:15 to 09:15 preview should fit.
At 390 pixels, the 50 minute duration must end above the change at Reed & Bell,
even when it wraps below the times. The native suite checks the emitted markup
and CSS. Use the frames to check the actual layout.
