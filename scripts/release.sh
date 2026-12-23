#!/bin/sh
# Build Tembo.app for both Apple Silicon and Intel Macs and zip it, ready to
# attach to a GitHub Release:
#
#   npm run release
#
# The Windows installer is not built here: publishing the release starts
# .github/workflows/windows.yml, which builds it and adds it to the release.
#
# The zip is src-tauri/target/Tembo-<version>.zip, with the version from
# src-tauri/tauri.conf.json. The app is signed ad hoc (bundle.macOS in
# tauri.conf.json), not with an Apple Developer ID, so the first time it is
# opened on another Mac its user has to allow it under System Settings →
# Privacy & Security → Open Anyway.
set -eu
cd "$(dirname "$0")/.."

# Ask for the new version and write it to tauri.conf.json, package.json
# (and package-lock.json) and Cargo.toml. Pressing Enter keeps the current one.
current=$(node -p "JSON.parse(require('fs').readFileSync('src-tauri/tauri.conf.json', 'utf8')).version")
echo "Current version: $current"
printf "New version (Enter to keep %s): " "$current"
read -r version
version=${version:-$current}
if ! echo "$version" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$'; then
  echo "Not a version of the form X.Y.Z: $version" >&2
  exit 1
fi
if [ "$version" != "$current" ]; then
  if git rev-parse -q --verify "refs/tags/v$version" >/dev/null; then
    echo "Tag v$version already exists." >&2
    exit 1
  fi
  node -e "
    const fs = require('fs'), f = 'src-tauri/tauri.conf.json';
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\"version\": \"[^\"]*\"/, '\"version\": \"$version\"'));
  "
  npm version "$version" --no-git-tag-version --allow-same-version >/dev/null
  sed -i '' "1,/^version = /s/^version = \".*\"/version = \"$version\"/" src-tauri/Cargo.toml
  echo "Set version to $version"
fi

rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm install --no-audit --no-fund
npx tauri build --bundles app --target universal-apple-darwin

app=src-tauri/target/universal-apple-darwin/release/bundle/macos/Tembo.app
zip=src-tauri/target/Tembo-$version.zip
rm -f "$zip"
ditto -c -k --keepParent "$app" "$zip"

echo
echo "Built $zip"
echo "To publish it:  gh release create v$version $zip --title \"Tembo $version\""
