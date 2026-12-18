#!/bin/zsh
# 仅在用户执行此脚本时安装。客户端的运行状态变化时由 macOS 唤起，无常驻轮询进程。
set -eu
cd "${0:A:h}"
label=local.betterdots.reader
plist="$HOME/Library/LaunchAgents/$label.plist"
dest="$HOME/Library/Application Support/BetterDots"
source scripts/runtime.zsh
state="$HOME/Library/Application Support/CodexDreamSkinStudio/state.json"
for f in dots.mjs package.json src/connection.mjs dist/reader.js dist/THIRD-PARTY-NOTICES.txt LICENSE; do
  [[ -s "$f" ]] || { echo "缺少 $f，请解压完整发布包。"; exit 1; }
done
/bin/mkdir -p "$dest/dist" "$dest/src" "${plist:h}"
/bin/cp dots.mjs package.json LICENSE "$dest/"
/bin/cp src/connection.mjs "$dest/src/"
/bin/cp dist/reader.js dist/THIRD-PARTY-NOTICES.txt "$dest/dist/"
/usr/bin/plutil -create xml1 "$plist"
/usr/bin/plutil -insert Label -string "$label" "$plist"
/usr/bin/plutil -insert RunAtLoad -bool YES "$plist"
/usr/bin/plutil -insert ProgramArguments -array "$plist"
/usr/bin/plutil -insert ProgramArguments.0 -string "$runtime" "$plist"
/usr/bin/plutil -insert ProgramArguments.1 -string "$dest/dots.mjs" "$plist"
/usr/bin/plutil -insert ProgramArguments.2 -string --auto "$plist"
/usr/bin/plutil -insert WatchPaths -array "$plist"
/usr/bin/plutil -insert WatchPaths.0 -string "$state" "$plist"
/usr/bin/plutil -lint "$plist"
/bin/launchctl bootout "gui/$UID/$label" 2>/dev/null || true
/bin/launchctl bootstrap "gui/$UID" "$plist"
echo "已注册自动启用。打开 Dot 后双击「检查状态.command」确认窗口状态。双击「关闭阅读.command」可取消。"
