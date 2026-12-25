#!/bin/bash
# Makes <Slug>-Offline-v<N>-<DD-MM-YYYY>.zip from a built web app, the launcher files and the password-page generator.
#   bash make-offline-copy.sh --name "Acme Tools" --slug AcmeTools --port 5190 --hash <sha256 of the password> \
#        --version 1 --date 25-11-2026 --dist <the built app folder> --out <output folder> [--logo /logo.svg]
# Run it from the folder that holds launcher/, offline-gate.mjs and this file (the "offline-kit"). Needs bash, node, zip, sed.
set -euo pipefail
LOGO='/logo.svg'
while [ $# -gt 0 ]; do
  case "$1" in
    --name) NAME="$2";; --slug) SLUG="$2";; --port) PORT="$2";; --hash) HASH="$2";; --version) VERSION="$2";;
    --date) DATE="$2";; --dist) DIST="$2";; --out) OUT="$2";; --logo) LOGO="$2";;
    *) echo "Unknown option $1" >&2; exit 1;;
  esac
  shift 2
done
: "${NAME:?--name}" "${SLUG:?--slug}" "${PORT:?--port}" "${HASH:?--hash}" "${VERSION:?--version}" "${DATE:?--date}" "${DIST:?--dist}" "${OUT:?--out}"
[[ "$NAME" =~ ^[A-Za-z0-9\ ._-]+$ ]] || { echo "--name: letters, digits, spaces, dots and dashes only" >&2; exit 1; }
[[ "$SLUG" =~ ^[A-Za-z0-9-]+$ ]] || { echo "--slug: letters, digits and dashes only" >&2; exit 1; }
[[ "$PORT" =~ ^[0-9]{4,5}$ ]] || { echo "--port: a number such as 5190" >&2; exit 1; }
[[ "$HASH" =~ ^[0-9a-f]{64}$ ]] || { echo "--hash: the 64-character SHA-256 of the password" >&2; exit 1; }
[[ "$VERSION" =~ ^[1-9][0-9]*$ ]] || { echo "--version: a whole number" >&2; exit 1; }
[ -f "$DIST/index.html" ] || { echo "No index.html in $DIST: build the app first" >&2; exit 1; }
KIT="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
TOP="$SLUG-Offline"
SCRATCH="$(mktemp -d)"; trap 'rm -rf "$SCRATCH"' EXIT
mkdir -p "$SCRATCH/$TOP/server"
cp -r "$DIST" "$SCRATCH/$TOP/app"
# The launcher: the template says MyApp and 5190; the .bat gets Windows line endings (Notepad before Windows 10 needs them).
for f in serve.mjs serve.py serve.ps1; do sed "s/MyApp/$NAME/g; s/5190/$PORT/g" "$KIT/launcher/server/$f" > "$SCRATCH/$TOP/server/$f"; done
sed "s/MyApp/$NAME/g" "$KIT/launcher/Start MyApp (Windows).bat" | sed 's/$/\r/' > "$SCRATCH/$TOP/Start $NAME (Windows).bat"
# The password page, with this app's names.
KEY="$(echo "$SLUG" | tr 'A-Z' 'a-z').offlineUnlocked"
sed "s|^const APP_NAME = .*|const APP_NAME = '$NAME'|; s|^const LOGO = '[^']*'|const LOGO = '$LOGO'|; s|^const PORT = .*|const PORT = $PORT|; s|^const STORAGE_KEY = '[^']*'|const STORAGE_KEY = '$KEY'|; s|^const PASSWORD_SHA256 = '[^']*'|const PASSWORD_SHA256 = '$HASH'|" "$KIT/offline-gate.mjs" > "$SCRATCH/offline-gate.mjs"
node "$SCRATCH/offline-gate.mjs" "$SCRATCH/$TOP/app" --version "$VERSION" --date "$DATE"
FILE="$SLUG-Offline-v$VERSION-$DATE.zip"
rm -f "$OUT/$FILE"
(cd "$SCRATCH" && zip -q -r -X "$OUT/$FILE" "$TOP")
echo "Built $OUT/$FILE"
