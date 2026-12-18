#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"
pnpm --filter @workspace/phishing-safety run extension:build

cd "$ROOT_DIR/extension"
mkdir -p build
rm -f build/phishguard-extension.zip
zip -r build/phishguard-extension.zip \
  manifest.json \
  background.js \
  analyzer.js \
  selectors.js \
  src/extract-message.js \
  content.js \
  content.css \
  popup.html \
  popup.css \
  popup.js \
  options.html \
  options.css \
  options.js \
  icons \
  README.md
printf 'Utworzono extension/build/phishguard-extension.zip\n'
