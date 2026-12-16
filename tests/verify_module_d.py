"""Автоматическая сквозная проверка API и инвариантов платформы «КиберЩит-55»."""

import json
import urllib.error
import urllib.parse
import urllib.request

BASE = "http://127.0.0.1:8090"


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
    assert st == 200 and h["status"] == "ok"

    # 1. Гость: календарь (30 событий, демо-метки, позиционирование) + 128 омских компаний (без E+ в ОГРН, нормализованный индекс 0..100)
    st, ev_guest = req("/api/events")
    assert st == 200 and len(ev_guest["events"]) >= 30
    assert ev_guest["nearest_event_id"] is not None
    assert any(e["is_demo"] == 1 for e in ev_guest["events"])
    assert any(e["is_demo"] == 0 for e in ev_guest["events"])
    assert any(e["is_recommended_top10"] for e in ev_guest["events"])

    st, comp_guest = req("/api/companies")
    assert st == 200 and comp_guest["total"] == 128
    for c in comp_guest["companies"]:
        assert c["inn"].startswith("55") and c["status"] == "Действует"
        assert "E" not in (c["ogrn"] or ""), f"Exponential OGRN leaked: {c['ogrn']}"
        assert 0.0 <= c["score"] <= 100.0, f"Unnormalized score: {c['score']}"
    assert sum(1 for c in comp_guest["companies"] if c["is_top10"]) == 10

    # Проверка, что будущие события не начисляют баллы
    altsoft = next(c for c in comp_guest["companies"] if c["inn"] == "5502043374")
    assert altsoft["total_events"] == 0 and altsoft["planned_events"] >= 1, "Future event counted in total_events!"

    # Поиск
    st, ev_search = req("/api/events?q=" + urllib.parse.quote("Профессионалы"))
    assert st == 200 and len(ev_search["events"]) >= 1

    # RBAC для Гостя
    assert req("/api/admin/users", "POST", {"username": "x"})[0] == 401
    assert req("/api/admin/weights", "PUT", {"w_total_events": 1})[0] == 401

    # 2. Авторизация всех 5 ролей
    toks = {}
    for uname, pwd in [("partner", "Partner2026!"), ("moderator", "Moder2026!"), ("admin", "Admin2026!"), ("intern", "Intern2026!"), ("ou_admin", "OmskOu2026!")]:
        st, lres = req("/api/auth/login", "POST", {"username": uname, "password": pwd})
        assert st == 200, f"Login failed for {uname}"
        toks[uname] = lres["token"]

    # Импорт Партнера -> только pending_moderation, скрыт от Гостя
    st, imp_url = req("/api/events/import", "POST", {"mode": "url", "source_url": BASE + "/api/external/events-feed"}, token=toks["partner"])
    assert st == 201 and imp_url["imported_count"] == 2 and imp_url["status"] == "pending_moderation"
    pending_ids = imp_url["ids"]
    guest_ids = {e["id"] for e in req("/api/events")[1]["events"]}
    assert all(pid not in guest_ids for pid in pending_ids)
    assert req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=toks["partner"])[0] == 403

    # Модератор: одобрить 1-е, отклонить 2-е
    assert req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=toks["moderator"])[0] == 200
    assert req(f"/api/events/{pending_ids[1]}/moderate", "POST", {"decision": "reject", "note": "Неполное описание"}, token=toks["moderator"])[0] == 200
    guest_ids_2 = {e["id"] for e in req("/api/events")[1]["events"]}
    assert pending_ids[0] in guest_ids_2 and pending_ids[1] not in guest_ids_2

    # Админ: веса + пользователь + fallback CSV sync
    assert req("/api/admin/weights", "PUT", {
        "w_total_events": 20, "w_recent_year_events": 30, "w_total_days": 10,
        "w_recent_year_days": 15, "w_unique_audiences": 15, "w_tenure_years": 10, "w_cyber_mentorship": 0
    }, token=toks["admin"])[0] == 200
    st, sync_res = req("/api/companies/sync", "POST", {"source_url": "http://127.0.0.1:59999/unavailable"}, token=toks["admin"])
    assert st == 200 and sync_res["source_type"] == "csv_fallback" and sync_res["omsk_active_count"] == 128

    # Контур КиберЩит-55: ОУ-015 и блокировка Киберпаспорта
    assert req("/api/cyber/projects/proj-portal/passport", "POST", {}, token=toks["moderator"])[0] == 400
    st, ou_ok = req("/api/cyber/ou/" + urllib.parse.quote("И-1042") + "/confirm", "POST", {}, token=toks["ou_admin"])
    assert st == 200 and ou_ok["status"] == "confirmed"

    print("ALL VERIFICATION ASSERTIONS PASSED!")


if __name__ == "__main__":
    main()
