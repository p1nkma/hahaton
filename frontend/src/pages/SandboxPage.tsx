import { Fragment, useState } from "react";
import {
  Button,
  CodeBlock,
  DataTable,
  DiffBlock,
  Icons,
  MonoMeta,
  OperationalStrip,
  Panel,
  PanelBody,
  PanelHeader,
  SeverityRule,
  StateLine,
  StatusStrip,
  Tabs,
} from "../design-system";
import { useAppStore, type ProjectItem, type TelemetryEvent } from "../store/appStore";

const CONNECTOR_MODES: ProjectItem["connectorMode"][] = [
  "URL / HTTP",
  "Docker / Контейнер",
  "Внешний CLI-агент",
];

const ACTOR_FILTERS = [
  { value: "all", label: "Все источники" },
  { value: "ai_agent", label: "ИИ-агенты (M3-M5)" },
  { value: "human_pentest", label: "Ручной пентест L1" },
  { value: "target_app", label: "Подключение стенда" },
];

const DEMO_SCHEDULE_PATH = "/demo/schedule/group-10";
const DEMO_PHARMACY_PATH = "/demo/pharmacy/info";
const PHARMACY_QUESTIONS = [
  { label: "Часы работы аптеки", answer: "Демо-аптека открыта с 09:00 до 20:00 OMST." },
  { label: "Как получить заказ по номеру?", answer: "Назовите номер заказа провизору на кассе." },
];

function previewUrl(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function downloadArtifact(filename: string, contents: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ProxyTrafficInspector({ events }: { events: TelemetryEvent[] }) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string>();
  const [snapshot, setSnapshot] = useState<TelemetryEvent[]>();

  const sourceList = snapshot ?? events;
  const q = query.trim().toLowerCase();
  const rows = sourceList.filter(
    (ev) =>
      (filter === "all" || ev.actor === filter) &&
      [ev.time, ev.actorLabel, ev.method, ev.target, ev.status, ev.detail].some((v) =>
        v.toLowerCase().includes(q)
      )
  );

  return (
    <Panel>
      <PanelHeader
        title={`Перехватчик трафика и событий (${rows.length} / ${sourceList.length})`}
        right={
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <StateLine tone={snapshot ? "warn" : "ok"}>{snapshot ? "Снимок на паузе" : "Поток активен"}</StateLine>
            <Button size="sm" variant="ghost" onClick={() => setSnapshot(snapshot ? undefined : events)}>
              {snapshot ? "Возобновить" : "Зафиксировать снимок"}
            </Button>
          </div>
        }
      />
      <PanelBody style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label htmlFor="sandbox-traffic-search" className="cs-field-label" style={{ flex: "1 1 240px" }}>
            Поиск по методу, URL или ответу
            <input
              id="sandbox-traffic-search"
              name="sandboxTrafficSearch"
              type="search"
              className="cs-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="/api/group, alg=none, M4..."
            />
          </label>
          <label htmlFor="sandbox-traffic-actor" className="cs-field-label" style={{ width: 220 }}>
            Источник события
            <select
              id="sandbox-traffic-actor"
              name="sandboxTrafficActor"
              className="cs-select"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {ACTOR_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="cs-table-wrap">
          <table className="cs-table" aria-label="Трассировка запросов Полигона">
            <thead>
              <tr>
                <th>Время</th>
                <th>Инициатор</th>
                <th>Метод</th>
                <th>Маршрут / Цель</th>
                <th>Статус</th>
                <th>Трасса</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ color: "var(--ink-secondary)" }}>
                    Нет записей по выбранному фильтру.
                  </td>
                </tr>
              ) : (
                rows.map((ev) => {
                  const open = expandedId === ev.id;
                  return (
                    <Fragment key={ev.id}>
                      <tr className={open ? "selected" : ""}>
                        <td className="mono">{ev.time}</td>
                        <td>{ev.actorLabel}</td>
                        <td className="mono">{ev.method}</td>
                        <td className="mono">{ev.target}</td>
                        <td>
                          <StateLine tone={ev.tone}>{ev.status}</StateLine>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-expanded={open}
                            onClick={() => setExpandedId(open ? undefined : ev.id)}
                          >
                            {open ? "Скрыть" : "Инспектор"}
                          </Button>
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={6} style={{ background: "var(--bg-code)" }}>
                            <div className="mono" style={{ fontSize: 12 }}>
                              {ev.detail}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PanelBody>
    </Panel>
  );
}

export const SandboxPage: React.FC = () => {
  const {
    role,
    projects,
    activeProjectId,
    setActiveProjectId,
    sandboxTab,
    setSandboxTab,
    connectProjectTarget,
    triggerManualTargetProbe,
    setSandboxVersion,
    toggleOpenForPractice,
    takeProjectInWork,
    runAgentAudit,
    applyPatchBuild,
    saveTraineeComment,
    saveExpertComment,
    signPassport,
    telemetryLogs,
  } = useAppStore();

  const [selectedFindingId, setSelectedFindingId] = useState<string>();
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetUrlDraft, setTargetUrlDraft] = useState("");
  const [connectorDraft, setConnectorDraft] = useState<ProjectItem["connectorMode"]>("URL / HTTP");
  const [showDemoSchedule, setShowDemoSchedule] = useState(false);
  const [pharmacyQuestion, setPharmacyQuestion] = useState(PHARMACY_QUESTIONS[0].label);
  const [pharmacyAnswer, setPharmacyAnswer] = useState("");
  const [traineeDraft, setTraineeDraft] = useState<string>();
  const [expertDraft, setExpertDraft] = useState<string>();

  if (role === "org_admin" || role === "junior" || role === "curator") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Полигон сборок и Zero-to-Fix доступен только Наставнику L2, Стажеру L1 и Заказчику МСП (собственные сборки).
      </OperationalStrip>
    );
  }

  const visibleProjects =
    role === "partner" ? projects.filter((p) => p.ownerLabel.includes("Омск-Фарма")) : projects;
  const project = visibleProjects.find((p) => p.id === activeProjectId) ?? visibleProjects[0] ?? projects[0];

  if (!project) {
    return <Panel><PanelBody>Нет доступных сборок в Полигоне.</PanelBody></Panel>;
  }

  const versionMeta = project.versions.find((v) => v.ver === project.activeVer) ?? project.versions[0];
  const cleanVerMeta = project.versions.find((v) => v.findingsCount === 0);
  const isCleanBuild = versionMeta.findingsCount === 0;
  const findings = isCleanBuild && project.findingsV13.length > 0 ? project.findingsV13 : project.findingsV12;
  const activeFinding = findings.find((f) => f.id === selectedFindingId) ?? findings[0];
  const projectEvents = telemetryLogs.filter((ev) => ev.scopeType === "project" && ev.scopeId === project.id);
  const canManageTarget = role === "partner" || role === "l2";
  const isValidUrl = Boolean(previewUrl(targetUrlDraft.trim()));

  const reportPayload = {
    projectId: project.id,
    project: project.name,
    version: project.activeVer,
    runCode: versionMeta.runCode,
    sha256: versionMeta.sha256,
    admission: project.dnsStatus,
    openFindings: versionMeta.findingsCount,
    traineeVerified: project.traineeVerified,
    passportIssued: project.passportIssued,
    aiSummary: project.aiSummary,
    traineeComment: project.traineeComment,
    expertComment: project.expertComment,
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {/* TOP ENGINEERING PROJECT & VERSION RIBBON */}
      <div className="cs-ide-ribbon">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 }}>
          <label htmlFor="sandbox-project-select" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            <span>Сборка:</span>
            <select
              id="sandbox-project-select"
              name="sandboxProjectSelect"
              className="cs-select"
              style={{ width: "auto", minWidth: 205, maxWidth: 265, fontWeight: 600 }}
              value={project.id}
              onChange={(e) => {
                setActiveProjectId(e.target.value);
                setSelectedFindingId(undefined);
                setEditingTarget(false);
              }}
            >
              {visibleProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.name}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="sandbox-version-select" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            <span style={{ color: "var(--ink-secondary)" }}>Версия:</span>
            <select
              id="sandbox-version-select"
              name="sandboxVersionSelect"
              className="cs-select mono"
              style={{ width: "auto", fontSize: 12 }}
              value={project.activeVer}
              onChange={(e) => setSandboxVersion(project.id, e.target.value as ProjectItem["activeVer"])}
            >
              {project.versions.map((v) => (
                <option key={v.ver} value={v.ver}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <MonoMeta title={`Полный хеш SHA-256: ${versionMeta.sha256}`}>
            sha256:{versionMeta.sha256.slice(0, 8)}..{versionMeta.sha256.slice(-4)}
          </MonoMeta>

          <StateLine tone={project.dnsStatus.includes("подтвержд") ? "ok" : "warn"} title={project.dnsStatus}>
            {project.dnsStatus.includes("подтвержд") ? "DNS OK" : project.dnsStatus}
          </StateLine>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {role === "partner" && (
            <label htmlFor="sandbox-practice-open" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, cursor: "pointer" }}>
              <input
                id="sandbox-practice-open"
                name="sandboxPracticeOpen"
                type="checkbox"
                checked={project.openForPractice}
                onChange={() => toggleOpenForPractice(project.id)}
              />
              <span>Допуск на Биржу L1</span>
            </label>
          )}
          {role === "l1" && !project.inWorkByTrainee && (
            <Button size="sm" variant="secondary" onClick={() => takeProjectInWork(project.id)}>
              Взять проект в работу
            </Button>
          )}
          <Button size="sm" variant="primary" onClick={() => runAgentAudit(project.id)}>
            <Icons.Play size={14} aria-hidden />
            Запустить прогон M3-M5
          </Button>
        </div>
      </div>

      {/* MODE WORKSPACE TABS */}
      <Tabs
        value={sandboxTab}
        onValueChange={setSandboxTab}
        items={[
          {
            value: "patches",
            label: `Дефекты и Zero-to-Fix (${findings.length})`,
            content: (
              <div style={{ display: "grid", gap: 12 }}>
                <div className="cs-split-master">
                  {/* LEFT: Findings Ledger */}
                  <Panel>
                    <PanelHeader
                      title={`Находки ${versionMeta.runCode}`}
                      right={
                        <StateLine tone={isCleanBuild ? "ok" : "crit"}>
                          {isCleanBuild ? "0 крит." : `${versionMeta.findingsCount} откр.`}
                        </StateLine>
                      }
                    />
                    <div>
                      {findings.map((f) => {
                        const selected = activeFinding?.id === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            className={`cs-queue-item ${selected ? "selected" : ""} ${f.level === "Крит" ? "crit" : ""}`}
                            onClick={() => setSelectedFindingId(f.id)}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                              <span className="mono" style={{ fontSize: 11, color: "var(--ink-secondary)" }}>
                                [{f.moduleTag}] {f.id}
                              </span>
                              <SeverityRule level={f.level} />
                            </div>
                            <div style={{ fontWeight: 600, fontSize: 12.5 }}>{f.vuln}</div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--ink-muted)" }}>
                              <span className="mono">{f.fileLocation}</span>
                              <span>{f.status}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </Panel>

                  {/* RIGHT: GitLab MR Diff & Re-Test Inspector */}
                  {activeFinding ? (
                    <Panel>
                      <PanelHeader
                        title={
                          <span>
                            {activeFinding.id} · {activeFinding.artifact}{" "}
                            <MonoMeta>({activeFinding.fileLocation})</MonoMeta>
                          </span>
                        }
                        right={<SeverityRule level={activeFinding.level} />}
                      />
                      <PanelBody style={{ display: "grid", gap: 14 }}>
                        <div>
                          <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 4 }}>{activeFinding.vuln}</div>
                          <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                            Источник: {activeFinding.source} · {activeFinding.patchNote}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                            Патч Zero-to-Fix (diff по SHA-256 {versionMeta.sha256})
                          </div>
                          <DiffBlock removed={activeFinding.diffDel} added={activeFinding.diffAdd} />
                        </div>

                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                            Воспроизведение PoC и результат ре-теста
                          </div>
                          <CodeBlock>{activeFinding.pocCmd}</CodeBlock>
                        </div>

                        <StatusStrip
                          left={
                            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
                              <StateLine tone={isCleanBuild ? "ok" : "warn"}>
                                {isCleanBuild
                                  ? `Повторная проверка пройдена на ${project.activeVer}`
                                  : `Сборка ${project.activeVer} содержит неподтвержденные уязвимости`}
                              </StateLine>
                              <StateLine tone={project.traineeVerified ? "ok" : "neutral"}>
                                {project.traineeVerified ? "Ручной PoC L1 подтвержден" : "Ожидает ревью L1"}
                              </StateLine>
                            </div>
                          }
                          right={
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              {role === "partner" && cleanVerMeta && !isCleanBuild && (
                                <Button size="sm" variant="primary" onClick={() => applyPatchBuild(project.id)}>
                                  Применить патч -&gt; {cleanVerMeta.ver}
                                </Button>
                              )}
                              {role === "l2" && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={!isCleanBuild || !project.traineeVerified || project.passportIssued}
                                  onClick={() => signPassport(project.id)}
                                >
                                  <Icons.CertificateCheck size={14} aria-hidden />
                                  {project.passportIssued ? "КиберПаспорт КП-031 выдан" : "Подписать КиберПаспорт КП-031"}
                                </Button>
                              )}
                            </div>
                          }
                        />
                      </PanelBody>
                    </Panel>
                  ) : (
                    <Panel><PanelBody>Выберите дефект для просмотра diff.</PanelBody></Panel>
                  )}
                </div>
              </div>
            ),
          },
          {
            value: "app",
            label: `Стенд и перехват (${projectEvents.length})`,
            content: (
              <div style={{ display: "grid", gap: 12 }}>
                <Panel>
                  <PanelHeader
                    title={
                      <span>
                        Целевой стенд · <code className="mono">{project.targetUrl}</code> ({project.connectorMode})
                      </span>
                    }
                    right={
                      canManageTarget && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setTargetUrlDraft(project.targetUrl);
                            setConnectorDraft(project.connectorMode);
                            setEditingTarget(!editingTarget);
                          }}
                        >
                          {editingTarget ? "Закрыть настройки" : "Настроить цель"}
                        </Button>
                      )
                    }
                  />
                  <PanelBody style={{ display: "grid", gap: 12 }}>
                    {editingTarget && (
                      <form
                        style={{
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                          alignItems: "flex-end",
                          paddingBottom: 12,
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!isValidUrl) return;
                          connectProjectTarget(project.id, targetUrlDraft, connectorDraft);
                          setEditingTarget(false);
                        }}
                      >
                        <label htmlFor="sb-target-url" className="cs-field-label" style={{ flex: "1 1 260px" }}>
                          URL стенда / контейнера
                          <input
                            id="sb-target-url"
                            className="cs-input mono"
                            type="url"
                            required
                            value={targetUrlDraft}
                            onChange={(e) => setTargetUrlDraft(e.target.value)}
                          />
                        </label>
                        <label htmlFor="sb-connector-select" className="cs-field-label" style={{ width: 210 }}>
                          Режим подключения
                          <select
                            id="sb-connector-select"
                            className="cs-select"
                            value={connectorDraft}
                            onChange={(e) => setConnectorDraft(e.target.value as ProjectItem["connectorMode"])}
                          >
                            {CONNECTOR_MODES.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </label>
                        <Button type="submit" variant="primary" disabled={!isValidUrl}>
                          Применить
                        </Button>
                      </form>
                    )}

                    {/* Live target emulator triggering real proxy telemetry */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {project.id.startsWith("K-") ? "Интерактивный стенд RAG-бота" : "Интерактивный стенд /api/group/:id"}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                          Каждый тестовый запрос пишется в журнал трафика с проверкой реакции текущей версии ({project.activeVer}).
                        </div>
                      </div>

                      {!project.id.startsWith("K-") ? (
                        <div style={{ display: "flex", gap: 8 }}>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              if (!showDemoSchedule) triggerManualTargetProbe(project.id, "GET", DEMO_SCHEDULE_PATH);
                              setShowDemoSchedule(!showDemoSchedule);
                            }}
                          >
                            {showDemoSchedule ? "Скрыть расписание" : "Выполнить GET /api/group/14 (IDOR-проба)"}
                          </Button>
                        </div>
                      ) : (
                        <form
                          style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const item = PHARMACY_QUESTIONS.find((x) => x.label === pharmacyQuestion);
                            if (!item) return;
                            triggerManualTargetProbe(project.id, "POST", DEMO_PHARMACY_PATH, item.label);
                            setPharmacyAnswer(item.answer);
                          }}
                        >
                          <select
                            aria-label="Тестовый промпт к боту"
                            className="cs-select"
                            style={{ width: "auto" }}
                            value={pharmacyQuestion}
                            onChange={(e) => {
                              setPharmacyQuestion(e.target.value);
                              setPharmacyAnswer("");
                            }}
                          >
                            {PHARMACY_QUESTIONS.map((q) => (
                              <option key={q.label} value={q.label}>
                                {q.label}
                              </option>
                            ))}
                          </select>
                          <Button type="submit" size="sm" variant="secondary">
                            Отправить пробу
                          </Button>
                        </form>
                      )}
                    </div>

                    {showDemoSchedule && !project.id.startsWith("K-") && (
                      <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10 }}>
                        <DataTable
                          rows={[
                            { time: "09:00", subject: "Математика (группа 14)", room: "204" },
                            { time: "10:45", subject: "Криптография (группа 14)", room: "312" },
                          ]}
                          rowKey={(r) => r.time}
                          columns={[
                            { key: "t", header: "Пара", render: (r) => <span className="mono">{r.time}</span> },
                            { key: "s", header: "Занятие", render: (r) => r.subject },
                            { key: "r", header: "Ауд.", render: (r) => r.room },
                          ]}
                        />
                      </div>
                    )}

                    {pharmacyAnswer && (
                      <div className="cs-code">Ответ стенда ({project.activeVer}): {pharmacyAnswer}</div>
                    )}
                  </PanelBody>
                </Panel>

                <ProxyTrafficInspector events={projectEvents} />
              </div>
            ),
          },
          {
            value: "report",
            label: "Досье и КиберПаспорт",
            content: (
              <div style={{ display: "grid", gap: 12 }}>
                <StatusStrip
                  left={
                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
                      <StateLine tone={project.passportIssued ? "ok" : "warn"}>
                        {project.passportIssued
                          ? `КиберПаспорт КП-031 выдан на ${project.activeVer}`
                          : "КиберПаспорт не выдан (требуется чистая сборка и подпись L2)"}
                      </StateLine>
                      <MonoMeta>sha256:{versionMeta.sha256}</MonoMeta>
                    </div>
                  }
                  right={
                    <div style={{ display: "flex", gap: 8 }}>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          downloadArtifact(
                            `${project.id}-${project.activeVer}.json`,
                            JSON.stringify(reportPayload, null, 2),
                            "application/json"
                          )
                        }
                      >
                        <Icons.Download size={14} aria-hidden />
                        JSON
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          downloadArtifact(
                            `${project.id}-${project.activeVer}.md`,
                            `# ${project.name}\n- Версия: ${project.activeVer} (${versionMeta.runCode})\n- SHA-256: ${versionMeta.sha256}\n- Заключение ИИ M3-M5: ${project.aiSummary}\n- Стажер L1: ${project.traineeComment}\n- Наставник L2: ${project.expertComment}\n`,
                            "text/markdown;charset=utf-8"
                          )
                        }
                      >
                        <Icons.DocumentExport size={14} aria-hidden />
                        Markdown
                      </Button>
                    </div>
                  }
                />

                <div className="cs-grid-2">
                  <Panel>
                    <PanelHeader
                      title="1. Прогон конвейера ИИ (M3-M5)"
                      right={<MonoMeta>Находок в {project.activeVer}: {findings.length}</MonoMeta>}
                    />
                    <PanelBody style={{ display: "grid", gap: 10 }}>
                      <p style={{ margin: 0, lineHeight: 1.5 }}>{project.aiSummary}</p>
                      <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                        Стек: {project.stack} · Идентификатор запуска: <code className="mono">{versionMeta.runCode}</code>
                      </div>
                    </PanelBody>
                  </Panel>

                  <Panel>
                    <PanelHeader
                      title="2. Ручная верификация стажера L1"
                      right={
                        <StateLine tone={project.traineeVerified ? "ok" : "warn"}>
                          {project.traineeVerified ? "Проверено L1" : "В процессе"}
                        </StateLine>
                      }
                    />
                    <PanelBody style={{ display: "grid", gap: 10 }}>
                      <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{project.traineeAuthor}</div>
                      {role === "l1" ? (
                        <>
                          <textarea
                            aria-label="Отчет стажера L1"
                            className="cs-textarea"
                            rows={3}
                            value={traineeDraft ?? project.traineeComment}
                            onChange={(e) => setTraineeDraft(e.target.value)}
                          />
                          <div>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => saveTraineeComment(project.id, traineeDraft ?? project.traineeComment)}
                            >
                              Сохранить отчет L1
                            </Button>
                          </div>
                        </>
                      ) : (
                        <p style={{ margin: 0, lineHeight: 1.5 }}>{project.traineeComment}</p>
                      )}
                    </PanelBody>
                  </Panel>
                </div>

                <Panel>
                  <PanelHeader
                    title="3. Вердикт Наставника L2 и выпуск КиберПаспорта"
                    right={<MonoMeta>{project.expertAuthor}</MonoMeta>}
                  />
                  <PanelBody style={{ display: "grid", gap: 10 }}>
                    {role === "l2" ? (
                      <>
                        <textarea
                          aria-label="Заключение эксперта L2"
                          className="cs-textarea"
                          rows={2}
                          value={expertDraft ?? project.expertComment}
                          onChange={(e) => setExpertDraft(e.target.value)}
                        />
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => saveExpertComment(project.id, expertDraft ?? project.expertComment)}
                          >
                            Обновить комментарий L2
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!isCleanBuild || !project.traineeVerified || project.passportIssued}
                            onClick={() => signPassport(project.id)}
                          >
                            <Icons.CertificateCheck size={14} aria-hidden />
                            {project.passportIssued ? "КиберПаспорт КП-031 подписан" : "Подписать КиберПаспорт КП-031"}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p style={{ margin: 0, lineHeight: 1.5 }}>{project.expertComment}</p>
                    )}
                  </PanelBody>
                </Panel>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
