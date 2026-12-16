#!/usr/bin/env bash
# Stuurt scripts/.kvvw-crawl.js in stukjes naar de open pagina en start de crawl.
set -euo pipefail
cd "$(dirname "$0")/.."
export PWCLI="C:/Users/bojan/.config/opencode/skills/playwright/scripts/playwright_cli.sh"

B64=$(node -e 'const s=require("fs").readFileSync("scripts/.kvvw-crawl.js","utf8").replace(/\s*\n\s*/g," ").trim(); process.stdout.write(Buffer.from(s).toString("base64"))')
TOTAL=${#B64}
echo "code: $TOTAL tekens base64"

i=0
while [ -n "$B64" ]; do
  PIECE=${B64:0:1200}
  B64=${B64:1200}
  "$PWCLI" eval "() => { window.__kvvwSrc = (window.__kvvwSrc || \"\") + \"$PIECE\"; return window.__kvvwSrc.length; }" >/dev/null 2>&1 || echo "stuk $i faalde"
  i=$((i + 1))
done
echo "stukken: $i"

"$PWCLI" run-code 'async (page) => { const b64 = await page.evaluate(() => window.__kvvwSrc); const code = await page.evaluate((b) => atob(b), b64); return await page.evaluate("(" + code + ")()"); }' 2>&1 | head -6
