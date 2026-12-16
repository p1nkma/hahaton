import React, { useMemo, useState } from "react";
import {
  Button,
  DataTable,
  LedgerBar,
  ModalDialog,
  MonoMeta,
  OperationalStrip,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  StateLine,
} from "../design-system";
import { useAppStore, type ProjectItem } from "../store/appStore";

const SCENARIOS = [
  "1. Верификация ИИ-патча (PoC по diff)",
  "2. Пентест бизнес-логики (IDOR / права доступа)",
  "3. Ручной RedTeam промптов LLM / RAG",
  "4. Регрессионный аудит контейнера M5",
];

export const ExchangePage: React.FC = () => {
  const {
    role,
    projects,
    exchangeOpen,
    toggleExchangeAdmission,
    exchangeBookings,
    bookExchangeSlot,
    removeExchangeSlot,
    setActiveProjectId,
    setSandboxTab,
    setRoute,
  } = useAppStore();

  const [onlyAi, setOnlyAi] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [bookingProject, setBookingProject] = useState<ProjectItem | null>(null);
  const [scenario, setScenario] = useState(SCENARIOS[1]);
  const [env, setEnv] = useState<"Браузер" | "Docker">("Браузер");

  const isL1 = role === "l1";
  const isL2 = role === "l2";

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      const vMeta = p.versions.find((v) => v.ver === p.activeVer) ?? p.versions[0];
      if (onlyAi && !vMeta?.runCode) return false;
      if (!q) return true;
      return [p.id, p.name, p.ownerLabel, p.stack].some((x) => x.toLowerCase().includes(q));
    });
  }, [projects, onlyAi, searchQuery]);

  if (!isL1 && !isL2) {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Биржа ручного пентеста доступна только Стажерам L1 и Наставнику L2.
      </OperationalStrip>
    );
  }

  const limitReached = exchangeBookings.length >= 2;

  const jumpToSandbox = (projectId: string) => {
    setActiveProjectId(projectId);
    setSandboxTab("patches");
    setRoute("sandbox");
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title={isL2 ? "Биржа ручного пентеста · Модерация допусков" : "Биржа ручного пентеста · Смена N2"}
        meta={
          <>
            <MonoMeta>Лимит на стажера: &lt;= 2 активных слота</MonoMeta>
            <MonoMeta>Срок брони: 24 часа OMST</MonoMeta>
            <MonoMeta>Обезличенные сборки с подтвержденным DNS / NDA</MonoMeta>
          </>
        }
        actions={
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label htmlFor="ex-only-ai" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
              <input
                id="ex-only-ai"
                name="exOnlyAi"
                type="checkbox"
                checked={onlyAi}
                onChange={(e) => setOnlyAi(e.target.checked)}
              />
              <span>Только после ИИ-прогона</span>
            </label>
            <input
              id="ex-search-query"
              name="exSearchQuery"
              aria-label="Поиск проекта на бирже"
              type="search"
              className="cs-input"
              style={{ width: 220 }}
              placeholder="Поиск сборки или стека..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        }
      />

      <LedgerBar
        items={[
          {
            label: isL1 ? "Мои активные слоты" : "Забронировано в смене",
            value: `${exchangeBookings.length} / 2`,
            sub: limitReached ? "лимит достигнут" : "есть свободный слот",
          },
          { label: "Срок удержания слота", value: "24 ч", sub: "передача по смене" },
          { label: "Допущено сборок", value: String(Object.values(exchangeOpen).filter(Boolean).length), sub: "после DNS + M3-M5" },
        ]}
      />

      {/* Active Slot Strip */}
      <Panel>
        <PanelHeader
          title={`Активные бронирования смены (${exchangeBookings.length})`}
          right={<MonoMeta>Лимит: max 2 слота на L1</MonoMeta>}
        />
        {exchangeBookings.length === 0 ? (
          <PanelBody style={{ color: "var(--ink-secondary)" }}>
            Активных бронирований нет — выберите доступную сборку ниже.
          </PanelBody>
        ) : (
          <DataTable
            rows={exchangeBookings}
            rowKey={(b) => b.id}
            columns={[
              { key: "id", header: "Слот", render: (b) => <MonoMeta>{b.id}</MonoMeta> },
              { key: "proj", header: "Сборка", render: (b) => <strong>{b.projectName}</strong> },
              { key: "scen", header: "Сценарий", render: (b) => b.scenario },
              { key: "env", header: "Изоляция", render: (b) => b.env },
              { key: "ttl", header: "Истекает", render: (b) => <MonoMeta>{b.expiresAtOmst}</MonoMeta> },
              {
                key: "act",
                header: "Действия",
                render: (b) => (
                  <div style={{ display: "flex", gap: 6 }}>
                    <Button size="sm" variant="primary" onClick={() => jumpToSandbox(b.projectId)}>
                      Открыть стенд
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => removeExchangeSlot(b.id)}>
                      Снять слот
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Panel>

      {/* Project Exchange Table */}
      <Panel>
        <PanelHeader title={`Каталог сборок на ручную проверку (${filtered.length})`} />
        <DataTable
          rows={filtered}
          rowKey={(p) => p.id}
          columns={[
            {
              key: "name",
              header: "Проект и SHA-256",
              render: (p) => {
                const v = p.versions.find((x) => x.ver === p.activeVer) ?? p.versions[0];
                return (
                  <div style={{ display: "grid", gap: 2 }}>
                    <strong>{p.name}</strong>
                    <MonoMeta>
                      {p.activeVer} · {v.runCode} · sha256:{v.sha256}
                    </MonoMeta>
                  </div>
                );
              },
            },
            {
              key: "stack",
              header: "Среда и стек",
              render: (p) => (
                <div style={{ display: "grid", gap: 2 }}>
                  <span>{p.stack}</span>
                  <span style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{p.connectorMode}</span>
                </div>
              ),
            },
            {
              key: "ai",
              header: "Итог M3-M5",
              render: (p) => {
                const v = p.versions.find((x) => x.ver === p.activeVer) ?? p.versions[0];
                return (
                  <StateLine tone={v.findingsCount > 0 ? "warn" : "ok"}>
                    {v.findingsCount > 0 ? `Дефектов: ${v.findingsCount}` : "Крит. дефектов: 0"}
                  </StateLine>
                );
              },
            },
            {
              key: "admission",
              header: "Допуск",
              render: (p) => {
                const open = Boolean(exchangeOpen[p.id]);
                return <StateLine tone={open ? "ok" : "warn"}>{open ? "Открыт (24ч)" : "Ожидает L2"}</StateLine>;
              },
            },
            {
              key: "action",
              header: "Операция",
              render: (p) => {
                const isBooked = exchangeBookings.some((b) => b.projectId === p.id);
                const isAdmitted = Boolean(exchangeOpen[p.id]);
                if (isL2) {
                  return (
                    <div style={{ display: "flex", gap: 6 }}>
                      <Button size="sm" variant="secondary" onClick={() => toggleExchangeAdmission(p.id)}>
                        {isAdmitted ? "Закрыть допуск" : "Допустить на биржу"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => jumpToSandbox(p.id)}>
                        В Полигон
                      </Button>
                    </div>
                  );
                }
                return (
                  <div style={{ display: "flex", gap: 6 }}>
                    <Button
                      size="sm"
                      variant={isBooked ? "ghost" : "primary"}
                      disabled={!isAdmitted || isBooked || limitReached}
                      onClick={() => {
                        setBookingProject(p);
                        setScenario(SCENARIOS[1]);
                        setEnv("Браузер");
                      }}
                    >
                      {isBooked ? "Слот занят вами" : "Забронировать слот (24ч)"}
                    </Button>
                  </div>
                );
              },
            },
          ]}
        />
      </Panel>

      <ModalDialog
        open={Boolean(bookingProject)}
        onOpenChange={(o) => !o && setBookingProject(null)}
        title="Бронирование слота ручного пентеста"
        description="Слот закрепляется за стажером L1 на 24 часа и требует выбора изолированной среды запуска"
      >
        {bookingProject && (
          <form
            style={{ display: "grid", gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              bookExchangeSlot(bookingProject.id, bookingProject.name, scenario, env);
              setBookingProject(null);
            }}
          >
            <div style={{ fontSize: 13 }}>
              Проект: <strong>{bookingProject.name}</strong> (<MonoMeta>{bookingProject.activeVer}</MonoMeta>)
            </div>

            <label htmlFor="ex-scen-select" className="cs-field-label">
              Целевой сценарий ручной проверки
              <select
                id="ex-scen-select"
                className="cs-select"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
              >
                {SCENARIOS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ex-env-select" className="cs-field-label">
              Изолированная среда исполнения
              <select
                id="ex-env-select"
                className="cs-select"
                value={env}
                onChange={(e) => setEnv(e.target.value as "Браузер" | "Docker")}
              >
                <option value="Браузер">Браузер (изолированный стенд)</option>
                <option value="Docker">Docker (--network=none, Read-Only)</option>
              </select>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <Button variant="ghost" onClick={() => setBookingProject(null)}>
                Отмена
              </Button>
              <Button type="submit" variant="primary">
                Подтвердить бронь на 24ч
              </Button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};
