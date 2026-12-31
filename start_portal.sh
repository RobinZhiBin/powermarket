#!/usr/bin/env bash
# ==============================================================================
# start_portal.sh — PMS·LAB 新能源电力现货市场与交易研学系统本地启动器
# 用法：
#   ./start_portal.sh            # 自动检测端口启动本地服务并打开浏览器
#   ./start_portal.sh --rebuild  # 先重新扫描工作区刷新 catalog.js，再启动服务
#   ./start_portal.sh --no-open  # 仅启动服务，不自动打开浏览器
# ==============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

REBUILD=0
NO_OPEN=0
PREFERRED_PORT=8765

for arg in "$@"; do
  case "$arg" in
    --rebuild|-r) REBUILD=1 ;;
    --no-open|-n) NO_OPEN=1 ;;
    --port=*) PREFERRED_PORT="${arg#*=}" ;;
    *) ;;
  esac
done

if [[ ! -f "portal/data/catalog.js" || "$REBUILD" -eq 1 ]]; then
  echo "[PMS·LAB] 正在扫描工作区生成离线目录索引 portal/data/catalog.js ..."
  python3 portal/build_catalog.py
fi

PORT="$(python3 - "$PREFERRED_PORT" <<'PY'
import socket, sys
start = int(sys.argv[1])
for p in range(start, start + 30):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", p))
            print(p)
            sys.exit(0)
        except OSError:
            continue
sys.exit(1)
PY
)"

URL="http://127.0.0.1:${PORT}/index.html"

echo "========================================================================"
echo "  PMS·LAB | 新能源电力现货市场与交易研学系统"
echo "  访问地址 : ${URL}"
echo "  工作目录 : ${ROOT_DIR}"
echo "  停止服务 : 按 Ctrl+C"
echo "========================================================================"

if [[ "$NO_OPEN" -eq 0 ]]; then
  if command -v open >/dev/null 2>&1; then
    (sleep 0.6 && open "$URL") &
  elif command -v xdg-open >/dev/null 2>&1; then
    (sleep 0.6 && xdg-open "$URL") &
  fi
fi

exec python3 -m http.server "$PORT" --bind 127.0.0.1
