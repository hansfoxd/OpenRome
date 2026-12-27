#!/bin/sh
# Has ChatGPT's picture tool fill in a template: tools/skins/paint.sh faces|mouths|stuffs [model]. The words are in faces.txt, mouths.txt and stuffs.txt.
# It needs the Codex command line, signed in. The picture lands beside this file as faces.webp, mouths.webp or stuffs.webp; then run build.py.
set -e
here=$(cd "$(dirname "$0")" && pwd); what=$1; tmp=$(mktemp -d); cd "$tmp"
like=; if [ "$what" = mouths ]; then python3 -c "from PIL import Image; Image.open('$here/faces.webp').save('faces.png')"; like="-i faces.png"; fi # the faces that they go on
timeout 420 codex exec -m "${2:-gpt-6-luna}" --effort low --skip-git-repo-check -s read-only --json -i "$here/$what-template.png" $like -o last.txt - < "$here/$what.txt" > out.jsonl
id=$(grep -o '"thread_id":"[^"]*"' out.jsonl | head -1 | cut -d'"' -f4)
python3 -c "
import glob, os, sys
from PIL import Image
im = Image.open(sorted(glob.glob(os.path.expanduser('~/.codex/generated_images/$id/*.png')))[-1])
assert im.size == (1536, 1024), im.size
im.convert('L' if '$what' == 'stuffs' else 'RGB').save('$here/$what.webp', quality=92, method=6)"
grep -o '"usage":{[^}]*}' out.jsonl | tail -1
