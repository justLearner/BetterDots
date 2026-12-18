# 由各个 .command 在项目根目录加载。Finder 启动的终端可能没有开发者的 PATH。
typeset -a runtimes
runtimes=(/Applications/{ChatGPT,Codex}.app/Contents/Resources/node
  "$HOME"/Applications/{ChatGPT,Codex}.app/Contents/Resources/node
  "${commands[node]:-}" /opt/homebrew/bin/node /usr/local/bin/node)
runtime=''
for candidate in "${runtimes[@]}"; do
  [[ -x "$candidate" && -f "$candidate" ]] || continue
  if "$candidate" -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22 || a===22 && b>=4 ? 0 : 1)' 2>/dev/null; then
    runtime="$candidate"
    break
  fi
done
if [[ -z "$runtime" ]]; then
  echo "未找到 Node.js 22.4 以上版本。请检查客户端安装位置，或单独安装 Node.js。" >&2
  exit 1
fi
