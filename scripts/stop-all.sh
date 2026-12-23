#!/bin/bash
# Stops the servers that start-all.sh started in this checkout. Other checkouts,
# worktrees and test runs are left alone.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_FILE="$ROOT/.dev-stack.pid"
PID="$(cat "$PID_FILE" 2>/dev/null)"

# A crash can leave the file behind, and the system may have reused the number
if [ -z "$PID" ] || ! ps -p "$PID" -o command= | grep -q "start-all.sh"; then
    rm -f "$PID_FILE"
    echo "No dev servers from this checkout are running."
    exit 0
fi

echo "Shutting down dev servers..."
# Bash runs a trap only once its foreground child has exited, so stop the
# children as well as the script
kill -TERM "$PID"
pkill -TERM -P "$PID"
echo "Done."
