# How the pictures were drawn

The scripts in this folder model everything in the pictures, and [Blender](https://www.blender.org) draws it. Nothing was taken from a photograph, a picture library or another club.

| Script | What it does |
|---|---|
| `lounge.py` | The room: tables, chairs, walls and the lamp of nine tubes |
| `figure.py` | A body: its shape and its pose |
| `dress.py` | Clothes and hair |
| `cast.py` | The people: what they wear, and how they sit or stand |
| `lines.py` | Turns those people into brass outlines |
| `shots.py` | The five pictures: who is where, and where the camera stands |
| `club.py` | Puts one picture together |
| `compose.py` | Lays the outlines over the room |
| `sign.py` | The brass sign |
| `logo.py` | The spade, and the files in [`../logo`](../logo) |
| `heading_font.py` | The heading font: Marcellus, with a ₹ sign drawn to match |

## Set up

Needs Python 3.11, and about 1.5 GB of space outside this project.

```sh
python3.11 -m venv venv
. venv/bin/activate
pip install bpy==4.5.18 numpy==1.26.4 scipy==1.17.1 pillow==13.0.0 fonttools==4.69.1 brotli==1.2.1 shapely==2.2.0
pip download --no-deps --dest body anny==0.6.2
unzip -q body/anny-0.6.2-*.whl 'anny/data/mpfb2/*' -d body
export BODY_DATA=$PWD/body/anny/data/mpfb2
```

The last three lines fetch the shape of a human body. The scripts read its data files and run none of its code. It is 69 MB, so it stays out of this project.

## Draw

```sh
./draw.sh hero_tall 800 1180 32 ~/pictures
```

That is the name of the picture, its width, its height, the number of samples (more is cleaner and slower) and the folder for the result. With `LINES_ONLY=1` in front, it redraws only the outlines over a room that is already there.

| Picture in the sketch | Name | Drawn at | Samples |
|---|---|---|---|
| `hero-tall` | `hero_tall` | 800 × 1180 | 32 |
| `hero-wide` | `hero_wide` | 1600 × 1030 | 30 |
| `club` | `club` | 1200 × 900 | 30 |
| `video-fee` | `seat_fee` | 800 × 1000 | 32 |
| `video-visit` | `visit` | 800 × 1000 | 36 |
| `sign` | `python sign.py spade sign.png 800 800 34 green` | 800 × 800 | 34 |

On four processors, each takes one to two minutes.

## What isn't ours

| | |
|---|---|
| The body | [MakeHuman](https://static.makehumancommunity.org)'s data, given to the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). It comes in the package [`anny` 0.6.2](https://pypi.org/project/anny/0.6.2/), SHA-256 `bad70bdc2be0dfa9880d60129c3a1339678f08f493184f637dc2825c3e27b8d2` |
| The heading font | [Marcellus](https://fonts.google.com/specimen/Marcellus) by Astigmatic, under the SIL Open Font License 1.1 ([`fonts/OFL.txt`](fonts/OFL.txt)). The licence reserves the name for the original, so our copy with the ₹ sign is called M9 Display |
