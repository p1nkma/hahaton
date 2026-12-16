#!/usr/bin/env python3
"""Единая точка запуска платформы «КиберЩит-55» (Модули А-Г + Модуль Д).
Не требует сторонних библиотек: достаточно Python 3.8+.
"""

import argparse
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.server import run_server


def main() -> None:
    parser = argparse.ArgumentParser(description="Запуск платформы «КиберЩит-55»")
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"), help="IP-адрес привязки (по умолчанию 127.0.0.1)")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8080")), help="HTTP-порт (по умолчанию 8080 или PORT)")
    args = parser.parse_args()
    run_server(port=args.port, host=args.host)


if __name__ == "__main__":
    main()
