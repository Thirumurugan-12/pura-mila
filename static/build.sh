#!/usr/bin/env bash
# Builds a static, server-less copy of the app into dist/ (for GitHub Pages).
# The same parser/rules/slip code runs in the browser; reports stay in the visitor's browser.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/lib dist/data
cp -R public/. dist/
cp data/entitlements.json dist/data/
cp static/static-api.js dist/
for f in parse rules slip seed summary; do cp "server/$f.js" "dist/lib/$f.js"; done
sed -i.bak "s#^import { randomInt } from 'node:crypto';#const randomInt = (n) => Math.floor(Math.random() * n);#" dist/lib/slip.js
sed -i.bak "s#^import { randomUUID } from 'node:crypto';#const randomUUID = () => crypto.randomUUID();#" dist/lib/seed.js
rm -f dist/lib/*.bak
if grep -q "node:" dist/lib/*.js; then echo "node: import left in dist/lib" >&2; exit 1; fi
for page in index officer; do
  perl -0pi -e 's#(<script type="module" src="(?:app|officer)\.js"></script>)#<script type="module" src="static-api.js"></script>\n  $1#' "dist/$page.html"
  rm -f "dist/$page.html.bak"
done
touch dist/.nojekyll
grep -c 'static-api.js' dist/index.html dist/officer.html
echo "built dist/"
