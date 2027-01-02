#!/usr/bin/env bash
# Builds the release packages into dist/.
#   BlueskySaver.zip          Chrome, Edge, Brave, Opera, Vivaldi (unzip, then Load unpacked)
#   BlueskySaver-chrome.zip   same files, named for Chrome users
#   BlueskySaver-edge.zip     same files, named for Edge users
#   BlueskySaver-firefox.zip  Firefox package (Firefox manifest, files at the root)
set -euo pipefail
cd "$(dirname "$0")"
FILES="links.js background.js hostmap.js site.js results.html results.css results.js streams.js mp4.js zip.js lib-mux-mp4.js LICENSE-mux.js.txt icons"
OUT=dist; TMP=$(mktemp -d)
mkdir -p "$OUT"
rm -f "$OUT"/BlueskySaver*.zip

mkdir "$TMP/bluesky-saver"
cp -r $FILES manifest.json "$TMP/bluesky-saver/"
(cd "$TMP" && zip -qr -X pkg.zip bluesky-saver)
for n in BlueskySaver BlueskySaver-chrome BlueskySaver-edge; do cp "$TMP/pkg.zip" "$OUT/$n.zip"; done

mkdir "$TMP/ff"
cp -r $FILES "$TMP/ff/"
cp manifest.firefox.json "$TMP/ff/manifest.json"
(cd "$TMP/ff" && zip -qr -X ../ff.zip .)
cp "$TMP/ff.zip" "$OUT/BlueskySaver-firefox.zip"

rm -r "$TMP"
ls -l "$OUT"
