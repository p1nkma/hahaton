"""Инициализация SQLite, парсинг Приложения 1 и Приложения 2, математический рейтинг ИТ-компаний Омской области
и сохранение инвариантов платформы «КиберЩит-55» (Модули А-Г + Д).
Работает на чистой стандартной библиотеке Python 3.8+ (без внешних зависимостей).
"""

import csv
import datetime as dt
import hashlib
import hmac
import json
import os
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


def parse_appendix1_dates(month_period: str, date_range_text: str) -> Tuple[str, str, int]:
    """Преобразует текстовые сроки Приложения 1 в (start_date, end_date, duration_days)."""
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

    # Вариант «18 сентября - 8 октября 2027 г.» или «11-31 марта 2028 г.»
    m_two_months = re.search(
        r"(\d{1,2})\s+([а-я]+)\s*[-–—]\s*(\d{1,2})\s+([а-я]+)",
        date_range_text.lower()
    )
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

    # «В течение месяца», «Октябрь», «Февраль март», «В течение года»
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
    """Выделяет унифицированные целевые аудитории для корректного подсчета охвата в рейтинге."""
    t = (participants_text or "").lower()
    aud = set()
    if any(k in t for k in ["1 – 11", "1-11", "1-9", "8-10", "9-11", "7-9", "10-11", "школьн", "общеобразоват", "ограниченными возможностями"]):
        aud.add("Школьники 1-11 кл.")
    if any(k in t for k in ["поо", "спо", "колледж", "профессиональн"]):
        aud.add("Студенты СПО/ПОО")
    if any(k in t for k in ["оово", "вуз", "студент"]):
        aud.add("Студенты вузов")
    if any(k in t for k in ["учител", "преподав", "наставник"]):
        aud.add("Преподаватели и учителя")
    if any(k in t for k in ["иб", "безопасн", "взросл", "специалист", "разработч"]):
        aud.add("Специалисты ИТ и ИБ")
    if not aud and participants_text.strip():
        aud.add(participants_text.strip()[:40])
    return sorted(aud)


def parse_registry_csv(csv_bytes: bytes) -> List[Dict[str, str]]:
    """Читает федеральный реестр (cp1251 или utf-8), выбирает Омскую область (ИНН 55*) со статусом 'Действует'."""
    text = None
    for enc in ("utf-8-sig", "cp1251", "utf-8"):
        try:
            candidate = csv_bytes.decode(enc)
            if "INN" in candidate and ("Действует" in candidate or "Аннулирована" in candidate):
                text = candidate
                break
        except UnicodeDecodeError:
            continue
    if text is None:
        text = csv_bytes.decode("cp1251", errors="replace")

    delimiter = ";" if text.count(";") >= text.count(",") else ","
    reader = csv.DictReader(text.splitlines(), delimiter=delimiter)
    out: List[Dict[str, str]] = []
    seen_inn = set()
    for row in reader:
        inn = (row.get("INN") or row.get("inn") or "").strip()
        status = (row.get("Status") or row.get("status") or "").strip()
        if not inn.startswith("55") or status != "Действует":
            continue
        if inn in seen_inn:
            continue
        seen_inn.add(inn)
        ogrn_raw = (row.get("OGRN") or row.get("ogrn") or "").strip()
        out.append({
            "registry_id": (row.get("id") or "").strip(),
            "inn": inn,
            "ogrn": ogrn_raw,
            "name": (row.get("Name_Organization") or row.get("name") or "").strip().strip('"'),
            "decision_date": (row.get("Date_Decision") or row.get("decision_date") or "").strip(),
            "decision_number": (row.get("Number_Decision") or row.get("decision_number") or "").strip(),
            "date_change": (row.get("Date_Change") or "").strip(),
            "status": status,
        })
    return out


def init_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'moderator', 'partner', 'intern')),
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
            ogrn TEXT,
            name TEXT NOT NULL,
            decision_date TEXT,
            decision_number TEXT,
            status TEXT NOT NULL,
            cyber_mentorship INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS rating_weights (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            w_total_events REAL NOT NULL DEFAULT 5.0,
            w_recent_year_events REAL NOT NULL DEFAULT 10.0,
            w_total_days REAL NOT NULL DEFAULT 1.5,
            w_recent_year_days REAL NOT NULL DEFAULT 3.0,
            w_unique_audiences REAL NOT NULL DEFAULT 6.0,
            w_tenure_years REAL NOT NULL DEFAULT 0.8,
            w_cyber_mentorship REAL NOT NULL DEFAULT 8.0,
            updated_at TEXT NOT NULL,
            updated_by TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_type TEXT NOT NULL,
            source_url TEXT,
            total_scanned INTEGER NOT NULL,
            omsk_active_count INTEGER NOT NULL,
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
            status TEXT NOT NULL CHECK (status IN ('published', 'pending_moderation', 'rejected')),
            source_type TEXT NOT NULL DEFAULT 'seed',
            created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            moderation_note TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        -- Таблицы контура «КиберЩит-55» (согласованы с Модулями Б-Г: Полигон + AI-SOC + 152-ФЗ)
        CREATE TABLE IF NOT EXISTS cyber_projects (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            owner_org TEXT NOT NULL,
            kind TEXT NOT NULL CHECK (kind IN ('polygon', 'soc')),
            runtime_type TEXT NOT NULL,
            target_url TEXT NOT NULL,
            is_nda INTEGER NOT NULL DEFAULT 0,
            latest_version TEXT NOT NULL,
            latest_sha256 TEXT NOT NULL,
            open_crit INTEGER NOT NULL DEFAULT 0,
            open_high INTEGER NOT NULL DEFAULT 0,
            passport_issued INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS cyber_reports (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL REFERENCES cyber_projects(id),
            build_version TEXT NOT NULL,
            title TEXT NOT NULL,
            kind TEXT NOT NULL,
            status TEXT NOT NULL,
            author_name TEXT NOT NULL,
            summary TEXT NOT NULL,
            remediation TEXT NOT NULL,
            mentor_comment TEXT NOT NULL DEFAULT '',
            exam_score INTEGER DEFAULT NULL,
            l2_2_verified INTEGER NOT NULL DEFAULT 0,
            scos_exported INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS cyber_consents (
            id TEXT PRIMARY KEY,
            employer_code TEXT NOT NULL,
            employer_name TEXT NOT NULL,
            scope TEXT NOT NULL,
            granted INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ou_appeals (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            severity TEXT NOT NULL,
            steps_json TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            confirm_msg_id TEXT DEFAULT NULL,
            confirmed_at TEXT DEFAULT NULL
        );
        """
    )


def seed_database(conn: sqlite3.Connection) -> None:
    now_str = dt.datetime.now().strftime("%Y-%m-%d %H:%M")

    # 1. Пользователи по умолчанию (роли из Модуля Д + А-Г)
    existing_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if existing_users == 0:
        demo_users = [
            ("admin", "Admin2026!", "Сорокин Алексей Викторович", "admin", "Оператор «КиберЩит-55» (Минцифры Омск)", None),
            ("moderator", "Moder2026!", "Морозов Дмитрий Сергеевич", "moderator", "Модератор / Эксперт L2 · ЦТ Омск", None),
            ("partner", "Partner2026!", "Соколова Елена Андреевна", "partner", "ООО «Сатори Партнер»", "5504087176"),
            ("intern", "Intern2026!", "Петров Антон Игоревич", "intern", "ОмГТУ · Стажер L1 «КиберЩит-55»", None),
        ]
        for uname, pwd, fname, role, org, inn in demo_users:
            conn.execute(
                "INSERT INTO users (username, password_hash, full_name, role, org_name, company_inn, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
                (uname, hash_password(pwd), fname, role, org, inn, now_str),
            )

    # 2. Веса алгоритма рейтинга
    if conn.execute("SELECT COUNT(*) FROM rating_weights").fetchone()[0] == 0:
        conn.execute(
            """
            INSERT INTO rating_weights (id, w_total_events, w_recent_year_events, w_total_days, w_recent_year_days, w_unique_audiences, w_tenure_years, w_cyber_mentorship, updated_at, updated_by)
            VALUES (1, 5.0, 10.0, 1.5, 3.0, 6.0, 0.8, 8.0, ?, 'system_init')
            """,
            (now_str,),
        )

    # 3. ИТ-компании Омской области (из Приложения 2.csv)
    if conn.execute("SELECT COUNT(*) FROM it_companies").fetchone()[0] == 0 and CSV_REGISTRY_PATH.exists():
        raw_bytes = CSV_REGISTRY_PATH.read_bytes()
        companies = parse_registry_csv(raw_bytes)
        mentors_inn = {"5504087176", "5504158130", "5506187793", "5528200624", "5503226846", "5504224369"}
        for c in companies:
            conn.execute(
                """
                INSERT INTO it_companies (inn, registry_id, ogrn, name, decision_date, decision_number, status, cyber_mentorship, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    c["inn"], c["registry_id"], c["ogrn"], c["name"],
                    c["decision_date"], c["decision_number"], c["status"],
                    1 if c["inn"] in mentors_inn else 0, now_str
                ),
            )
        conn.execute(
            "INSERT INTO sync_log (source_type, source_url, total_scanned, omsk_active_count, message, synced_at) VALUES (?, ?, ?, ?, ?, ?)",
            ("csv_local", str(CSV_REGISTRY_PATH.name), 32479, len(companies), "Начальная загрузка из федерального реестра (Приложение 2.csv)", now_str),
        )

    # 4. Календарь мероприятий (Приложение 1 + актуальный цикл 2026-2027)
    if conn.execute("SELECT COUNT(*) FROM events").fetchone()[0] == 0:
        # 4a. События текущего цикла 2026-2027 и последнего года (для живого позиционирования на ближайшем событии и ненулевого рейтинга компаний)
        current_cycle_events = [
            ("1.", "Апрель 2026 г.", "Весенняя школа безопасной разработки «КиберЩит-Омск»", "14 - 18 апреля 2026 г.", "2026-04-14", "2026-04-18", 5,
             "Студенты вузов, обучающиеся ПОО", "Практикум по аудиту веб-API и анализу угроз с менторами омских ИТ-компаний.",
             "ООО «Сатори Партнер», ОмГТУ", "5504087176"),
            ("2.", "Июнь 2026 г.", "Омский ИТ-форум и стажировочный интенсив по веб-архитектуре", "20 - 25 июня 2026 г.", "2026-06-20", "2026-06-25", 6,
             "Студенты СПО/ПОО, студенты вузов, специалисты ИТ", "Отбор стажеров на реальные проекты региональных компаний, разбор кейсов Highload и DevSecOps.",
             "ООО «Лайв Тайпинг», ООО «Тамтэк»", "5503226846"),
            ("3.", "Сентябрь 2026 г.", "Хакатон по аналитике данных и геоинформационным системам", "18 - 20 сентября 2026 г.", "2026-09-18", "2026-09-20", 3,
             "Студенты вузов, школьники 9-11 кл.", "Создание цифровых карт и сервисов городской инфраструктуры Омской области.",
             "ООО «ИТП «Град», Минцифры Омской области", "5507066713"),
            ("4.", "Октябрь 2026 г.", "Региональный трек по защите КИИ и мониторингу инцидентов", "12 - 16 октября 2026 г.", "2026-10-12", "2026-10-16", 5,
             "Студенты СПО/ПОО, преподаватели и учителя, специалисты ИБ", "Запуск пилотных стажировочных смен L1/L2 и практикум по реагированию на инциденты в школах региона.",
             "ООО «Скайскор», БОЕУ ОУ-015", "5504158130"),
            ("5.", "Ноябрь 2026 г.", "Мастер-классы по финтех-разработке и защите платежных шлюзов", "19 - 21 ноября 2026 г.", "2026-11-19", "2026-11-21", 3,
             "Студенты вузов, студенты СПО/ПОО", "Практическая проверка устойчивости веб-форм и авторизации по стандартам безопасности.",
             "ООО «Все Платежи»", "5503179586"),
            ("1.", "Декабрь 2026 г.", "Чемпионат «iТИгры 2026» · Финал направления Цифровая трансформация", "15 - 17 декабря 2026 г.", "2026-12-15", "2026-12-17", 3,
             "Студенты вузов, студенты СПО/ПОО, специалисты ИТ и ИБ", "Очно-дистанционный чемпионат цифровых профессий и навыков: проектирование, моделирование и разработка платформенных решений для Омской области.",
             "Министерство цифрового развития Омской области, ООО «Сатори Партнер»", "5504087176"),
            ("2.", "Декабрь 2026 г.", "Открытый аудит учебных веб-порталов на Полигоне «КиберЩит-55»", "21 - 25 декабря 2026 г.", "2026-12-21", "2026-12-25", 5,
             "Студенты СПО/ПОО, студенты вузов, преподаватели", "Новогодний интенсив проверки студенческих и школьных порталов с выпуском Киберпаспортов.",
             "ООО «ИТ Бизнес», ООО «Сатори Партнер»", "5506187793"),
            ("1.", "Январь 2027 г.", "Зимняя школа Python и автоматизации тестирования", "18 - 23 января 2027 г.", "2027-01-18", "2027-01-23", 6,
             "Школьники 8-11 кл., студенты СПО/ПОО", "Интенсив по написанию автотестов, SQLite-сервисов и защите API от типовых ошибок.",
             "ООО «Сибирская Студия Разработчиков»", "5528200624"),
            ("2.", "Март 2027 г.", "День открытых дверей ИТ-компаний Омска «Карьера в регионе»", "15 марта 2027 г.", "2027-03-15", "2027-03-15", 1,
             "Школьники 9-11 кл., студенты вузов, студенты СПО/ПОО", "Встреча с руководителями аккредитованных ИТ-компаний, презентация стажировок с подтверждением практики.",
             "ООО «ФТО-2», ООО «Тамтэк»", "5505200064"),
            ("3.", "Май 2027 г.", "Межвузовский практикум по мобильной разработке и безопасности", "14 - 17 мая 2027 г.", "2027-05-14", "2027-05-17", 4,
             "Студенты вузов, специалисты ИТ", "Аудит мобильных клиентов и интеграция безопасных SDK.",
             "ООО «Лайв Тайпинг»", "5503226846"),
        ]
        for row in current_cycle_events:
            conn.execute(
                """
                INSERT INTO events (order_no, month_period, title, date_range_text, start_date, end_date, duration_days,
                                    participants, description, responsible_org, company_inn, status, source_type, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 'seed_2026', ?)
                """,
                (*row, now_str),
            )

        # 4b. Все 17 мероприятий из Приложения 1.docx (Сентябрь 2027 - Май 2028)
        if APPENDIX1_PATH.exists():
            app1 = json.loads(APPENDIX1_PATH.read_text(encoding="utf-8"))
            partner_map = {
                "Лицей Академии Яндекса": "5504087176",
                "Код будущего": "5506187793",
                "Кибербезопасность будущего": "5504158130",
                "Технологии тестирования": "5528200624",
                "Профессионалы": "5503226846",
                "Урок цифры": "5504224369",
            }
            for ev in app1:
                sd, ed, ddays = parse_appendix1_dates(ev["month_period"], ev["date_range_text"])
                matched_inn = None
                for key, inn_val in partner_map.items():
                    if key.lower() in ev["title"].lower():
                        matched_inn = inn_val
                        break
                conn.execute(
                    """
                    INSERT INTO events (order_no, month_period, title, date_range_text, start_date, end_date, duration_days,
                                        participants, description, responsible_org, company_inn, status, source_type, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 'appendix_1', ?)
                    """,
                    (
                        ev["order_no"] or "-", ev["month_period"], ev["title"], ev["date_range_text"],
                        sd, ed, ddays, ev["participants"], ev["description"], ev["responsible_org"],
                        matched_inn, now_str,
                    ),
                )

    # 5. Контур «КиберЩит-55» (для соответствия Модулям А-Г)
    if conn.execute("SELECT COUNT(*) FROM cyber_projects").fetchone()[0] == 0:
        conn.executemany(
            "INSERT INTO cyber_projects (id, title, owner_org, kind, runtime_type, target_url, is_nda, latest_version, latest_sha256, open_crit, open_high, passport_issued) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                ("proj-portal", "Портал колледжа", "Омский авиационный колледж", "polygon", "URL + Docker", "https://sandbox-portal.omsk-edu.local", 0, "v1.2", "3a7bd3e2a901...dd4f1b", 1, 1, 0),
                ("proj-ou15", "ОУ-015 · Школа N15", "БОЕУ г. Омска Школа N15", "soc", "SIEM/EDR Шлюз", "sensor://gw-ou15.omsk-edu.local:514", 0, "Шлюз ОУ-015", "9c40ef11b208...88a30d", 1, 0, 0),
                ("proj-bot", "Чат-бот аптеки (NDA)", "ООО СибМедСервис", "polygon", "Docker-контейнер", "docker://omsk-med/pharmacy-bot:1.0", 1, "v1.0", "7f12bc8941c0...520e91", 0, 0, 0),
            ],
        )
        conn.executemany(
            "INSERT INTO cyber_reports (id, project_id, build_version, title, kind, status, author_name, summary, remediation) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                ("rep-portal-auth", "proj-portal", "v1.2", "Отчет по проверке Портала колледжа", "polygon", "draft", "Антон Петров (L1)",
                 "На сборке v1.2 воспроизведены две уязвимости: подпись JWT с alg=none и IDOR в выдаче расписания.",
                 "1) Заменить jwt.decode на jwt.verify(..., { algorithms: ['HS256'] }). 2) В routes/schedule.ts добавить проверку req.user.groupId."),
                ("rep-soc-1042", "proj-ou15", "Шлюз ОУ-015", "Разбор инцидента И-1042 (ОУ-015 · /auth)", "soc", "submitted", "Антон Петров (L1)",
                 "Массовые ошибки 502 на маршруте /auth вызваны истечением срока действия TLS-сертификата. Инструкция из 3 шагов передана в ОУ-015.",
                 "Перевыпуск TLS через update-cert.sh, reload nginx и автосверка порта 443."),
                ("rep-exam-1049", "proj-ou15", "У-004 · Зачет", "Зачетная работа И-1049 (режим blind_no_ai)", "exam", "submitted", "Антон Петров (L1)",
                 "По сырым логам ssh-u004 зафиксировано 27 попыток перебора пароля root/admin с адреса 198.51.100.77.",
                 "Включить PasswordAuthentication no и настроить fail2ban."),
            ],
        )
        conn.executemany(
            "INSERT INTO cyber_consents (id, employer_code, employer_name, scope, granted, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            [
                ("c-r04-profile", "Р-04", "ООО «Сатори Партнер»", "Профиль, вуз и статус допуска к смене (152-ФЗ)", 1, now_str),
                ("c-r04-cases", "Р-04", "ООО «Сатори Партнер»", "Ссылки на подтвержденные разборы (без NDA)", 1, now_str),
                ("c-r02-backlog", "Р-02", "ООО «Скайскор»", "Обезличенная статистика закрытых инцидентов", 0, now_str),
            ],
        )
        conn.executemany(
            "INSERT INTO ou_appeals (id, title, severity, steps_json, status) VALUES (?, ?, ?, ?, ?)",
            [
                ("И-1042", "Ошибка входа на сайт школы (/auth возвращает 502)", "Критичный сбой сервиса",
                 json.dumps([
                     "Проверьте срок сертификата на шлюзе /etc/nginx/ssl/ou15.",
                     "Выполните sudo /usr/local/bin/update-cert.sh && sudo systemctl reload nginx.",
                     "Убедитесь, что /auth открывается по https, и нажмите «Подтвердить выполнение»."
                 ], ensure_ascii=False), "active"),
                ("И-1051", "Отключить парольный вход SSH на резервном сервере", "Рекомендация защиты",
                 json.dumps([
                     "Убедитесь, что SSH-ключ администратора добавлен в ~/.ssh/authorized_keys.",
                     "В /etc/ssh/sshd_config укажите PasswordAuthentication no и перезапустите ssh.",
                     "Нажмите «Подтвердить выполнение»."
                 ], ensure_ascii=False), "active"),
            ],
        )

    conn.commit()


def compute_company_ratings(conn: sqlite3.Connection, ref_date: Optional[dt.date] = None) -> List[Dict[str, Any]]:
    """Математический алгоритм расчета рейтинга омских ИТ-компаний с настраиваемыми весами."""
    today = ref_date or dt.date.today()
    year_ago = today - dt.timedelta(days=365)

    w_row = conn.execute("SELECT * FROM rating_weights WHERE id = 1").fetchone()
    weights = dict(w_row) if w_row else {
        "w_total_events": 5.0, "w_recent_year_events": 10.0,
        "w_total_days": 1.5, "w_recent_year_days": 3.0,
        "w_unique_audiences": 6.0, "w_tenure_years": 0.8,
        "w_cyber_mentorship": 8.0,
    }

    companies = [dict(r) for r in conn.execute("SELECT * FROM it_companies WHERE status = 'Действует'").fetchall()]
    events = [dict(r) for r in conn.execute("SELECT * FROM events WHERE status = 'published' AND company_inn IS NOT NULL").fetchall()]

    events_by_inn: Dict[str, List[Dict[str, Any]]] = {}
    for ev in events:
        events_by_inn.setdefault(ev["company_inn"], []).append(ev)

    scored: List[Dict[str, Any]] = []
    for c in companies:
        c_events = events_by_inn.get(c["inn"], [])
        total_events = len(c_events)
        recent_year_events = 0
        total_days = 0
        recent_year_days = 0
        audiences_set = set()

        for ev in c_events:
            days = int(ev.get("duration_days") or 1)
            total_days += days
            try:
                sd = dt.date.fromisoformat(ev["start_date"])
            except Exception:
                sd = today
            if year_ago <= sd <= today:
                recent_year_events += 1
                recent_year_days += days
            for a in split_audiences(ev.get("participants", "")):
                audiences_set.add(a)

        unique_audiences = len(audiences_set)
        tenure_years = 0.0
        if c.get("decision_date"):
            try:
                d_dec = dt.datetime.strptime(c["decision_date"].strip(), "%d.%m.%Y").date()
                tenure_years = round(max(0.0, (today - d_dec).days / 365.25), 1)
            except Exception:
                tenure_years = 0.0

        cyber_m = int(c.get("cyber_mentorship") or 0)
        score = (
            weights["w_total_events"] * total_events
            + weights["w_recent_year_events"] * recent_year_events
            + weights["w_total_days"] * total_days
            + weights["w_recent_year_days"] * recent_year_days
            + weights["w_unique_audiences"] * unique_audiences
            + weights["w_tenure_years"] * tenure_years
            + weights["w_cyber_mentorship"] * cyber_m
        )

        scored.append({
            **c,
            "total_events": total_events,
            "recent_year_events": recent_year_events,
            "total_days": total_days,
            "recent_year_days": recent_year_days,
            "unique_audiences": unique_audiences,
            "tenure_years": tenure_years,
            "score": round(score, 2),
        })

    scored.sort(key=lambda x: (-x["score"], -x["recent_year_events"], -x["total_events"], -x["tenure_years"], x["name"]))
    for idx, item in enumerate(scored, start=1):
        item["rank"] = idx
        item["is_top10"] = idx <= 10
    return scored


if __name__ == "__main__":
    cn = get_conn()
    init_schema(cn)
    seed_database(cn)
    rated = compute_company_ratings(cn)
    print(f"DB initialized: companies={len(rated)}, top10={[ (r['rank'], r['inn'], r['score'], r['name'][:32]) for r in rated[:10] ]}")
