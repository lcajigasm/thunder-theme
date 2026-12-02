#!/usr/bin/env bash
# Static checks: JS syntax, valid JSON, locales with the same keys, every
# locale key used, settings defaults valid, and release packages that parse
# once the development-only code is removed.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in background.js display/*.js experiments/theme/*.js options/*.js shared/*.js scripts/*.mjs; do
  node --check "$f"
done
for f in manifest.json experiments/theme/schema.json _locales/*/messages.json; do
  node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" || { echo "::error file=$f::invalid JSON"; exit 1; }
done
node --input-type=module -e '
import fs from "node:fs";
const read = (f) => fs.readFileSync(f, "utf8");
const keys = (l) => Object.keys(JSON.parse(read(`_locales/${l}/messages.json`))).sort();
const locales = fs.readdirSync("_locales");
for (const l of locales) {
  if (keys(l).join() !== keys("en").join()) { console.error(`::error::_locales/${l} and _locales/en have different keys`); process.exit(1); }
}
const src = ["background.js", "display/conversation.js", "options/options.html", "options/options.js", "manifest.json"].map(read).join("\n");
const unused = keys("en").filter((k) => !src.includes(`"${k}"`) && !src.includes(`MSG_${k}`));
if (unused.length) { console.error(`::error::unused locale keys: ${unused.join(", ")}`); process.exit(1); }

const { DEFAULTS, normalize } = await import("./shared/settings.js");
if (JSON.stringify(normalize(DEFAULTS)) !== JSON.stringify(DEFAULTS)) { console.error("::error::settings defaults do not survive normalize()"); process.exit(1); }
const html = read("options/options.html");
for (const key of Object.keys(DEFAULTS)) {
  if (!html.includes(`data-key="${key}"`)) { console.error(`::error::setting ${key} has no control in options.html`); process.exit(1); }
}
'
# Website (docs/) generated from scripts/site.mjs and up to date.
node scripts/site.mjs --check

# Release packages: development code stripped, still valid.
node scripts/build.mjs > /dev/null
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for xpi in dist/thunder-theme-*-atn.xpi; do
  unzip -q -o "$xpi" -d "$tmp"
  for f in "$tmp"/background.js "$tmp"/experiments/theme/implementation.js; do node --check "$f"; done
  if grep -rq "@dev-\|selftest\|IOUtils" "$tmp"/background.js "$tmp"/experiments; then echo "::error::development code left in $xpi"; exit 1; fi
  if grep -q update_url "$tmp/manifest.json"; then echo "::error::update_url left in $xpi"; exit 1; fi
done
echo "Checks OK"
