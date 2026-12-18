#!/bin/zsh
set -eu
cd "${0:A:h}"
label=local.betterdots.reader
plist="$HOME/Library/LaunchAgents/$label.plist"
dest="$HOME/Library/Application Support/BetterDots"
if [[ -f "$plist" ]]; then
  if /bin/launchctl print "gui/$UID/$label" >/dev/null 2>&1; then
    /bin/launchctl bootout "gui/$UID/$label"
  fi
  /bin/rm -f "$plist" "$dest/src/connection.mjs" "$dest/LICENSE" "$dest/dist/THIRD-PARTY-NOTICES.txt" \
    "$dest/dist/reader.js" "$dest/dots.mjs" "$dest/package.json" "$dest/src/article.js" "$dest/src/reader.js" "$dest/src/reader.css"
  /bin/rmdir "$dest/dist" "$dest/src" "$dest" 2>/dev/null || true
  echo "已取消自动启用。"
fi
source scripts/runtime.zsh
exec "$runtime" dots.mjs --off
