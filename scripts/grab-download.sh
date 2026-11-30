#!/bin/sh
# Wait for a Gemini download newer than $2 (a file path) and copy it to $1.  Usage: sh scripts/grab-download.sh <dest> <newer-than>
dest="$1"; ref="$2"; dl="${DOWNLOADS:-$HOME/Downloads}"
for i in $(seq 1 40); do
  f=$(ls -t "$dl"/Gemini_Generated_Image_* 2>/dev/null | head -1)
  if [ -n "$f" ] && [ "$f" -nt "$ref" ]; then cp "$f" "$dest"; echo "grabbed $(basename "$f") -> $dest"; exit 0; fi
  sleep 2
done
echo "no new download" >&2; exit 1
