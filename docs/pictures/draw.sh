#!/bin/bash
# draw.sh <shot> <width> <height> <samples> <folder>: one picture, the room and the outlines together.
# The shots are hero_wide, hero_tall, club, seat_fee and visit. DRAWING.md says what has to be installed first.
set -e
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$5"; out=$(cd "$5" && pwd)/$1
python "$here/club.py" "$1" "$out" "$2" "$3" "$4" > "$out.log" 2>&1 || { grep -A3 "Traceback\|Error" "$out.log" | tail -8; exit 1; }
python "$here/compose.py" "$out" "$out.png"
