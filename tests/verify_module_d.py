"""Автоматическая сквозная проверка API и инвариантов Модуля Д и контура А-Г."""

import json
import urllib.error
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
    assert st == 200 and h["status"] == "ok", f"Health failed: {st} {h}"

    # 1. Гость: календарь и 128 омских компаний
    st, ev_guest = req("/api/events")
    assert st == 200 and len(ev_guest["events"]) >= 27
    assert ev_guest["nearest_event_id"] is not None
    assert any(e["is_recommended_top10"] for e in ev_guest["events"])

    st, comp_guest = req("/api/companies")
    assert st == 200 and comp_guest["total"] == 128
    assert all(c["inn"].startswith("55") and c["status"] == "Действует" for c in comp_guest["companies"])
    assert sum(1 for c in comp_guest["companies"] if c["is_top10"]) == 10

    # Проверка фильтра поиска
    st, ev_search = req("/api/events?q=%D0%9F%D1%80%D0%BE%D1%84%D0%B5%D1%81%D1%81%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D1%8B")
    assert st == 200 and len(ev_search["events"]) >= 1

    # Гостю запрещено менять веса и создавать пользователей
    st, _ = req("/api/admin/users", "POST", {"username": "x"})
    assert st == 401
    st, _ = req("/api/admin/weights", "PUT", {"w_total_events": 1})
    assert st == 401

    # 2. Вход под Партнером и импорт (внешний URL + CSV -> строго на модерацию)
    st, l_part = req("/api/auth/login", "POST", {"username": "partner", "password": "Partner2026!"})
    assert st == 200
    tok_p = l_part["token"]

    st, imp_url = req("/api/events/import", "POST", {"mode": "url", "source_url": BASE + "/api/external/events-feed"}, token=tok_p)
    assert st == 201 and imp_url["imported_count"] == 2 and imp_url["status"] == "pending_moderation"
    pending_ids = imp_url["ids"]

    # Гость не видит заявки, пока модератор их не подтвердил!
    st, ev_guest_2 = req("/api/events")
    guest_ids = {e["id"] for e in ev_guest_2["events"]}
    assert all(pid not in guest_ids for pid in pending_ids), "Unmoderated event leaked to guest!"

    # Партнер не может одобрять сам себя
    st, _ = req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=tok_p)
    assert st == 403

    # 3. Вход под Модератором: одобрить первое, отклонить второе
    st, l_mod = req("/api/auth/login", "POST", {"username": "moderator", "password": "Moder2026!"})
    assert st == 200
    tok_m = l_mod["token"]

    st, _ = req(f"/api/events/{pending_ids[0]}/moderate", "POST", {"decision": "approve"}, token=tok_m)
    assert st == 200
    st, _ = req(f"/api/events/{pending_ids[1]}/moderate", "POST", {"decision": "reject", "note": "Неполное описание"}, token=tok_m)
    assert st == 200

    # Одобренное видно Гостю, отклоненное — нет
    st, ev_guest_3 = req("/api/events")
    guest_ids_3 = {e["id"] for e in ev_guest_3["events"]}
    assert pending_ids[0] in guest_ids_3 and pending_ids[1] not in guest_ids_3

    # 4. Вход под Администратором: ручное создание пользователя, изменение весов и fallback-синхронизация CSV
    st, l_adm = req("/api/auth/login", "POST", {"username": "admin", "password": "Admin2026!"})
    assert st == 200
    tok_a = l_adm["token"]

    st, u_res = req("/api/admin/users", "POST", {
        "username": "test_mod_2", "password": "TestPass2026", "full_name": "Тестовый Модератор",
        "role": "moderator", "org_name": "Минцифры Омск"
    }, token=tok_a)
    assert st in (201, 409)

    st, w_res = req("/api/admin/weights", "PUT", {
        "w_total_events": 6.0, "w_recent_year_events": 12.0, "w_total_days": 2.0,
        "w_recent_year_days": 4.0, "w_unique_audiences": 7.0, "w_tenure_years": 1.0, "w_cyber_mentorship": 10.0
    }, token=tok_a)
    assert st == 200 and len(w_res["top10"]) == 10

    st, sync_res = req("/api/companies/sync", "POST", {"source_url": "http://127.0.0.1:59999/unavailable"}, token=tok_a)
    assert st == 200 and sync_res["source_type"] == "csv_fallback" and sync_res["omsk_active_count"] == 128

    # 5. Проверка контура КиберЩит-55 (А-Г)
    st, cyber = req("/api/cyber/state", token=tok_a)
    assert st == 200 and len(cyber["projects"]) >= 3

    # Заблокирован выпуск паспорта на сборке с дефектами (proj-portal v1.2)
    st, pp_fail = req("/api/cyber/projects/proj-portal/passport", "POST", {}, token=tok_m)
    assert st == 400

    # ОУ-015 подтверждение
    import urllib.parse
    st, ou_ok = req("/api/cyber/ou/" + urllib.parse.quote("И-1042") + "/confirm", "POST", {}, token=tok_m)
    assert st == 200 and ou_ok["status"] == "confirmed"

    print("ALL MODULE D + A-G API ASSERTIONS PASSED!")


if __name__ == "__main__":
    main()
