#!/usr/bin/env bash
# Empaqueta la extensión en dist/thunder-theme-<versión>.xpi
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json | head -1)
mkdir -p dist
out="$PWD/dist/thunder-theme-${version}.xpi"
rm -f "$out"
zip -qr -X "$out" manifest.json background.js chrome display experiments icons options _locales -x '.*'
cp "$out" "$PWD/dist/thunder-theme.xpi"
echo "$out"
