#!/usr/bin/env bash
set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "🚀 Building BioSheet 2.0 Distribution Packages..."
echo "📂 Project root: $PROJECT_ROOT"

# 1. Build frontend bundle
echo "📦 Step 1: Building production frontend..."
cd "$PROJECT_ROOT/biosheet-desktop"
npm run build

# 2. Build Rust release binaries (Server & Native GPU)
echo "🦀 Step 2: Compiling Rust release binaries..."
cd "$PROJECT_ROOT"
cargo build --release -p biosheet-server -p biosheet-native

# 3. Create dist staging area
DIST_DIR="$PROJECT_ROOT/dist"
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR/bin" "$DIST_DIR/share/applications" "$DIST_DIR/share/icons/hicolor/scalable/apps"

cp "$PROJECT_ROOT/target/release/biosheet-server" "$DIST_DIR/bin/biosheet"
cp "$PROJECT_ROOT/target/release/biosheet-native" "$DIST_DIR/bin/biosheet-native"
chmod +x "$DIST_DIR/bin/biosheet" "$DIST_DIR/bin/biosheet-native"
strip "$DIST_DIR/bin/biosheet" "$DIST_DIR/bin/biosheet-native" 2>/dev/null || true

cp "$PROJECT_ROOT/assets/biosheet.svg" "$DIST_DIR/share/icons/hicolor/scalable/apps/biosheet.svg"

# 4. Generate Desktop Entries
cat << 'EOF' > "$DIST_DIR/share/applications/biosheet.desktop"
[Desktop Entry]
Version=1.0
Type=Application
Name=BioSheet 2.0 (Web Desktop)
GenericName=Scientific Spreadsheet
Comment=Laboratory Scientific Spreadsheet & Bio-Kinetics Engine
Exec=biosheet --open
Icon=biosheet
Terminal=false
Categories=Science;Education;Office;Spreadsheet;
Keywords=biology;spreadsheet;kinetics;ecology;science;genetics;
StartupNotify=true
EOF

cat << 'EOF' > "$DIST_DIR/share/applications/biosheet-native.desktop"
[Desktop Entry]
Version=1.0
Type=Application
Name=BioSheet 2.0 Native (GPU)
GenericName=Scientific Spreadsheet
Comment=Hardware-Accelerated Pure Rust Laboratory Spreadsheet (15 MB RAM, 120 FPS)
Exec=biosheet-native
Icon=biosheet
Terminal=false
Categories=Science;Education;Office;Spreadsheet;
Keywords=biology;spreadsheet;kinetics;ecology;science;gpu;rust;
StartupNotify=true
EOF

# 5. Create Standalone User-Installer Script
cat << 'EOF' > "$DIST_DIR/install.sh"
#!/usr/bin/env bash
set -e
echo "🧪 Installing BioSheet 2.0 (Native GPU & Web Desktop) for current user..."

INSTALL_BIN="$HOME/.local/bin"
INSTALL_APPS="$HOME/.local/share/applications"
INSTALL_ICONS="$HOME/.local/share/icons/hicolor/scalable/apps"

mkdir -p "$INSTALL_BIN" "$INSTALL_APPS" "$INSTALL_ICONS"

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cp "$DIR/bin/biosheet" "$INSTALL_BIN/biosheet"
cp "$DIR/bin/biosheet-native" "$INSTALL_BIN/biosheet-native"
chmod +x "$INSTALL_BIN/biosheet" "$INSTALL_BIN/biosheet-native"

cp "$DIR/share/icons/hicolor/scalable/apps/biosheet.svg" "$INSTALL_ICONS/biosheet.svg"
cp "$DIR/share/applications/biosheet.desktop" "$INSTALL_APPS/biosheet.desktop"
cp "$DIR/share/applications/biosheet-native.desktop" "$INSTALL_APPS/biosheet-native.desktop"

# Ensure ~/.local/bin in PATH
if ! echo "$PATH" | grep -q "$INSTALL_BIN"; then
  echo "export PATH=\"\$HOME/.local/bin:\$PATH\"" >> "$HOME/.bashrc"
fi

update-desktop-database "$INSTALL_APPS" 2>/dev/null || true
gtk-update-icon-cache "$HOME/.local/share/icons/hicolor" 2>/dev/null || true

echo "✅ BioSheet 2.0 successfully installed!"
echo "👉 Launch Pure Rust GPU Edition: biosheet-native"
echo "👉 Launch Web Desktop Edition:    biosheet --open"
echo "👉 Or launch from your Desktop Application Menu!"
EOF
chmod +x "$DIST_DIR/install.sh"

# 6. Build Debian Package (.deb)
echo "📦 Step 3: Generating Debian Package (.deb)..."
DEB_STAGING="$PROJECT_ROOT/target/deb_staging"
rm -rf "$DEB_STAGING"
mkdir -p "$DEB_STAGING/DEBIAN"
mkdir -p "$DEB_STAGING/usr/local/bin"
mkdir -p "$DEB_STAGING/usr/share/applications"
mkdir -p "$DEB_STAGING/usr/share/icons/hicolor/scalable/apps"

cat << 'EOF' > "$DEB_STAGING/DEBIAN/control"
Package: biosheet
Version: 2.0.0
Section: science
Priority: optional
Architecture: amd64
Maintainer: Rohith <rohith@student.apu.edu.in>
Description: High-Precision Laboratory Scientific Spreadsheet
 BioSheet 2.0 is an offline-first scientific laboratory spreadsheet
 powered by a compiled Rust mathematical core utilizing Neumaier compensated
 summation algorithms, reactive dependency graphs, and biological kinetics.
 Includes both pure Rust GPU immediate-mode (biosheet-native) and embedded web desktop.
EOF

cp "$DIST_DIR/bin/biosheet" "$DEB_STAGING/usr/local/bin/biosheet"
cp "$DIST_DIR/bin/biosheet-native" "$DEB_STAGING/usr/local/bin/biosheet-native"
cp "$DIST_DIR/share/applications/biosheet.desktop" "$DEB_STAGING/usr/share/applications/biosheet.desktop"
cp "$DIST_DIR/share/applications/biosheet-native.desktop" "$DEB_STAGING/usr/share/applications/biosheet-native.desktop"
cp "$DIST_DIR/share/icons/hicolor/scalable/apps/biosheet.svg" "$DEB_STAGING/usr/share/icons/hicolor/scalable/apps/biosheet.svg"

dpkg-deb --build "$DEB_STAGING" "$DIST_DIR/biosheet_2.0.0_amd64.deb"

# 7. Build Portable Tarball (.tar.gz)
echo "📦 Step 4: Generating Portable Tarball..."
cd "$DIST_DIR"
tar -czf "$DIST_DIR/biosheet-2.0-linux-x86_64.tar.gz" bin/ share/ install.sh

echo "🎉 All distribution packages successfully created!"
ls -lh "$DIST_DIR"/*.deb "$DIST_DIR"/*.tar.gz "$DIST_DIR/bin/"*
