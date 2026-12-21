#!/usr/bin/env sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"
pnpm --filter @workspace/phishing-safety run extension:build

EXT_DIR="$ROOT_DIR/extension"
BUILD_DIR="$EXT_DIR/build"
WEB_PUBLIC_DIR="$ROOT_DIR/artifacts/phishing-safety/public"

mkdir -p "$BUILD_DIR" "$WEB_PUBLIC_DIR"

# 1. Chrome & Microsoft Edge package (original Manifest V3)
cd "$EXT_DIR"
rm -f "$BUILD_DIR/phishguard-extension.zip"
zip -q -r "$BUILD_DIR/phishguard-extension.zip" \
  manifest.json \
  background.js \
  i18n.js \
  _locales \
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

# 2. Firefox package (Manifest V3 with gecko ID and background.scripts)
FF_STAGE="$BUILD_DIR/stage-firefox"
rm -rf "$FF_STAGE" "$BUILD_DIR/phishguard-extension-firefox.zip"
mkdir -p "$FF_STAGE/src" "$FF_STAGE/icons"
cp i18n.js background.js analyzer.js selectors.js content.js content.css \
   popup.html popup.css popup.js options.html options.css options.js README.md \
   "$FF_STAGE/"
cp src/extract-message.js "$FF_STAGE/src/"
cp -r _locales "$FF_STAGE/"
cp icons/* "$FF_STAGE/icons/"
node -e '
const fs = require("fs");
const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
manifest.background = { scripts: ["i18n.js", "background.js"] };
manifest.browser_specific_settings = {
  gecko: {
    id: "phishguard@phishguard.local",
    strict_min_version: "109.0",
  },
};
fs.writeFileSync(process.argv[2], JSON.stringify(manifest, null, 2) + "\n", "utf8");
' "$EXT_DIR/manifest.json" "$FF_STAGE/manifest.json"
(cd "$FF_STAGE" && zip -q -r "$BUILD_DIR/phishguard-extension-firefox.zip" .)
rm -rf "$FF_STAGE"

# 3. Apple Safari (macOS) Web Extension package with one-click Xcode converter helper
SAFARI_STAGE="$BUILD_DIR/stage-safari"
SAFARI_EXT="$SAFARI_STAGE/web-extension"
rm -rf "$SAFARI_STAGE" "$BUILD_DIR/phishguard-extension-safari.zip"
mkdir -p "$SAFARI_EXT/src" "$SAFARI_EXT/icons"
cp manifest.json i18n.js background.js analyzer.js selectors.js content.js content.css \
   popup.html popup.css popup.js options.html options.css options.js README.md \
   "$SAFARI_EXT/"
cp src/extract-message.js "$SAFARI_EXT/src/"
cp -r _locales "$SAFARI_EXT/"
cp icons/* "$SAFARI_EXT/icons/"

cat << 'EOF' > "$SAFARI_STAGE/zainstaluj-w-safari.command"
#!/bin/zsh
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/PhishGuard-Safari"

if ! command -v xcrun >/dev/null 2>&1 || ! xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  echo "Xcode tools are missing. Install Xcode from the App Store, open it once, then rerun this script."
  echo "Brak narzędzi Xcode. Zainstaluj bezpłatny program Xcode z App Store, otwórz go raz, a następnie uruchom ten plik ponownie."
  read -k 1 "?Press any key to close / Naciśnij dowolny klawisz, aby zamknąć..."
  exit 1
fi

echo "Creating Safari Web Extension project / Tworzenie projektu: $OUT"
xcrun safari-web-extension-converter "$DIR/web-extension" \
  --project-location "$OUT" \
  --app-name "PhishGuard" \
  --bundle-identifier "local.phishguard.safari" \
  --macos-only \
  --swift \
  --force

echo ""
echo "Done! In Xcode click Run (▶). In Safari, enable developer features, allow unsigned extensions, and enable PhishGuard in Extensions."
echo "Gotowe! W otwartym oknie Xcode kliknij przycisk Uruchom (▶)."
echo "Następnie w Safari włącz: Ustawienia -> Zaawansowane -> Pokazuj funkcje dla deweloperów,"
echo "Deweloper -> Zezwól na niepodpisane rozszerzenia oraz Ustawienia -> Rozszerzenia -> PhishGuard."
EOF
chmod +x "$SAFARI_STAGE/zainstaluj-w-safari.command"

cat << 'EOF' > "$SAFARI_STAGE/README-SAFARI.txt"
PhishGuard — installation in Apple Safari (macOS)

1. Extract phishguard-extension-safari.zip.
2. Install Xcode from the App Store, open it once, then double-click zainstaluj-w-safari.command.
   If macOS blocks the file, right-click and choose Open.
3. In Xcode, click Run (▶).
4. In Safari > Settings > Advanced, enable features for website developers.
5. In the Develop menu, allow unsigned extensions.
6. In Safari > Settings > Extensions, enable PhishGuard.
7. Refresh Gmail or Outlook (Cmd+R), allow access to the mail site, and use the EN/PL button in PhishGuard to choose your language.

PhishGuard — instalacja w Apple Safari (macOS)

1. Rozpakuj archiwum phishguard-extension-safari.zip.
2. Kliknij dwukrotnie plik zainstaluj-w-safari.command (zainstaluj wcześniej darmowy Xcode z App Store).
   Jeśli macOS zablokuje plik, kliknij go prawym przyciskiem myszy i wybierz "Otwórz".
3. W oknie Xcode kliknij przycisk Uruchom (▶) w lewym górnym rogu.
4. Otwórz Safari -> Ustawienia -> Zaawansowane i zaznacz "Pokazuj funkcje dla deweloperów stron".
5. W górnym menu wybierz: Deweloper -> Zezwól na niepodpisane rozszerzenia.
6. Otwórz Safari -> Ustawienia -> Rozszerzenia i zaznacz "PhishGuard".
7. Odśwież Gmaila lub Outlooka (Cmd+R) i przyznaj uprawnienia dla strony poczty.
EOF

(cd "$SAFARI_STAGE" && zip -q -r "$BUILD_DIR/phishguard-extension-safari.zip" .)
rm -rf "$SAFARI_STAGE"

# Copy all 3 packages into web app public/
cp "$BUILD_DIR/phishguard-extension.zip" "$WEB_PUBLIC_DIR/phishguard-extension.zip"
cp "$BUILD_DIR/phishguard-extension-firefox.zip" "$WEB_PUBLIC_DIR/phishguard-extension-firefox.zip"
cp "$BUILD_DIR/phishguard-extension-safari.zip" "$WEB_PUBLIC_DIR/phishguard-extension-safari.zip"

printf 'Utworzono paczki Chrome/Edge, Firefox i Safari w extension/build/ oraz artifacts/phishing-safety/public/\n'
