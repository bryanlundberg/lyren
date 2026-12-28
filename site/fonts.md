# The Japanese face

`public/fonts/LyrenSansJP-*.woff2` are parts of IBM Plex Sans JP 1.001, Regular and Medium,
under the [SIL Open Font License](public/fonts/OFL-IBM.txt). The license keeps the name
"Plex" for the original, so the parts have another name. The sources are
`IBMPlexSansJP-Regular.ttf` and `IBMPlexSansJP-Medium.ttf` in
[google/fonts](https://github.com/google/fonts/tree/main/ofl/ibmplexsansjp).

[japanese.css](public/fonts/japanese.css) names the characters of each file, and only a
Japanese page links it. A page loads two files of a weight, 122 KiB for Regular and
126 KiB for Medium. A kanji that is new to the site adds one of the others.

| File | Characters |
| --- | --- |
| `kana` | Latin, Greek, kana, punctuation, arrows and signs of mathematics |
| `common` | The 752 kanji that the site used on 28 December 2026 |
| `rest1`, `rest2`, `rest3` | The other kanji of JIS level 1 |

A kanji outside these files comes from the platform face. The range of a `rest` file also
covers kanji of `common`, whose rule stands later and wins.

## Make the files again

Use [fonttools](https://github.com/fonttools/fonttools) with `brotli`. For each file, give
its characters and drop what a browser does not need:

```python
from fontTools import subset

options = subset.Options()
options.flavor = "woff2"
options.layout_features = ["kern", "palt", "ccmp", "locl"]
options.hinting = False
options.desubroutinize = True
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]

font = subset.load_font("IBMPlexSansJP-Regular.ttf", options)
part = subset.Subsetter(options)
part.populate(unicodes=subset.parse_unicodes(ranges))
part.subset(font)

for row in list(font["name"].names):
    name = names.get(row.nameID)
    if name:
        font["name"].setName(name, row.nameID, row.platformID, row.platEncID, row.langID)

subset.save_font(font, "LyrenSansJP-Regular-common.woff2", options)
```

`ranges` is a text such as `U+4E00,U+4E09-4E0B`. `names` gives the rows 1, 2, 3, 4 and 6 the
new name: `Lyren Sans JP`, `Regular`, `Lyren Sans JP Regular common`,
`Lyren Sans JP Regular` and `LyrenSansJP-Regular`. Write the same ranges into
`japanese.css`, and leave the kanji of `common` out of the `rest` files.
