#!/usr/bin/env bash
set -euo pipefail

APP_NAME="adbkit"
VERSION="${VERSION:-$(awk '/^info:/ {flag=1; next} flag && /version:/ {gsub(/.*version:[[:space:]]*"?|".*/,""); print; exit}' build/config.yml)}"
BUILD_DIR="bin"
APPIMAGE_TOOL="build/tools/appimagetool-x86_64.AppImage"
APPIMAGE_TOOL_VERSION="1.9.0"
APPIMAGE_TOOL_SHA256="82bb63fa4650444f1e6492496230b2d4ca8a82392c631255934a1e2d9bc92f08e"
APPIMAGE_OUT="build/AppImage-out"
DIST_DIR="bin"

if [ ! -f "$BUILD_DIR/$APP_NAME" ]; then
    echo "Error: Binary not found at $BUILD_DIR/$APP_NAME"
    echo "Run 'wails3 build' first."
    exit 1
fi

if [ ! -f "$APPIMAGE_TOOL" ]; then
    echo "Downloading appimagetool v$APPIMAGE_TOOL_VERSION..."
    mkdir -p "$(dirname "$APPIMAGE_TOOL")"
    curl -fSL -o "$APPIMAGE_TOOL" \
        "https://github.com/AppImage/appimagetool/releases/download/${APPIMAGE_TOOL_VERSION}/appimagetool-x86_64.AppImage"
    chmod +x "$APPIMAGE_TOOL"
fi

# Verify SHA256, skip if mismatch file is corrupted - re-download.
if command -v sha256sum >/dev/null 2>&1; then
    ACTUAL=$(sha256sum "$APPIMAGE_TOOL" | awk '{print $1}')
    if [ "$ACTUAL" != "$APPIMAGE_TOOL_SHA256" ]; then
        echo "AppImageTool checksum mismatch: expected $APPIMAGE_TOOL_SHA256, got $ACTUAL"
        echo "Attempting to re-download..."
        rm -f "$APPIMAGE_TOOL"
        curl -fSL -o "$APPIMAGE_TOOL" \
            "https://github.com/AppImage/appimagetool/releases/download/${APPIMAGE_TOOL_VERSION}/appimagetool-x86_64.AppImage"
        chmod +x "$APPIMAGE_TOOL"
        ACTUAL2=$(sha256sum "$APPIMAGE_TOOL" | awk '{print $1}')
        if [ "$ACTUAL2" != "$APPIMAGE_TOOL_SHA256" ]; then
            echo "Still mismatched after re-download: $ACTUAL2"
            exit 1
        fi
    fi
fi

rm -rf "$APPIMAGE_OUT"
APPDIR="$APPIMAGE_OUT/$APP_NAME.AppDir"
mkdir -p "$APPDIR/usr/bin"
mkdir -p "$APPDIR/usr/share/applications"
mkdir -p "$APPDIR/usr/share/icons/hicolor/256x256/apps"

cp "$BUILD_DIR/$APP_NAME" "$APPDIR/usr/bin/"
cp "build/linux/com.drenzzz.adbkit.desktop" "$APPDIR/"
cp "build/appicon.png" "$APPDIR/com.drenzzz.adbkit.png"
cp "build/appicon.png" "$APPDIR/usr/share/icons/hicolor/256x256/apps/com.drenzzz.adbkit.png"

cat > "$APPDIR/AppRun" << 'APPRUN'
#!/usr/bin/env bash
SELF=$(readlink -f "$0")
HERE=${SELF%/*}
export PATH="${HERE}/usr/bin:${PATH}"
export LD_LIBRARY_PATH="${HERE}/usr/lib:${LD_LIBRARY_PATH:-}"
exec "${HERE}/usr/bin/adbkit" "$@"
APPRUN
chmod +x "$APPDIR/AppRun"

mkdir -p "$DIST_DIR"
OUTPUT="$DIST_DIR/$APP_NAME-$VERSION-linux-x86_64-system.AppImage"
ARCH=x86_64 "$APPIMAGE_TOOL" "$APPDIR" "$OUTPUT"
echo "AppImage: $OUTPUT"
