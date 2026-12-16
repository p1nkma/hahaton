# Design & Architecture Audit Log - КиберЩит-55

## Раунд 1: Живой прогон React/Vite прототипа (Chrome DevTools MCP, 16.12.2026)

### Что проверено и закрыто
- [x] **AUD-01 (Dual Theme):** Реализована Светлая архитектурная тема по умолчанию (`tokens.css`) + переключатель `Graphite Dark` (`[data-theme="dark"]`).
- [x] **AUD-02 (Атомарная архитектура + Библиотеки):** Собрана система `src/design-system/` (`atoms` -> `molecules` -> `organisms` -> `templates` -> `pages`) поверх `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `lucide-react` и шрифтов `Golos Text` + `JetBrains Mono`.
- [x] **AUD-03 (Сетевой и консольный контроль):** Добавлен inline SVG favicon (убрана 404 ошибка), `console errors = 0`, все `8/8` сетевых ресурсов отдаются со статусом `200`.
- [x] **AUD-04 (RBAC и адаптивность):** Проверены все 8 ролей (`Demo Role Switcher`) и мобильный экран `390x844` / десктоп `1440x900` - горизонтальный скролл отсутствует (`overflow: false`), блок ИИ в `И-1049 blind_no_ai` физически отсутствует в DOM (`blindHasAi: false`).
- [x] **AUD-05 (Исправление переноса кода в Drawer):** В `.cs-code` включен `white-space: pre-wrap; word-break: break-word;` чтобы длинные `PoC (curl)` строки в `SlideOverDrawer` (460px) не уходили в обрезку.

### Следующие шаги (`cs55-btm.4` - закрыто в Раунде 2)
- [x] Добавить `id`/`name` ко всем оставшимся инпутам/чекбоксам форм (0 console messages / 0 issues в Chrome DevTools).
- [x] Синхронизировать компоненты, палитру и радиусы с Figma UI-kit (`xEo2daTwlRziP29ZgcTyHx`).
- [ ] Дополнить интерактивные пустые/ошибочные состояния (`empty`, `validation error`) перед подключением Backend API в Модуле Д.

## Раунд 2: Синхронизация с Figma UI Kit (`xEo2daTwlRziP29ZgcTyHx`) и аудит UX-эргономики (16.12.2026)

### 1. Концентрические скругления и токены из Figma (`tokens.css`)
- **Шкала радиусов:** `--radius-chip: 6px`, `--ui-atoms-little-button: 8px`, `--ui-atoms-middle-button: 8px`, `--ui-atoms-heavy-button: 10px`, `--ui-atoms-selection-x1: 8px`, `--radius-md: 16px`, `--radius-modal: 18px`.
- **Математика вложенности (`R_outer = R_inner + padding`):** активная вкладка `6px` внутри дорожки `10px` (`padding: 4px`); контролы и блоки кода `8px` внутри карточек `16px` (`12-14px` внутренний отступ) и модалок `18px` (`16px` отступ).
- **Палитра и компоненты Figma:** холст `#F5F6FB`, карточки `#FFFFFF`, текст `#1F2023`, Primary CTA `#127BE9`, Secondary `#E9EBEF`, дорожка вкладок `#2A2D34` -> активная `#FFFFFF`, критический акцент `#A62639`; сохранена тема `Graphite Dark` (`[data-theme="dark"]`, `#111315`).

### 2. Законы композиции и расположения элементов (`design-system.md`)
- **Гештальт-группировка (Proximity & Common Region):** семантически связанные метрики, статусы и таймеры объединены в единые карточки и шапки тикетов; разделители не плодят лишних рамок.
- **Закон Фиттса (Fitts's Law):** высота кликабельных контролов и кнопок выдержана не менее `36px`, а ключевой CTA закреплен в стабильном правом верхнем углу заголовка объекта.
- **Закон Хика (Hick's Law):** строго 1 `Primary CTA` на экран/текущую роль; детали патчей `diff #42`, PoC и вторичные сценарии (уведомления НКЦКИ, параметры заказа) вынесены в `SlideOverDrawer` и `ModalDialog`.

### 3. Результаты проверки в Chrome DevTools MCP (`http://127.0.0.1:4174/`)
- **Десктоп (`1440x900`):** проверены экраны `AI-SOC` и `Полигон`, computed-метрики `.tablist` (`rgb(42, 45, 52)`, `border-radius: 10px`, `padding: 4px`, активная вкладка `6px` `rgb(255, 255, 255)`), открытие `SlideOverDrawer` (`diff #42`, без горизонтальной прокрутки `preScroll: 425/425`).
- **Мобильный (`390x844`):** `overflowX = false` (`scrollW: 390 / clientW: 390`), переключение на `Graphite Dark` (`rgb(17, 19, 21)`) и обратно на Light работает корректно.
- **Консоль и сеть:** `<no console messages found>` (0 ошибок, 0 предупреждений и 0 form autofill issues), `8/8` ответов `200 OK`.
