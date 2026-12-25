# Where every image, font and video came from

## Pictures

All of them were made for the club on 24 December 2026. Nothing was taken from a photograph, a picture library or another club.

| Files in `src/assets` | Shows | Made with |
|---|---|---|
| `hero-phone-*`, `hero-wide-*` | The edge of one poker table under a lamp | `docs/pictures/table.py` |
| `room-phone-*`, `room-wide-*` | Six of the same table from above, each under its own lamp | `docs/pictures/room.py` |

Both are three-dimensional models drawn by those two scripts in [Blender](https://www.blender.org), version 4.5.18. `develop.py` sets the brightness and the page colour, and `fade.py` lets the edges melt into the page. The table is invented: no maker's design, marks, cards or chips.

| Picture | Drawn at | Samples | Brightness | Fade: sides, top, bottom |
|---|---|---|---|---|
| `hero-phone` | 1170 × 1290 | 110 | 1.12 | none |
| `hero-wide` | 1800 × 1560 | 110 | 1.12 | none |
| `room-phone` | 1170 × 1020 | 90 | 1.35 | 0.07, 0.12, 0.09 |
| `room-wide` | 1800 × 820 | 70 | 1.35 | 0.10, 0.12, 0.11 |

They stand in for the real room, so the site marks both "Concept image" until the club has its own photographs.

The icon (`public/icon.svg`, `public/apple-touch-icon.png`) is three quarters of a ring, drawn by hand.

The picture beside shared links is not a file here. `src/lib/sharing-picture.ts` draws it each time the site is built.

The pictures in [RUNBOOK.md](RUNBOOK.md) come from `docs/pictures/runbook.ts`. Those of GitHub and Cloudflare are sketches. The others show our own pages, with made-up people.

## Videos

None yet. When the first one comes, write down who made it and when, where its music and pictures come from, and who agreed that the club may use them.

The tests use two seconds of a plain square and a hum. ffmpeg made it, and `tests/support/videos.ts` holds it as text.

## Font

| | |
|---|---|
| File | `public/fonts/anek-m9.woff2`, 65,144 bytes |
| Typeface | Anek Latin 1.003, by Ek Type |
| Licence | SIL Open Font License 1.1, kept beside the font in `public/fonts/OFL.txt` |
| Copyright | Copyright 2021 The Anek Project Authors (https://github.com/EkType/Anek) |
| Source | `ofl/aneklatin/AnekLatin[wdth,wght].ttf` in [google/fonts](https://github.com/google/fonts), commit `ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9` |
| Contains | 109 characters, including ₹. Weights 100 to 800, widths 75% to 125% |

It was made with the `pyftsubset` command in [section 7.3 of the brief](BRIEF.md#73-type), using fonttools 4.69.1 and brotli 1.2.1.

SHA-256 checksums:

```
ef7077abf2166add6ab6a64b4a4a4407859bf4f9e5b9058b51ac01ada136b295  AnekLatin[wdth,wght].ttf
9ec2eacbf0016f74b594918b2987b0b582f53c64011eca2b4880240adaac30a2  public/fonts/anek-m9.woff2
```

A character outside those 109 shows in a stand-in font. If the copy ever needs one, add it to the command and make the file again.

`src/assets/anek-m9-wide.ttf` (23,520 bytes) is the same font, fixed at weight 400 and width 118%, for drawing the sharing picture. Visitors never download it. It was made from `anek-m9.woff2` with fonttools' `varLib.instancer`, and named "Anek M9 Wide". Make it again whenever the main file changes.
