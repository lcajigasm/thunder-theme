#!/usr/bin/env bash
# Static checks: JS syntax, valid JSON, and locales with the same keys.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in background.js display/*.js experiments/theme/*.js options/*.js shared/*.js; do
  node --check "$f"
done
for f in manifest.json experiments/theme/schema.json _locales/*/messages.json; do
  node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" || { echo "::error file=$f::invalid JSON"; exit 1; }
done
node -e '
const fs = require("fs");
const keys = (l) => Object.keys(JSON.parse(fs.readFileSync(`_locales/${l}/messages.json`, "utf8"))).sort().join();
if (keys("es") !== keys("en")) { console.error("::error::_locales/es and _locales/en have different keys"); process.exit(1); }
'
echo "Checks OK"
