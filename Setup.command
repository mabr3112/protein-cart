#!/bin/sh
# macOS and Linux. Install into the extracted repository, without sudo.
set -eu
cd "$(dirname "$0")"
case "${1-}" in
  ''|--overwrite) ;;
  *) echo "Usage: sh Setup.command [--overwrite]" >&2; exit 1 ;;
esac
if [ "$#" -gt 1 ]; then echo "Too many arguments" >&2; exit 1; fi
if [ -e .protein-cart ] && [ "${1-}" != --overwrite ]; then
  echo 'Already set up. Open Play Protein Cart or rerun with --overwrite to refresh.' >&2
  exit 1
fi
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) platform=linux-x64 ;;
  Linux-aarch64) platform=linux-arm64 ;;
  Darwin-x86_64) platform=darwin-x64 ;;
  Darwin-arm64) platform=darwin-arm64 ;;
  *) echo 'Unsupported platform. Use the browser edition.' >&2; exit 1 ;;
esac
version=$(cat .node-version)
archive="node-v$version-$platform.tar.gz"
temp=$(mktemp -d "${TMPDIR:-/tmp}/protein-cart.XXXXXXXX")
trap 'rm -rf "$temp"' EXIT
echo 'Downloading a private copy of Node.js for Protein Cart…'
curl -fLSs "https://nodejs.org/dist/v$version/$archive" -o "$temp/$archive"
(
  cd "$temp"
  if command -v sha256sum >/dev/null; then sha256sum "$archive"; else shasum -a 256 "$archive"; fi
) | grep -Fx -f tools/node-checksums.txt >/dev/null || { echo 'Node.js checksum failed.' >&2; exit 1; }
tar -xzf "$temp/$archive" -C "$temp"
"$temp/node-v$version-$platform/bin/node" tools/setup.js "$@"
