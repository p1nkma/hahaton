# Design System & Atomic Architecture - КиберЩит-55

Синхронизировано с атомарным UI-китом из Figma (`5. Ui элементы и Ui-kit`, ключ `xEo2daTwlRziP29ZgcTyHx`) и макетами отчета `01.03_final.pdf`.

## 1. Система концентрических скруглений и логика расположения элементов

### Концентрические скругления (`R_outer = R_inner + padding`)
Чтобы вложенные элементы выглядели цельно и не «зажимали» углы при 45 градусах, применена 3-уровневая шкала:
1. **Микро-элементы и вложенные бейджи (`6px`, `--radius-chip`)**: статусные теги и активная кнопка внутри панели вкладок (`4px` отступ трека + `6px` кнопка = `10px` внешний контур трека `#2A2D34`).
2. **Атомы управления (`8px-10px`)**:
   - `--ui-atoms-little-button / middle-button`: `8px` (кнопки, навигация сайдбара);
   - `--ui-atoms-selection-x1`: `8px` (`Input`, `Select`, карточки очереди SOC);
   - `--ui-atoms-heavy-button`: `10px` (трек вкладок, крупные целевые кнопки).
3. **Контейнеры (`16px-18px`)**:
   - `--radius-md: 16px` (`Card`, `StatusStrip`, `RolePanel` с внутренним отступом `12-14px` вокруг `8px` кнопок/кода);
   - `--radius-modal: 18px` (`ModalDialog` с отступом `16px` вокруг `8px` опций).

### Эргономика, Гештальт-принципы и расположение (UX Layout Logic)
- **Близость и общие регионы (Gestalt Proximity & Common Region):** отступ внутри группы (`6-8px`) всегда меньше внутреннего паддинга карточки (`14px`) и внешнего шага сетки (`16px`), поэтому глаз группирует связанные данные без лишнего визуального шума и двойных рамок.
- **Закон Фиттса (Fitts's Law):** главное целевое действие (`Primary CTA`) всегда закреплено в предсказуемом правом верхнем углу `PageHeader` или правом нижнем углу `ModalDialog`; минимальная высота кнопок `36px` (`30px` только в компактных ячейках таблиц).
- **Закон Хика (Hick's Law):** строго 1 `Primary CTA` на экран; второстепенные сценарии и длинные диффы (`diff #42`, PoC, НКЦКИ 187-ФЗ, 4 сценария биржи, ИИ-тьютор) вынесены в `SlideOverDrawer` / `ModalDialog`.

## 2. Атомарная иерархия компонентов (`frontend/src/design-system/`)
- **Atoms:** `Button`, `Badge`, `Card` / `CardHeader` / `CardBody`, `CodeBlock` / `DiffBlock`, `AlertBanner`.
- **Molecules:** `PageHeader`, `DataTable`, `Tabs` (`#2A2D34 -> #FFFFFF`, `@radix-ui/react-tabs`), `KpiTile`, `StatusStrip`.
- **Organisms & Templates:** `SlideOverDrawer` (`@radix-ui/react-dialog`), `ModalDialog` (`@radix-ui/react-dialog`), `AppShell` (RBAC 8 профилей + `Demo Role Switcher` + `Light / Graphite Dark`).

## 3. Палитра (Figma UI Kit + Graphite Dark) и типографика
- **Шрифты:** `Golos Text` (`tabular-nums`) для интерфейса и таблиц + `JetBrains Mono` для `SHA-256`, тикетов `И-1042`, логов KUMA и патчей.
- **Figma Light Default:** фон холста `#F5F6FB`, карточки `#FFFFFF`, шапки/вторичные кнопки `#F0F2F5` / `#E9EBEF`, текст `#1F2023` / `#5A616C`, главный акцент кнопок `#127BE9` (hover `#046DDB`), критичный акцент действий/нарушений `#A62639`, деликатные тени `xxsmall`/`xsmall`/`medium`.
- **Graphite Dark (`[data-theme="dark"]`):** `#111315` -> `#1A1D21` -> `#22262B` с сохранением контраста `>= 4.5:1`.
- **Иконки:** `lucide-react` (1.75px штрих); допустимые расширения: `@tabler/icons-react`, `@phosphor-icons/react`.
