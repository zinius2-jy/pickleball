#!/usr/bin/env bash
# Runs the browser test page in headless Chrome and reports failures.
cd "$(dirname "$0")/.."
PORT=8765
python -m http.server $PORT >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for i in $(seq 1 30); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 0.2; done
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
OUT=$("$CHROME" --headless=new --disable-gpu --no-first-run --user-data-dir="$(mktemp -d)" \
  --virtual-time-budget=10000 --dump-dom "http://localhost:$PORT/tests/index.html?$(date +%s)" 2>/dev/null)
echo "$OUT" | grep -E '^(FAIL|RESULT)' | sed 's/&gt;/>/g; s/&lt;/</g; s/&amp;/\&/g'
echo "$OUT" | grep -q 'RESULT passed=[0-9]* failed=0' || exit 1
