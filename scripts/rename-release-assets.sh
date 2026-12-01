#!/usr/bin/env bash
set -euo pipefail

# Rename raw build outputs in bin/ to canonical versioned release names.
# VERSION is read from the Makefile (single source of truth).
#
# Usage: rename-release-assets.sh [windows|linux|all]  (default: all)

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_DIR="$ROOT_DIR/bin"

TARGET="${1:-all}"

# Single-source version: read from build/config.yml (same as Makefile and build-appimage.sh)
VERSION="${VERSION:-$(awk '/^info:/ {flag=1; next} flag && /version:/ {gsub(/.*version:[[:space:]]*"?|".*/,""); print; exit}' "$ROOT_DIR/build/config.yml")}"
if [ -z "$VERSION" ]; then
  echo "Error: could not read VERSION from build/config.yml" >&2
  exit 1
fi

rename() {
  local src="$1"
  local dst="$2"
  if [ ! -f "$BIN_DIR/$src" ]; then
    # Another packaging target may have already renamed it (make deb rpm arch
    # runs in parallel), which is not an error.
    if [ -f "$BIN_DIR/$dst" ]; then
      echo "Skipped bin/$src (already renamed to bin/$dst)"
    else
      echo "Skipped bin/$src (not found)"
    fi
    return 0
  fi
  if ! mv -f "$BIN_DIR/$src" "$BIN_DIR/$dst" 2>/dev/null; then
    if [ -f "$BIN_DIR/$dst" ]; then
      echo "Skipped bin/$src (renamed concurrently to bin/$dst)"
      return 0
    fi
    echo "Error: failed to rename bin/$src" >&2
    return 1
  fi
  echo "Renamed bin/$src -> bin/$dst"
}

rename_windows() {
  rename "adbkit.exe" "adbkit-$VERSION-windows-amd64.exe"

  # NSIS installers: raw names are adbkit-amd64-installer.exe / adbkit-arm64-installer.exe
  # without version. Normalize to versioned release names.
  rename "adbkit-amd64-installer.exe" "adbkit-$VERSION-windows-amd64-installer.exe"
  rename "adbkit-arm64-installer.exe" "adbkit-$VERSION-windows-arm64-installer.exe"
  rename "adbkit-installer.exe" "adbkit-$VERSION-windows-amd64-installer.exe"
  rename "adbkit-windows-amd64-installer.exe" "adbkit-$VERSION-windows-amd64-installer.exe"
  rename "adbkit-windows-arm64-installer.exe" "adbkit-$VERSION-windows-arm64-installer.exe"

  # Fallback: any leftover unversioned *-installer.exe that matches arch pattern
  for arch in amd64 arm64; do
    local raw
    raw="$(find "$BIN_DIR" -maxdepth 1 -name \"adbkit-${arch}-installer.exe\" -printf '%f\n' | head -n 1)"
    if [ -n "$raw" ] && [ "$raw" != "adbkit-$VERSION-windows-${arch}-installer.exe" ]; then
      rename "$raw" "adbkit-$VERSION-windows-${arch}-installer.exe"
    fi
  done
}

rename_linux() {
  # Bundled AppImage: take whatever wails emits, excluding the lite build
  # (already versioned by scripts/build-appimage.sh) and any file renamed by a
  # previous run, so a repeat build never tries to rename a file onto itself.
  local bundled
  bundled="$(find "$BIN_DIR" -maxdepth 1 -name '*.AppImage' \
    ! -name '*-system.AppImage' \
    ! -name "adbkit-${VERSION}-*" \
    -printf '%f\n' | head -n 1)"
  if [ -z "$bundled" ]; then
    echo "Skipped bundled AppImage (not found in bin/)"
  else
    # Detect arch from filename if present, else default amd64
    local app_arch="x86_64"
    if [[ "$bundled" == *arm64* ]] || [[ "$bundled" == *aarch64* ]]; then
      app_arch="aarch64"
    fi
    rename "$bundled" "adbkit-$VERSION-linux-${app_arch}.AppImage"
  fi

  # nfpm outputs: arch-aware guards — future arm64 builds will appear as different names
  # Current amd64 targets:
  rename "adbkit.deb" "adbkit-${VERSION}_amd64.deb"
  rename "adbkit.rpm" "adbkit-${VERSION}-1.x86_64.rpm"
  rename "adbkit.pkg.tar.zst" "adbkit-${VERSION}-1-x86_64.pkg.tar.zst"
  # Future / alternative names wails/nfpm may emit:
  rename "adbkit_amd64.deb" "adbkit-${VERSION}_amd64.deb"
  rename "adbkit_arm64.deb" "adbkit-${VERSION}_arm64.deb"
  rename "adbkit.x86_64.rpm" "adbkit-${VERSION}-1.x86_64.rpm"
  rename "adbkit.aarch64.rpm" "adbkit-${VERSION}-1.aarch64.rpm"
  rename "adbkit-x86_64.pkg.tar.zst" "adbkit-${VERSION}-1-x86_64.pkg.tar.zst"
  rename "adbkit-aarch64.pkg.tar.zst" "adbkit-${VERSION}-1-aarch64.pkg.tar.zst"
}

case "$TARGET" in
  windows)
    rename_windows
    ;;
  linux)
    rename_linux
    ;;
  all)
    rename_windows
    rename_linux
    ;;
  *)
    echo "Error: unknown target '$TARGET' (want windows|linux|all)" >&2
    exit 1
    ;;
esac
