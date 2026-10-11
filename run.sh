#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

# Ensure server release binary exists
if [ ! -f "target/release/biosheet-server" ]; then
    echo "⚡ Compiling BioSheet 2.0 release binary..."
    cargo build --release -p biosheet-server
fi

# Free port 4567 if already in use
fuser -k 4567/tcp 2>/dev/null || true

# Start server daemon
echo "🚀 Starting BioSheet 2.0 Scientific Kernel daemon on port 4567..."
"$DIR/target/release/biosheet-server" &
SERVER_PID=$!

# Trap cleanup on script termination
trap "kill $SERVER_PID 2>/dev/null || true" EXIT INT TERM

sleep 0.5

# Launch in desktop standalone app mode
if command -v google-chrome &> /dev/null; then
    echo "🖥️ Launching BioSheet in Desktop App Mode..."
    google-chrome --app="http://127.0.0.1:4567" --new-window
elif command -v xdg-open &> /dev/null; then
    xdg-open "http://127.0.0.1:4567"
else
    echo "🌐 Access BioSheet 2.0 at http://127.0.0.1:4567"
    wait $SERVER_PID
fi
