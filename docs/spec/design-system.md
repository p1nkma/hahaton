# Design System & Atomic Architecture - КиберЩит-55

## 1. Атомарная иерархия компонентов (`src/design-system/`)
Система построена по методологии **Atomic Design** (как в UI-китах уровня `Figma Atomic UI`), чтобы переиспользовать единые примитивы на всех 10 экранах `Э1-Э7`:

| Уровень | Компоненты (`frontend/src/design-system/`) | Роль и библиотеки |
|---|---|---|
| **Tokens** | `styles/tokens.css` | CSS Custom Properties для `Light Architectural` (по умолчанию) и `Graphite Dark` (`[data-theme="dark"]`), сетка `8px`, радиусы `4px/6px`. |
| **Atoms** | `Button`, `Badge`, `TagChip`, `Card`, `Input`, `CodeBlock`, `AlertBanner` | Строго 1 `variant="primary"` на экран, `tabular-nums` для всех счетчиков/таймеров, `lucide-react` иконки `15-16px`. |
| **Molecules** | `PageHeader`, `DataTable`, `Tabs` (`@radix-ui/react-tabs`), `KpiTile`, `StatusStrip`, `FilterPills` | Единые таблицы без горизонтального скролла, доступные клавиатурные вкладки Radix. |
| **Organisms** | `SidebarNav`, `Topbar`, `SlideOverDrawer` (`@radix-ui/react-dialog`), `ModalDialog` (`@radix-ui/react-dialog`), `IncidentQueue`, `PipelineStepper` | Строгая RBAC-фильтрация меню (`RBAC_ROLES`), фокус-ловушка + `Esc` в шторках и модалках. |
| **Templates** | `AppShell`, `MasterDetailLayout`, `WorkbenchDrawerLayout` | Единый каркас портала: левая панель ролей + верхняя статусная полоса `OMST` + рабочая область. |
| **Pages** | `SandboxPipelinePage (Э1)`, `SandboxPassportPage (Э2)`, `ExchangePage (Э3)`, `AiSocPage (Э4-А/Б)`, `JuniorLabPage (Э5-А)`, `AssessmentsPage (Э5-Б)`, `PortfolioPage (Э6-А)`, `MspCabinetPage (Э6-Б)`, `ReportsPage (Э7)` | Подключены к общему стору `useAppStore` (6 сквозных живых связей). |

## 2. Типографика и палитра
- **UI шрифт**: `Golos Text` (`font-variant-numeric: tabular-nums`, запасные системные `"Ubuntu Sans", "Lato", "Noto Sans", sans-serif`) - исключены шаблонные `Inter`/`Roboto`.
- **Моноширинный шрифт**: `JetBrains Mono` (`SHA-256`, `И-1042`, `П-028`, `diff #42`, PoC `curl`, логи KUMA/Podman).
- **Light Architectural (Default, паритет с `01.03_final.pdf`)**:
  - `--bg-canvas: #f8fafc` | `--bg-surface: #ffffff` | `--bg-rail: #f3f4f6` | `--bg-strip: #e5e7eb`
  - `--ink-primary: #111827` | `--ink-secondary: #4b5563` | `--border-strong: #1f2937` | `--cta-bg: #1f2937`
- **Graphite Dark (`[data-theme="dark"]`)**:
  - `--bg-canvas: #111315` | `--bg-surface: #1a1d21` | `--bg-rail: #15171a` | `--bg-strip: #22262b`
  - `--ink-primary: #e6e8eb` | `--ink-secondary: #9ba1a6` | `--border-strong: #343a42` | `--cta-bg: #e6e8eb`

## 3. Выбор библиотеки иконок
- Основная: **`lucide-react`** (четкий технический штрих `1.75px`, единая геометрия для щитов, терминалов, замков, предупреждений, диффов).
- Допустимые альтернативы для расширения в Figma/Модуле Д: **`@tabler/icons-react`** (плотные таблицы и SOC-алерты) или **`@phosphor-icons/react`**.
