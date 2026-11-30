#!/bin/sh
# Re-render docs/deck/deck.html to docs/deck/Pura-Mila-deck.pdf (one page per slide).
set -e
cd "$(dirname "$0")/../.."
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=8000 --print-to-pdf=docs/deck/Pura-Mila-deck.pdf "file://$PWD/docs/deck/deck.html" >/dev/null 2>&1
python3 -c "import re;d=open('docs/deck/Pura-Mila-deck.pdf','rb').read();print('pages',len(re.findall(rb'/Type\s*/Page[^s]',d)))"
