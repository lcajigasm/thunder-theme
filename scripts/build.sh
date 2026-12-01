#!/usr/bin/env bash
# Packages the extension as dist/thunder-theme-<version>.xpi and generates
# dist/updates.json, the update manifest Thunderbird checks (update_url in
# manifest.json). Both are published with each release.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json | head -1)
mkdir -p dist
out="$PWD/dist/thunder-theme-${version}.xpi"
rm -f "$out"
zip -qr -X "$out" manifest.json background.js chrome display experiments icons options shared _locales -x '.*' '*/.DS_Store'
cp "$out" "$PWD/dist/thunder-theme.xpi"

node -e '
  const fs = require("fs");
  const [xpi, version, out] = process.argv.slice(1);
  const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
  const gecko = manifest.browser_specific_settings.gecko;
  const hash = require("crypto").createHash("sha256").update(fs.readFileSync(xpi)).digest("hex");
  const repo = new URL(gecko.update_url).pathname.split("/").slice(1, 3).join("/");
  fs.writeFileSync(out, JSON.stringify({
    addons: {
      [gecko.id]: {
        updates: [{
          version,
          update_link: `https://github.com/${repo}/releases/download/v${version}/thunder-theme-${version}.xpi`,
          update_hash: `sha256:${hash}`,
          applications: { gecko: { strict_min_version: gecko.strict_min_version } },
        }],
      },
    },
  }, null, 2) + "\n");
' "$out" "$version" dist/updates.json

echo "$out"
