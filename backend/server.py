"""HTTP-сервер и REST API платформы «КиберЩит-55».
Реализовано на стандартной библиотеке Python 3 (без внешних зависимостей).
"""

import base64
import binascii
import csv
import datetime as dt
import hashlib
import io
import json
import math
import mimetypes
import os
import secrets
import sqlite3
import sys
import threading
import time
import urllib.request
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, unquote, urlparse

from backend.db import (
    BASE_DIR,
    CSV_REGISTRY_PATH,
    compute_company_ratings,
    get_conn,
    hash_password,
    init_schema,
    parse_appendix1_dates,
    parse_registry_csv,
    seed_database,
    verify_password,
)

APP_WEB_DIR = BASE_DIR / "app_web"


def now_omst_dt() -> dt.datetime:
    tz = dt.timezone(dt.timedelta(hours=6))
    return dt.datetime.now(tz)


def now_omst_str() -> str:
    return now_omst_dt().strftime("%Y-%m-%d %H:%M")


def parse_omst_dt(raw: Optional[str]) -> Optional[dt.datetime]:
    if not raw:
        return None
    tz = dt.timezone(dt.timedelta(hours=6))
    s = str(raw).strip()
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M"):
        try:
            return dt.datetime.strptime(s[:19], fmt).replace(tzinfo=tz)
        except Exception:
            pass
    try:
        d = dt.datetime.fromisoformat(s)
        return d if d.tzinfo else d.replace(tzinfo=tz)
    except Exception:
        return None


def expire_stale_claims(conn: sqlite3.Connection) -> int:
    """Автоматический возврат в общий пул просроченных (> ttl_hours) обычных броней."""
    now_dt = now_omst_dt()
    rows = conn.execute(
        "SELECT id, claimed_at, ttl_hours FROM cyber_tasks WHERE bucket = 'mine' AND blind_exam = 0 AND claimed_at IS NOT NULL AND ttl_hours > 0"
    ).fetchall()
    expired_ids: List[str] = []
    for r in rows:
        cd = parse_omst_dt(r["claimed_at"])
        if cd and (now_dt - cd) >= dt.timedelta(hours=int(r["ttl_hours"] or 24)):
            expired_ids.append(r["id"])
    if expired_ids:
        ph = ",".join("?" for _ in expired_ids)
        conn.execute(
            f"UPDATE cyber_tasks SET bucket = 'available', assigned_user_id = NULL, assigned_name = NULL, claimed_at = NULL, ttl_hours = 24 WHERE id IN ({ph})",
            expired_ids,
        )
        conn.commit()
    return len(expired_ids)


def extract_artifact_sha256(body: Dict[str, Any], fallback_seed: str) -> Tuple[str, int, Optional[str]]:
    b64 = body.get("artifact_base64")
    if b64 is not None and str(b64).strip():
        try:
            raw_bytes = base64.b64decode(str(b64).strip(), validate=True)
        except (binascii.Error, ValueError):
            return "", 0, "Некорректные бинарные данные файла (ожидается base64)"
        if not raw_bytes:
            return "", 0, "Передан пустой бинарный файл сборки"
        return hashlib.sha256(raw_bytes).hexdigest(), 0, None

    artifact = body.get("artifact_content")
    if artifact is not None and str(artifact).strip():
        return hashlib.sha256(str(artifact).encode("utf-8")).hexdigest(), 0, None

    return hashlib.sha256(fallback_seed.encode("utf-8")).hexdigest(), 1, None


EXPECTED_RUBRIC_IDS = ["c1", "c2", "c3", "c4", "c5", "c6"]


def validate_rubric(rubric: Any) -> Tuple[Optional[List[Dict[str, Any]]], Optional[int], Optional[str]]:
    if not isinstance(rubric, list) or len(rubric) != len(EXPECTED_RUBRIC_IDS):
        return None, None, "Рубрика должна содержать ровно 6 критериев (c1-c6)"
    seen = set()
    clean: List[Dict[str, Any]] = []
    score = 0
    for item in rubric:
        if not isinstance(item, dict):
            return None, None, "Некорректный формат элемента рубрики"
        cid = str(item.get("id") or "").strip()
        if cid not in EXPECTED_RUBRIC_IDS or cid in seen:
            return None, None, "Недопустимый или дублирующийся идентификатор критерия (ожидаются c1-c6)"
        checked = item.get("checked")
        if not isinstance(checked, bool):
            return None, None, "Поле checked для каждого критерия должно быть булевым"
        seen.add(cid)
        if checked:
            score += 1
        clean.append({"id": cid, "label": str(item.get("label") or cid), "checked": checked})
    return clean, score, None


def mask_api_key(raw: str) -> str:
    s = (raw or "").strip()
    if not s:
        return ""
    if len(s) <= 8:
        return "*" * len(s)
    return s[:4] + "..." + s[-4:]


def get_polza_config(conn: sqlite3.Connection) -> Dict[str, Any]:
    rows = {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM app_settings WHERE key LIKE 'polza_%'").fetchall()}
    env_key = os.environ.get("POLZA_API_KEY", "").strip()
    db_key = (rows.get("polza_api_key") or "").strip()
    api_key = env_key or db_key
    base_url = os.environ.get("POLZA_BASE_URL", "").strip() or (rows.get("polza_base_url") or "").strip() or "https://polza.ai/api/v1"
    model = os.environ.get("POLZA_MODEL", "").strip() or (rows.get("polza_model") or "").strip() or "openai/gpt-4o-mini"
    return {
        "api_key": api_key,
        "base_url": base_url,
        "model": model,
        "source": "env" if env_key else ("sqlite" if db_key else "none"),
    }


def call_polza_ai(cfg: Dict[str, Any], system_prompt: str, user_prompt: str) -> Tuple[Optional[str], Optional[str]]:
    api_key = cfg.get("api_key") or ""
    if not api_key:
        return None, "API-ключ Polza AI не задан"
    url = cfg["base_url"].rstrip("/") + "/chat/completions"
    payload = {
        "model": cfg["model"],
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.3,
        "max_tokens": 550,
    }
    raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=raw,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "CyberShield55-PolzaClient/2.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=18) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        choices = data.get("choices") or []
        if choices and isinstance(choices[0], dict):
            msg = choices[0].get("message") or {}
            txt = (msg.get("content") or "").strip()
            if txt:
                return txt, None
        return None, "Пустой ответ от Polza AI"
    except urllib.error.HTTPError as exc:
        return None, f"Polza AI HTTP {exc.code}"
    except Exception as exc:
        return None, f"Polza AI недоступен ({exc})"


def parse_int(val: Any, default: int = 0) -> int:
    try:
        return int(val)
    except Exception:
        return default


def parse_float(val: Any) -> Optional[float]:
    try:
        v = float(val)
        return None if (math.isnan(v) or math.isinf(v)) else v
    except Exception:
        return None


def extract_token(handler: BaseHTTPRequestHandler) -> Optional[str]:
    auth_hdr = handler.headers.get("Authorization", "")
    if auth_hdr.startswith("Bearer "):
        return auth_hdr[7:].strip()
    raw_cookie = handler.headers.get("Cookie", "")
    if raw_cookie:
        c = cookies.SimpleCookie()
        try:
            c.load(raw_cookie)
            if "cs_session" in c:
                return c["cs_session"].value
        except Exception:
            pass
    return None


def get_current_user(conn: sqlite3.Connection, handler: BaseHTTPRequestHandler) -> Optional[Dict[str, Any]]:
    token = extract_token(handler)
    if not token:
        return None
    row = conn.execute(
        """
        SELECT u.id, u.username, u.full_name, u.role, u.org_name, u.company_inn, u.active, s.expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND u.active = 1
        """,
        (token,),
    ).fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "username": row["username"],
        "full_name": row["full_name"],
        "role": row["role"],
        "org_name": row["org_name"],
        "company_inn": row["company_inn"],
    }


def apply_registry_sync(
    conn: sqlite3.Connection,
    raw_bytes: bytes,
    source_type: str,
    source_url: str,
    message: str,
) -> Dict[str, Any]:
    """Валидирует полный CSV и синхронизирует действующие компании Омской области,
    исключая отсутствующие/утратившие аккредитацию компании в единой транзакции.
    """
    companies = parse_registry_csv(raw_bytes)  # бросает ValueError если CSV невалиден
    total_lines = max(0, len(raw_bytes.splitlines()) - 1)
    now_s = now_omst_str()
    new_inns = [c["inn"] for c in companies]

    with conn:
        for c in companies:
            conn.execute(
                """
                INSERT INTO it_companies (inn, registry_id, ogrn, ogrn_truncated, name, decision_date, decision_number, status, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(inn) DO UPDATE SET
                    name = excluded.name,
                    ogrn = excluded.ogrn,
                    ogrn_truncated = excluded.ogrn_truncated,
                    decision_date = excluded.decision_date,
                    decision_number = excluded.decision_number,
                    status = 'Действует',
                    updated_at = excluded.updated_at
                """,
                (c["inn"], c["registry_id"], c["ogrn"], c["ogrn_truncated"], c["name"], c["decision_date"], c["decision_number"], c["status"], now_s),
            )

        if new_inns:
            placeholders = ",".join("?" for _ in new_inns)
            cur_ex = conn.execute(
                f"UPDATE it_companies SET status = 'Исключена', updated_at = ? WHERE status = 'Действует' AND inn NOT IN ({placeholders})",
                [now_s, *new_inns],
            )
            excluded_count = cur_ex.rowcount
        else:
            cur_ex = conn.execute(
                "UPDATE it_companies SET status = 'Исключена', updated_at = ? WHERE status = 'Действует'",
                (now_s,),
            )
            excluded_count = cur_ex.rowcount

        conn.execute(
            "INSERT INTO sync_log (source_type, source_url, total_scanned, omsk_active_count, excluded_count, message, synced_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (source_type, source_url, total_lines, len(companies), excluded_count, message, now_s),
        )

    return {
        "source_type": source_type,
        "total_scanned": total_lines,
        "omsk_active_count": len(companies),
        "excluded_count": excluded_count,
        "message": message,
        "synced_at": now_s,
    }


def validate_event_data(conn: sqlite3.Connection, data: Dict[str, Any], user: Dict[str, Any]) -> Tuple[Dict[str, Any], Optional[str]]:
    title = (data.get("title") or "").strip()
    participants = (data.get("participants") or "").strip()
    responsible_org = (data.get("responsible_org") or "").strip() or (user.get("org_name") or "").strip()
    month_period = (data.get("month_period") or "").strip() or "Без периода"
    date_range_text = (data.get("date_range_text") or "").strip()

    if not title or len(title) < 3:
        return {}, "Наименование мероприятия должно содержать не менее 3 символов"
    if not participants:
        return {}, "Укажите целевую аудиторию / участников мероприятия"
    if not responsible_org:
        return {}, "Укажите ответственную организацию"

    sd = (data.get("start_date") or "").strip()
    ed = (data.get("end_date") or "").strip()
    if not sd:
        if not date_range_text:
            return {}, "Укажите дату начала и окончания мероприятия"
        sd, ed_parsed, _ = parse_appendix1_dates(month_period, date_range_text)
        if not ed:
            ed = ed_parsed
    if not ed:
        ed = sd

    try:
        sd_d = dt.date.fromisoformat(sd)
        ed_d = dt.date.fromisoformat(ed)
    except Exception:
        return {}, "Некорректный формат дат (ожидается YYYY-MM-DD)"

    if ed_d < sd_d:
        return {}, "Дата окончания мероприятия не может быть раньше даты начала"

    actual_span = (ed_d - sd_d).days + 1
    if "duration_days" in data and data.get("duration_days") not in (None, ""):
        req_days = parse_int(data.get("duration_days"), -1)
        if req_days < 1 or req_days > actual_span:
            return {}, f"Продолжительность должна быть от 1 до {actual_span} дн. согласно указанным датам"
        duration_days = req_days
    else:
        duration_days = actual_span

    if not date_range_text:
        date_range_text = sd if sd == ed else f"{sd} - {ed}"

    raw_inn = (data.get("company_inn") or "").strip()
    inn = raw_inn or None
    if inn:
        comp = conn.execute("SELECT inn, status FROM it_companies WHERE inn = ?", (inn,)).fetchone()
        if not comp or comp["status"] != "Действует":
            return {}, f"Организация с ИНН {inn} не найдена среди действующих ИТ-компаний региона"

    return {
        "order_no": (data.get("order_no") or "-").strip(),
        "month_period": month_period,
        "title": title,
        "date_range_text": date_range_text,
        "start_date": sd,
        "end_date": ed,
        "duration_days": duration_days,
        "participants": participants,
        "description": (data.get("description") or "").strip(),
        "responsible_org": responsible_org,
        "company_inn": inn,
    }, None


class CyberShieldHandler(BaseHTTPRequestHandler):
    server_version = "CyberShield55/2.0"

    def log_message(self, format: str, *args: Any) -> None:
        if args and len(args) >= 2 and str(args[1]).startswith(("4", "5")):
            sys.stderr.write(f"[HTTP] {self.address_string()} - {format % args}\n")

    def send_json(self, code: int, payload: Any, extra_headers: Optional[Dict[str, str]] = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_bytes(self, code: int, data: bytes, content_type: str, extra_headers: Optional[Dict[str, str]] = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def read_json_body(self) -> Dict[str, Any]:
        length = parse_int(self.headers.get("Content-Length", "0"), 0)
        if length <= 0 or length > 20 * 1024 * 1024:
            return {}
        raw = self.rfile.read(length)
        if not raw:
            return {}
        return json.loads(raw.decode("utf-8"))

    def require_roles(self, conn: sqlite3.Connection, allowed: List[str]) -> Optional[Dict[str, Any]]:
        user = get_current_user(conn, self)
        if not user:
            self.send_json(401, {"error": "Требуется авторизация"})
            return None
        if user["role"] not in allowed:
            self.send_json(403, {"error": f"Недостаточно прав (требуется роль: {', '.join(allowed)})"})
            return None
        return user

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        conn = get_conn()
        try:
            if path == "/api/health":
                self.send_json(200, {"status": "ok", "db": "sqlite", "omst_time": now_omst_str()})
                return

            if path == "/api/auth/me":
                user = get_current_user(conn, self)
                self.send_json(200, {"authenticated": bool(user), "user": user})
                return

            if path == "/api/admin/users":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                rows = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT id, username, full_name, role, org_name, company_inn, active, created_at FROM users ORDER BY id ASC"
                    ).fetchall()
                ]
                self.send_json(200, {"users": rows})
                return

            if path == "/api/admin/ai-config":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                cfg = get_polza_config(conn)
                self.send_json(200, {
                    "configured": bool(cfg["api_key"]),
                    "source": cfg["source"],
                    "key_hint": mask_api_key(cfg["api_key"]),
                    "base_url": cfg["base_url"],
                    "model": cfg["model"],
                })
                return

            if path == "/api/events/template.csv":
                buf = io.StringIO()
                writer = csv.writer(buf, delimiter=";")
                writer.writerow(["Месяц", "№ п/п", "Наименование", "Сроки", "Дата начала", "Дата окончания", "Участники", "Описание", "Ответственные", "ИНН компании"])
                writer.writerow(["Январь 2027 г.", "1.", "Интенсив по безопасному веб-API и DevSecOps", "25 - 27 января 2027 г.", "2027-01-25", "2027-01-27", "Студенты СПО/ПОО, студенты вузов", "Практикум по проверке токенов и SQL-инъекций", "ООО «Сатори Партнер»", "5504087176"])
                raw = ("\ufeff" + buf.getvalue()).encode("utf-8")
                self.send_bytes(200, raw, "text/csv; charset=utf-8", {"Content-Disposition": 'attachment; filename="events_template.csv"'})
                return

            if path == "/api/external/events-feed":
                self.send_json(200, {
                    "source": "Омский региональный агрегатор ИТ-событий (API feed)",
                    "items": [
                        {
                            "month_period": "Январь 2027 г.",
                            "order_no": "3.",
                            "title": "Практикум по архитектуре микросервисов и очередям сообщений",
                            "date_range_text": "28 - 30 января 2027 г.",
                            "start_date": "2027-01-28",
                            "end_date": "2027-01-30",
                            "participants": "Студенты вузов, специалисты ИТ",
                            "description": "Разбор реальных кейсов интеграции и отказоустойчивости от омских разработчиков.",
                            "responsible_org": "ООО «Сатори Партнер»",
                            "company_inn": "5504087176"
                        },
                        {
                            "month_period": "Февраль 2027 г.",
                            "order_no": "1.",
                            "title": "Турнир по тестированию на проникновение среди колледжей Омска",
                            "date_range_text": "18 - 19 февраля 2027 г.",
                            "start_date": "2027-02-18",
                            "end_date": "2027-02-19",
                            "participants": "Студенты СПО/ПОО",
                            "description": "Соревнование на изолированном учебном полигоне с оформлением отчетов.",
                            "responsible_org": "ООО «Сатори Партнер»",
                            "company_inn": "5504087176"
                        }
                    ]
                })
                return

            if path == "/api/events":
                self.handle_get_events(conn, qs)
                return

            if path == "/api/companies":
                self.handle_get_companies(conn, qs)
                return

            if path == "/api/companies/sync-status":
                logs = [dict(r) for r in conn.execute("SELECT * FROM sync_log ORDER BY id DESC LIMIT 10").fetchall()]
                self.send_json(200, {"sync_logs": logs})
                return

            if path == "/api/admin/ai-config":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                now_s = now_omst_str()
                if body.get("clear"):
                    conn.execute("DELETE FROM app_settings WHERE key IN ('polza_api_key', 'polza_model', 'polza_base_url')")
                else:
                    if "api_key" in body and str(body.get("api_key") or "").strip():
                        conn.execute(
                            "INSERT INTO app_settings (key, value, updated_at) VALUES ('polza_api_key', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                            (str(body["api_key"]).strip(), now_s),
                        )
                    if "model" in body and str(body.get("model") or "").strip():
                        conn.execute(
                            "INSERT INTO app_settings (key, value, updated_at) VALUES ('polza_model', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                            (str(body["model"]).strip(), now_s),
                        )
                    if "base_url" in body and str(body.get("base_url") or "").strip():
                        conn.execute(
                            "INSERT INTO app_settings (key, value, updated_at) VALUES ('polza_base_url', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                            (str(body["base_url"]).strip(), now_s),
                        )
                conn.commit()
                cfg = get_polza_config(conn)
                self.send_json(200, {
                    "ok": True,
                    "configured": bool(cfg["api_key"]),
                    "source": cfg["source"],
                    "key_hint": mask_api_key(cfg["api_key"]),
                    "base_url": cfg["base_url"],
                    "model": cfg["model"],
                })
                return

            if path == "/api/admin/weights":
                w = dict(conn.execute("SELECT * FROM rating_weights WHERE id = 1").fetchone())
                self.send_json(200, {"weights": w})
                return

            if path == "/api/cyber/state":
                user = get_current_user(conn, self)
                if not user:
                    self.send_json(401, {"error": "Требуется авторизация для доступа к рабочим данным"})
                    return
                self.handle_get_cyber_state(conn, user)
                return

            self.serve_static(path)
        finally:
            conn.close()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        conn = get_conn()
        try:
            body = self.read_json_body()

            if path == "/api/auth/login":
                username = (body.get("username") or "").strip()
                password = body.get("password") or ""
                row = conn.execute("SELECT * FROM users WHERE username = ? AND active = 1", (username,)).fetchone()
                if not row or not verify_password(password, row["password_hash"]):
                    self.send_json(401, {"error": "Неверный логин или пароль"})
                    return
                token = secrets.token_urlsafe(32)
                now_s = now_omst_str()
                exp_s = (dt.datetime.now() + dt.timedelta(days=7)).strftime("%Y-%m-%d %H:%M")
                conn.execute("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", (token, row["id"], now_s, exp_s))
                conn.commit()
                user_obj = {
                    "id": row["id"], "username": row["username"], "full_name": row["full_name"],
                    "role": row["role"], "org_name": row["org_name"], "company_inn": row["company_inn"]
                }
                self.send_json(200, {"user": user_obj, "token": token}, {
                    "Set-Cookie": f"cs_session={token}; Path=/; HttpOnly; SameSite=Lax"
                })
                return

            if path == "/api/auth/logout":
                tok = extract_token(self)
                if tok:
                    conn.execute("DELETE FROM sessions WHERE token = ?", (tok,))
                    conn.commit()
                self.send_json(200, {"ok": True}, {
                    "Set-Cookie": "cs_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"
                })
                return

            if path == "/api/admin/users":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                uname = (body.get("username") or "").strip()
                pwd = body.get("password") or ""
                fname = (body.get("full_name") or "").strip()
                role = (body.get("role") or "").strip()
                org = (body.get("org_name") or "").strip()
                inn = (body.get("company_inn") or "").strip() or None
                if not uname or len(pwd) < 4 or not fname or role not in ("admin", "moderator", "partner", "intern", "org_admin"):
                    self.send_json(400, {"error": "Заполните логин, пароль (от 4 символов), ФИО и корректную роль"})
                    return
                if inn:
                    comp = conn.execute("SELECT inn FROM it_companies WHERE inn = ? AND status = 'Действует'", (inn,)).fetchone()
                    if not comp:
                        self.send_json(400, {"error": f"ИНН {inn} не найден среди действующих ИТ-компаний региона"})
                        return
                try:
                    cur = conn.execute(
                        "INSERT INTO users (username, password_hash, full_name, role, org_name, company_inn, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
                        (uname, hash_password(pwd), fname, role, org, inn, now_omst_str()),
                    )
                    conn.commit()
                    self.send_json(201, {"id": cur.lastrowid, "username": uname, "full_name": fname, "role": role})
                except sqlite3.IntegrityError:
                    self.send_json(409, {"error": f"Пользователь с логином '{uname}' уже существует"})
                return

            if path == "/api/events":
                user = self.require_roles(conn, ["moderator", "admin"])
                if not user:
                    return
                clean, err = validate_event_data(conn, body, user)
                if err:
                    self.send_json(400, {"error": err})
                    return
                ev_id = self.insert_validated_event(conn, clean, is_demo=bool(body.get("is_demo")), status="published", source_type="moderator", user_id=user["id"])
                conn.commit()
                self.send_json(201, {"id": ev_id, "status": "published"})
                return

            if path == "/api/events/import":
                # Строго по ТЗ: импорт из внешнего источника доступен ТОЛЬКО роли Партнер!
                user = self.require_roles(conn, ["partner"])
                if not user:
                    return
                self.handle_import_events(conn, user, body)
                return

            if path.startswith("/api/events/") and path.endswith("/moderate"):
                user = self.require_roles(conn, ["moderator", "admin"])
                if not user:
                    return
                ev_id = parse_int(path.split("/")[3], 0)
                decision = body.get("decision")
                note = (body.get("note") or "").strip()
                if decision not in ("approve", "reject"):
                    self.send_json(400, {"error": "decision должен быть approve или reject"})
                    return
                row = conn.execute("SELECT id FROM events WHERE id = ?", (ev_id,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Мероприятие не найдено"})
                    return
                new_status = "published" if decision == "approve" else "rejected"
                conn.execute("UPDATE events SET status = ?, moderation_note = ? WHERE id = ?", (new_status, note, ev_id))
                conn.commit()
                self.send_json(200, {"id": ev_id, "status": new_status})
                return

            if path == "/api/companies/sync":
                user = self.require_roles(conn, ["admin", "moderator"])
                if not user:
                    return
                self.handle_sync_companies(conn, body)
                return

            # Контур «КиберЩит-55» (строго авторизованные + RBAC + владельцы)
            if path == "/api/cyber/projects":
                user = self.require_roles(conn, ["partner", "moderator", "admin"])
                if not user:
                    return
                pid = "proj-" + secrets.token_hex(3)
                title = (body.get("title") or "").strip()
                ver = (body.get("version") or "").strip() or "v1.0"
                if not title:
                    self.send_json(400, {"error": "Укажите название проекта"})
                    return
                sha, is_demo_sha, sha_err = extract_artifact_sha256(body, f"{title}|{ver}|{now_omst_str()}")
                if sha_err:
                    self.send_json(400, {"error": sha_err})
                    return

                now_s = now_omst_str()
                conn.execute(
                    """
                    INSERT INTO cyber_projects (id, title, owner_org, owner_user_id, kind, runtime_type, target_url, is_nda, latest_version, latest_sha256, sha256_is_demo, build_status, open_crit, open_high, passport_issued)
                    VALUES (?, ?, ?, ?, 'polygon', ?, ?, ?, ?, ?, ?, 'unverified', 0, 0, 0)
                    """,
                    (pid, title, user["org_name"] or user["full_name"], user["id"], body.get("runtime_type") or "URL + Docker", body.get("target_url") or "https://sandbox.omsk.local", 1 if body.get("is_nda") else 0, ver, sha, is_demo_sha),
                )
                conn.execute(
                    "INSERT INTO cyber_builds (project_id, version, sha256, sha256_is_demo, build_status, open_crit, open_high, uploaded_at) VALUES (?, ?, ?, ?, 'unverified', 0, 0, ?)",
                    (pid, ver, sha, is_demo_sha, now_s),
                )
                conn.commit()
                self.send_json(201, {"id": pid, "latest_version": ver, "latest_sha256": sha, "sha256_is_demo": bool(is_demo_sha), "build_status": "unverified"})
                return

            if path.startswith("/api/cyber/projects/") and path.endswith("/builds"):
                user = self.require_roles(conn, ["partner", "moderator", "admin"])
                if not user:
                    return
                pid = path.split("/")[4]
                proj = conn.execute("SELECT * FROM cyber_projects WHERE id = ?", (pid,)).fetchone()
                if not proj:
                    self.send_json(404, {"error": "Проект не найден"})
                    return
                if user["role"] == "partner" and proj["owner_user_id"] != user["id"] and proj["owner_org"] != user["org_name"]:
                    self.send_json(403, {"error": "Нельзя загружать сборки в чужой проект"})
                    return
                ver = (body.get("version") or "").strip()
                if not ver:
                    self.send_json(400, {"error": "Укажите номер сборки"})
                    return

                sha, is_demo_sha, sha_err = extract_artifact_sha256(body, f"{pid}|{ver}|{now_omst_str()}")
                if sha_err:
                    self.send_json(400, {"error": sha_err})
                    return

                now_s = now_omst_str()
                try:
                    conn.execute(
                        "INSERT INTO cyber_builds (project_id, version, sha256, sha256_is_demo, build_status, open_crit, open_high, uploaded_at) VALUES (?, ?, ?, ?, 'unverified', 0, 0, ?)",
                        (pid, ver, sha, is_demo_sha, now_s),
                    )
                except sqlite3.IntegrityError:
                    self.send_json(409, {"error": f"Сборка версии {ver} уже зарегистрирована в проекте"})
                    return

                # Новая сборка всегда начинается в состоянии 'unverified' (непроверенная)!
                conn.execute(
                    "UPDATE cyber_projects SET latest_version = ?, latest_sha256 = ?, sha256_is_demo = ?, build_status = 'unverified', open_crit = 0, open_high = 0, retested_at = NULL, retested_run_id = NULL, retest_evidence = NULL, passport_issued = 0, passport_kind = NULL WHERE id = ?",
                    (ver, sha, is_demo_sha, pid),
                )
                conn.commit()
                self.send_json(200, {"id": pid, "latest_version": ver, "latest_sha256": sha, "sha256_is_demo": bool(is_demo_sha), "build_status": "unverified"})
                return

            if path.startswith("/api/cyber/projects/") and path.endswith("/retest"):
                # Повторное тестирование проводит стажер L1 (только при активном назначении), модератор L2 или админ (НЕ Партнер!)
                user = self.require_roles(conn, ["intern", "moderator", "admin"])
                if not user:
                    return
                expire_stale_claims(conn)
                pid = path.split("/")[4]
                proj = conn.execute("SELECT * FROM cyber_projects WHERE id = ?", (pid,)).fetchone()
                if not proj:
                    self.send_json(404, {"error": "Проект не найден"})
                    return

                req_ver = (body.get("version") or "").strip()
                if not req_ver:
                    self.send_json(400, {"error": "Укажите проверяемую версию сборки (version)"})
                    return
                if req_ver != proj["latest_version"]:
                    self.send_json(409, {"error": f"Версия {req_ver} не является актуальной (текущая: {proj['latest_version']})"})
                    return

                if user["role"] == "intern":
                    assigned = conn.execute(
                        "SELECT id FROM cyber_tasks WHERE project_id = ? AND bucket = 'mine' AND blind_exam = 0 AND assigned_user_id = ?",
                        (pid, user["id"]),
                    ).fetchone()
                    if not assigned:
                        self.send_json(403, {"error": "Нет активной назначенной задачи для повторного тестирования этого проекта"})
                        return

                evidence_parts: List[str] = []
                rep_id = (body.get("report_id") or "").strip()
                if rep_id:
                    rep_row = conn.execute(
                        "SELECT id, summary, proofs_json FROM cyber_reports WHERE id = ? AND project_id = ?",
                        (rep_id, pid),
                    ).fetchone()
                    if not rep_row or not (rep_row["summary"] or "").strip():
                        self.send_json(400, {"error": "Указанный отчет не найден для этого проекта или не содержит описания"})
                        return
                    evidence_parts.append(f"report:{rep_id}")

                stand_log_id = body.get("stand_log_id")
                if stand_log_id is not None:
                    sl_row = conn.execute(
                        "SELECT id FROM cyber_stand_logs WHERE id = ? AND project_id = ?",
                        (parse_int(stand_log_id, -1), pid),
                    ).fetchone()
                    if not sl_row:
                        self.send_json(400, {"error": "Указанный лог стенда не найден для данного проекта"})
                        return
                    evidence_parts.append(f"stand_log:{sl_row['id']}")

                raw_ev = str(body.get("evidence") or "").strip()
                if raw_ev:
                    if len(raw_ev) < 8:
                        self.send_json(400, {"error": "Поле evidence должно содержать осмысленное подтверждение (минимум 8 символов)"})
                        return
                    evidence_parts.append(raw_ev)

                if not evidence_parts:
                    self.send_json(400, {"error": "Укажите доказательства повторной проверки: evidence (>= 8 символов), report_id или stand_log_id"})
                    return

                ev_text = " | ".join(evidence_parts)
                open_c = max(0, parse_int(body.get("open_crit"), 0))
                open_h = max(0, parse_int(body.get("open_high"), 0))
                new_status = "clean_retested" if (open_c == 0 and open_h == 0) else "tested_with_defects"
                run_id = "#ПР-" + secrets.token_hex(2).upper()
                now_s = now_omst_str()
                conn.execute(
                    "UPDATE cyber_projects SET build_status = ?, open_crit = ?, open_high = ?, retested_at = ?, retested_run_id = ?, retest_evidence = ?, passport_issued = 0, passport_kind = NULL WHERE id = ?",
                    (new_status, open_c, open_h, now_s, run_id, ev_text, pid),
                )
                conn.execute(
                    "UPDATE cyber_builds SET build_status = ?, open_crit = ?, open_high = ?, run_id = ?, retest_evidence = ?, passport_kind = NULL WHERE project_id = ? AND version = ?",
                    (new_status, open_c, open_h, run_id, ev_text, pid, proj["latest_version"]),
                )
                conn.commit()
                self.send_json(200, {"id": pid, "version": req_ver, "build_status": new_status, "run_id": run_id, "retested_at": now_s, "retest_evidence": ev_text, "open_crit": open_c, "open_high": open_h})
                return

            if path.startswith("/api/cyber/projects/") and path.endswith("/passport"):
                user = self.require_roles(conn, ["moderator", "admin"])
                if not user:
                    return
                pid = path.split("/")[4]
                row = conn.execute("SELECT * FROM cyber_projects WHERE id = ?", (pid,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Проект не найден"})
                    return
                if row["kind"] != "polygon":
                    self.send_json(400, {"error": "Киберпаспорт оформляется только для проектов сборок ПО"})
                    return
                if row["build_status"] != "clean_retested":
                    self.send_json(400, {"error": f"Нельзя выпустить Киберпаспорт для {row['latest_version']}: текущее состояние '{row['build_status']}' (требуется подтвержденная повторная проверка без уязвимостей)"})
                    return
                if row["open_crit"] > 0 or row["open_high"] > 0:
                    self.send_json(400, {"error": f"Открыты уязвимости (крит: {row['open_crit']}, выс: {row['open_high']})"})
                    return
                if not row["retested_at"] or not row["retested_run_id"] or not (row["retest_evidence"] or "").strip():
                    self.send_json(400, {"error": "Нельзя выпустить Киберпаспорт без зафиксированных доказательств повторного тестирования"})
                    return

                req_kind = str(body.get("passport_kind") or ("demo" if body.get("allow_demo") else "verified")).strip().lower()
                if req_kind not in ("verified", "demo"):
                    self.send_json(400, {"error": "Недопустимый тип паспорта (ожидается verified или demo)"})
                    return
                if row["sha256_is_demo"] and req_kind != "demo":
                    self.send_json(400, {"error": "Нельзя выпустить достоверный Киберпаспорт для сборки с демонстрационным SHA-256: загрузите реальный артефакт или явно укажите passport_kind='demo'"})
                    return
                final_kind = "demo" if row["sha256_is_demo"] else "verified"

                conn.execute("UPDATE cyber_projects SET passport_issued = 1, passport_kind = ?, build_status = 'passport_issued' WHERE id = ?", (final_kind, pid))
                conn.execute("UPDATE cyber_builds SET build_status = 'passport_issued', passport_kind = ? WHERE project_id = ? AND version = ?", (final_kind, pid, row["latest_version"]))
                conn.commit()
                self.send_json(200, {"id": pid, "passport_issued": True, "passport_kind": final_kind, "is_demo": (final_kind == "demo"), "build_status": "passport_issued", "version": row["latest_version"], "sha256": row["latest_sha256"]})
                return

            if path.startswith("/api/cyber/tasks/") and path.endswith("/claim"):
                user = self.require_roles(conn, ["intern"])
                if not user:
                    return
                tid = path.split("/")[4]
                conn.execute("BEGIN IMMEDIATE")
                try:
                    expire_stale_claims(conn)
                    t = conn.execute("SELECT * FROM cyber_tasks WHERE id = ?", (tid,)).fetchone()
                    if not t or t["bucket"] != "available":
                        conn.rollback()
                        self.send_json(404, {"error": "Задача недоступна для бронирования"})
                        return
                    if t["blind_exam"]:
                        conn.rollback()
                        self.send_json(403, {"error": "Зачетное задание назначается только наставником L2"})
                        return
                    active_cnt = conn.execute(
                        "SELECT COUNT(*) FROM cyber_tasks WHERE bucket = 'mine' AND blind_exam = 0 AND assigned_user_id = ?",
                        (user["id"],),
                    ).fetchone()[0]
                    if active_cnt >= 2:
                        conn.rollback()
                        self.send_json(409, {"error": "Достигнут лимит бронирования: разрешено не более 2 обычных задач одновременно"})
                        return
                    cur = conn.execute(
                        "UPDATE cyber_tasks SET bucket = 'mine', ttl_hours = 24, assigned_user_id = ?, assigned_name = ?, claimed_at = ? WHERE id = ? AND bucket = 'available'",
                        (user["id"], user["full_name"], now_omst_str(), tid),
                    )
                    if cur.rowcount != 1:
                        conn.rollback()
                        self.send_json(409, {"error": "Задача уже была забронирована"})
                        return
                    conn.commit()
                except Exception:
                    conn.rollback()
                    raise
                self.send_json(200, {"id": tid, "bucket": "mine", "ttl_hours": 24})
                return

            if path.startswith("/api/cyber/tasks/") and path.endswith("/release"):
                user = self.require_roles(conn, ["intern", "moderator", "admin"])
                if not user:
                    return
                tid = path.split("/")[4]
                t = conn.execute("SELECT * FROM cyber_tasks WHERE id = ?", (tid,)).fetchone()
                if not t:
                    self.send_json(404, {"error": "Задача не найдена"})
                    return
                if t["blind_exam"]:
                    self.send_json(400, {"error": "Нельзя отказаться от назначенной контрольной задачи"})
                    return
                if user["role"] == "intern" and t["assigned_user_id"] != user["id"]:
                    self.send_json(403, {"error": "Нельзя освободить чужую задачу"})
                    return
                conn.execute("UPDATE cyber_tasks SET bucket = 'available', assigned_user_id = NULL, assigned_name = NULL, claimed_at = NULL WHERE id = ?", (tid,))
                conn.commit()
                self.send_json(200, {"id": tid, "bucket": "available"})
                return

            if path == "/api/cyber/handover":
                user = self.require_roles(conn, ["moderator", "admin"])
                if not user:
                    return
                receipt = "SH-" + secrets.token_hex(3).upper()
                now_s = now_omst_str()
                conn.execute(
                    "UPDATE shift_handovers SET receipt_id = ?, accepted_by_user_id = ?, accepted_at = ? WHERE id = (SELECT MAX(id) FROM shift_handovers)",
                    (receipt, user["id"], now_s),
                )
                conn.commit()
                self.send_json(200, {"receipt_id": receipt, "accepted_at": now_s})
                return

            if path.startswith("/api/cyber/reports/") and path.endswith("/action"):
                user = self.require_roles(conn, ["intern", "moderator", "admin"])
                if not user:
                    return
                rid = path.split("/")[4]
                rep = conn.execute("SELECT * FROM cyber_reports WHERE id = ?", (rid,)).fetchone()
                if not rep:
                    self.send_json(404, {"error": "Отчет не найден"})
                    return
                if user["role"] == "intern" and rep["author_user_id"] != user["id"]:
                    self.send_json(403, {"error": "Доступ разрешен только автору отчета"})
                    return

                act = body.get("action")
                if act == "save_text":
                    conn.execute("UPDATE cyber_reports SET summary = ?, remediation = ? WHERE id = ?", (body.get("summary", rep["summary"]), body.get("remediation", rep["remediation"]), rid))
                elif act == "toggle_proof":
                    proofs = json.loads(rep["proofs_json"] or "[]")
                    idx = parse_int(body.get("idx"), -1)
                    if 0 <= idx < len(proofs):
                        proofs[idx]["included"] = not bool(proofs[idx].get("included", True))
                        conn.execute("UPDATE cyber_reports SET proofs_json = ? WHERE id = ?", (json.dumps(proofs, ensure_ascii=False), rid))
                elif act == "submit":
                    conn.execute("UPDATE cyber_reports SET status = 'submitted', summary = ? WHERE id = ?", (body.get("summary", rep["summary"]), rid))
                elif act == "approve":
                    if user["role"] not in ("moderator", "admin"):
                        self.send_json(403, {"error": "Утверждать отчет может только эксперт L2"})
                        return
                    grader_id = rep["graded_by_user_id"] or user["id"]
                    conn.execute("UPDATE cyber_reports SET status = 'approved', mentor_comment = '', graded_by_user_id = ? WHERE id = ?", (grader_id, rid))
                elif act == "return":
                    if user["role"] not in ("moderator", "admin"):
                        self.send_json(403, {"error": "Возвращать отчет может только эксперт L2"})
                        return
                    conn.execute("UPDATE cyber_reports SET status = 'returned', mentor_comment = ? WHERE id = ?", (body.get("comment") or "Уточните шаги воспроизведения.", rid))
                elif act == "save_rubric":
                    if user["role"] not in ("moderator", "admin"):
                        self.send_json(403, {"error": "Оценивать зачетную рубрику может только эксперт L2"})
                        return
                    if rep["kind"] != "exam":
                        self.send_json(400, {"error": "Рубрика 0-6 применима только к зачетным работам"})
                        return
                    clean_rubric, score, r_err = validate_rubric(body.get("rubric"))
                    if r_err or clean_rubric is None or score is None:
                        self.send_json(400, {"error": r_err or "Некорректная рубрика"})
                        return
                    conn.execute(
                        "UPDATE cyber_reports SET rubric_json = ?, exam_score = ?, graded_by_user_id = ?, l2_2_verified = 0, l2_2_by_user_id = NULL WHERE id = ?",
                        (json.dumps(clean_rubric, ensure_ascii=False), score, user["id"], rid),
                    )
                elif act == "verify_l2_2":
                    if user["role"] not in ("moderator", "admin"):
                        self.send_json(403, {"error": "Слепую сверку проводит только эксперт L2"})
                        return
                    if rep["kind"] != "exam":
                        self.send_json(400, {"error": "Независимая сверка L2-2 применима только к зачетным работам"})
                        return
                    if rep["exam_score"] is None:
                        self.send_json(400, {"error": "Сначала необходимо выставить первичную оценку по рубрике"})
                        return
                    if rep["graded_by_user_id"] and rep["graded_by_user_id"] == user["id"]:
                        self.send_json(403, {"error": "Независимую сверку L2-2 не может подтверждать тот же эксперт, который выставлял первичную оценку"})
                        return
                    conn.execute("UPDATE cyber_reports SET l2_2_verified = 1, l2_2_by_user_id = ? WHERE id = ?", (user["id"], rid))
                elif act == "export_scos":
                    if user["role"] not in ("moderator", "admin"):
                        self.send_json(403, {"error": "Экспорт в СЦОС доступен только эксперту L2"})
                        return
                    if (rep["exam_score"] or 0) < 5:
                        self.send_json(400, {"error": "Порог зачета (5 из 6) не достигнут"})
                        return
                    if not rep["l2_2_verified"]:
                        self.send_json(400, {"error": "Экспорт в СЦОС заблокирован до подтверждения независимой перепроверки L2-2"})
                        return
                    conn.execute("UPDATE cyber_reports SET scos_exported = 1 WHERE id = ?", (rid,))
                else:
                    self.send_json(400, {"error": "Неизвестное действие над отчетом"})
                    return
                conn.commit()
                self.send_json(200, {"ok": True})
                return

            if path.startswith("/api/cyber/consents/") and path.endswith("/toggle"):
                user = self.require_roles(conn, ["intern", "admin"])
                if not user:
                    return
                cid = path.split("/")[4]
                row = conn.execute("SELECT * FROM cyber_consents WHERE id = ?", (cid,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Согласие не найдено"})
                    return
                if user["role"] == "intern" and row["owner_user_id"] != user["id"]:
                    self.send_json(403, {"error": "Нельзя изменять чужие согласия 152-ФЗ"})
                    return
                new_val = 0 if row["granted"] else 1
                conn.execute("UPDATE cyber_consents SET granted = ?, updated_at = ? WHERE id = ?", (new_val, now_omst_str(), cid))
                conn.commit()
                self.send_json(200, {"id": cid, "granted": bool(new_val)})
                return

            if path.startswith("/api/cyber/ou/") and path.endswith("/confirm"):
                # Подтверждать устранение проблемы может ТОЛЬКО администратор соответствующей организации (org_admin)!
                user = self.require_roles(conn, ["org_admin"])
                if not user:
                    return
                aid = unquote(path.split("/")[4])
                row = conn.execute("SELECT * FROM ou_appeals WHERE id = ?", (aid,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Обращение ОУ не найдено"})
                    return
                if row["org_name"] != user["org_name"]:
                    self.send_json(403, {"error": "Обращение принадлежит другой организации"})
                    return
                if row["status"] == "active":
                    msg_id = "msg-" + secrets.token_hex(3)
                    conn.execute("UPDATE ou_appeals SET status = 'confirmed', confirm_msg_id = ?, confirmed_by_user_id = ?, confirmed_at = ? WHERE id = ?", (msg_id, user["id"], now_omst_str(), aid))
                    conn.commit()
                updated = dict(conn.execute("SELECT * FROM ou_appeals WHERE id = ?", (aid,)).fetchone())
                self.send_json(200, updated)
                return

            if path == "/api/events/ai-recommend":
                audience = (body.get("audience") or "").strip()
                interest = (body.get("interest") or "").strip()
                rated = compute_company_ratings(conn)
                top10_inns = {c["inn"] for c in rated if c["is_top10"]}
                rank_by_inn = {c["inn"]: c for c in rated}
                today_iso = dt.date.today().isoformat()
                rows = [
                    dict(r) for r in conn.execute(
                        "SELECT * FROM events WHERE status = 'published' ORDER BY start_date ASC, id ASC"
                    ).fetchall()
                ]
                active_rows = [r for r in rows if (r["end_date"] or "") >= today_iso] or rows[-8:]

                aud_kw = audience.lower()
                int_kw = [w.strip().lower() for w in interest.replace(",", " ").split() if len(w.strip()) >= 3]
                scored: List[Tuple[int, Dict[str, Any]]] = []
                for ev in active_rows:
                    sc = 0
                    blob = (ev["title"] + " " + ev["description"] + " " + ev["participants"] + " " + ev["responsible_org"]).lower()
                    if aud_kw:
                        for token in aud_kw.split():
                            if len(token) >= 3 and token in ev["participants"].lower():
                                sc += 4
                    for kw in int_kw:
                        if kw in blob:
                            sc += 3
                    if ev.get("company_inn") in top10_inns:
                        sc += 2
                    ev["is_recommended_top10"] = bool(ev.get("company_inn") in top10_inns)
                    comp = rank_by_inn.get(ev.get("company_inn") or "")
                    ev["company_name"] = comp["name"] if comp else None
                    ev["company_rank"] = comp["rank"] if comp else None
                    scored.append((sc, ev))
                scored.sort(key=lambda pair: (-pair[0], pair[1]["start_date"], pair[1]["id"]))
                top_evs = [p[1] for p in scored[:4]]

                cfg = get_polza_config(conn)
                ai_answer = None
                ai_err = None
                if cfg["api_key"]:
                    ev_lines = "\n".join(
                        f"- [{e['date_range_text']}] {e['title']} | Участники: {e['participants']} | Орг: {e['responsible_org']}"
                        + (" (ТОП-10)" if e["is_recommended_top10"] else "")
                        for e in top_evs
                    )
                    sys_p = "Ты - навигатор ИТ-образования Омского региона на платформе КиберЩит-55. Предлагай только мероприятия из переданного списка на русском языке. Форматируй ответ в Markdown: вводная фраза, затем каждый шаг строго с новой строки нумерованным списком (1. **Название (даты)** - пояснение)."
                    usr_p = f"Профиль пользователя: {audience or 'не указан'}. Интересы: {interest or 'ИТ, разработка, безопасность'}.\nАктуальные мероприятия региона:\n{ev_lines}\nСоставь персональную мини-траекторию из 3 шагов."
                    ai_answer, ai_err = call_polza_ai(cfg, sys_p, usr_p)

                if ai_answer:
                    mode = "polza_ai"
                    summary = ai_answer
                else:
                    mode = "local_matcher"
                    names = "; ".join(f"{e['title']} ({e['date_range_text']})" for e in top_evs[:3])
                    summary = (
                        f"Подобрана траектория из {len(top_evs)} актуальных мероприятий региона по профилю «{audience or 'все группы'}»"
                        + (f" и интересу «{interest}»" if interest else "")
                        + f": {names}."
                        + (f" (Локальный подборщик: {ai_err})" if ai_err else " (Локальный семантический подборщик без внешнего ИИ-ключа)")
                    )
                self.send_json(200, {
                    "mode": mode,
                    "model": cfg["model"] if mode == "polza_ai" else "local-rule-matcher",
                    "summary": summary,
                    "recommended_events": top_evs,
                })
                return

            if path == "/api/cyber/ai/assist":
                user = self.require_roles(conn, ["intern", "moderator", "admin"])
                if not user:
                    return
                expire_stale_claims(conn)
                prompt = str(body.get("prompt") or "").strip()
                chat_id = str(body.get("chat_id") or "").strip()
                pid = str(body.get("project_id") or "").strip()
                task_id = str(body.get("task_id") or "").strip()
                if not prompt:
                    self.send_json(400, {"error": "Введите вопрос для ассистента (prompt)"})
                    return

                # Жесткий запрет ИИ в зачетном режиме blind_no_ai!
                if chat_id == "chat-soc-1049":
                    self.send_json(403, {"error": "В зачетном режиме blind_no_ai обращение к ИИ-ассистенту запрещено сервером"})
                    return
                if task_id:
                    t_row = conn.execute("SELECT blind_exam FROM cyber_tasks WHERE id = ?", (task_id,)).fetchone()
                    if t_row and t_row["blind_exam"]:
                        self.send_json(403, {"error": "В зачетном режиме blind_no_ai обращение к ИИ-ассистенту запрещено сервером"})
                        return
                if user["role"] == "intern" and pid:
                    has_reg = conn.execute(
                        "SELECT id FROM cyber_tasks WHERE project_id = ? AND bucket = 'mine' AND blind_exam = 0 AND assigned_user_id = ?",
                        (pid, user["id"]),
                    ).fetchone()
                    has_blind = conn.execute(
                        "SELECT id FROM cyber_tasks WHERE project_id = ? AND bucket = 'mine' AND blind_exam = 1 AND assigned_user_id = ?",
                        (pid, user["id"]),
                    ).fetchone()
                    if has_blind and not has_reg:
                        self.send_json(403, {"error": "В зачетном режиме blind_no_ai обращение к ИИ-ассистенту запрещено сервером"})
                        return

                proj = conn.execute("SELECT * FROM cyber_projects WHERE id = ?", (pid,)).fetchone() if pid else None
                logs = []
                if pid:
                    logs = [dict(r) for r in conn.execute("SELECT method, path, status_text, response_body FROM cyber_stand_logs WHERE project_id = ? ORDER BY id DESC LIMIT 3", (pid,)).fetchall()]

                cfg = get_polza_config(conn)
                ai_answer = None
                ai_err = None
                if cfg["api_key"]:
                    ctx_parts = []
                    if proj:
                        ctx_parts.append(f"Проект: {proj['title']} ({proj['latest_version']}, статус: {proj['build_status']}, crit={proj['open_crit']}, high={proj['open_high']})")
                    if logs:
                        ctx_parts.append("Последние логи стенда: " + json.dumps(logs, ensure_ascii=False))
                    sys_p = "Ты - ИБ-ассистент стенда КиберЩит-55 (AppSec и SOC). Отвечай кратко, технически точно на русском языке без вымышленных фактов. Используй аккуратный Markdown: списки шагов с новой строки, инлайн-код `...` для файлов/параметров и при необходимости короткий блок кода."
                    usr_p = ("\n".join(ctx_parts) + "\n\nВопрос специалиста: " + prompt).strip()
                    ai_answer, ai_err = call_polza_ai(cfg, sys_p, usr_p)

                if ai_answer:
                    self.send_json(200, {"mode": "polza_ai", "model": cfg["model"], "reply": ai_answer})
                else:
                    hint = (
                        f"Локальный ИБ-ассистент: контекст по проекту «{proj['title']}» ({proj['latest_version']}) учтен. "
                        if proj else "Локальный ИБ-ассистент: "
                    ) + "Проверьте заголовки/авторизацию маршрутов на стенде и приложите PoC к отчету."
                    if ai_err:
                        hint += f" ({ai_err})"
                    self.send_json(200, {"mode": "local_emulator", "model": "local-rules", "reply": hint})
                return

            if path == "/api/cyber/stand/probe":
                user = self.require_roles(conn, ["intern", "moderator", "admin"])
                if not user:
                    return
                expire_stale_claims(conn)
                pid = (body.get("project_id") or "").strip()
                if not pid:
                    self.send_json(400, {"error": "Укажите идентификатор проекта (project_id)"})
                    return
                proj = conn.execute("SELECT * FROM cyber_projects WHERE id = ?", (pid,)).fetchone()
                if not proj:
                    self.send_json(404, {"error": "Проект не найден"})
                    return
                req_ver = (body.get("version") or "").strip()
                if req_ver and req_ver != proj["latest_version"]:
                    self.send_json(409, {"error": f"Версия сборки {req_ver} не совпадает с актуальной ({proj['latest_version']})"})
                    return

                task_id = (body.get("task_id") or "").strip()
                if task_id:
                    t_row = conn.execute(
                        "SELECT * FROM cyber_tasks WHERE id = ? AND project_id = ?",
                        (task_id, pid),
                    ).fetchone()
                    if not t_row:
                        self.send_json(404, {"error": "Задача по указанному проекту не найдена"})
                        return
                    if t_row["blind_exam"]:
                        self.send_json(403, {"error": "В зачетном режиме blind_no_ai стенд-эмулятор отключен"})
                        return
                    if user["role"] == "intern" and (t_row["bucket"] != "mine" or t_row["assigned_user_id"] != user["id"]):
                        self.send_json(403, {"error": "Нет активной брони задачи по данному проекту"})
                        return
                elif user["role"] == "intern":
                    ok_task = conn.execute(
                        "SELECT id FROM cyber_tasks WHERE project_id = ? AND bucket = 'mine' AND blind_exam = 0 AND assigned_user_id = ?",
                        (pid, user["id"]),
                    ).fetchone()
                    if not ok_task:
                        has_blind = conn.execute(
                            "SELECT id FROM cyber_tasks WHERE project_id = ? AND bucket = 'mine' AND blind_exam = 1 AND assigned_user_id = ?",
                            (pid, user["id"]),
                        ).fetchone()
                        if has_blind:
                            self.send_json(403, {"error": "В зачетном режиме blind_no_ai интерактивный стенд недоступен"})
                        else:
                            self.send_json(403, {"error": "Нет активного допуска/бронирования по данному проекту"})
                        return

                preset = (body.get("preset") or "idor").strip()
                samples = {
                    "idor": ("GET", "/api/group/14", "200 OK · 38 ms", '{"warning":"IDOR confirmed (emulator)","group":14,"records":24}'),
                    "jwt": ("POST", "/api/admin/users", "200 OK · 41 ms", '{"warning":"Unsigned JWT accepted (emulator)","role":"admin"}'),
                    "valid": ("GET", "/api/group/11", "200 OK · 29 ms", '{"group":11,"status":"Access to own group OK (emulator)"}')
                }
                m, pth, st_txt, resp_b = samples.get(preset, samples["idor"])
                now_s = now_omst_str()
                cur = conn.execute(
                    "INSERT INTO cyber_stand_logs (project_id, user_id, preset, method, path, status_text, response_body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (pid, user["id"], preset, m, pth, st_txt, resp_b, now_s),
                )
                conn.commit()
                self.send_json(200, {
                    "stand_log_id": cur.lastrowid, "project_id": pid, "version": proj["latest_version"], "preset": preset, "method": m, "path": pth,
                    "status_text": st_txt, "body": resp_b, "created_at": now_s, "is_simulated": True
                })
                return

            self.send_json(404, {"error": "Маршрут не найден"})
        finally:
            conn.close()

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        conn = get_conn()
        try:
            body = self.read_json_body()

            if path == "/api/admin/ai-config":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                now_s = now_omst_str()
                if body.get("clear"):
                    conn.execute("DELETE FROM app_settings WHERE key IN ('polza_api_key', 'polza_model', 'polza_base_url')")
                else:
                    if "api_key" in body and str(body.get("api_key") or "").strip():
                        conn.execute(
                            "INSERT INTO app_settings (key, value, updated_at) VALUES ('polza_api_key', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                            (str(body["api_key"]).strip(), now_s),
                        )
                    if "model" in body and str(body.get("model") or "").strip():
                        conn.execute(
                            "INSERT INTO app_settings (key, value, updated_at) VALUES ('polza_model', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                            (str(body["model"]).strip(), now_s),
                        )
                    if "base_url" in body and str(body.get("base_url") or "").strip():
                        conn.execute(
                            "INSERT INTO app_settings (key, value, updated_at) VALUES ('polza_base_url', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                            (str(body["base_url"]).strip(), now_s),
                        )
                conn.commit()
                cfg = get_polza_config(conn)
                self.send_json(200, {
                    "ok": True,
                    "configured": bool(cfg["api_key"]),
                    "source": cfg["source"],
                    "key_hint": mask_api_key(cfg["api_key"]),
                    "base_url": cfg["base_url"],
                    "model": cfg["model"],
                })
                return

            if path == "/api/admin/weights":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                keys = [
                    "w_total_events", "w_recent_year_events", "w_total_days",
                    "w_recent_year_days", "w_unique_audiences", "w_tenure_years", "w_cyber_mentorship"
                ]
                parsed_w: Dict[str, float] = {}
                for k in keys:
                    val = parse_float(body.get(k, 0.0))
                    if val is None or val < 0:
                        self.send_json(400, {"error": f"Некорректный вес '{k}': ожидается неотрицательное число"})
                        return
                    parsed_w[k] = val
                if sum(parsed_w.values()) <= 0:
                    self.send_json(400, {"error": "Сумма весовых коэффициентов должна быть больше нуля"})
                    return

                conn.execute(
                    """
                    UPDATE rating_weights SET
                        w_total_events = ?, w_recent_year_events = ?, w_total_days = ?,
                        w_recent_year_days = ?, w_unique_audiences = ?, w_tenure_years = ?,
                        w_cyber_mentorship = ?, updated_at = ?, updated_by = ?
                    WHERE id = 1
                    """,
                    (
                        parsed_w["w_total_events"], parsed_w["w_recent_year_events"], parsed_w["w_total_days"],
                        parsed_w["w_recent_year_days"], parsed_w["w_unique_audiences"], parsed_w["w_tenure_years"],
                        parsed_w["w_cyber_mentorship"], now_omst_str(), user["username"],
                    ),
                )
                conn.commit()
                rated = compute_company_ratings(conn)
                self.send_json(200, {"ok": True, "top10": rated[:10]})
                return

            if path.startswith("/api/events/"):
                user = self.require_roles(conn, ["moderator", "admin"])
                if not user:
                    return
                ev_id = parse_int(path.split("/")[3], 0)
                if not conn.execute("SELECT id FROM events WHERE id = ?", (ev_id,)).fetchone():
                    self.send_json(404, {"error": "Мероприятие не найдено"})
                    return
                clean, err = validate_event_data(conn, body, user)
                if err:
                    self.send_json(400, {"error": err})
                    return
                conn.execute(
                    """
                    UPDATE events SET
                        order_no = ?, month_period = ?, title = ?, date_range_text = ?,
                        start_date = ?, end_date = ?, duration_days = ?, participants = ?,
                        description = ?, responsible_org = ?, company_inn = ?
                    WHERE id = ?
                    """,
                    (
                        clean["order_no"], clean["month_period"], clean["title"], clean["date_range_text"],
                        clean["start_date"], clean["end_date"], clean["duration_days"], clean["participants"],
                        clean["description"], clean["responsible_org"], clean["company_inn"], ev_id,
                    ),
                )
                conn.commit()
                self.send_json(200, {"id": ev_id, "ok": True})
                return

            self.send_json(404, {"error": "Маршрут не найден"})
        finally:
            conn.close()

    def insert_validated_event(self, conn: sqlite3.Connection, clean: Dict[str, Any], is_demo: bool, status: str, source_type: str, user_id: Optional[int]) -> int:
        cur = conn.execute(
            """
            INSERT INTO events (order_no, month_period, title, date_range_text, start_date, end_date, duration_days,
                                participants, description, responsible_org, company_inn, is_demo, status, source_type, created_by_user_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                clean["order_no"], clean["month_period"], clean["title"], clean["date_range_text"],
                clean["start_date"], clean["end_date"], clean["duration_days"], clean["participants"],
                clean["description"], clean["responsible_org"], clean["company_inn"], 1 if is_demo else 0,
                status, source_type, user_id, now_omst_str(),
            ),
        )
        return cur.lastrowid

    def handle_get_events(self, conn: sqlite3.Connection, qs: Dict[str, List[str]]) -> None:
        user = get_current_user(conn, self)
        rated = compute_company_ratings(conn)
        rank_by_inn = {c["inn"]: c for c in rated}
        top10_inns = {c["inn"] for c in rated if c["is_top10"]}

        q = (qs.get("q", [""])[0] or "").strip().lower()
        month_f = (qs.get("month_period", [""])[0] or "").strip().lower()
        part_f = (qs.get("participants", [""])[0] or "").strip().lower()
        org_f = (qs.get("responsible_org", [""])[0] or "").strip().lower()
        status_f = (qs.get("status", [""])[0] or "").strip()
        date_from = (qs.get("date_from", [""])[0] or "").strip()
        date_to = (qs.get("date_to", [""])[0] or "").strip()
        only_top10 = qs.get("only_top10", ["0"])[0] == "1"
        timeline_filter = (qs.get("timeline", [""])[0] or "").strip()
        company_inn_f = (qs.get("company_inn", [""])[0] or "").strip()

        rows = [dict(r) for r in conn.execute("SELECT * FROM events ORDER BY start_date ASC, id ASC").fetchall()]
        today_str = dt.date.today().isoformat()

        filtered: List[Dict[str, Any]] = []
        for ev in rows:
            if not user or user["role"] in ("intern", "org_admin"):
                if ev["status"] != "published":
                    continue
            elif user["role"] == "partner":
                if ev["status"] != "published" and ev["created_by_user_id"] != user["id"]:
                    continue

            if status_f and ev["status"] != status_f:
                continue

            if ev["end_date"] < today_str:
                ev["timeline_state"] = "past"
            elif ev["start_date"] <= today_str <= ev["end_date"]:
                ev["timeline_state"] = "current"
            else:
                ev["timeline_state"] = "upcoming"

            if timeline_filter == "active" and ev["timeline_state"] == "past":
                continue
            if timeline_filter == "past" and ev["timeline_state"] != "past":
                continue

            comp = rank_by_inn.get(ev["company_inn"]) if ev["company_inn"] else None
            ev["is_recommended_top10"] = bool(ev["company_inn"] and ev["company_inn"] in top10_inns)
            ev["company_rank"] = comp["rank"] if comp else None
            ev["company_name"] = comp["name"] if comp else None

            if only_top10 and not ev["is_recommended_top10"]:
                continue
            if company_inn_f and (ev.get("company_inn") or "") != company_inn_f:
                continue
            if month_f and month_f not in ev["month_period"].lower():
                continue
            if part_f and part_f not in ev["participants"].lower():
                continue
            if org_f and org_f not in (ev["responsible_org"] + " " + (ev["company_name"] or "")).lower():
                continue
            if date_from and ev["end_date"] < date_from:
                continue
            if date_to and ev["start_date"] > date_to:
                continue
            if q:
                blob = " ".join([
                    ev["order_no"], ev["month_period"], ev["title"], ev["date_range_text"],
                    ev["participants"], ev["description"], ev["responsible_org"], ev["company_name"] or ""
                ]).lower()
                if q not in blob:
                    continue

            ev["is_nearest"] = False
            filtered.append(ev)

        nearest_id = None
        for ev in filtered:
            if ev["status"] == "published" and ev["end_date"] >= today_str:
                nearest_id = ev["id"]
                ev["is_nearest"] = True
                break
        if nearest_id is None and filtered:
            filtered[-1]["is_nearest"] = True
            nearest_id = filtered[-1]["id"]

        pending_count = conn.execute("SELECT COUNT(*) FROM events WHERE status = 'pending_moderation'").fetchone()[0]
        months = sorted({r["month_period"] for r in rows if r["status"] == "published"})
        self.send_json(200, {
            "today": today_str,
            "nearest_event_id": nearest_id,
            "pending_moderation_count": pending_count,
            "months": months,
            "events": filtered,
        })

    def handle_get_companies(self, conn: sqlite3.Connection, qs: Dict[str, List[str]]) -> None:
        q = (qs.get("q", [""])[0] or "").strip().lower()
        only_top10 = qs.get("only_top10", ["0"])[0] == "1"
        rated = compute_company_ratings(conn)
        if only_top10:
            rated = [c for c in rated if c["is_top10"]]
        if q:
            rated = [c for c in rated if q in (c["name"] + " " + c["inn"] + " " + (c["ogrn"] or "")).lower()]
        w = dict(conn.execute("SELECT * FROM rating_weights WHERE id = 1").fetchone())
        logs = [dict(r) for r in conn.execute("SELECT * FROM sync_log ORDER BY id DESC LIMIT 5").fetchall()]
        self.send_json(200, {"total": len(rated), "companies": rated, "weights": w, "sync_logs": logs})

    def handle_import_events(self, conn: sqlite3.Connection, user: Dict[str, Any], body: Dict[str, Any]) -> None:
        mode = body.get("mode", "csv")
        items_raw: List[Dict[str, Any]] = []
        payload_is_demo = False
        if mode == "csv":
            csv_text = body.get("csv_text") or ""
            delimiter = ";" if csv_text.count(";") >= csv_text.count(",") else ","
            reader = csv.DictReader(csv_text.splitlines(), delimiter=delimiter)
            for row in reader:
                if not any((v or "").strip() for v in row.values()):
                    continue
                items_raw.append({
                    "month_period": row.get("Месяц") or row.get("month_period") or "Январь 2027 г.",
                    "order_no": row.get("№ п/п") or row.get("order_no") or "-",
                    "title": row.get("Наименование") or row.get("title") or "",
                    "date_range_text": row.get("Сроки") or row.get("date_range_text") or "",
                    "start_date": row.get("Дата начала") or row.get("start_date") or "",
                    "end_date": row.get("Дата окончания") or row.get("end_date") or "",
                    "participants": row.get("Участники") or row.get("participants") or "",
                    "description": row.get("Описание") or row.get("description") or "",
                    "responsible_org": row.get("Ответственные") or row.get("responsible_org") or user["org_name"],
                    "company_inn": row.get("ИНН компании") or row.get("company_inn") or user["company_inn"],
                })
        elif mode == "url":
            url = (body.get("source_url") or "").strip()
            if not url:
                self.send_json(400, {"error": "Укажите URL внешнего API источника"})
                return
            try:
                req = urllib.request.Request(url, headers={"Accept": "application/json"})
                with urllib.request.urlopen(req, timeout=5) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                items_raw = payload.get("items", payload if isinstance(payload, list) else [])
                payload_is_demo = bool(payload.get("is_demo")) or ("/api/external/events-feed" in url)
            except Exception as exc:
                self.send_json(502, {"error": f"Не удалось получить данные с внешнего API: {exc}"})
                return
        elif mode == "json":
            items_raw = body.get("items") or []
            payload_is_demo = bool(body.get("is_demo"))
        else:
            self.send_json(400, {"error": "Неподдерживаемый режим импорта"})
            return

        if not items_raw:
            self.send_json(400, {"error": "Импортируемый источник не содержит мероприятий"})
            return

        validated_list: List[Dict[str, Any]] = []
        for idx, it in enumerate(items_raw, start=1):
            clean, err = validate_event_data(conn, it, user)
            if err:
                self.send_json(400, {"error": f"Ошибка в строке {idx}: {err}"})
                return
            validated_list.append(clean)

        inserted_ids = []
        for clean in validated_list:
            eid = self.insert_validated_event(conn, clean, is_demo=payload_is_demo, status="pending_moderation", source_type=f"partner_{mode}", user_id=user["id"])
            inserted_ids.append(eid)
        conn.commit()
        self.send_json(201, {"imported_count": len(inserted_ids), "ids": inserted_ids, "status": "pending_moderation"})

    def handle_sync_companies(self, conn: sqlite3.Connection, body: Dict[str, Any]) -> None:
        source_url = (body.get("source_url") or "").strip()
        csv_text = body.get("csv_text")
        source_type = "csv_local"
        msg = ""
        raw_bytes: Optional[bytes] = None

        if source_url:
            try:
                req = urllib.request.Request(source_url, headers={"User-Agent": "CyberShield55/2.0"})
                with urllib.request.urlopen(req, timeout=4) as resp:
                    raw_bytes = resp.read()
                source_type = "external_url"
                msg = f"Реестр обновлен с внешнего источника {source_url}"
            except Exception as exc:
                # Если внешний источник недоступен, безопасный fallback на локальный CSV
                msg = f"Внешний источник недоступен ({exc}) - выполнен fallback на локальный реестр"
                source_type = "csv_fallback"

        if raw_bytes is None and csv_text is not None:
            raw_bytes = str(csv_text).encode("utf-8")
            source_type = "csv_upload"
            msg = "Реестр обновлен из загруженного CSV файла"

        if raw_bytes is None:
            if not CSV_REGISTRY_PATH.exists():
                self.send_json(404, {"error": "Локальный файл реестра data/accredited_it_registry.csv не найден"})
                return
            raw_bytes = CSV_REGISTRY_PATH.read_bytes()
            if not msg:
                msg = "Реестр актуализирован из локального федерального реестра"

        try:
            res = apply_registry_sync(conn, raw_bytes, source_type, source_url or CSV_REGISTRY_PATH.name, msg)
        except ValueError as exc:
            # Никогда не затираем БД при ошибочном или невалидном источнике!
            self.send_json(400, {"error": f"Невалидный источник реестра (действующие данные сохранены): {exc}"})
            return

        self.send_json(200, res)

    def handle_get_cyber_state(self, conn: sqlite3.Connection, user: Dict[str, Any]) -> None:
        """Серверная изоляция данных рабочего контура строго по роли, владельцу и организации."""
        expire_stale_claims(conn)
        role = user["role"]
        uid = user["id"]
        org = user["org_name"]

        projects: List[Dict[str, Any]] = []
        builds: List[Dict[str, Any]] = []
        tasks: List[Dict[str, Any]] = []
        handovers: List[Dict[str, Any]] = []
        reports: List[Dict[str, Any]] = []
        consents: List[Dict[str, Any]] = []
        appeals: List[Dict[str, Any]] = []
        stand_logs: List[Dict[str, Any]] = []

        if role in ("admin", "moderator"):
            projects = [dict(r) for r in conn.execute("SELECT * FROM cyber_projects").fetchall()]
            builds = [dict(r) for r in conn.execute("SELECT * FROM cyber_builds ORDER BY id ASC").fetchall()]
            tasks = [dict(r) for r in conn.execute("SELECT * FROM cyber_tasks").fetchall()]
            handovers = [dict(r) for r in conn.execute("SELECT * FROM shift_handovers ORDER BY id DESC LIMIT 5").fetchall()]
            reports = [dict(r) for r in conn.execute("SELECT * FROM cyber_reports").fetchall()]
            appeals = [dict(r) for r in conn.execute("SELECT * FROM ou_appeals").fetchall()]
            stand_logs = [dict(r) for r in conn.execute("SELECT * FROM cyber_stand_logs ORDER BY id DESC LIMIT 10").fetchall()]
            if role == "admin":
                consents = [dict(r) for r in conn.execute("SELECT * FROM cyber_consents").fetchall()]
        elif role == "partner":
            projects = [
                dict(r) for r in conn.execute(
                    "SELECT * FROM cyber_projects WHERE kind = 'polygon' AND (owner_user_id = ? OR owner_org = ?)",
                    (uid, org),
                ).fetchall()
            ]
            pids = [p["id"] for p in projects]
            if pids:
                ph = ",".join("?" for _ in pids)
                builds = [dict(r) for r in conn.execute(f"SELECT * FROM cyber_builds WHERE project_id IN ({ph}) ORDER BY id ASC", pids).fetchall()]
                reports = [dict(r) for r in conn.execute(f"SELECT * FROM cyber_reports WHERE kind = 'polygon' AND project_id IN ({ph})", pids).fetchall()]
        elif role == "intern":
            tasks = [
                dict(r) for r in conn.execute(
                    "SELECT * FROM cyber_tasks WHERE (bucket = 'available' AND blind_exam = 0) OR assigned_user_id = ?",
                    (uid,),
                ).fetchall()
            ]
            assigned_pids = sorted({t["project_id"] for t in tasks if t["project_id"]})
            if assigned_pids:
                ph = ",".join("?" for _ in assigned_pids)
                projects = [dict(r) for r in conn.execute(f"SELECT * FROM cyber_projects WHERE id IN ({ph})", assigned_pids).fetchall()]
                builds = [dict(r) for r in conn.execute(f"SELECT * FROM cyber_builds WHERE project_id IN ({ph}) ORDER BY id ASC", assigned_pids).fetchall()]
            reports = [dict(r) for r in conn.execute("SELECT * FROM cyber_reports WHERE author_user_id = ?", (uid,)).fetchall()]
            consents = [dict(r) for r in conn.execute("SELECT * FROM cyber_consents WHERE owner_user_id = ?", (uid,)).fetchall()]
            stand_logs = [dict(r) for r in conn.execute("SELECT * FROM cyber_stand_logs WHERE user_id = ? ORDER BY id DESC LIMIT 10", (uid,)).fetchall()]
        elif role == "org_admin":
            appeals = [dict(r) for r in conn.execute("SELECT * FROM ou_appeals WHERE org_name = ?", (org,)).fetchall()]

        for r in reports:
            r["proofs"] = json.loads(r.pop("proofs_json", "[]") or "[]")
            r["exam_rubric"] = json.loads(r.pop("rubric_json", "[]") or "[]")
        for a in appeals:
            a["steps"] = json.loads(a.pop("steps_json", "[]") or "[]")

        self.send_json(200, {
            "projects": projects,
            "builds": builds,
            "tasks": tasks,
            "handovers": handovers,
            "reports": reports,
            "consents": consents,
            "appeals": appeals,
            "stand_logs": stand_logs,
        })

    def serve_static(self, req_path: str) -> None:
        clean = req_path.lstrip("/") or "index.html"
        target = (APP_WEB_DIR / clean).resolve()
        if not str(target).startswith(str(APP_WEB_DIR.resolve())) or not target.is_file():
            target = APP_WEB_DIR / "index.html"
        mime, _ = mimetypes.guess_type(str(target))
        self.send_bytes(
            200,
            target.read_bytes(),
            f"{mime or 'application/octet-stream'}; charset=utf-8" if (mime or "").startswith("text/") or target.suffix in (".js", ".css", ".html") else (mime or "application/octet-stream"),
        )


def run_auto_registry_sync_once() -> None:
    """Автоматическая фоновая актуализация реестра из CS_REGISTRY_SYNC_URL (с защитой от сбоя и fallback на CSV)."""
    conn = get_conn()
    try:
        url = os.environ.get("CS_REGISTRY_SYNC_URL", "").strip()
        raw_bytes = None
        source_type = "auto_sync_local"
        msg = "Автоматическая проверка актуальности реестра выполнена"

        if url:
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "CyberShield55-AutoSync/2.0"})
                with urllib.request.urlopen(req, timeout=5) as resp:
                    raw_bytes = resp.read()
                source_type = "auto_sync_url"
                msg = f"Автоматическое обновление с {url}"
            except Exception as exc:
                msg = f"Автосинхронизация: источник {url} недоступен ({exc}), сохранены проверенные данные"
                conn.execute(
                    "INSERT INTO sync_log (source_type, source_url, total_scanned, omsk_active_count, excluded_count, message, synced_at) VALUES (?, ?, 0, (SELECT COUNT(*) FROM it_companies WHERE status = 'Действует'), 0, ?, ?)",
                    ("auto_sync_error", url, msg, now_omst_str()),
                )
                conn.commit()
                return

        if raw_bytes is None and CSV_REGISTRY_PATH.exists():
            raw_bytes = CSV_REGISTRY_PATH.read_bytes()

        if raw_bytes:
            try:
                apply_registry_sync(conn, raw_bytes, source_type, url or CSV_REGISTRY_PATH.name, msg)
            except ValueError as exc:
                conn.execute(
                    "INSERT INTO sync_log (source_type, source_url, total_scanned, omsk_active_count, excluded_count, message, synced_at) VALUES (?, ?, 0, (SELECT COUNT(*) FROM it_companies WHERE status = 'Действует'), 0, ?, ?)",
                    ("auto_sync_invalid", url or CSV_REGISTRY_PATH.name, str(exc), now_omst_str()),
                )
                conn.commit()
    finally:
        conn.close()


def start_autosync_worker(stop_event: threading.Event) -> None:
    interval = max(300, parse_int(os.environ.get("CS_SYNC_INTERVAL_SEC", "3600"), 3600))

    def _loop() -> None:
        # Первая фоновая проверка при старте сервера
        run_auto_registry_sync_once()
        while not stop_event.wait(interval):
            run_auto_registry_sync_once()

    t = threading.Thread(target=_loop, name="RegistryAutoSyncWorker", daemon=True)
    t.start()


def run_server(port: int = 8080, host: str = "127.0.0.1") -> None:
    conn = get_conn()
    init_schema(conn)
    seed_database(conn)
    conn.close()

    stop_ev = threading.Event()
    start_autosync_worker(stop_ev)

    httpd = ThreadingHTTPServer((host, port), CyberShieldHandler)
    print(f"КиберЩит-55 запущен: http://{host}:{port}")
    print("Учетные записи по умолчанию:")
    print("  Администратор      : admin / Admin2026!")
    print("  Модератор / L2     : moderator / Moder2026!")
    print("  Партнер            : partner / Partner2026!")
    print("  Стажер L1          : intern / Intern2026!")
    print("  Администратор ОУ-15: ou_admin / OmskOu2026!")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nОстановка сервера...")
        stop_ev.set()
        httpd.server_close()
