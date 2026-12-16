# Execution Plan & Tasks - КиберЩит-55

## Фаза 0: Доводка дизайна, аудит и база подготовки (ДО старта 3ч Модуля Д)
- [x] **P0.1 Design Alignment & Tokens**: согласовать базовую тему (Светлая архитектурная по Figma UI Kit + опциональный Graphite Dark), зафиксировать `tokens.css`, концентрические радиусы и законы композиции.
- [x] **P0.2 Interactive UI Prototype (`Э1-Э7`)**: собрать единый App Shell (Sidebar по RBAC + Topbar `OMST` + Demo Role Switcher) и все 10 экранных форм с настоящими Slide-over Drawer и Modal без бэкенда.
- [x] **P0.3 Browser Design Audit Round 1 & 2**: прогнать прототип через Chrome DevTools MCP (`console=0`, a11y, `390x844`/`1440x900`, `AI-SOC`, `Полигон`, Drawer `diff #42`), зафиксировать замечания в `docs/audit/DESIGN_AUDIT.md` и закрыть правки.
- [x] **P0.4 SQL Schema & Synthetic Seed**: подготовить `db/schema_pg.sql` (23 таблицы 3НФ) и `db/seed_synthetic.sql` (Волна 1: 3 ОУ, `И-1042`, `И-1049`, `П-028`, `С-027`, `К-014`, `n=150` `event_review`); `schema_sqlite.sql` перенесен в старт D1.

## Фаза 1: Разработка Модуля Д (3-часовой спринт, 3 волны)
- [ ] **D1 (0:00-0:50) Backend API & DB Persistence**: поднять локальный REST API поверх SQLite с полной моделью `T01-T10` (RBAC guard, `message_id` idempotency, `{xor}` trigger, `SHA-256` проверка).
- [ ] **D2 (0:50-1:40) Sandbox Scanner + AI-SOC Workflows**: реализовать реальный локальный анализатор загруженного zip/кода (поиск `JWT alg=none`, слабых ключей/секретов, SQLi + автопатч `diff` + `SHA-256`) и живой цикл тикета SOC / НКЦКИ / стоп-крана.
- [ ] **D3 (1:40-2:25) Frontend-to-API Wiring + Junior Lab**: связать все экраны `Э1-Э7` с реальным API, оживить интерактивный SQLi-стенд школьника и выгрузку отчетов JSON/CSV без ПДн.
- [ ] **D4 (2:25-3:00) Tests `T01-T10` + Live Verification Audit**: прогнать автотесты `T01-T10` (+ мутационная проверка), проверить в живом Chrome все сценарии защиты и зафиксировать итоговый аудит.
