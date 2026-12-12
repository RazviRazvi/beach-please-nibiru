#!/bin/sh
# V11 parts → banda-crew → release/app → ../app (what start.mjs serves)
set -e
cd "$(dirname "$0")"
(cd artist-filters && python3 build.py && rm -rf __pycache__)
cd banda-crew
[ -d node_modules ] || npm ci
python3 scripts/import-v11.py ../mockups/banda_v11_festival_mockup.html
rm ../mockups/banda_v11_festival_mockup.html
npx tsc -b && npm run build:banda
rsync -a --delete release/app/ ../../app/
