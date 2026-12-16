import React, { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  ModalDialog,
  OperationalStrip,
  PageHeader,
  StatusStrip,
} from "../design-system";
import { type ProjectItem, useAppStore } from "../store/appStore";

const SCENARIOS = [
  "1. Верификация ИИ (PoC по diff #42)",
  "2. Пентест бизнес-логики (IDOR / права)",
  "3. Ручной RedTeam промптов LLM",
  "4. Аудит автопатча M5 на регрессии",
];

export const ExchangePage: React.FC = () => {
  const {
    role,
    projects,
    exchangeOpen,
    setExchangeOpen,
    exchangeBookings,
    bookExchangeSlot,
    removeExchangeSlot,
    setActiveProjectId,
    setRoute,
  } = useAppStore();

  const [onlyAi, setOnlyAi] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [bookingProject, setBookingProject] = useState<ProjectItem | null>(null);
  const [scenario, setScenario] = useState(SCENARIOS[1]);
  const [env, setEnv] = useState<"Браузер" | "Docker">("Браузер");

  const isL1 = role === "l1";
  const isL2 = role === "l2";

  const getAiAuditMeta = (p: ProjectItem) => {
    const verMeta = p.versions.find((v) => v.ver === p.activeVer) ?? p.versions[p.versions.length - 1];
    const activeFindings = p.activeVer === "v1.3" ? p.findingsV13 : p.findingsV12;
    const openFindingsCount = activeFindings.filter((f) => f.status === "Открыто").length;
    const findingsCount = verMeta ? verMeta.findingsCount : openFindingsCount;
    const isCompleted = Boolean(verMeta && verMeta.runCode);
    return { verMeta, findingsCount, isCompleted };
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      const { isCompleted } = getAiAuditMeta(p);
      if (onlyAi && !isCompleted) {
        return false;
      }
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.ownerLabel.toLowerCase().includes(q) ||
        p.stack.toLowerCase().includes(q)
      );
    });
  }, [projects, onlyAi, searchQuery]);

  if (!isL1 && !isL2) {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Раздел «Биржа» доступен только ролям Стажер L1 и Наставник L2.
      </OperationalStrip>
    );
  }

  const openInSandbox = (projectId: string) => {
    setActiveProjectId(projectId);
    setRoute("sandbox");
  };

  const openBookingModal = (project: ProjectItem) => {
    setBookingProject(project);
    setScenario(SCENARIOS[1]);
    setEnv("Браузер");
  };

  const slotsLimitReached = exchangeBookings.length >= 2;

  return (
    <>
      <PageHeader
        title={isL2 ? "Модерация слотов ручного пентеста" : "Биржа ручного пентеста (Смена N2)"}
        meta={
          isL1 ? (
            <>
              <Badge tone={slotsLimitReached ? "crit" : "ok"}>
                Мои активные слоты: {exchangeBookings.length} из 2
              </Badge>
              <Badge>Бронь: 24ч · Передача по смене</Badge>
            </>
          ) : (
            <>
              <Badge tone="mono">Смена N2 · Лимит &lt;= 2 слота на L1</Badge>
              <Badge>Активных броней: {exchangeBookings.length}</Badge>
            </>
          )
        }
        actions={
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <label
              htmlFor="ex-filter-ai"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, minHeight: 34, cursor: "pointer" }}
            >
              <input
                id="ex-filter-ai"
                name="exFilterAi"
                type="checkbox"
                checked={onlyAi}
                onChange={(e) => setOnlyAi(e.target.checked)}
              />
              <span>Только после ИИ-прогона</span>
            </label>
            <input
              id="ex-search"
              name="exSearch"
              type="search"
              className="cs-input"
              style={{ width: 230 }}
              placeholder="Поиск проекта или стека..."
              aria-label="Поиск проектов на бирже"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        }
      />

      <Card>
        <CardHeader
          title="Проекты полигона (обезличенные сборки)"
          right={<Badge tone="mono">Найдено: {filteredProjects.length}</Badge>}
        />
        {filteredProjects.length === 0 ? (
          <CardBody style={{ color: "var(--ink-secondary)" }}>
            Нет проектов, подходящих под условия фильтрации.
          </CardBody>
        ) : (
          <DataTable
            rows={filteredProjects}
            rowKey={(p) => p.id}
            columns={[
              {
                key: "name",
                header: "Проект",
                render: (p) => (
                  <div>
                    <div>
                      <strong>{p.name}</strong>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>
                      {p.ownerLabel} · {p.activeVer}
                    </div>
                  </div>
                ),
              },
              {
                key: "contour",
                header: "Контур и стек",
                render: (p) => (
                  <span>
                    {p.connectorMode} · {p.stack}
                  </span>
                ),
              },
              {
                key: "ai",
                header: "Итог ИИ-агентов",
                render: (p) => {
                  const { verMeta, findingsCount, isCompleted } = getAiAuditMeta(p);
                  if (!isCompleted || !verMeta) {
                    return <span style={{ color: "var(--ink-secondary)" }}>ИИ-аудит не завершен</span>;
                  }
                  return (
                    <span>
                      {verMeta.runCode} · дефектов: {findingsCount}
                    </span>
                  );
                },
              },
              {
                key: "availability",
                header: "Допуск биржи",
                render: (p) => {
                  const isOpen = Boolean(exchangeOpen[p.id]);
                  return (
                    <Badge tone={isOpen ? "ok" : "warn"}>
                      {isOpen ? "Открыт (24ч)" : "Ожидает допуска L2"}
                    </Badge>
                  );
                },
              },
              {
                key: "actions",
                header: "Действие",
                render: (p) => {
                  const isOpen = Boolean(exchangeOpen[p.id]);
                  return (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {isL1 && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={!isOpen || slotsLimitReached}
                          title={
                            !isOpen
                              ? "Проект закрыт для самостоятельной брони - требуется допуск L2"
                              : slotsLimitReached
                              ? "Достигнут лимит 2 активных слота"
                              : "Выбрать сценарий и занять слот на 24ч"
                          }
                          onClick={() => openBookingModal(p)}
                        >
                          Взять в работу
                        </Button>
                      )}
                      {isL2 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setExchangeOpen(p.id, !isOpen)}
                        >
                          {isOpen ? "Закрыть прием" : "Открыть биржу"}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => openInSandbox(p.id)}>
                        Открыть в Полигоне
                      </Button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </Card>

      <Card>
        <CardHeader
          title={isL2 ? "Активные брони смены (модерация L2)" : "Мои активные брони слотов"}
        />
        {exchangeBookings.length === 0 ? (
          <CardBody style={{ color: "var(--ink-secondary)" }}>
            Активных броней нет. Выберите открытый проект в таблице выше, чтобы занять слот на 24ч.
          </CardBody>
        ) : (
          <DataTable
            rows={exchangeBookings}
            rowKey={(b) => b.id}
            columns={[
              {
                key: "id",
                header: "Слот",
                render: (b) => <code>{b.id}</code>,
              },
              {
                key: "project",
                header: "Проект (переход в Полигон)",
                render: (b) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    style={{
                      paddingLeft: 4,
                      paddingRight: 4,
                      minHeight: 44,
                      fontWeight: 600,
                      textDecoration: "underline",
                      textUnderlineOffset: 3,
                      justifyContent: "flex-start",
                    }}
                    title="Открыть проект в Полигоне (/sandbox)"
                    onClick={() => openInSandbox(b.projectId)}
                  >
                    {b.projectName}
                  </Button>
                ),
              },
              {
                key: "scenario",
                header: "Сценарий и среда",
                render: (b) => (
                  <span>
                    {b.scenario} · {b.env}
                  </span>
                ),
              },
              {
                key: "owner",
                header: "Исполнитель / TTL",
                render: (b) => (
                  <Badge tone="ok">
                    {b.owner} · {b.ttlHours}ч
                  </Badge>
                ),
              },
              {
                key: "slotControl",
                header: "Управление",
                render: (b) =>
                  isL2 || (isL1 && b.owner === "С-027") ? (
                    <Button size="sm" variant="ghost" onClick={() => removeExchangeSlot(b.id)}>
                      Снять слот
                    </Button>
                  ) : null,
              },
            ]}
          />
        )}
      </Card>

      <StatusStrip
        left={
          <span>
            Правило смены: слот бронируется на 24ч и автоматически передается при пересменке (T04).
          </span>
        }
        right={<Badge>Лимит &lt;= 2 слота защищает от коллизии ревью</Badge>}
      />

      <ModalDialog
        open={bookingProject !== null}
        onOpenChange={(open) => {
          if (!open) setBookingProject(null);
        }}
        title={
          bookingProject
            ? `Взять проект ${bookingProject.id} в работу (слот ${Math.min(exchangeBookings.length + 1, 2)} из 2)`
            : "Взять проект в работу"
        }
        description="Выберите 1 из 4 сценариев ручной проверки и изолированную среду запуска."
      >
        <div className="cs-grid-2">
          {SCENARIOS.map((sc) => (
            <button
              key={sc}
              type="button"
              aria-pressed={scenario === sc}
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

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button
            variant={env === "Браузер" ? "primary" : "secondary"}
            aria-pressed={env === "Браузер"}
            onClick={() => setEnv("Браузер")}
          >
            Браузер
          </Button>
          <Button
            variant={env === "Docker" ? "primary" : "secondary"}
            aria-pressed={env === "Docker"}
            onClick={() => setEnv("Docker")}
          >
            Docker
          </Button>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
          <Button variant="secondary" onClick={() => setBookingProject(null)}>
            Отмена
          </Button>
          <Button
            variant="primary"
            disabled={!bookingProject || slotsLimitReached}
            onClick={() => {
              if (!bookingProject) return;
              bookExchangeSlot(bookingProject.id, bookingProject.name, scenario, env);
              setBookingProject(null);
            }}
          >
            Забронировать слот (24ч)
          </Button>
        </div>
      </ModalDialog>
    </>
  );
};
