#!/bin/sh
# Build Tembo.app for both Apple Silicon and Intel Macs and zip it, ready to
# attach to a GitHub Release:
#
#   npm run release
#
# The new version number is committed and pushed to main before building, because
# the release is tagged on GitHub and the Windows installer is built from there.
#
# The Windows installer is not built here: publishing the release starts
# .github/workflows/windows.yml, which builds it, adds it to the
# release, and puts which file is for which computer in the release's notes.
#
# The zip is src-tauri/target/Tembo-<version>-mac.zip, with the version from
# src-tauri/tauri.conf.json. The app is signed ad hoc (bundle.macOS in
# tauri.conf.json), not with an Apple Developer ID, so the first time it is
# opened on another Mac its user has to allow it under System Settings →
# Privacy & Security → Open Anyway.
set -eu
cd "$(dirname "$0")/.."

# The release is main as it is on GitHub, so start from exactly that.
if [ "$(git branch --show-current)" != main ]; then
  echo "Switch to main first: git switch main" >&2
  exit 1
fi
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "These files have changes that aren't committed; commit or undo them first:" >&2
  git status --short --untracked-files=no >&2
  exit 1
fi
git pull --quiet --ff-only --tags origin main

# Ask for the new version and write it to tauri.conf.json, package.json and
# Cargo.toml, and to the two lock files. Pressing Enter keeps the current one.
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
    const fs = require('fs');
    const set = (file, pattern) => {
      const text = fs.readFileSync(file, 'utf8');
      if (!pattern.test(text)) throw new Error('no version found in ' + file);
      fs.writeFileSync(file, text.replace(pattern, (_, before, after) => before + '$version' + after));
    };
    set('src-tauri/tauri.conf.json', /(\"version\": \")[^\"]*(\")/);
    set('src-tauri/Cargo.toml', /(^version = \")[^\"]*(\")/m);
    set('src-tauri/Cargo.lock', /(name = \"tembo\"\nversion = \")[^\"]*(\")/);
  "
  npm version "$version" --no-git-tag-version --allow-same-version >/dev/null
  git commit --quiet -m "Version $version" -- package.json package-lock.json \
    src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock
  echo "Set version to $version"
fi
git push --quiet origin main
commit=$(git rev-parse HEAD)

rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm install --no-audit --no-fund
npx tauri build --bundles app --target universal-apple-darwin

app=src-tauri/target/universal-apple-darwin/release/bundle/macos/Tembo.app
zip=src-tauri/target/Tembo-$version-mac.zip
rm -f "$zip"
ditto -c -k --keepParent "$app" "$zip"

echo
echo "Built $zip"
echo "To publish it:  gh release create v$version $zip --target $commit --title \"Tembo $version\""
