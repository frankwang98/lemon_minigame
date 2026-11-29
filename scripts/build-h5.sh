#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# Output is disposable; keep source files outside this directory.
mkdir -p dist/js
cp -R h5/. dist/
cp js/game-state.js js/config.js js/levels.js js/renderer.js js/ui.js js/input.js js/presentation.js js/fruit-art.js js/match-rules.js js/campaign-progress.js dist/js/
# Browser imports point to shared sources in development and bundled copies in dist.
python3 - <<'PYTHON'
from pathlib import Path
for p in Path('dist').glob('*.js'):
    p.write_text(p.read_text().replace("'../js/", "'./js/"))
PYTHON
