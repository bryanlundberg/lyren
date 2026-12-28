# Strings

One five-point constellation identifies the project at three scales. Keep
the short diagonal that joins Vega to the quadrilateral and the open sky
around the mark. Use [the vector](public/assets/mark.svg) for navigation
and the same mark on [social previews](README.md#social-previews).
Keep the previous [JPEG](public/assets/strings.jpg) and its versioned copy
under `/content/` available for cached cards. Both JPEGs and the PNGs in
`/og/` allow cross-origin embedding in [the headers](public/_headers).
Keep other assets same-origin, except the avatars on the
[page of the contributors](README.md#add-a-contributor).

## Drawing the cover

Three branches of the complex curve z₁⁵ + z₂⁵ = 1 sweep around a fixed mark.
The pair of coordinates comes from complex sine and cosine raised to 2/5.
The branch indices are (0, 0), (0, 1), and (4, 0). In
[strings.js](public/strings.js) the camera rotates in four dimensions.
A perspective projection unfolds into the same view as the printed cover.
The geometry takes inspiration from string theory. The motion is artistic.

On WebGL 2 the [shader stages](../lyren/std/shader/field.lyr) share the same
projection as [the 2D path](public/strings.js). Both consume the same cached
four-dimensional points. Keep the assembly diagram caption readable as HTML
when [HTML in Canvas](https://github.com/WICG/html-in-canvas) is unavailable.

The five tracks in [motion.lyr](core/motion.lyr) govern the aperture,
camera, constellation, launch and plate separation. The intro lasts 3.2
seconds once per session. The default orbit takes 24 seconds. Escape skips the
intro. It moves the sky alone: the title, the text and the links stand from
the first paint on, and no script hides them or takes their clicks. Honor
reduced motion, pause off-screen and keep navigation usable with only the
static plate. For portrait compositions move the curve down to the last third
of the cover.

## Reading and writing

Keep reader copy and controls free of emoji. Use full-width commas (，) and
periods (．) in Japanese prose. Preserve the punctuation of program input,
source code and literal output. Set the cover tagline upright.

In the reader, use a near-black ground, warm paper text and a small gold
star in the chapter gutter. Reserve gold for orientation and execution.
Keep the glyph separate from the chapter title so search sees only text.

[palette.css](ui/palette.css) holds the colors and faces. The site build puts it in
front of `site.css`, and `./x dashboard` puts it into the
[dashboard](../.x/progress/README.md#the-look) of the project. Change a value there and
nowhere else. The site and the dashboard are dark in both settings of the system.

| Use | Token | Value |
| --- | --- | --- |
| Ground of a page | night | #0c0c11 |
| Ground of a menu or panel | surface | #141419 |
| Headings and the one filled button | paper | #f5f3eb |
| Body text | text | #dedbd5 |
| Captions and labels | muted | #a09fa8 |
| Rows of a table, edge of a panel | line | #303037 |
| Edge of a control | control | #52515a |
| Links and focus | blue | #c9c5e4 |
| Orientation and execution | star | #e8c58d |
| Failure | error | #ffad99 |
| Text on a light plate | ink | #121824 |

Use upright Bodoni Moda for the wordmark, English display type
and the cover line. IBM Plex Sans carries the text, and IBM Plex Sans JP carries it in
Japanese, so both languages have one design. DM Mono keeps the gutter, code and assembly
addresses aligned. The font licenses live alongside the binaries in [fonts](public/fonts/).

Name a Japanese face for each piece of Japanese text. A stack that ends in `serif` alone
leaves the choice to the browser, which takes a Mincho. Japanese headings have the face of
the text in Medium, proportional kana (`palt`) and line breaks between phrases. They have
no negative letter spacing. [fonts.md](fonts.md) says how the files are made.

The guide keeps the reading column at or below 720 px. Move chapter
navigation above the article on narrow screens. Keep 24 px line spacing in
the editor, gutter and syntax overlay together. Preserve block numbers
between B0 and assembly views. Reserve warm red for failed diagnostics.
Show selection and keyboard focus with shapes or underlines as well as color.

[Andrew J. Hanson, A Construction for Computer Visualization of Certain Complex Curves, 1994](https://legacy.cs.indiana.edu/~hansona/papers/CP2-94.pdf)

A heading names the subject of its section: "Bounds from a condition", not "Can we read the
next byte?". A page opens with what it explains. Write short, complete sentences that say
who does what. Leave out rhetorical questions, fragments for effect, slogans such as "from
tests to theorems" and pictures where a fact fits. A question is right where the reader has
to answer it, as in an exercise or a hint. The same holds for the README and for both
languages.

## Space instead of rules

Part the sections of a page with space, type size and alignment. Do not draw a horizontal
line between them, above a list or below a heading. A line is for the rows of a table, for
the edge of a field and for the mark, whose strings join stars. On the
[front page](ui/home.lyr) each idea stands beside an exhibit: three clauses, two numbers,
the states of a buffer. A step of the bootstrap is a star on one string.

## Cards

A name in a listing opens a [card](ui/card.lyr) that hangs on a string from it. The card
shows its type as a constellation, read from the top down.

| Star | Meaning |
| --- | --- |
| Disc | An input that the function takes |
| Ring | A loan to read, `ref` |
| Ring with a dot | A loan to write, `mut` |
| Broken ring | An input that is gone at run time |
| Brass star with four rays | The result |
| Wave | An effect |

The ribbon in the corner is the curve of the cover, twisted by the letters of the name, so
a name has the same one everywhere. The words below come from the declaration: the comment
above it, the file of std or the line of the listing. A number shows its bits as stars.
Keep to the [palette](ui/palette.css). Do not add a gradient, an icon or a second accent.
Cards that follow each other quickly stand still. Only the first one unfolds.

## Lyra

The [guide](ui/contents.lyr) keeps Lyra beside a question in a native
disclosure. Use one `:::hint` before the first listing of a tutorial.
Opening the hint raises her front paw and brings her glasses down.
Editing gives her a start. A diagnostic sets her ears back. A successful
run calls up the five stars of the navigation mark.

[Lyra](ui/lyra.lyr) draws each part of the character as an SVG path. Her
eyes, ears, curl, wrist, shoulders and hind legs have separate pivots in
the same 240-unit coordinate system. [The tail](ui/lyra_tail.lyr) follows
four [curves](ui/lyra_tail_styles.lyr) with the same Bézier commands. Its
five stars follow the ribbon at different distances from the root.
Only the little link at the end of the article uses the resting portrait.

The [gallery](ui/showcase.lyr) ends at `/ui/#lyra` or `/ja/ui/#lyra`.
Use the arrow keys to select an expression. For Vega Chord the hind legs
fold at 20%, the wrist strikes at 37% and the star flashes at 43%.
The strings start at the paw and trace the constellation. With reduced
motion enabled the [final pose](ui/lyra_styles.lyr) appears immediately.
