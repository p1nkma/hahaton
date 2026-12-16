"""HTTP-сервер и REST API платформы «КиберЩит-55» (Модули А-Г + Модуль Д).
Реализовано на стандартной библиотеке Python 3 (без внешних зависимостей).
"""

import csv
import datetime as dt
import io
import json
import mimetypes
import os
import secrets
import sqlite3
import sys
import urllib.request
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional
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


def now_omst_str() -> str:
    tz = dt.timezone(dt.timedelta(hours=6))
    return dt.datetime.now(tz).strftime("%Y-%m-%d %H:%M")


def parse_int(val: Any, default: int = 0) -> int:
    try:
        return int(val)
    except Exception:
        return default


def parse_float(val: Any, default: float = 0.0) -> float:
    try:
        return float(val)
    except Exception:
        return default


def calc_duration_days(start_date: str, end_date: str) -> int:
    try:
        sd = dt.date.fromisoformat(start_date)
        ed = dt.date.fromisoformat(end_date or start_date)
        return max(1, (ed - sd).days + 1)
    except Exception:
        return 1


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


class CyberShieldHandler(BaseHTTPRequestHandler):
    server_version = "CyberShield55/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Тихий компактный лог только для ошибок или важного отладочного вывода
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
        if length <= 0 or length > 15 * 1024 * 1024:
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
            self.send_json(403, {"error": f"Недостаточно прав (требуется: {', '.join(allowed)})"})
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

            if path == "/api/events/template.csv":
                buf = io.StringIO()
                writer = csv.writer(buf, delimiter=";")
                writer.writerow(["Месяц", "№ п/п", "Наименование", "Сроки", "Дата начала", "Дата окончания", "Участники", "Описание", "Ответственные", "ИНН компании"])
                writer.writerow(["Январь 2027 г.", "1.", "Интенсив по безопасному веб-API и DevSecOps", "25 - 27 января 2027 г.", "2027-01-25", "2027-01-27", "Студенты СПО/ПОО, студенты вузов", "Практикум по проверке токенов и SQL-инъекций с экспертами омских ИТ-компаний", "ООО «Сатори Партнер»", "5504087176"])
                writer.writerow(["Февраль 2027 г.", "2.", "Омский школьный день киберграмотности", "12 февраля 2027 г.", "2027-02-12", "2027-02-12", "Школьники 7-11 кл., учителя информатики", "Интерактивный урок по защите от фишинга и безопасным паролям", "ООО «Скайскор»", "5504158130"])
                raw = ("\ufeff" + buf.getvalue()).encode("utf-8")
                self.send_bytes(200, raw, "text/csv; charset=utf-8", {"Content-Disposition": 'attachment; filename="events_template.csv"'})
                return

            if path == "/api/external/events-feed":
                # Локальный внешний источник JSON-фида (для демонстрации импорта по API без интернета)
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
                            "description": "Разбор реальных продакшн-кейсов интеграции и отказоустойчивости от омских разработчиков.",
                            "responsible_org": "ООО «Тамтэк»",
                            "company_inn": "5504224369"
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
                            "responsible_org": "ООО «ИТ Бизнес»",
                            "company_inn": "5506187793"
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

            if path == "/api/admin/weights":
                w = dict(conn.execute("SELECT * FROM rating_weights WHERE id = 1").fetchone())
                self.send_json(200, {"weights": w})
                return

            if path == "/api/cyber/state":
                self.handle_get_cyber_state(conn)
                return

            # Отдача статических файлов из app_web/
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
                ev_id = self.insert_event(conn, body, status="published", source_type="moderator", user_id=user["id"])
                conn.commit()
                self.send_json(201, {"id": ev_id, "status": "published"})
                return

            if path == "/api/events/import":
                user = self.require_roles(conn, ["partner", "moderator", "admin"])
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

            # Контур «КиберЩит-55» (А-Г)
            if path == "/api/cyber/projects":
                user = self.require_roles(conn, ["partner", "moderator", "admin"])
                if not user:
                    return
                pid = "proj-" + secrets.token_hex(3)
                title = (body.get("title") or "").strip() or "Новый проект"
                ver = (body.get("version") or "").strip() or "v1.0"
                sha = hashlib.sha256((title + ver + now_omst_str()).encode()).hexdigest()[:12] + "..." + secrets.token_hex(2) + "f1"
                conn.execute(
                    "INSERT INTO cyber_projects (id, title, owner_org, kind, runtime_type, target_url, is_nda, latest_version, latest_sha256, open_crit, open_high, passport_issued) VALUES (?, ?, ?, 'polygon', ?, ?, ?, ?, ?, 0, 0, 0)",
                    (pid, title, user["org_name"] or "Партнер", body.get("runtime_type") or "URL + Docker", body.get("target_url") or "https://sandbox.omsk.local", 1 if body.get("is_nda") else 0, ver, sha),
                )
                conn.commit()
                self.send_json(201, {"id": pid, "latest_version": ver, "latest_sha256": sha})
                return

            if path.startswith("/api/cyber/projects/") and path.endswith("/builds"):
                user = self.require_roles(conn, ["partner", "moderator", "admin"])
                if not user:
                    return
                pid = path.split("/")[4]
                ver = (body.get("version") or "").strip()
                if not ver:
                    self.send_json(400, {"error": "Укажите номер сборки"})
                    return
                sha = hashlib.sha256((pid + ver + now_omst_str()).encode()).hexdigest()[:12] + "..." + secrets.token_hex(2) + "a9"
                conn.execute(
                    "UPDATE cyber_projects SET latest_version = ?, latest_sha256 = ?, open_crit = 0, open_high = 0, passport_issued = 0 WHERE id = ?",
                    (ver, sha, pid),
                )
                conn.commit()
                self.send_json(200, {"id": pid, "latest_version": ver, "latest_sha256": sha})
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
                if row["open_crit"] > 0 or row["open_high"] > 0:
                    self.send_json(400, {"error": f"Нельзя выпустить Киберпаспорт для {row['latest_version']}: открыты уязвимости (крит: {row['open_crit']}, выс: {row['open_high']})"})
                    return
                conn.execute("UPDATE cyber_projects SET passport_issued = 1 WHERE id = ?", (pid,))
                conn.commit()
                self.send_json(200, {"id": pid, "passport_issued": True, "version": row["latest_version"], "sha256": row["latest_sha256"]})
                return

            if path.startswith("/api/cyber/reports/") and path.endswith("/action"):
                user = self.require_roles(conn, ["intern", "moderator", "admin"])
                if not user:
                    return
                rid = path.split("/")[4]
                act = body.get("action")
                if act == "save_text":
                    conn.execute("UPDATE cyber_reports SET summary = ?, remediation = ? WHERE id = ?", (body.get("summary", ""), body.get("remediation", ""), rid))
                elif act == "submit":
                    conn.execute("UPDATE cyber_reports SET status = 'submitted' WHERE id = ?", (rid,))
                elif act == "approve" and user["role"] in ("moderator", "admin"):
                    conn.execute("UPDATE cyber_reports SET status = 'approved', mentor_comment = '' WHERE id = ?", (rid,))
                elif act == "return" and user["role"] in ("moderator", "admin"):
                    conn.execute("UPDATE cyber_reports SET status = 'returned', mentor_comment = ? WHERE id = ?", (body.get("comment") or "Уточните шаги воспроизведения.", rid))
                elif act == "set_exam_score" and user["role"] in ("moderator", "admin"):
                    conn.execute("UPDATE cyber_reports SET exam_score = ?, l2_2_verified = ?, scos_exported = ? WHERE id = ?",
                                 (parse_int(body.get("score"), 0), 1 if body.get("l2_2_verified") else 0, 1 if body.get("scos_exported") else 0, rid))
                conn.commit()
                self.send_json(200, {"ok": True})
                return

            if path.startswith("/api/cyber/consents/") and path.endswith("/toggle"):
                user = self.require_roles(conn, ["intern", "admin"])
                if not user:
                    return
                cid = path.split("/")[4]
                row = conn.execute("SELECT granted FROM cyber_consents WHERE id = ?", (cid,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Согласие не найдено"})
                    return
                new_val = 0 if row["granted"] else 1
                conn.execute("UPDATE cyber_consents SET granted = ?, updated_at = ? WHERE id = ?", (new_val, now_omst_str(), cid))
                conn.commit()
                self.send_json(200, {"id": cid, "granted": bool(new_val)})
                return

            if path.startswith("/api/cyber/ou/") and path.endswith("/confirm"):
                user = self.require_roles(conn, ["intern", "moderator", "admin", "partner", "org_admin"])
                if not user:
                    return
                aid = unquote(path.split("/")[4])
                row = conn.execute("SELECT * FROM ou_appeals WHERE id = ?", (aid,)).fetchone()
                if not row:
                    self.send_json(404, {"error": "Обращение не найдено"})
                    return
                if row["status"] == "active":
                    msg_id = "msg-" + secrets.token_hex(3)
                    conn.execute("UPDATE ou_appeals SET status = 'confirmed', confirm_msg_id = ?, confirmed_at = ? WHERE id = ?", (msg_id, now_omst_str(), aid))
                    conn.commit()
                updated = dict(conn.execute("SELECT * FROM ou_appeals WHERE id = ?", (aid,)).fetchone())
                self.send_json(200, updated)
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

            if path == "/api/admin/weights":
                user = self.require_roles(conn, ["admin"])
                if not user:
                    return
                conn.execute(
                    """
                    UPDATE rating_weights SET
                        w_total_events = ?,
                        w_recent_year_events = ?,
                        w_total_days = ?,
                        w_recent_year_days = ?,
                        w_unique_audiences = ?,
                        w_tenure_years = ?,
                        w_cyber_mentorship = ?,
                        updated_at = ?,
                        updated_by = ?
                    WHERE id = 1
                    """,
                    (
                        parse_float(body.get("w_total_events"), 20.0),
                        parse_float(body.get("w_recent_year_events"), 25.0),
                        parse_float(body.get("w_total_days"), 10.0),
                        parse_float(body.get("w_recent_year_days"), 15.0),
                        parse_float(body.get("w_unique_audiences"), 20.0),
                        parse_float(body.get("w_tenure_years"), 10.0),
                        parse_float(body.get("w_cyber_mentorship"), 0.0),
                        now_omst_str(),
                        user["username"],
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
                sd = (body.get("start_date") or "").strip()
                ed = (body.get("end_date") or sd).strip()
                ddays = parse_int(body.get("duration_days"), calc_duration_days(sd, ed))
                inn = (body.get("company_inn") or "").strip() or None
                conn.execute(
                    """
                    UPDATE events SET
                        order_no = ?, month_period = ?, title = ?, date_range_text = ?,
                        start_date = ?, end_date = ?, duration_days = ?, participants = ?,
                        description = ?, responsible_org = ?, company_inn = ?
                    WHERE id = ?
                    """,
                    (
                        (body.get("order_no") or "-").strip(),
                        (body.get("month_period") or "").strip(),
                        (body.get("title") or "").strip(),
                        (body.get("date_range_text") or "").strip(),
                        sd, ed, ddays,
                        (body.get("participants") or "").strip(),
                        (body.get("description") or "").strip(),
                        (body.get("responsible_org") or "").strip(),
                        inn, ev_id,
                    ),
                )
                conn.commit()
                self.send_json(200, {"id": ev_id, "ok": True})
                return

            self.send_json(404, {"error": "Маршрут не найден"})
        finally:
            conn.close()

    def insert_event(self, conn: sqlite3.Connection, data: Dict[str, Any], status: str, source_type: str, user_id: Optional[int]) -> int:
        month_period = (data.get("month_period") or "").strip() or "Без периода"
        date_range_text = (data.get("date_range_text") or "").strip()
        sd = (data.get("start_date") or "").strip()
        ed = (data.get("end_date") or "").strip()
        if not sd:
            sd, ed_parsed, ddays = parse_appendix1_dates(month_period, date_range_text or month_period)
            if not ed:
                ed = ed_parsed
        else:
            if not ed:
                ed = sd
            ddays = parse_int(data.get("duration_days"), calc_duration_days(sd, ed))
        if not date_range_text:
            date_range_text = sd if sd == ed else f"{sd} - {ed}"

        inn = (data.get("company_inn") or "").strip() or None
        if inn:
            exists = conn.execute("SELECT inn FROM it_companies WHERE inn = ?", (inn,)).fetchone()
            if not exists:
                inn = None

        cur = conn.execute(
            """
            INSERT INTO events (order_no, month_period, title, date_range_text, start_date, end_date, duration_days,
                                participants, description, responsible_org, company_inn, status, source_type, created_by_user_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                (data.get("order_no") or "-").strip(),
                month_period,
                (data.get("title") or "Мероприятие без названия").strip(),
                date_range_text,
                sd, ed, ddays,
                (data.get("participants") or "").strip(),
                (data.get("description") or "").strip(),
                (data.get("responsible_org") or "").strip(),
                inn, status, source_type, user_id, now_omst_str(),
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

        rows = [dict(r) for r in conn.execute("SELECT * FROM events ORDER BY start_date ASC, id ASC").fetchall()]
        today_str = dt.date.today().isoformat()

        filtered: List[Dict[str, Any]] = []
        for ev in rows:
            # Правила видимости по ролям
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

        # Позиционирование на ближайшем по текущей дате опубликованном мероприятии (сначала сегодняшние/идущие сейчас, затем первое в будущем)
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
        # Партнер всегда отправляет строго на премодерацию Модератору!
        target_status = "pending_moderation" if user["role"] == "partner" else (body.get("status") or "pending_moderation")
        if target_status not in ("pending_moderation", "published"):
            target_status = "pending_moderation"

        items_to_add: List[Dict[str, Any]] = []
        if mode == "csv":
            csv_text = body.get("csv_text") or ""
            delimiter = ";" if csv_text.count(";") >= csv_text.count(",") else ","
            reader = csv.DictReader(csv_text.splitlines(), delimiter=delimiter)
            for row in reader:
                title = (row.get("Наименование") or row.get("title") or "").strip()
                if not title:
                    continue
                items_to_add.append({
                    "month_period": row.get("Месяц") or row.get("month_period") or "Январь 2027 г.",
                    "order_no": row.get("№ п/п") or row.get("order_no") or "-",
                    "title": title,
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
                items_to_add = payload.get("items", payload if isinstance(payload, list) else [])
            except Exception as exc:
                self.send_json(502, {"error": f"Не удалось получить данные с внешнего API: {exc}"})
                return
        elif mode == "json":
            items_to_add = body.get("items") or []

        inserted_ids = []
        for it in items_to_add:
            eid = self.insert_event(conn, it, status=target_status, source_type=f"{user['role']}_{mode}", user_id=user["id"])
            inserted_ids.append(eid)
        conn.commit()
        self.send_json(201, {"imported_count": len(inserted_ids), "ids": inserted_ids, "status": target_status})

    def handle_sync_companies(self, conn: sqlite3.Connection, body: Dict[str, Any]) -> None:
        source_url = (body.get("source_url") or "").strip()
        csv_text = body.get("csv_text")
        source_type = "csv_local"
        msg = ""
        raw_bytes: Optional[bytes] = None

        if source_url:
            try:
                req = urllib.request.Request(source_url, headers={"User-Agent": "CyberShield55/1.0"})
                with urllib.request.urlopen(req, timeout=4) as resp:
                    raw_bytes = resp.read()
                source_type = "external_url"
                msg = f"Обновлено с внешнего источника {source_url}"
            except Exception as exc:
                msg = f"Внешний источник недоступен ({exc}) - выполнен fallback на локальный CSV реестр"
                source_type = "csv_fallback"

        if raw_bytes is None and csv_text:
            raw_bytes = csv_text.encode("utf-8")
            source_type = "csv_upload"
            msg = "Обновлено из загруженного пользователем CSV файла"

        if raw_bytes is None:
            if not CSV_REGISTRY_PATH.exists():
                self.send_json(404, {"error": "Локальный файл реестра data/accredited_it_registry.csv не найден"})
                return
            raw_bytes = CSV_REGISTRY_PATH.read_bytes()
            if not msg:
                msg = "Актуализировано из локального реестра ИТ-организаций"

        total_lines = max(0, len(raw_bytes.splitlines()) - 1)
        companies = parse_registry_csv(raw_bytes)
        now_s = now_omst_str()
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
                    status = excluded.status,
                    updated_at = excluded.updated_at
                """,
                (c["inn"], c["registry_id"], c["ogrn"], c["ogrn_truncated"], c["name"], c["decision_date"], c["decision_number"], c["status"], now_s),
            )
        conn.execute(
            "INSERT INTO sync_log (source_type, source_url, total_scanned, omsk_active_count, message, synced_at) VALUES (?, ?, ?, ?, ?, ?)",
            (source_type, source_url or CSV_REGISTRY_PATH.name, total_lines, len(companies), msg, now_s),
        )
        conn.commit()
        self.send_json(200, {
            "source_type": source_type,
            "total_scanned": total_lines,
            "omsk_active_count": len(companies),
            "message": msg,
            "synced_at": now_s,
        })

    def handle_get_cyber_state(self, conn: sqlite3.Connection) -> None:
        projects = [dict(r) for r in conn.execute("SELECT * FROM cyber_projects").fetchall()]
        reports = [dict(r) for r in conn.execute("SELECT * FROM cyber_reports").fetchall()]
        consents = [dict(r) for r in conn.execute("SELECT * FROM cyber_consents").fetchall()]
        appeals = [dict(r) for r in conn.execute("SELECT * FROM ou_appeals").fetchall()]
        for a in appeals:
            a["steps"] = json.loads(a.pop("steps_json", "[]"))
        self.send_json(200, {"projects": projects, "reports": reports, "consents": consents, "appeals": appeals})

    def serve_static(self, req_path: str) -> None:
        clean = req_path.lstrip("/") or "index.html"
        target = (APP_WEB_DIR / clean).resolve()
        if not str(target).startswith(str(APP_WEB_DIR.resolve())) or not target.is_file():
            target = APP_WEB_DIR / "index.html"
        mime, _ = mimetypes.guess_type(str(target))
        self.send_bytes(200, target.read_bytes(), f"{mime or 'application/octet-stream'}; charset=utf-8" if (mime or "").startswith("text/") or target.suffix in (".js", ".css", ".html") else (mime or "application/octet-stream"))


def run_server(port: int = 8080, host: str = "127.0.0.1") -> None:
    conn = get_conn()
    init_schema(conn)
    seed_database(conn)
    conn.close()

    httpd = ThreadingHTTPServer((host, port), CyberShieldHandler)
    print(f"КиберЩит-55 (Модули А-Г + Д) запущен: http://{host}:{port}")
    print("Учетные записи по умолчанию:")
    print("  Администратор : admin / Admin2026!")
    print("  Модератор / L2: moderator / Moder2026!")
    print("  Партнер       : partner / Partner2026!")
    print("  Стажер L1     : intern / Intern2026!")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nОстановка сервера...")
        httpd.server_close()
