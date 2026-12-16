# Project Constitution - КиберЩит-55

- **Project**: КиберЩит-55 (Модуль Д чемпионата «iТИгры 2026», Команда № 01)
- **Domain / Archetype**: B2G / EdTech / Cybersecurity Operations Platform (`application-ui` + API + DB)
- **Primary Stack (3-hour sprint friendly, verified local tools)**:
  - Frontend: Vite + React + TypeScript + Lucide Icons
  - Backend & DB: Node.js 24 (`node:sqlite` + HTTP API) или Python 3 (`sqlite3` + локальный HTTP/REST), с параллельным эталонным SQL-скриптом PostgreSQL 16 (23 таблицы 3НФ)
  - Verification: `node --test` / `python3 -m unittest`, headless Chrome DevTools (`console=0`, `network 4xx/5xx=0`, `a11y`), живой прогон тестов `T01-T10`
- **Non-Negotiable Invariants**:
  1. **Strict RBAC (`7 ролей`)**: меню навигации и действия принадлежат только активной роли; запрещены серые пункты `[RBAC]`, фиктивный `Дашборд` и кнопки чужих ролей.
  2. **Часовой пояс и данные**: строго `OMST (UTC+6)`, без `MSK`, без утечки реальных ПДн школьников/учителей (`PII: masked`), без доступа `author`/`junior`/`msp` к телеметрии ОУ.
  3. **Серверный режим `blind_no_ai`**: для экзаменационных инцидентов (`И-1049`) и аттестации блок ИИ физически не передается и не рендерится; самостоятельный тумблер у стажера запрещен.
  4. **Неизменяемость артефактов полигона**: `version` привязана к `SHA-256` (`v1.2 ПР-094` vs `v1.3 ПР-095`); паспорт `КП-031` подписывается только наставником L2 при 0 критичных дефектах и завершенном ревью L1; биржа ограничена `<= 2` активными слотами (`24ч`).
  5. **Связность БД (`T01-T10`)**: уникальность `(org_id, external_ref)` и `plan_reply.message_id`, `{xor}` в `practice`, мгновенная блокировка витрины МСП по `consent.revoked_at`, красный стоп-кран автозакрытия ИИ при критическом пропуске в `event_review`.
- **Forbidden Patterns**:
  - AI-slop пояснения внутри боевого интерфейса (только инженерные бейджи и состояния);
  - более одной кнопки `Primary CTA` на экране;
  - склейка интерфейсов разных ролей на одном экране.
- **Git & Persistence**: `main -> develop -> <type>/<slug>`; источник правды `docs/spec/`, задачи синхронизируются через `.beads/` (`cs55-*`).
