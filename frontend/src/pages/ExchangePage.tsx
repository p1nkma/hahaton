import React, { useState } from "react";
import { Badge, Button, Card, CardHeader, DataTable, ModalDialog, PageHeader, StatusStrip } from "../design-system";
import { useAppStore } from "../store/appStore";

interface ExchangeProject {
  id: string;
  name: string;
  contour: string;
  aiSummary: string;
  slots: string;
  canBook: boolean;
}

const PROJECTS: ExchangeProject[] = [
  {
    id: "П-028",
    name: "П-028 · Расписание колледжа",
    contour: "Веб + LLM",
    aiSummary: "3 дефекта, diff #42",
    slots: "1 слот · 24ч",
    canBook: true,
  },
  {
    id: "К-014",
    name: "К-014 · Чат-бот аптеки (МСП)",
    contour: "NDA (Код + API)",
    aiSummary: "1 утечка промпта",
    slots: "По допуску L2",
    canBook: false,
  },
  {
    id: "Ю-005",
    name: "Ю-005 · Тренажер API",
    contour: "Синтетика",
    aiSummary: "ИИ-тьютор активен",
    slots: "Без лимита",
    canBook: false,
  },
];

const SCENARIOS = [
  "1. Верификация ИИ (PoC по diff #42)",
  "2. Пентест бизнес-логики (IDOR / права)",
  "3. Ручной RedTeam промптов LLM",
  "4. Аудит автопатча M5 на регрессии",
];

export const ExchangePage: React.FC = () => {
  const { slotsUsed, bookedScenario, bookExchangeSlot } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [scenario, setScenario] = useState(SCENARIOS[1]);
  const [env, setEnv] = useState<"browser" | "docker">("browser");
  const [onlyAi, setOnlyAi] = useState(true);

  return (
    <>
      <PageHeader
        title="Биржа ручного пентеста (Смена N2)"
        meta={
          <>
            <Badge tone={slotsUsed >= 2 ? "crit" : "warn"}>Мои активные слоты: {slotsUsed} из 2</Badge>
            <Badge>Бронь: 24ч · Передача по смене</Badge>
            {bookedScenario && <Badge tone="ok">Взято: {bookedScenario}</Badge>}
          </>
        }
        actions={
          <>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
              <input id="only-ai-filter" name="onlyAi" type="checkbox" checked={onlyAi} onChange={(e) => setOnlyAi(e.target.checked)} />
              <span>Только после ИИ-прогона</span>
            </label>
            <Button variant="primary" disabled={slotsUsed >= 2} onClick={() => setModalOpen(true)}>
              {slotsUsed >= 2 ? "Лимит слотов (2/2)" : "Взять П-028 в работу"}
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader title="Доступные проекты (обезличенные сборки полигона)" />
        <DataTable
          rows={PROJECTS}
          rowKey={(r) => r.id}
          columns={[
            { key: "name", header: "Проект", render: (r) => <strong>{r.name}</strong> },
            { key: "contour", header: "Контур", render: (r) => r.contour },
            { key: "ai", header: "Итог ИИ-агентов", render: (r) => r.aiSummary },
            { key: "slots", header: "Слоты", render: (r) => r.slots },
            {
              key: "act",
              header: "Действие",
              render: (r) =>
                r.canBook ? (
                  <Button size="sm" variant="secondary" disabled={slotsUsed >= 2} onClick={() => setModalOpen(true)}>
                    Выбрать сценарий
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost">
                    {r.id === "К-014" ? "Запросить допуск" : "Открыть"}
                  </Button>
                ),
            },
          ]}
        />
      </Card>

      <StatusStrip
        left={
          <span>
            <strong>Слот 1:</strong> П-024 · Сайт лицея (осталось 14ч 20м)
          </span>
        }
        right={<Badge>Лимит &lt;= 2 слота защищает от коллизии ревью</Badge>}
      />

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Взять проект П-028 в работу (слот 2 из 2)"
        description="Выберите 1 из 4 сценариев ручной проверки и изолированную среду запуска."
      >
        <div className="cs-grid-2">
          {SCENARIOS.map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScenario(sc)}
              className="cs-btn"
              style={{
                justifyContent: "flex-start",
                whiteSpace: "normal",
                textAlign: "left",
                minHeight: 48,
                background: scenario === sc ? "var(--bg-active-nav)" : "var(--bg-code)",
                borderColor: scenario === sc ? "var(--border-strong)" : "var(--border-subtle)",
                color: "var(--ink-primary)",
              }}
            >
              {sc}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <Button variant={env === "browser" ? "primary" : "secondary"} onClick={() => setEnv("browser")}>
            Браузерный стенд
          </Button>
          <Button variant={env === "docker" ? "primary" : "secondary"} onClick={() => setEnv("docker")}>
            Docker-контейнер
          </Button>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
          <Button variant="secondary" onClick={() => setModalOpen(false)}>
            Отмена
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              bookExchangeSlot(`${scenario} (${env === "browser" ? "Браузер" : "Docker"})`);
              setModalOpen(false);
            }}
          >
            Забронировать слот (24ч)
          </Button>
        </div>
      </ModalDialog>
    </>
  );
};
