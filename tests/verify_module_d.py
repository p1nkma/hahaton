"""Расширенный набор позитивных и негативных автотестов для платформы «КиберЩит-55».
Поддерживает произвольный порт через --base-url или переменную среды CS_BASE_URL.
"""

import argparse
import hashlib
import json
import os
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("CS_BASE_URL", "http://127.0.0.1:8080")


def req(path: str, method: str = "GET", body=None, token: str = None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode("utf-8"))


def main():
    st, h = req("/api/health")
    assert st == 200 and h["status"] == "ok", f"Healthcheck failed: {st} {h}"

    # 1. Публичные маршруты Гостя + изоляция рабочего контура (401 без сессии)
    assert req("/api/cyber/state")[0] == 401, "Security leak: /api/cyber/state must deny unauthenticated!"
    assert req("/api/admin/users", "POST", {"username": "x"})[0] == 401
    assert req("/api/admin/weights", "PUT", {"w_total_events": 1})[0] == 401

    st, ev_guest = req("/api/events")
    assert st == 200 and len(ev_guest["events"]) >= 30 and ev_guest["nearest_event_id"] is not None
    assert any(e["is_demo"] == 1 for e in ev_guest["events"]) and any(e["is_demo"] == 0 for e in ev_guest["events"])

    st, comp_guest = req("/api/companies")
    assert st == 200 and comp_guest["total"] == 128
    for c in comp_guest["companies"]:
        assert c["inn"].startswith("55") and c["status"] == "Действует"
        assert "E" not in (c["ogrn"] or ""), f"Exponential OGRN found: {c['ogrn']}"
        assert 0.0 <= c["score"] <= 100.0

    # Проверка: будущие события не начисляются (5502043374 имеет событие в янв 2027)
    altsoft = next(c for c in comp_guest["companies"] if c["inn"] == "5502043374")
    assert altsoft["total_events"] == 0 and altsoft["planned_events"] >= 1

    # Проверка: текущему незавершившемуся событию Д-11 (2026-12-15..2026-12-17) на 2026-12-16
    # начисляется 2 прошедших дня, а не 3! (вместе с Д-3 за апрель (5 дн.) = 7 дней)
    satori = next(c for c in comp_guest["companies"] if c["inn"] == "5504087176")
    assert satori["total_days"] == 7, f"Expected 7 elapsed days for Satori (5 + 2 elapsed), got {satori['total_days']}"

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

    # 4. Создание проекта и сборки + реальный SHA-256 + запрет Киберпаспорта до ре-теста
    sample_code = "print('CyberShield-55 v1.0 artifact')"
    expected_sha = hashlib.sha256(sample_code.encode("utf-8")).hexdigest()
    st, pr_res = req("/api/cyber/projects", "POST", {
        "title": "Тестовый сервис ОУ", "version": "v1.0", "artifact_content": sample_code
    }, token=toks["partner"])
    assert st == 201 and pr_res["latest_sha256"] == expected_sha and pr_res["sha256_is_demo"] is False
    assert pr_res["build_status"] == "unverified"
    new_pid = pr_res["id"]

    # Сборка без файла -> явно помечается sha256_is_demo=True и build_status='unverified'
    st, b_res = req(f"/api/cyber/projects/{new_pid}/builds", "POST", {"version": "v1.1"}, token=toks["partner"])
    assert st == 200 and b_res["sha256_is_demo"] is True and b_res["build_status"] == "unverified"

    # Негативные тесты Киберпаспорта и ре-теста
    assert req(f"/api/cyber/projects/{new_pid}/passport", "POST", {}, token=toks["moderator"])[0] == 400, "Passport must fail before retest!"
    assert req(f"/api/cyber/projects/{new_pid}/retest", "POST", {}, token=toks["partner"])[0] == 403, "Partner must not retest own build!"
    assert req(f"/api/cyber/projects/{new_pid}/retest", "POST", {"open_crit": 0, "open_high": 0}, token=toks["moderator"])[0] == 200
    assert req(f"/api/cyber/projects/{new_pid}/passport", "POST", {}, token=toks["moderator"])[0] == 200

    # 5. Разграничение подтверждения ОУ-015 (ТОЛЬКО org_admin!)
    ou_path = "/api/cyber/ou/" + urllib.parse.quote("И-1042") + "/confirm"
    for forbidden_role in ("intern", "partner", "moderator", "admin"):
        assert req(ou_path, "POST", {}, token=toks[forbidden_role])[0] == 403, f"{forbidden_role} must not confirm OU appeal!"
    st, ou_ok = req(ou_path, "POST", {}, token=toks["ou_admin"])
    assert st == 200 and ou_ok["status"] == "confirmed"

    # 6. Импорт мероприятий строго только Партнеру + премодерация
    for rname in ("admin", "moderator", "intern", "ou_admin"):
        assert req("/api/events/import", "POST", {"mode": "url", "source_url": BASE + "/api/external/events-feed"}, token=toks[rname])[0] == 403, f"Import must be denied for {rname}!"

    st, imp_url = req("/api/events/import", "POST", {"mode": "url", "source_url": BASE + "/api/external/events-feed"}, token=toks["partner"])
    assert st == 201 and imp_url["imported_count"] == 2 and imp_url["status"] == "pending_moderation"
    pending_ids = imp_url["ids"]
    guest_ids = {e["id"] for e in req("/api/events")[1]["events"]}
    assert all(pid not in guest_ids for pid in pending_ids)
    assert req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=toks["partner"])[0] == 403
    assert req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=toks["moderator"])[0] == 200
    assert req(f"/api/events/{pending_ids[1]}/moderate", "POST", {"decision": "reject", "note": "Неполное описание"}, token=toks["moderator"])[0] == 200

    # 7. Серверная валидация событий и весов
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

    # 8. Синхронизация реестра: защита от битого файла + исключение выбывших компаний + автосинк лог
    st, bad_sync = req("/api/companies/sync", "POST", {"csv_text": "<html>502 Bad Gateway</html>"}, token=toks["admin"])
    assert st == 400 and req("/api/companies")[1]["total"] == 128, "Invalid CSV corrupted registry!"

    one_comp_csv = "id;Date_record;Name_Organization;OGRN;INN;Date_Decision;Number_Decision;Date_Change;Change_Description;Status;Name_INN;autokey\n1;01.01.2020;ООО «Тест Омск»;1025500000001;5504087176;16.04.2014;№ 79;;;Действует;Тест;k1\n"
    st, small_sync = req("/api/companies/sync", "POST", {"csv_text": one_comp_csv}, token=toks["admin"])
    assert st == 200 and small_sync["omsk_active_count"] == 1 and small_sync["excluded_count"] == 127
    assert req("/api/companies")[1]["total"] == 1, "Excluded companies remained in public registry!"

    # Восстановление полного реестра
    st, rest_sync = req("/api/companies/sync", "POST", {}, token=toks["admin"])
    assert st == 200 and rest_sync["omsk_active_count"] == 128 and req("/api/companies")[1]["total"] == 128
    assert len(req("/api/companies/sync-status")[1]["sync_logs"]) >= 1

    # 9. Персистентные маршруты W1-W5 (задачи, смена, отчет, СЦОС, стенд-эмулятор)
    assert req("/api/cyber/tasks/t-204/claim", "POST", {}, token=toks["intern"])[0] == 200
    assert req("/api/cyber/tasks/t-204/release", "POST", {}, token=toks["intern"])[0] == 200
    assert req("/api/cyber/handover", "POST", {}, token=toks["moderator"])[0] == 200
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "verify_l2_2"}, token=toks["moderator"])[0] == 200
    assert req("/api/cyber/reports/rep-exam-1049/action", "POST", {"action": "export_scos"}, token=toks["moderator"])[0] == 200
    st_pr, prb = req("/api/cyber/stand/probe", "POST", {"project_id": "proj-portal", "preset": "idor"}, token=toks["intern"])
    assert st_pr == 200 and prb["is_simulated"] is True

    print("ALL SECURITY, VALIDATION & FUNCTIONAL ASSERTIONS PASSED!")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default=os.environ.get("CS_BASE_URL", "http://127.0.0.1:8080"))
    args = ap.parse_args()
    BASE = args.base_url.rstrip("/")
    main()
