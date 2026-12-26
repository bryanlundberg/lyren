# Harbor, a local browser in S0

Feed a small book and a sequence of input events to stdin. The browser
writes the last viewport as a binary PPM image. Use `trace` to inspect
the same session as text. No server, network access, font files or window
system are needed.

Start with [Harbor](fixtures/harbor.in). The white heading, teal and amber
panels, text and underlines are painted by the example. Follow the first
link to the ferry, shrink the window, then tab to the market. Go back and
forward to check that the ferry keeps its scroll position.

This extends the [guide browser](../../../site/guide/examples/ex-browser.lyr).
Its [original input](../../../site/guide/examples/ex-browser.in) also runs.
Page letters, numbered links, back, forward and the two widths carry over.
Colors, wrapping and hit areas now come from the same document layout.

## Assemble and run

These are ASCII S0 source modules. Concatenate them in the following order
as a single unit. Use **one** entry point in slot 2.

1. `model.lyr` sets the 8 MiB arena and defines records and field offsets.
2. `main.lyr` runs a session. Substitute `tests.lyr` for the test executable.
3. `session.lyr` reads events and writes the transcript or frame.
4. `navigation.lyr` owns the window, history, focus and hit testing.
5. `layout.lyr` builds the display list and link index.
6. `paint.lyr` clips fills and renders glyphs using glyph masks.
7. `font.lyr` stores the five columns of each ASCII mask.
8. `document.lyr` reads the book, pairs tags and decodes text.
9. `cascade.lyr` parses declarations and computes styles.
10. `bytes.lyr` supplies bounded slice, number and byte I/O helpers.

Use the [Mac workspace tools](../../build/native_darwin.md#build-a-mac-program)
on PATH. Start at the repository root and stop on any build error.

```text
src="$PWD/lyren/examples/browser"
sdk=$(xcrun --sdk macosx --show-sdk-path)
work=$(mktemp -d)
cd "$work"
cat "$src"/{model,main,session,navigation,layout,paint}.lyr \
    "$src"/{font,document,cascade,bytes}.lyr > unit
c0_wide <unit >p.b0
darwin_arm64 <p.b0 >p.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o p p.o
./p < "$src/fixtures/harbor.in" > harbor.ppm
```

The rest of the commands run in that same scratch directory. Expect
`P6`, a newline, `200 120`, a newline, `255`, a newline and 72,000 RGB
bytes, left to right and top to bottom. The complete file is 72,015
bytes. The first line of `tour.in` is intentionally empty.

```bash
cat "$src"/fixtures/{harbor,tour}.in | ./p
(cat "$src/fixtures/harbor.in" && printf '\nclick 11 95\n') | ./p > ferry.ppm
(cat "$src/fixtures/harbor.in" && printf '\ntab\n') | ./p > focus.ppm
./p < "$src"/../../../site/guide/examples/ex-browser.in > market.ppm
```

## Book and events

A new record starts with one uppercase letter A through Z in column one.
The rest of that line is the page. A line beginning with a space continues
the same page, including the space. Use printable ASCII, LF or CRLF. Each
letter may appear once. Supply page A. End the book with EOF to render A,
or with an empty line followed by one command per line.

```text
A<h1>Start</h1><a href="B">Read</a>
B<p>Welcome &amp; enjoy.</p>

trace
tab
enter
b
f
q
```

| Input | Effect |
| --- | --- |
| `trace` as first command | Emit initial state and one line per event |
| `1` to `9` | Follow that link in document order, starting at one |
| `tab`, `enter` | Cycle through links and reveal focus, then activate it |
| `click X Y` | Activate a link at zero-based viewport pixel coordinates |
| `down`, `up` | Scroll 30 pixels, clamped to the document |
| `w` | Switch 200 pixels to 128, or any other width to 200 |
| `resize W H` | Reflow at 64 to 320 pixels wide and 40 to 240 high |
| `b`, `f` | Go back or forward, restoring the saved vertical offset |
| `q`, empty command or EOF | Finish the session |

Numbers have one to five decimal digits. In the trace, `y=30/212` means
30 pixels scrolled in a 212-pixel document. `focus=0/2` means neither of
two links has focus. `history=1/2` means the first of two visits. A new
visit resets focus and scroll and discards forward entries. A missing
destination, full history, miss, unknown event or invalid size leaves
state unchanged. Trace reports the reason. See [the tour](fixtures/tour.txt).

## Rendering contract

- Use paired, case-sensitive tags with names made of lowercase letters,
  digits and hyphens. Only `<br>` is void. Quote attributes with single or
  double quotes. Recognized attributes are `id`, `class`, `style` and `href`.
  Later duplicates replace earlier values. Unknown elements start inline.
  A link needs an `a` element with a single uppercase destination letter.
  Nested anchors are rejected. Text decodes `&amp;`, `&lt;`, `&gt;` and
  `&quot;` once. Other references stay literal.
- The parser stores preorder nodes with parent and subtree end addresses.
  Each page collects its own `<style>` text before styling any element.
  Use one simple selector per rule. For each property the priorities rise
  from defaults through `*`, tag, `.class`, `#id` and inline style. A later
  equal priority wins. Invalid values and unknown properties are skipped.
  An unclosed final rule is ignored. There are no selector lists,
  combinators, comments, scripts, external resources or HTML error recovery.
- `color`, `background` and `background-color` take `#RRGGBB`.
  Color and `font-size` (8px, 16px or 24px) inherit. Headings start at 16px.
  Links start blue. Inline backgrounds cover glyph cells. Blocks paint
  behind their descendants. `display` takes `block`, `inline` or `none`.
  Hidden subtrees and styles contribute no boxes or link numbers.
- `div`, `p` and `h1` start as full-width blocks. Use one length for
  `margin` or `padding` (0 or 0px through 24px on all sides). Margins add.
  Insets shrink to leave at least 18 pixels inside. The outer gutter is
  four pixels. Paragraphs start with 3px margins and headings with 4px.
- Text uses 6 by 10 pixel cells at 8px, doubled or tripled at larger sizes.
  Rows align at the top. Spaces collapse across inline boundaries. A word
  wraps as a unit, then splits by glyph if necessary. A break ends a row
  with at least the current font's line height. Each block reserves its
  background before laying out its children and patches its height afterward.
- The painter and pointer both use the display list in document pixels.
  A hit includes the left and top of a link cell and excludes the right
  and bottom. Spaces between words of the same link count. Tab follows
  the first non-space cell of each link and wraps to the first link.

## Conformance checks

Build the alternate entry point and compare **stdout**. S0 drops the
return value from main, so exit status alone cannot assert these checks.

```bash
cat "$src"/{model,tests,session,navigation,layout,paint}.lyr \
    "$src"/{font,document,cascade,bytes}.lyr > suite
c0_wide <suite >tests.b0
darwin_arm64 <tests.b0 >tests.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o tests tests.o
./tests < "$src/fixtures/check.in" > checks.txt
cmp "$src/fixtures/check.txt" checks.txt
./p < "$src/fixtures/broken.in" > broken.txt
cmp "$src/fixtures/broken.txt" broken.txt
cat "$src"/fixtures/{harbor,tour}.in | ./p > tour.actual
cmp "$src/fixtures/tour.txt" tour.actual
./p < "$src/fixtures/harbor.in" > again.ppm
cmp harbor.ppm again.ppm
```

Expect `92 checks, 0 failures` in `checks.txt`. The tests cover this
example's subset. For instance, in [check.in](fixtures/check.in) page A's
first glyph starts at (9,9) from gutter 4, margin 2 and padding 3. The next
three cells belong to the link, so (32,18) hits and (33,18) misses. Tests
sample the actual RGB buffer as well as the layout and navigation state.

## Limits and errors

A book holds 32,768 source bytes excluding record letters and line endings,
2,048 nodes including text, and 32 levels of elements. Each page uses the
first 128 complete CSS rules. History holds 32 visits. Input accepts up to
128 event lines including trace, excluding the terminator, with 80 bytes
per line. These bounds keep storage local to one S0 invocation.

A malformed or oversized book prints `Invalid book.` even when the bad
page is unvisited. Missing A prints `Missing page A.`. A nonprintable or
overlong event prints `Invalid event line.`. Excess events print
`Too many events.`. These diagnostics replace the image. Inspect the
header before treating redirected output as a PPM.
