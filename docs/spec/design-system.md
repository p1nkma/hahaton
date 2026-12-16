# Design System & Visual Contract - КиберЩит-55

- **Users & Context**: операторы L1/L2, методисты ОмГТУ, администраторы ОУ, авторы проектов, партнеры МСП, школьники OmCTF Junior и руководство/MLOps. Интерфейс работает под частым переключением контекста и демонстрируется жюри в `Demo Role Switcher`.
- **Personality (3 concrete words)**: Точный, Инженерный, Незагроможденный.

## Светлая основа + опциональный темный режим (решение для финального дизайна)
После успеха макетов в отчете Модуля В (`01.03_final.pdf`) базовая тема веб-интерфейса унифицируется со светлой архитектурной схемой (чтобы живое приложение на защите выглядело как 1:1 оживший прототип из отчета!), при желании дополняясь чистым переключателем `Light / Graphite Dark` через CSS custom properties:

- **Primary Светлая тема (Default)**:
  - Canvas: `#F8FAFC` / `#FFFFFF`
  - Sidebar & Header Rail: `#F3F4F6` (`border-right: 1px solid #D1D5DB`)
  - Surface Cards / Table Headers: `#FFFFFF` / `#E5E7EB`
  - Borders: `#CBD5E1` (subtle), `#1F2937` (strong active controls / outer frame)
  - Primary Ink / Secondary Ink: `#111827` / `#4B5563` (контраст > 7:1 WCAG AAA)
  - Primary CTA Button: `#1F2937` фон / `#FFFFFF` текст (строго 1 на экран)
- **Secondary Graphite Dark (Опциональный режим `[data-theme="dark"]`)**:
  - Canvas `#111315` | Sidebar `#15171A` | Surface `#1A1D21` | Elevated `#22262B`
  - Text `#E6E8EB` / `#9BA1A6` | Primary Button `#E6E8EB` bg / `#111315` text
- **Semantic Badges (единые для обеих тем)**:
  - Critical / Stop-Rule: `#DC2626` / `#FEF2F2` (текст `#991B1B`)
  - Warning / Control / Pending: `#D97706` / `#FFFBEB` (текст `#92400E`)
  - Success / Verified / Passport: `#059669` / `#ECFDF5` (текст `#065F46`)

## Typography & Layout Discipline
- **Fonts**: `Inter` (UI, `font-variant-numeric: tabular-nums` для счетчиков, таймеров L2, оценок 0-6) + `JetBrains Mono` (`SHA-256`, ID `И-1042`, `П-028`, `diff #42`, логи KUMA/Podman).
- **Spacing & Radii**: сетка `8px`; радиусы строго `4px-6px`; никаких теней-размытий и цветных градиентов.
- **Secondary Disclosure Rule**: код патчей (`diff #42`), PoC, форма `НКЦКИ (187-ФЗ)`, выбор `4 сценариев` биржи и `ИИ-тьютор` открываются только в `Slide-over Drawer` (`380-460px`) или `Modal`, не перегружая основную таблицу.
- **Responsive Targets**: чистый вид без горизонтального скролла при `1280x800` и `1440x900` (десктоп жюри) и корректная адаптация сайдбара/таблиц на `390px`.
