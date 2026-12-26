# Where every image, font and video came from

## Pictures

All of them were made for the club on 25 and 26 December 2026. Nothing was taken from a photograph, a picture library or another club.

| Files in `src/assets` | Shows |
|---|---|
| `hero-tall-*`, `hero-wide-*` | A dealer and two players at a green table, under a lamp of nine tubes |
| `club-*` | A dealer and six players around the table |
| `video-fee-*` | The dealer, and a clock that marks 45 minutes. It has to be drawn again if a block of time is ever not 45 minutes |
| `video-visit-*` | A host who greets a guest with folded hands. The spade is on the wall |
| `sign-*` | The logo as a lit brass sign |

They are three-dimensional models drawn in [Blender](https://www.blender.org), version 4.5.18. [DRAWING.md](pictures/DRAWING.md) has the scripts, the sizes and the samples, and says how to draw them again. The room is invented: no maker's design and no brand.

**The people are nobody.** They are outlines without faces. Their bodies start from [MakeHuman](https://static.makehumancommunity.org)'s data, which is in the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). It comes from the package [`anny` 0.6.2](https://pypi.org/project/anny/0.6.2/), and is not part of this project.

The pictures stand in for the real room, so the site marks each of them "Concept image" until the club has its own photographs.

## Logo

The spade was drawn for the club on 25 December 2026, by a script: `docs/pictures/logo.py`. Nine lines run from its tip to its stem. The name beside it is in M9 Display, turned into shapes, so no font is needed to open the files.

| Files | For |
|---|---|
| `src/assets/spade.svg` | The header, the footer and the picture beside shared links |
| `docs/logo` | Print, signs and social media: [which file to use where](RUNBOOK.md#10-use-the-logo) |
| `public/icon.svg`, `public/apple-touch-icon.png` | The browser tab, and the home screen of a phone |

Nobody has checked yet whether someone else has registered a similar logo.

## Other pictures

The picture beside shared links is not a file here. `src/lib/sharing-picture.ts` draws it each time the site is built.

The pictures in [RUNBOOK.md](RUNBOOK.md) come from `docs/pictures/runbook.ts`. Those of GitHub and Cloudflare are sketches. The others show our own pages, with made-up people.

## Videos

None yet. When the first one comes, write down who made it and when, where its music and pictures come from, and who agreed that the club may use them.

The tests use two seconds of a plain square and a hum. ffmpeg made it, and `tests/support/videos.ts` holds it as text.

## Fonts

| | Headings and large numbers | Everything else |
|---|---|---|
| File | `public/fonts/m9-display.woff2`, 9,380 bytes | `public/fonts/anek-m9-text.woff2`, 24,620 bytes |
| Typeface | M9 Display: Marcellus by Astigmatic, with a ₹ sign drawn to match | Anek Latin 1.003, by Ek Type |
| Licence | SIL Open Font License 1.1, in `m9-display-OFL.txt` beside it. It keeps the name Marcellus for the original | SIL Open Font License 1.1, in `anek-m9-text-OFL.txt` beside it |
| Source | [Marcellus](https://fonts.google.com/specimen/Marcellus), kept in `docs/pictures/fonts` | `ofl/aneklatin/AnekLatin[wdth,wght].ttf` in [google/fonts](https://github.com/google/fonts), commit `ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9` |
| Contains | Weight 400 | 109 characters, including ₹. Weights 400 to 700, width 100% |
| Made with | `docs/pictures/heading_font.py` | The `pyftsubset` command in [section 7.3 of the brief](BRIEF.md#73-type), then fonttools' `varLib.instancer` with `wdth=100 wght=400:700` |

SHA-256 checksums:

```
1cf0cd10b17d35e852729962cc1ffaffed94514895972458345e2df34abb2f81  docs/pictures/fonts/Marcellus.ttf
ffeca802424243c35673078d40e6dd9336af6818a58c2e77f6e8c5b7223f7965  public/fonts/m9-display.woff2
ef7077abf2166add6ab6a64b4a4a4407859bf4f9e5b9058b51ac01ada136b295  AnekLatin[wdth,wght].ttf
9f4c2d71bf09000d22caeb631d8eebff9d59c6158a47e4a8092320554c310e00  public/fonts/anek-m9-text.woff2
```

A character that a font doesn't have shows in a stand-in font.

`src/assets/m9-display.ttf` (19,208 bytes) is the heading font again, for drawing the picture beside shared links. Visitors never download it.
