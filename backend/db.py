"""Инициализация SQLite, строгий парсинг реестра ИТ-организаций и календарного плана,
нормализованный рейтинг ИТ-компаний с учетом только прошедших дней и серверное хранение W1-W5.
"""

import csv
import datetime as dt
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = BASE_DIR / "db" / "cybershield.sqlite"
CSV_REGISTRY_PATH = DATA_DIR / "accredited_it_registry.csv"
APPENDIX1_PATH = DATA_DIR / "appendix1_events.json"


def get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def hash_password(password: str, salt: Optional[str] = None) -> str:
    salt_val = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120000)
    return f"pbkdf2_sha256${salt_val}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt_val, expected_hex = stored_hash.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120000)
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def sanitize_ogrn(raw: str) -> Tuple[str, int]:
    """Проверяет ОГРН. Если в CSV значение искажено экспоненциальной записью (E+),
    не восстанавливает утраченные цифры предположительно.
    """
    val = (raw or "").strip().strip('"')
    if not val:
        return "", 0
    if re.fullmatch(r"\d{13,15}", val):
        return val, 0
    return "", 1


def parse_appendix1_dates(month_period: str, date_range_text: str) -> Tuple[str, str, int]:
    months_ru = {
        "январ": 1, "феврал": 2, "март": 3, "апрел": 4, "ма": 5, "июн": 6,
        "июл": 7, "август": 8, "сентябр": 9, "октябр": 10, "ноябр": 11, "декабр": 12
    }
    text_low = (date_range_text + " " + month_period).lower()
    year = 2027
    ym = re.search(r"(202\d)", month_period + " " + date_range_text)
    if ym:
        year = int(ym.group(1))

    def detect_month(fragment: str, fallback: int = 9) -> int:
        f = fragment.lower()
        for prefix, num in months_ru.items():
            if prefix in f:
                return num
        return fallback

    base_month = detect_month(month_period, 9)

    m_two_months = re.search(r"(\d{1,2})\s+([а-я]+)\s*[-–—]\s*(\d{1,2})\s+([а-я]+)", date_range_text.lower())
    if m_two_months:
        d1 = int(m_two_months.group(1))
        mon1 = detect_month(m_two_months.group(2), base_month)
        d2 = int(m_two_months.group(3))
        mon2 = detect_month(m_two_months.group(4), base_month)
        y2 = year + (1 if mon2 < mon1 else 0)
        s = dt.date(year, mon1, min(d1, 28))
        e = dt.date(y2, mon2, min(d2, 28))
        return s.isoformat(), e.isoformat(), max(1, (e - s).days + 1)

    m_same_month = re.search(r"(\d{1,2})\s*[-–—]\s*(\d{1,2})\s+([а-я]+)", date_range_text.lower())
    if m_same_month:
        d1 = int(m_same_month.group(1))
        d2 = int(m_same_month.group(2))
        mon = detect_month(m_same_month.group(3), base_month)
        s = dt.date(year, mon, d1)
        last_dom = (dt.date(year + (mon // 12), (mon % 12) + 1, 1) - dt.timedelta(days=1)).day
        e = dt.date(year, mon, min(d2, last_dom))
        return s.isoformat(), e.isoformat(), max(1, (e - s).days + 1)

    m_single = re.search(r"(\d{1,2})\s+([а-я]+)", date_range_text.lower())
    if m_single:
        d1 = int(m_single.group(1))
        mon = detect_month(m_single.group(2), base_month)
        s = dt.date(year, mon, min(d1, 28))
        return s.isoformat(), s.isoformat(), 1

    if "год" in date_range_text.lower():
        s = dt.date(year, base_month, 1)
        e = dt.date(year, base_month, 28)
        return s.isoformat(), e.isoformat(), 30
    if "апрель" in text_low and "декабрь" in text_low:
        s = dt.date(year, 4, 1)
        e = dt.date(year, 12, 20)
        return s.isoformat(), e.isoformat(), 21
    if "февраль" in text_low and "март" in text_low:
        s = dt.date(year, 2, 10)
        e = dt.date(year, 3, 15)
        return s.isoformat(), e.isoformat(), 14

    s = dt.date(year, base_month, 1)
    e = dt.date(year, base_month, 20)
    return s.isoformat(), e.isoformat(), 10


def split_audiences(participants_text: str) -> List[str]:
    t = (participants_text or "").lower()
    aud = set()
    if any(k in t for k in ["1 – 11", "1-11", "1-9", "8-10", "9-11", "7-9", "10-11", "школьн", "общеобразоват", "ограниченными возможностями"]):
        aud.add("Школьники")
    if any(k in t for k in ["поо", "спо", "колледж", "профессиональн"]):
        aud.add("Студенты СПО/ПОО")
    if any(k in t for k in ["оово", "вуз", "студент"]):
        aud.add("Студенты вузов")
    if any(k in t for k in ["учител", "преподав", "наставник"]):
        aud.add("Преподаватели")
    if any(k in t for k in ["иб", "безопасн", "взросл", "специалист", "разработч"]):
        aud.add("Специалисты ИТ/ИБ")
    if not aud and participants_text.strip():
        aud.add(participants_text.strip()[:40])
    return sorted(aud)


def parse_registry_csv(csv_bytes: bytes) -> List[Dict[str, Any]]:
    """Строго валидирует и читает CSV реестра ИТ-организаций.
    При невалидном формате или отсутствии обязательных колонок выбрасывает ValueError.
    Выбирает действующие организации Омской области (ИНН 55*, статус 'Действует').
    """
    if not csv_bytes or len(csv_bytes.strip()) < 10:
        raise ValueError("Пустой файл реестра")

    text = None
    for enc in ("utf-8-sig", "cp1251", "utf-8"):
        try:
            candidate = csv_bytes.decode(enc)
            lines = candidate.splitlines()
            if lines and ("INN" in lines[0] or "inn" in lines[0]) and ("Status" in lines[0] or "status" in lines[0]):
                text = candidate
                break
        except UnicodeDecodeError:
            continue

    if text is None:
        raise ValueError("Невалидный формат реестра: отсутствуют обязательные заголовки INN и Status")

    lines = [ln for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        raise ValueError("Файл реестра не содержит строк данных")

    header_line = lines[0]
    delimiter = ";" if header_line.count(";") >= header_line.count(",") else ","
    reader = csv.DictReader(lines, delimiter=delimiter)
    fieldnames_norm = {fn.strip().lower() for fn in (reader.fieldnames or [])}
    if "inn" not in fieldnames_norm or "status" not in fieldnames_norm or not ({"name_organization", "name"} & fieldnames_norm):
        raise ValueError("В структуре CSV отсутствуют обязательные колонки INN, Status или Name_Organization")

    out: List[Dict[str, Any]] = []
    seen_inn = set()
    total_rows = 0
    for row in reader:
        total_rows += 1
        inn = (row.get("INN") or row.get("inn") or "").strip()
        status = (row.get("Status") or row.get("status") or "").strip()
        name = (row.get("Name_Organization") or row.get("name") or "").strip().strip('"')
        if not inn or not name:
            continue
        if not inn.startswith("55") or status != "Действует" or inn in seen_inn:
            continue
        seen_inn.add(inn)
        ogrn_clean, ogrn_truncated = sanitize_ogrn(row.get("OGRN") or row.get("ogrn") or "")
        out.append({
            "registry_id": (row.get("id") or "").strip(),
            "inn": inn,
            "ogrn": ogrn_clean,
            "ogrn_truncated": ogrn_truncated,
            "name": name,
            "decision_date": (row.get("Date_Decision") or row.get("decision_date") or "").strip(),
            "decision_number": (row.get("Number_Decision") or row.get("decision_number") or "").strip(),
            "date_change": (row.get("Date_Change") or "").strip(),
            "status": status,
        })

    if total_rows == 0:
        raise ValueError("В файле реестра отсутствуют корректные записи")
    return out


def init_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'moderator', 'partner', 'intern', 'org_admin')),
            org_name TEXT NOT NULL DEFAULT '',
            company_inn TEXT DEFAULT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS it_companies (
            inn TEXT PRIMARY KEY,
            registry_id TEXT,
            ogrn TEXT NOT NULL DEFAULT '',
            ogrn_truncated INTEGER NOT NULL DEFAULT 0,
            name TEXT NOT NULL,
            decision_date TEXT,
            decision_number TEXT,
            status TEXT NOT NULL,
            cyber_mentorship INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS rating_weights (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            w_total_events REAL NOT NULL DEFAULT 20.0,
            w_recent_year_events REAL NOT NULL DEFAULT 20.0,
            w_total_days REAL NOT NULL DEFAULT 15.0,
            w_recent_year_days REAL NOT NULL DEFAULT 15.0,
            w_unique_audiences REAL NOT NULL DEFAULT 15.0,
            w_tenure_years REAL NOT NULL DEFAULT 15.0,
            w_cyber_mentorship REAL NOT NULL DEFAULT 0.0,
            updated_at TEXT NOT NULL,
            updated_by TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_type TEXT NOT NULL,
            source_url TEXT,
            total_scanned INTEGER NOT NULL,
            omsk_active_count INTEGER NOT NULL,
            excluded_count INTEGER NOT NULL DEFAULT 0,
            message TEXT NOT NULL,
            synced_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_no TEXT NOT NULL DEFAULT '-',
            month_period TEXT NOT NULL,
            title TEXT NOT NULL,
            date_range_text TEXT NOT NULL,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            duration_days INTEGER NOT NULL DEFAULT 1,
            participants TEXT NOT NULL,
            description TEXT NOT NULL,
            responsible_org TEXT NOT NULL,
            company_inn TEXT REFERENCES it_companies(inn) ON DELETE SET NULL,
            is_demo INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL CHECK (status IN ('published', 'pending_moderation', 'rejected')),
            source_type TEXT NOT NULL DEFAULT 'seed',
            created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            moderation_note TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        -- Персистентный контур «КиберЩит-55» (W1-W5)
        CREATE TABLE IF NOT EXISTS cyber_projects (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            owner_org TEXT NOT NULL,
            owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            kind TEXT NOT NULL CHECK (kind IN ('polygon', 'soc')),
            runtime_type TEXT NOT NULL,
            target_url TEXT NOT NULL,
            is_nda INTEGER NOT NULL DEFAULT 0,
            latest_version TEXT NOT NULL,
            latest_sha256 TEXT NOT NULL,
            sha256_is_demo INTEGER NOT NULL DEFAULT 0,
            build_status TEXT NOT NULL DEFAULT 'tested_with_defects' CHECK (build_status IN ('unverified', 'tested_with_defects', 'clean_retested', 'passport_issued')),
            open_crit INTEGER NOT NULL DEFAULT 0,
            open_high INTEGER NOT NULL DEFAULT 0,
            retested_at TEXT DEFAULT NULL,
            retested_run_id TEXT DEFAULT NULL,
            retest_evidence TEXT DEFAULT NULL,
            passport_issued INTEGER NOT NULL DEFAULT 0,
            passport_kind TEXT DEFAULT NULL
        );

        CREATE TABLE IF NOT EXISTS cyber_builds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id TEXT NOT NULL REFERENCES cyber_projects(id) ON DELETE CASCADE,
            version TEXT NOT NULL,
            sha256 TEXT NOT NULL,
            sha256_is_demo INTEGER NOT NULL DEFAULT 0,
            build_status TEXT NOT NULL DEFAULT 'unverified',
            open_crit INTEGER NOT NULL DEFAULT 0,
            open_high INTEGER NOT NULL DEFAULT 0,
            run_id TEXT DEFAULT NULL,
            retest_evidence TEXT DEFAULT NULL,
            passport_kind TEXT DEFAULT NULL,
            uploaded_at TEXT NOT NULL,
            UNIQUE (project_id, version)
        );

        CREATE TABLE IF NOT EXISTS cyber_tasks (
            id TEXT PRIMARY KEY,
            bucket TEXT NOT NULL CHECK (bucket IN ('available', 'mine', 'closed')),
            kind TEXT NOT NULL,
            project_id TEXT REFERENCES cyber_projects(id) ON DELETE CASCADE,
            chat_id TEXT,
            title TEXT NOT NULL,
            project_name TEXT NOT NULL,
            version TEXT NOT NULL,
            sla_note TEXT NOT NULL,
            ttl_hours INTEGER NOT NULL DEFAULT 24,
            blind_exam INTEGER NOT NULL DEFAULT 0,
            assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            assigned_name TEXT DEFAULT NULL,
            claimed_at TEXT DEFAULT NULL
        );

        CREATE TABLE IF NOT EXISTS shift_handovers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shift_name TEXT NOT NULL,
            canary_miss_count INTEGER NOT NULL DEFAULT 0,
            notes TEXT NOT NULL,
            receipt_id TEXT DEFAULT NULL,
            accepted_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            accepted_at TEXT DEFAULT NULL
        );

        CREATE TABLE IF NOT EXISTS cyber_reports (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL REFERENCES cyber_projects(id),
            author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            build_version TEXT NOT NULL,
            title TEXT NOT NULL,
            kind TEXT NOT NULL,
            status TEXT NOT NULL CHECK (status IN ('draft', 'submitted', 'returned', 'approved')),
            author_name TEXT NOT NULL,
            summary TEXT NOT NULL,
            remediation TEXT NOT NULL,
            mentor_comment TEXT NOT NULL DEFAULT '',
            proofs_json TEXT NOT NULL DEFAULT '[]',
            rubric_json TEXT NOT NULL DEFAULT '[]',
            exam_score INTEGER DEFAULT NULL,
            graded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            l2_2_verified INTEGER NOT NULL DEFAULT 0,
            l2_2_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            scos_exported INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS cyber_consents (
            id TEXT PRIMARY KEY,
            owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            employer_code TEXT NOT NULL,
            employer_name TEXT NOT NULL,
            scope TEXT NOT NULL,
            granted INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ou_appeals (
            id TEXT PRIMARY KEY,
            org_name TEXT NOT NULL,
            title TEXT NOT NULL,
            severity TEXT NOT NULL,
            steps_json TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            confirm_msg_id TEXT DEFAULT NULL,
            confirmed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            confirmed_at TEXT DEFAULT NULL
        );

        CREATE TABLE IF NOT EXISTS cyber_stand_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id TEXT NOT NULL,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            preset TEXT NOT NULL,
            method TEXT NOT NULL,
            path TEXT NOT NULL,
            status_text TEXT NOT NULL,
            response_body TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        """
    )


def seed_database(conn: sqlite3.Connection) -> None:
    now_str = dt.datetime.now().strftime("%Y-%m-%d %H:%M")

    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        demo_users = [
            ("admin", "Admin2026!", "Сорокин Алексей Викторович", "admin", "Оператор «КиберЩит-55» (Омск)", None),
            ("moderator", "Moder2026!", "Морозов Дмитрий Сергеевич", "moderator", "Модератор / Эксперт L2", None),
            ("partner", "Partner2026!", "Соколова Елена Андреевна", "partner", "ООО «Сатори Партнер»", "5504087176"),
            ("intern", "Intern2026!", "Петров Антон Игоревич", "intern", "ОмГТУ · Стажер L1 «КиберЩит-55»", None),
            ("ou_admin", "OmskOu2026!", "Васильев Игорь Николаевич", "org_admin", "БОЕУ г. Омска Школа N15 (ОУ-015)", None),
        ]
        for uname, pwd, fname, role, org, inn in demo_users:
            conn.execute(
                "INSERT INTO users (username, password_hash, full_name, role, org_name, company_inn, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
                (uname, hash_password(pwd), fname, role, org, inn, now_str),
            )

    user_ids = {r["username"]: r["id"] for r in conn.execute("SELECT id, username FROM users").fetchall()}

    if conn.execute("SELECT COUNT(*) FROM rating_weights").fetchone()[0] == 0:
        conn.execute(
            """
            INSERT INTO rating_weights (id, w_total_events, w_recent_year_events, w_total_days, w_recent_year_days, w_unique_audiences, w_tenure_years, w_cyber_mentorship, updated_at, updated_by)
            VALUES (1, 20.0, 20.0, 15.0, 15.0, 15.0, 15.0, 0.0, ?, 'system_init')
            """,
            (now_str,),
        )

    if conn.execute("SELECT COUNT(*) FROM it_companies").fetchone()[0] == 0 and CSV_REGISTRY_PATH.exists():
        raw_bytes = CSV_REGISTRY_PATH.read_bytes()
        companies = parse_registry_csv(raw_bytes)
        for c in companies:
            conn.execute(
                """
                INSERT INTO it_companies (inn, registry_id, ogrn, ogrn_truncated, name, decision_date, decision_number, status, cyber_mentorship, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    c["inn"], c["registry_id"], c["ogrn"], c["ogrn_truncated"], c["name"],
                    c["decision_date"], c["decision_number"], c["status"], now_str
                ),
            )
        conn.execute(
            "INSERT INTO sync_log (source_type, source_url, total_scanned, omsk_active_count, excluded_count, message, synced_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
            ("csv_local", str(CSV_REGISTRY_PATH.name), 32479, len(companies), "Начальная загрузка из федерального реестра ИТ-организаций", now_str),
        )

    if conn.execute("SELECT COUNT(*) FROM events").fetchone()[0] == 0:
        demo_events = [
            ("Д-1", "Декабрь 2025 г.", "Зимний хакатон по веб-архитектуре для СПО (демо)", "20 - 22 декабря 2025 г.", "2025-12-20", "2025-12-22", 3,
             "Студенты СПО/ПОО, студенты вузов", "Демонстрационная запись прошедшего хакатона по проектированию сервисов.",
             "ООО «Лайв Тайпинг»", "5503226846", 1),
            ("Д-2", "Февраль 2026 г.", "Практикум по тестированию веб-форм и API (демо)", "12 - 14 февраля 2026 г.", "2026-02-12", "2026-02-14", 3,
             "Студенты СПО/ПОО, школьники 9-11 кл.", "Демонстрационная запись очного мастер-класса по проверке API и SQL-запросов.",
             "ООО «Тамтэк»", "5504224369", 1),
            ("Д-3", "Апрель 2026 г.", "Весенняя школа безопасной разработки (демо)", "14 - 18 апреля 2026 г.", "2026-04-14", "2026-04-18", 5,
             "Студенты вузов, обучающиеся ПОО", "Демонстрационная запись практикума по аудиту веб-API и анализу угроз.",
             "ООО «Сатори Партнер»", "5504087176", 1),
            ("Д-4", "Май 2026 г.", "Интенсив по автоматизации QA и нагрузочному тестированию (демо)", "19 - 21 мая 2026 г.", "2026-05-19", "2026-05-21", 3,
             "Студенты вузов, специалисты ИТ/ИБ", "Демонстрационная запись практикума по автотестам и CI/CD.",
             "ООО «Сибирская Студия Разработчиков»", "5528200624", 1),
            ("Д-5", "Июнь 2026 г.", "Омский ИТ-форум и стажировочный интенсив (демо)", "20 - 24 июня 2026 г.", "2026-06-20", "2026-06-24", 5,
             "Студенты СПО/ПОО, студенты вузов, специалисты ИТ/ИБ", "Демонстрационная запись отбора стажеров на региональные проекты.",
             "ООО «Лайв Тайпинг»", "5503226846", 1),
            ("Д-6", "Июль 2026 г.", "Летняя школа корпоративных систем и баз данных (демо)", "15 - 18 июля 2026 г.", "2026-07-15", "2026-07-18", 4,
             "Студенты вузов, студенты СПО/ПОО", "Демонстрационная запись практического интенсива по PostgreSQL и SQLite.",
             "ООО «ФТО-2»", "5505200064", 1),
            ("Д-7", "Август 2026 г.", "Семинар учителей информатики по базовой кибергигиене (демо)", "24 - 25 августа 2026 г.", "2026-08-24", "2026-08-25", 2,
             "Преподаватели и учителя, школьники", "Демонстрационная запись методического семинара перед началом учебного года.",
             "ООО «ИТ Бизнес»", "5506187793", 1),
            ("Д-8", "Сентябрь 2026 г.", "Хакатон по геоинформационным сервисам региона (демо)", "18 - 20 сентября 2026 г.", "2026-09-18", "2026-09-20", 3,
             "Студенты вузов, школьники 9-11 кл.", "Демонстрационная запись хакатона по созданию цифровых карт инфраструктуры.",
             "ООО «ИТП «Град»", "5507066713", 1),
            ("Д-9", "Октябрь 2026 г.", "Региональный трек по защите КИИ и мониторингу инцидентов (демо)", "12 - 16 октября 2026 г.", "2026-10-12", "2026-10-16", 5,
             "Студенты СПО/ПОО, преподаватели, специалисты ИТ/ИБ", "Демонстрационная запись запуска пилотных смен L1/L2.",
             "ООО «Скайскор»", "5504158130", 1),
            ("Д-10", "Ноябрь 2026 г.", "Мастер-классы по защите платежных веб-шлюзов (демо)", "19 - 21 ноября 2026 г.", "2026-11-19", "2026-11-21", 3,
             "Студенты вузов, студенты СПО/ПОО", "Демонстрационная запись проверки устойчивости веб-форм и авторизации.",
             "ООО «Все Платежи»", "5503179586", 1),
            ("Д-11", "Декабрь 2026 г.", "Открытый финал направления «Цифровая трансформация» и разбор кейсов (демо)", "15 - 17 декабря 2026 г.", "2026-12-15", "2026-12-17", 3,
             "Студенты вузов, студенты СПО/ПОО, специалисты ИТ/ИБ", "Текущее демонстрационное мероприятие по проектированию и разработке региональных цифровых платформ.",
             "ООО «Сатори Партнер»", "5504087176", 1),
            ("Д-12", "Декабрь 2026 г.", "Предновогодний аудит учебных веб-порталов (демо)", "21 - 24 декабря 2026 г.", "2026-12-21", "2026-12-24", 4,
             "Студенты СПО/ПОО, студенты вузов", "Демонстрационное предстоящее мероприятие проверки студенческих порталов.",
             "ООО «Тамтэк»", "5504224369", 1),
            ("Д-13", "Январь 2027 г.", "Зимняя школа Python и автоматизации тестирования (демо)", "18 - 22 января 2027 г.", "2027-01-18", "2027-01-22", 5,
             "Школьники 8-11 кл., студенты СПО/ПОО", "Демонстрационное предстоящее мероприятие по автотестам и защите API.",
             "ООО «АльтСофт»", "5502043374", 1),
        ]
        for row in demo_events:
            conn.execute(
                """
                INSERT INTO events (order_no, month_period, title, date_range_text, start_date, end_date, duration_days,
                                    participants, description, responsible_org, company_inn, is_demo, status, source_type, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 'demo_seed', ?)
                """,
                (*row, now_str),
            )

        if APPENDIX1_PATH.exists():
            app1 = json.loads(APPENDIX1_PATH.read_text(encoding="utf-8"))
            for ev in app1:
                sd, ed, ddays = parse_appendix1_dates(ev["month_period"], ev["date_range_text"])
                conn.execute(
                    """
                    INSERT INTO events (order_no, month_period, title, date_range_text, start_date, end_date, duration_days,
                                        participants, description, responsible_org, company_inn, is_demo, status, source_type, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 'published', 'official_plan', ?)
                    """,
                    (
                        ev["order_no"] or "-", ev["month_period"], ev["title"], ev["date_range_text"],
                        sd, ed, ddays, ev["participants"], ev["description"], ev["responsible_org"], now_str,
                    ),
                )

    if conn.execute("SELECT COUNT(*) FROM cyber_projects").fetchone()[0] == 0:
        p_uid = user_ids.get("partner")
        conn.executemany(
            """
            INSERT INTO cyber_projects (id, title, owner_org, owner_user_id, kind, runtime_type, target_url, is_nda, latest_version, latest_sha256, sha256_is_demo, build_status, open_crit, open_high, retested_run_id, passport_issued)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 0)
            """,
            [
                ("proj-portal", "Портал колледжа", "ООО «Сатори Партнер»", p_uid, "polygon", "URL + Docker", "https://sandbox-portal.omsk-edu.local", 0, "v1.2", "3a7bd3e2a901...dd4f1b", "tested_with_defects", 1, 1, "#ПР-094"),
                ("proj-ou15", "ОУ-015 · Школа N15", "БОЕУ г. Омска Школа N15 (ОУ-015)", user_ids.get("ou_admin"), "soc", "SIEM/EDR Шлюз", "sensor://gw-ou15.omsk-edu.local:514", 0, "Шлюз ОУ-015", "9c40ef11b208...88a30d", "tested_with_defects", 1, 0, "#И-1042"),
                ("proj-bot", "Чат-бот аптеки (NDA)", "ООО «Сатори Партнер»", p_uid, "polygon", "Docker-контейнер", "docker://omsk-med/pharmacy-bot:1.0", 1, "v1.0", "7f12bc8941c0...520e91", "unverified", 0, 0, None),
            ],
        )
        conn.executemany(
            "INSERT INTO cyber_builds (project_id, version, sha256, sha256_is_demo, build_status, open_crit, open_high, run_id, uploaded_at) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)",
            [
                ("proj-portal", "v1.2", "3a7bd3e2a901...dd4f1b", "tested_with_defects", 1, 1, "#ПР-094", "16.12 08:40"),
                ("proj-ou15", "Шлюз ОУ-015", "9c40ef11b208...88a30d", "tested_with_defects", 1, 0, "#И-1042", "16.12 09:05"),
                ("proj-bot", "v1.0", "7f12bc8941c0...520e91", "unverified", 0, 0, None, "15.12 18:10"),
            ],
        )
        i_uid = user_ids.get("intern")
        m_uid = user_ids.get("moderator")
        conn.executemany(
            """
            INSERT INTO cyber_tasks (id, bucket, kind, project_id, chat_id, title, project_name, version, sla_note, ttl_hours, blind_exam, assigned_user_id, assigned_name, claimed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("t-204", "available", "polygon", "proj-bot", "chat-new-proj", "Аудит системного промпта чат-бота", "Чат-бот аптеки (NDA)", "v1.0", "Бронь на 24 ч", 24, 0, None, None, None),
                ("t-209", "available", "soc", "proj-ou15", None, "Разбор всплеска 401 на LDAP-прокси", "Лицей N64 (ОУ-064)", "Шлюз ОУ-064", "Реакция 30 мин", 24, 0, None, None, None),
                ("t-mine-1", "mine", "polygon", "proj-portal", "chat-portal-auth", "Аудит авторизации и расписания", "Портал колледжа", "v1.2", "Бронь 24 ч", 24, 0, i_uid, "Петров Антон Игоревич", now_str),
                ("t-mine-2", "mine", "soc", "proj-ou15", "chat-soc-1042", "И-1042 · Сбой входа /auth", "ОУ-015 · Школа N15", "Шлюз ОУ-015", "Бронь 24 ч", 24, 0, i_uid, "Петров Антон Игоревич", now_str),
                ("t-exam-1049", "mine", "exam", "proj-ou15", "chat-soc-1049", "И-1049 · Контрольный разбор SSH (У-004)", "Зачет без ИИ (blind_no_ai)", "У-004 · Зачет", "Зачетное задание", 6, 1, i_uid, "Петров Антон Игоревич", now_str),
            ],
        )
        conn.execute(
            "INSERT INTO shift_handovers (shift_name, canary_miss_count, notes) VALUES (?, 1, ?)",
            ("Смена N1 -> Смена N2", "Зафиксирован 1 пропуск контрольного маяка S40 в ОУ-015 (canary-ou15-02). Закрытие смены возможно после проверки журнала и оформления квитанции."),
        )
        default_rubric = json.dumps([
            {"id": "c1", "label": "Определен вектор атаки по сырым логам без ИИ", "checked": True},
            {"id": "c2", "label": "Указан источник и затронутый узел", "checked": True},
            {"id": "c3", "label": "Соблюдено обезличивание при фиксации фактов", "checked": True},
            {"id": "c4", "label": "Предложен корректный способ устранения", "checked": True},
            {"id": "c5", "label": "Обоснован приоритет реагирования", "checked": True},
            {"id": "c6", "label": "Проверены возможные побочные эффекты", "checked": False},
        ], ensure_ascii=False)
        conn.executemany(
            """
            INSERT INTO cyber_reports (id, project_id, author_user_id, build_version, title, kind, status, author_name, summary, remediation, proofs_json, rubric_json, exam_score, graded_by_user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("rep-portal-auth", "proj-portal", i_uid, "v1.2", "Отчет по проверке Портала колледжа", "polygon", "draft", "Антон Петров (L1)",
                 "На сборке v1.2 воспроизведены две уязвимости: подпись JWT с alg=none и IDOR в выдаче расписания.",
                 "1) Заменить jwt.decode на jwt.verify(..., { algorithms: ['HS256'] }). 2) В routes/schedule.ts добавить проверку req.user.groupId.",
                 json.dumps([
                     {"id": "pr-1", "label": "PoC F-01: GET /api/group/14 (HTTP 200)", "included": True},
                     {"id": "pr-2", "label": "Дифф патча routes/schedule.ts:61", "included": True},
                     {"id": "pr-3", "label": "PoC F-02: POST /api/admin/users alg=none", "included": True}
                 ], ensure_ascii=False), "[]", None, None),
                ("rep-soc-1042", "proj-ou15", i_uid, "Шлюз ОУ-015", "Разбор инцидента И-1042 (ОУ-015 · /auth)", "soc", "submitted", "Антон Петров (L1)",
                 "Массовые ошибки 502 на маршруте /auth вызваны истечением срока действия TLS-сертификата. Инструкция из 3 шагов передана в ОУ-015.",
                 "Перевыпуск TLS через update-cert.sh, reload nginx и автосверка порта 443.",
                 json.dumps([
                     {"id": "pr-s1", "label": "Лог proxy-ou15: 4x HTTP 502 SSL_cert_expired [PII: masked]", "included": True},
                     {"id": "pr-s2", "label": "Отметка контрольного маяка S40 (canary-ou15-02)", "included": True}
                 ], ensure_ascii=False), "[]", None, None),
                ("rep-exam-1049", "proj-ou15", i_uid, "У-004 · Зачет", "Зачетная работа И-1049 (режим blind_no_ai)", "exam", "submitted", "Антон Петров (L1)",
                 "По сырым логам ssh-u004 зафиксировано 27 попыток перебора пароля root/admin с адреса 198.51.100.77.",
                 "Включить PasswordAuthentication no и настроить fail2ban.",
                 json.dumps([{"id": "pr-e1", "label": "Сырой лог ssh-u004: 27 попыток SSH brute [PII: masked]", "included": True}], ensure_ascii=False),
                 default_rubric, 5, m_uid),
            ],
        )
        conn.executemany(
            "INSERT INTO cyber_consents (id, owner_user_id, employer_code, employer_name, scope, granted, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                ("c-r04-profile", i_uid, "Р-04", "ООО «Сатори Партнер»", "Профиль, вуз и статус допуска к смене (152-ФЗ)", 1, now_str),
                ("c-r04-cases", i_uid, "Р-04", "ООО «Сатори Партнер»", "Ссылки на подтвержденные разборы (без NDA)", 1, now_str),
                ("c-r02-backlog", i_uid, "Р-02", "ООО «Скайскор»", "Обезличенная статистика закрытых инцидентов", 0, now_str),
            ],
        )
        conn.executemany(
            "INSERT INTO ou_appeals (id, org_name, title, severity, steps_json, status) VALUES (?, ?, ?, ?, ?, ?)",
            [
                ("И-1042", "БОЕУ г. Омска Школа N15 (ОУ-015)", "Ошибка входа на сайт школы (/auth возвращает 502)", "Критичный сбой сервиса",
                 json.dumps([
                     "Проверьте срок сертификата на шлюзе /etc/nginx/ssl/ou15.",
                     "Выполните sudo /usr/local/bin/update-cert.sh && sudo systemctl reload nginx.",
                     "Убедитесь, что /auth открывается по https, и нажмите «Подтвердить выполнение»."
                 ], ensure_ascii=False), "active"),
                ("И-1051", "БОЕУ г. Омска Школа N15 (ОУ-015)", "Отключить парольный вход SSH на резервном сервере", "Рекомендация защиты",
                 json.dumps([
                     "Убедитесь, что SSH-ключ администратора добавлен в ~/.ssh/authorized_keys.",
                     "В /etc/ssh/sshd_config укажите PasswordAuthentication no и перезапустите ssh.",
                     "Нажмите «Подтвердить выполнение»."
                 ], ensure_ascii=False), "active"),
            ],
        )

    conn.commit()


def compute_company_ratings(conn: sqlite3.Connection, ref_date: Optional[dt.date] = None) -> List[Dict[str, Any]]:
    """Нормализованный (0..100) алгоритм рейтинга омских ИТ-компаний.
    - Будущие еще не начавшиеся мероприятия (start_date > today) не учитываются.
    - Для текущего незавершившегося мероприятия начисляются только фактически прошедшие дни до today включительно.
    - Стаж аккредитации рассчитывается строго по дате решения об аккредитации (Date_Decision).
    """
    today = ref_date or dt.date.today()
    today_iso = today.isoformat()
    year_ago = today - dt.timedelta(days=365)

    w_row = conn.execute("SELECT * FROM rating_weights WHERE id = 1").fetchone()
    weights = dict(w_row) if w_row else {
        "w_total_events": 20.0, "w_recent_year_events": 25.0,
        "w_total_days": 10.0, "w_recent_year_days": 15.0,
        "w_unique_audiences": 20.0, "w_tenure_years": 10.0,
        "w_cyber_mentorship": 0.0,
    }

    companies = [dict(r) for r in conn.execute("SELECT * FROM it_companies WHERE status = 'Действует'").fetchall()]
    events = [dict(r) for r in conn.execute("SELECT * FROM events WHERE status = 'published' AND company_inn IS NOT NULL").fetchall()]

    # Сквозное начисление показателя наставничества из контура «КиберЩит-55»
    mentorship_by_org: Dict[str, int] = {}
    mentorship_by_inn: Dict[str, int] = {}
    proj_rows = conn.execute(
        """
        SELECT b.id, p.owner_org, b.build_status, b.passport_kind, u.company_inn
        FROM cyber_builds b
        JOIN cyber_projects p ON p.id = b.project_id
        LEFT JOIN users u ON u.id = p.owner_user_id
        WHERE p.kind = 'polygon'
        """
    ).fetchall()
    rep_rows = conn.execute(
        """
        SELECT p.owner_org, u.company_inn, COUNT(r.id) AS cnt
        FROM cyber_reports r
        JOIN cyber_projects p ON p.id = r.project_id
        LEFT JOIN users u ON u.id = p.owner_user_id
        WHERE r.status = 'approved'
        GROUP BY p.owner_org, u.company_inn
        """
    ).fetchall()
    for pr in proj_rows:
        pts = 2 if (pr["build_status"] == "passport_issued" and pr["passport_kind"] == "verified") else 0
        if pts:
            if pr["company_inn"]:
                mentorship_by_inn[pr["company_inn"]] = mentorship_by_inn.get(pr["company_inn"], 0) + pts
            if pr["owner_org"]:
                mentorship_by_org[pr["owner_org"]] = mentorship_by_org.get(pr["owner_org"], 0) + pts
    for rr in rep_rows:
        pts = int(rr["cnt"] or 0)
        if pts:
            if rr["company_inn"]:
                mentorship_by_inn[rr["company_inn"]] = mentorship_by_inn.get(rr["company_inn"], 0) + pts
            if rr["owner_org"]:
                mentorship_by_org[rr["owner_org"]] = mentorship_by_org.get(rr["owner_org"], 0) + pts

    events_by_inn: Dict[str, List[Dict[str, Any]]] = {}
    for ev in events:
        events_by_inn.setdefault(ev["company_inn"], []).append(ev)

    raw_items: List[Dict[str, Any]] = []
    for c in companies:
        c_events = events_by_inn.get(c["inn"], [])
        total_events = 0
        recent_year_events = 0
        total_days = 0
        recent_year_days = 0
        planned_events = 0
        audiences_set = set()

        for ev in c_events:
            sd_str = ev["start_date"]
            ed_str = ev["end_date"] or sd_str
            try:
                sd = dt.date.fromisoformat(sd_str)
                ed = dt.date.fromisoformat(ed_str)
            except Exception:
                continue

            if sd_str > today_iso:
                planned_events += 1
                continue

            # Учитываем только фактически прошедшие к дате расчета дни
            eff_end = min(ed, today)
            elapsed_days = max(1, (eff_end - sd).days + 1)
            total_events += 1
            total_days += elapsed_days

            if eff_end >= year_ago and sd <= today:
                recent_year_events += 1
                win_start = max(sd, year_ago)
                recent_year_days += max(1, (eff_end - win_start).days + 1)

            for a in split_audiences(ev.get("participants", "")):
                audiences_set.add(a)

        tenure_years = 0.0
        if c.get("decision_date"):
            try:
                d_dec = dt.datetime.strptime(c["decision_date"].strip(), "%d.%m.%Y").date()
                tenure_years = round(max(0.0, (today - d_dec).days / 365.25), 1)
            except Exception:
                tenure_years = 0.0

        live_mentorship = int(c.get("cyber_mentorship") or 0) + mentorship_by_inn.get(c["inn"], mentorship_by_org.get(c["name"], 0))
        raw_items.append({
            **c,
            "cyber_mentorship": live_mentorship,
            "total_events": total_events,
            "recent_year_events": recent_year_events,
            "total_days": total_days,
            "recent_year_days": recent_year_days,
            "planned_events": planned_events,
            "unique_audiences": len(audiences_set),
            "tenure_years": tenure_years,
        })

    max_e = max([x["total_events"] for x in raw_items] + [1])
    max_e12 = max([x["recent_year_events"] for x in raw_items] + [1])
    max_d = max([x["total_days"] for x in raw_items] + [1])
    max_d12 = max([x["recent_year_days"] for x in raw_items] + [1])
    max_a = max([x["unique_audiences"] for x in raw_items] + [1])
    max_y = max([x["tenure_years"] for x in raw_items] + [1.0])
    max_c = max([x["cyber_mentorship"] for x in raw_items] + [1])

    weight_sum = (
        max(0.0, float(weights.get("w_total_events", 0)))
        + max(0.0, float(weights.get("w_recent_year_events", 0)))
        + max(0.0, float(weights.get("w_total_days", 0)))
        + max(0.0, float(weights.get("w_recent_year_days", 0)))
        + max(0.0, float(weights.get("w_unique_audiences", 0)))
        + max(0.0, float(weights.get("w_tenure_years", 0)))
        + max(0.0, float(weights.get("w_cyber_mentorship", 0)))
    ) or 1.0

    for item in raw_items:
        n_e = item["total_events"] / max_e
        n_e12 = item["recent_year_events"] / max_e12
        n_d = item["total_days"] / max_d
        n_d12 = item["recent_year_days"] / max_d12
        n_a = item["unique_audiences"] / max_a
        n_y = item["tenure_years"] / max_y
        n_c = item["cyber_mentorship"] / max_c

        weighted = (
            max(0.0, float(weights.get("w_total_events", 0))) * n_e
            + max(0.0, float(weights.get("w_recent_year_events", 0))) * n_e12
            + max(0.0, float(weights.get("w_total_days", 0))) * n_d
            + max(0.0, float(weights.get("w_recent_year_days", 0))) * n_d12
            + max(0.0, float(weights.get("w_unique_audiences", 0))) * n_a
            + max(0.0, float(weights.get("w_tenure_years", 0))) * n_y
            + max(0.0, float(weights.get("w_cyber_mentorship", 0))) * n_c
        )
        item["score"] = round((weighted / weight_sum) * 100.0, 1)

    raw_items.sort(key=lambda x: (-x["score"], -x["recent_year_events"], -x["total_events"], -x["tenure_years"], x["name"]))
    for idx, item in enumerate(raw_items, start=1):
        item["rank"] = idx
        item["is_top10"] = idx <= 10
    return raw_items


if __name__ == "__main__":
    cn = get_conn()
    init_schema(cn)
    seed_database(cn)
    rated = compute_company_ratings(cn)
    print(f"DB initialized: companies={len(rated)}, top10={[(r['rank'], r['inn'], r['score'], r['recent_year_days']) for r in rated[:5]]}")
