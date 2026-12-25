#!/bin/bash
# Starts the Cloudflare Worker API (wrangler dev, port 8787) and the Vite frontend (port 5173).
# Ctrl+C, or stop-all.sh from another terminal, stops both and nothing else.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_FILE="$ROOT/.dev-stack.pid"
API_PORT=8787

cleanup() {
    trap - EXIT INT TERM
    kill -TERM -- "-$API_PID" 2>/dev/null
    rm -f "$PID_FILE"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Starting Worker API..."
# Job control gives the API its own process group, so cleanup reaches wrangler's
# children too. A background group that reads the terminal is suspended, hence
# /dev/null. It is off again for Vite, which needs the terminal for its shortcuts.
set -m
(cd "$ROOT/worker" && exec npm run dev) < /dev/null &
API_PID=$!
set +m
echo $$ > "$PID_FILE"

echo "Waiting for API on port ${API_PORT}..."
COUNT=0
while ! curl -s "http://localhost:${API_PORT}/health" > /dev/null; do
    sleep 1
    COUNT=$((COUNT+1))
    if [ $COUNT -ge 30 ]; then echo "API failed to start in time."; exit 1; fi
done
echo "API is up!"

cd "$ROOT" && npm run dev
