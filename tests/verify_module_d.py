"""Автоматические позитивные и негативные тесты для Модуля Д (КиберЩит-55)."""

import argparse
import base64
import datetime as dt
import hashlib
import io
import json
import os
import sqlite3
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

BASE = "http://127.0.0.1:8080"


def req(path, method="GET", data=None, token=None):
    headers = {}
    raw = None
    if data is not None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = urllib.request.Request(BASE + path, data=raw, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=10) as resp:
            body = resp.read().decode("utf-8")
            try:
                return resp.status, json.loads(body)
            except Exception:
                return resp.status, body
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, body


def main():
    # 1. Гость: запрет приватного состояния, корректность рейтинга, весов и дат
    st, _ = req("/api/cyber/state")
    assert st == 401, f"Expected 401 for guest /api/cyber/state, got {st}"

    st, ev_guest = req("/api/events")
    assert st == 200 and ev_guest["nearest_event_id"] is not None
    assert any(e["is_demo"] == 1 for e in ev_guest["events"]) and any(e["is_demo"] == 0 for e in ev_guest["events"])

    st, comp_guest = req("/api/companies")
    assert st == 200 and comp_guest["total"] == 128

    # Проверка согласованности базовых весов с документацией (20/20/15/15/15/15/0)
    w = comp_guest["weights"]
    assert (
        w["w_total_events"] == 20.0
        and w["w_recent_year_events"] == 20.0
        and w["w_total_days"] == 15.0
        and w["w_recent_year_days"] == 15.0
        and w["w_unique_audiences"] == 15.0
        and w["w_tenure_years"] == 15.0
        and w["w_cyber_mentorship"] == 0.0
    ), f"Unexpected weights in SQLite: {w}"

    for c in comp_guest["companies"]:
        assert c["inn"].startswith("55") and c["status"] == "Действует"
        assert "E" not in (c["ogrn"] or ""), f"Exponential OGRN found: {c['ogrn']}"
        assert 0.0 <= c["score"] <= 100.0

    # Независимая от текущей календарной даты проверка логики будущих и текущих мероприятий
    today = dt.date.today()
    today_iso = today.isoformat()
    satori_evs = [e for e in ev_guest["events"] if e.get("company_inn") == "5504087176" and e.get("status") == "published"]
    expected_satori_days = 0
    for e in satori_evs:
        if e["start_date"] <= today_iso:
            sd = dt.date.fromisoformat(e["start_date"])
            ed = min(dt.date.fromisoformat(e["end_date"]), today)
            expected_satori_days += max(1, (ed - sd).days + 1)
    satori = next(c for c in comp_guest["companies"] if c["inn"] == "5504087176")
    assert satori["total_days"] == expected_satori_days, f"Expected {expected_satori_days} days for today={today_iso}, got {satori['total_days']}"

    altsoft_evs = [e for e in ev_guest["events"] if e.get("company_inn") == "5502043374" and e.get("status") == "published"]
    expected_alt_past = sum(1 for e in altsoft_evs if e["start_date"] <= today_iso)
    expected_alt_future = sum(1 for e in altsoft_evs if e["start_date"] > today_iso)
    altsoft = next(c for c in comp_guest["companies"] if c["inn"] == "5502043374")
    assert altsoft["total_events"] == expected_alt_past and altsoft["planned_events"] == expected_alt_future

    # Локальная проверка функции рейтинга для разных контрольных дат (16.12.2026 и 17.12.2026)
    repo_root = Path(__file__).resolve().parents[1]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from backend.db import compute_company_ratings, get_conn
    c_local = get_conn()
    try:
        r_16 = {r["inn"]: r for r in compute_company_ratings(c_local, ref_date=dt.date(2026, 12, 16))}
        r_17 = {r["inn"]: r for r in compute_company_ratings(c_local, ref_date=dt.date(2026, 12, 17))}
        assert r_16["5504087176"]["total_days"] == 7, "16.12.2026: 5 + 2 elapsed days expected"
        assert r_17["5504087176"]["total_days"] == 8, "17.12.2026: 5 + 3 days expected"
        assert r_16["5502043374"]["total_events"] == 0 and r_16["5502043374"]["planned_events"] >= 1
    finally:
        c_local.close()

    # 2. Авторизация всех 5 ролей
    toks = {}
    for uname, pwd in [("partner", "Partner2026!"), ("moderator", "Moder2026!"), ("admin", "Admin2026!"), ("intern", "Intern2026!"), ("ou_admin", "OmskOu2026!")]:
        st, lres = req("/api/auth/login", "POST", {"username": uname, "password": pwd})
        assert st == 200, f"Login failed for {uname}"
        toks[uname] = lres["token"]

    # 3. Серверная изоляция данных GET /api/cyber/state по ролям
    st_p, cs_p = req("/api/cyber/state", token=toks["partner"])
    assert st_p == 200 and len(cs_p["appeals"]) == 0 and len(cs_p["consents"]) == 0 and len(cs_p["tasks"]) == 0
    assert all(p["kind"] == "polygon" for p in cs_p["projects"])

    st_ou, cs_ou = req("/api/cyber/state", token=toks["ou_admin"])
    assert st_ou == 200 and len(cs_ou["projects"]) == 0 and len(cs_ou["reports"]) == 0 and len(cs_ou["consents"]) == 0
    assert len(cs_ou["appeals"]) >= 2

    st_i, cs_i = req("/api/cyber/state", token=toks["intern"])
    assert st_i == 200 and len(cs_i["appeals"]) == 0 and len(cs_i["consents"]) >= 1

    # 4. Бинарный SHA-256 (ZIP) + негативные проверки retest и КиберПаспорта
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("app.py", "print('CyberShield-55 binary zip check')\n")
        zf.writestr("binary.bin", b"\xff\xfe\x00\x01\x80\x99RAW_BYTES")
    zip_bytes = zip_buf.getvalue()
    expected_zip_sha = hashlib.sha256(zip_bytes).hexdigest()
    zip_b64 = base64.b64encode(zip_bytes).decode("ascii")

    st, pr_res = req("/api/cyber/projects", "POST", {
        "title": "Бинарный сервис ОУ", "version": "v1.0", "artifact_base64": zip_b64
    }, token=toks["partner"])
    assert st == 201 and pr_res["latest_sha256"] == expected_zip_sha and pr_res["sha256_is_demo"] is False
    assert pr_res["build_status"] == "unverified"
    bin_pid = pr_res["id"]

    # Попытки обойти retest: чужой стажер, пустое тело, неактуальная версия, нет evidence, партнер
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {"version": "v1.0", "evidence": "Попытка без назначения"}, token=toks["intern"])[0] == 403
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {}, token=toks["moderator"])[0] == 400
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {"version": "v0.9", "evidence": "Старая версия"}, token=toks["moderator"])[0] == 409
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {"version": "v1.0", "evidence": "abc"}, token=toks["moderator"])[0] == 400
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {"version": "v1.0", "evidence": "Партнер сам не проверяет"}, token=toks["partner"])[0] == 403
    assert req(f"/api/cyber/projects/{bin_pid}/passport", "POST", {}, token=toks["moderator"])[0] == 400

    # Валидный retest с бинарным SHA-256 -> выпуск достоверного КиберПаспорта
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {"version": "v1.0", "evidence": "Проверка ZIP-сборки без уязвимостей", "open_crit": 0, "open_high": 0}, token=toks["moderator"])[0] == 200
    st_vp, pp_v = req(f"/api/cyber/projects/{bin_pid}/passport", "POST", {}, token=toks["moderator"])
    assert st_vp == 200 and pp_v["passport_kind"] == "verified" and pp_v["is_demo"] is False

    # Сборка без файла -> демо-хеш -> запрет достоверного паспорта, явный выпуск только демо-паспорта
    st, b_res = req(f"/api/cyber/projects/{bin_pid}/builds", "POST", {"version": "v1.1"}, token=toks["partner"])
    assert st == 200 and b_res["sha256_is_demo"] is True and b_res["build_status"] == "unverified"
    assert req(f"/api/cyber/projects/{bin_pid}/retest", "POST", {"version": "v1.1", "evidence": "Демо-тест сборки без уязвимостей", "open_crit": 0, "open_high": 0}, token=toks["moderator"])[0] == 200
    assert req(f"/api/cyber/projects/{bin_pid}/passport", "POST", {"passport_kind": "verified"}, token=toks["moderator"])[0] == 400
    assert req(f"/api/cyber/projects/{bin_pid}/passport", "POST", {}, token=toks["moderator"])[0] == 400
    st_dp, pp_d = req(f"/api/cyber/projects/{bin_pid}/passport", "POST", {"passport_kind": "demo"}, token=toks["moderator"])
    assert st_dp == 200 and pp_d["passport_kind"] == "demo" and pp_d["is_demo"] is True

    # 5. Разграничение подтверждения ОУ-015 (ТОЛЬКО org_admin)
    ou_path = "/api/cyber/ou/" + urllib.parse.quote("И-1042") + "/confirm"
    for forbidden_role in ("intern", "partner", "moderator", "admin"):
        assert req(ou_path, "POST", {}, token=toks[forbidden_role])[0] == 403
    st, ou_ok = req(ou_path, "POST", {}, token=toks["ou_admin"])
    assert st == 200 and ou_ok["status"] == "confirmed"

    # 6. Лимит 2 обычных задач + авто-истечение 24-часовой брони + негативные проверки стенда
    # У intern уже заняты t-mine-1 и t-mine-2 (2 обычные задачи) + t-exam-1049 (зачетная). 3-я обычная (t-204) должна быть 409!
    assert req("/api/cyber/tasks/t-204/claim", "POST", {}, token=toks["intern"])[0] == 409, "3rd regular task claim must fail with 409"

    # Негативные проверки стенда
    assert req("/api/cyber/stand/probe", "POST", {"project_id": "proj-nonexistent", "preset": "idor"}, token=toks["intern"])[0] == 404
    assert req("/api/cyber/stand/probe", "POST", {"project_id": "proj-bot", "preset": "idor"}, token=toks["intern"])[0] == 403
    assert req("/api/cyber/stand/probe", "POST", {"project_id": "proj-portal", "version": "v9.9", "preset": "idor"}, token=toks["intern"])[0] == 409
    assert req("/api/cyber/stand/probe", "POST", {"project_id": "proj-ou15", "task_id": "t-exam-1049", "preset": "idor"}, token=toks["intern"])[0] == 403

    # Штатный прогон стенда по активной задаче proj-portal v1.2
    st_pr, prb = req("/api/cyber/stand/probe", "POST", {"project_id": "proj-portal", "version": "v1.2", "preset": "idor"}, token=toks["intern"])
    assert st_pr == 200 and prb["is_simulated"] is True

    # Освобождаем 1 обычную задачу -> можно взять t-204 -> далее 3-я (t-209) снова 409
    assert req("/api/cyber/tasks/t-mine-2/release", "POST", {}, token=toks["intern"])[0] == 200
    assert req("/api/cyber/tasks/t-204/claim", "POST", {}, token=toks["intern"])[0] == 200
    assert req("/api/cyber/tasks/t-209/claim", "POST", {}, token=toks["intern"])[0] == 409

    # Проверка фактического истечения 24-часовой брони в SQLite
    db_path = repo_root / "db" / "cybershield.sqlite"
    if db_path.exists():
        old_ts = (dt.datetime.now(dt.timezone(dt.timedelta(hours=6))) - dt.timedelta(hours=25)).strftime("%Y-%m-%d %H:%M")
        sc = sqlite3.connect(str(db_path))
        sc.execute("UPDATE cyber_tasks SET claimed_at = ? WHERE id = 't-204'", (old_ts,))
        sc.commit()
        sc.close()
        st_exp, cs_exp = req("/api/cyber/state", token=toks["intern"])
        t204 = next(t for t in cs_exp["tasks"] if t["id"] == "t-204")
        assert t204["bucket"] == "available" and t204["assigned_user_id"] is None, "Expired 24h claim must return to available!"
        # После истечения брони стенд к proj-bot снова запрещен стажеру
        assert req("/api/cyber/stand/probe", "POST", {"project_id": "proj-bot", "preset": "idor"}, token=toks["intern"])[0] == 403
    else:
        assert req("/api/cyber/tasks/t-204/release", "POST", {}, token=toks["intern"])[0] == 200

    # Восстанавливаем исходную бронь t-mine-2
    assert req("/api/cyber/tasks/t-mine-2/claim", "POST", {}, token=toks["intern"])[0] == 200

    # 7. Импорт, премодерация и серверная валидация событий/весов
    for rname in ("admin", "moderator", "intern", "ou_admin"):
        assert req("/api/events/import", "POST", {"mode": "url", "source_url": BASE + "/api/external/events-feed"}, token=toks[rname])[0] == 403

    st, imp_url = req("/api/events/import", "POST", {"mode": "url", "source_url": BASE + "/api/external/events-feed"}, token=toks["partner"])
    assert st == 201 and imp_url["imported_count"] == 2 and imp_url["status"] == "pending_moderation"
    pending_ids = imp_url["ids"]
    guest_ids = {e["id"] for e in req("/api/events")[1]["events"]}
    assert all(pid not in guest_ids for pid in pending_ids)
    assert req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=toks["partner"])[0] == 403
    assert req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=toks["moderator"])[0] == 200
    assert req(f"/api/events/{pending_ids[1]}/moderate", "POST", {"decision": "reject", "note": "Неполное описание"}, token=toks["moderator"])[0] == 200

    assert req("/api/events", "POST", {
        "title": "Неверные даты", "start_date": "2027-05-10", "end_date": "2027-05-01",
        "participants": "Студенты", "responsible_org": "Тест"
    }, token=toks["moderator"])[0] == 400
    assert req("/api/events", "POST", {
        "title": "Неверный ИНН", "start_date": "2027-05-10", "end_date": "2027-05-12",
        "participants": "Студенты", "responsible_org": "Тест", "company_inn": "9999999999"
    }, token=toks["moderator"])[0] == 400
    assert req("/api/admin/weights", "PUT", {"w_total_events": -5}, token=toks["admin"])[0] == 400
    assert req("/api/admin/weights", "PUT", {"w_total_events": 0, "w_recent_year_events": 0, "w_total_days": 0, "w_recent_year_days": 0, "w_unique_audiences": 0, "w_tenure_years": 0, "w_cyber_mentorship": 0}, token=toks["admin"])[0] == 400

    # 8. Синхронизация реестра: защита от битого CSV + исключение выбывших компаний
    st, bad_sync = req("/api/companies/sync", "POST", {"csv_text": "<html>502 Bad Gateway</html>"}, token=toks["admin"])
    assert st == 400 and req("/api/companies")[1]["total"] == 128

    one_comp_csv = "id;Date_record;Name_Organization;OGRN;INN;Date_Decision;Number_Decision;Date_Change;Change_Description;Status;Name_INN;autokey\n1;01.01.2020;ООО «Тест Омск»;1025500000001;5504087176;16.04.2014;№ 79;;;Действует;Тест;k1\n"
    st, small_sync = req("/api/companies/sync", "POST", {"csv_text": one_comp_csv}, token=toks["admin"])
    assert st == 200 and small_sync["omsk_active_count"] == 1 and small_sync["excluded_count"] == 127
    assert req("/api/companies")[1]["total"] == 1

    st, rest_sync = req("/api/companies/sync", "POST", {}, token=toks["admin"])
    assert st == 200 and rest_sync["omsk_active_count"] == 128 and req("/api/companies")[1]["total"] == 128
    assert len(req("/api/companies/sync-status")[1]["sync_logs"]) >= 1

    # 9. Аттестация 0-6, разделение проверяющих L2-2 и условия СЦОС
    assert req("/api/cyber/handover", "POST", {}, token=toks["moderator"])[0] == 200

    # Запрет 9/6 и некорректных критериев в save_rubric
    nine_rubric = [{"id": f"c{i}", "label": "k", "checked": True} for i in range(1, 10)]
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "save_rubric", "rubric": nine_rubric}, token=toks["moderator"])[0] == 400
    assert req("/api/cyber/reports/rep-portal-auth/action", "POST", {"action": "save_rubric", "rubric": nine_rubric[:6]}, token=toks["moderator"])[0] == 400

    valid_rubric = [
        {"id": "c1", "label": "1", "checked": True},
        {"id": "c2", "label": "2", "checked": True},
        {"id": "c3", "label": "3", "checked": True},
        {"id": "c4", "label": "4", "checked": True},
        {"id": "c5", "label": "5", "checked": True},
        {"id": "c6", "label": "6", "checked": False},
    ]
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "save_rubric", "rubric": valid_rubric}, token=toks["moderator"])[0] == 200

    # Запрет самопроверки L2-2 тем же экспертом и экспорта СЦОС без L2-2
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "verify_l2_2"}, token=toks["moderator"])[0] == 403
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "export_scos"}, token=toks["moderator"])[0] == 400

    # Второй проверяющий (admin) подтверждает L2-2 -> экспорт СЦОС открыт
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "verify_l2_2"}, token=toks["admin"])[0] == 200
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "export_scos"}, token=toks["moderator"])[0] == 200

    # 10. Связка сервисов, demo-метка локального фида, сквозное наставничество и Polza AI / blind_no_ai
    st_f, ev_comp = req("/api/events?company_inn=5504087176")
    assert st_f == 200 and len(ev_comp["events"]) >= 3 and all(e["company_inn"] == "5504087176" for e in ev_comp["events"])
    assert any(e["id"] == pending_ids[0] and e["is_demo"] == 1 for e in ev_comp["events"]), "Local events-feed import must remain is_demo=1"

    sat_after = next(c for c in req("/api/companies")[1]["companies"] if c["inn"] == "5504087176")
    assert sat_after["cyber_mentorship"] >= 2, f"Expected live cyber_mentorship >= 2 after verified passport, got {sat_after['cyber_mentorship']}"

    st_rec, ai_rec = req("/api/events/ai-recommend", "POST", {"audience": "Школьники", "interest": "программирование"})
    assert st_rec == 200 and ai_rec["mode"] in ("polza_ai", "local_matcher") and len(ai_rec["recommended_events"]) >= 1

    assert req("/api/admin/ai-config", "GET", token=toks["intern"])[0] == 403
    assert req("/api/admin/ai-config", "GET", token=toks["admin"])[0] == 200

    # Серверная блокировка ИИ в зачетном режиме blind_no_ai
    assert req("/api/cyber/ai/assist", "POST", {"chat_id": "chat-soc-1049", "project_id": "proj-ou15", "prompt": "Подскажи ответ"}, token=toks["intern"])[0] == 403
    st_ai, ai_ok = req("/api/cyber/ai/assist", "POST", {"chat_id": "chat-portal-auth", "project_id": "proj-portal", "prompt": "Проверь заголовок JWT"}, token=toks["intern"])
    assert st_ai == 200 and ai_ok["mode"] in ("polza_ai", "local_emulator") and bool(ai_ok["reply"])

    print("ALL SECURITY, VALIDATION & FUNCTIONAL ASSERTIONS PASSED!")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default=os.environ.get("CS_BASE_URL", "http://127.0.0.1:8080"))
    args = ap.parse_args()
    BASE = args.base_url.rstrip("/")
    main()
