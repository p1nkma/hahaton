#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PORT="${1:-8080}"
echo "Запуск КиберЩит-55 на http://127.0.0.1:${PORT} ..."
exec python3 run.py --port "${PORT}"
