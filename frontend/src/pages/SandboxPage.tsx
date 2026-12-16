import { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, DataTable, DiffBlock, PageHeader, Tabs } from "../design-system";
import { useAppStore } from "../store/appStore";
import type { ProjectItem, TelemetryEvent } from "../store/appStore";

const connectorModes: ProjectItem["connectorMode"][] = ["URL / HTTP", "Docker / Контейнер", "Внешний CLI-агент"];
const actorFilters = [
  { value: "all", label: "Все" },
  { value: "ai_agent", label: "ИИ-агент" },
  { value: "human_pentest", label: "Ручной пентест" },
  { value: "target_app", label: "Трафик приложения" },
];

const demoSchedulePath = "/demo/schedule/group-10";
const demoPharmacyPath = "/demo/pharmacy/info";
const pharmacyQuestions = [
  { label: "Часы работы", answer: "Демо-аптека открыта с 09:00 до 20:00." },
  { label: "Как забрать заказ?", answer: "Назовите номер заказа на кассе в часы работы." },
];

const stack = { display: "grid", gap: 12, minWidth: 0 };
const actions = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } as const;

function previewUrl(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function downloadReport(filename: string, contents: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ProjectLogs({ events }: { events: TelemetryEvent[] }) {
  const [filter, setFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [snapshot, setSnapshot] = useState<TelemetryEvent[]>();
  const visibleEvents = snapshot ?? events;
  const search = query.trim().toLowerCase();
  const rows = visibleEvents.filter((event) =>
    (filter === "all" || event.actor === filter) &&
    [event.time, event.actorLabel, event.method, event.target, event.status, event.detail]
      .some((value) => value.toLowerCase().includes(search)),
  );

  return (
    <div style={stack}>
      <div style={actions}>
        <label htmlFor="sandbox-log-search" style={{ flex: "1 1 180px" }}>
          Поиск по журналу
          <input id="sandbox-log-search" name="sandboxLogSearch" className="cs-input" type="search"
            value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label htmlFor="sandbox-log-actor">
          Источник
          <select id="sandbox-log-actor" name="sandboxLogActor" className="cs-input" value={filter}
            onChange={(event) => setFilter(event.target.value)}>
            {actorFilters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <div style={{ ...actions, alignSelf: "end" }}>
          <Badge tone={snapshot ? "warn" : "ok"}>{snapshot ? "Пауза" : "В эфире"}</Badge>
          <span>События: {rows.length} / {visibleEvents.length}</span>
          <Button variant="secondary" size="sm" onClick={() => setSnapshot(snapshot ? undefined : events)}>
            {snapshot ? "Возобновить" : "Пауза"}
          </Button>
        </div>
      </div>
      <div className="cs-log-list" aria-label="Журнал событий проекта">
        <div className="cs-log-row" style={{ background: "var(--bg-strip)", cursor: "default", fontWeight: 600 }}>
          <span>Время</span>
          <span className="cs-log-hide-sm">Источник</span>
          <span className="cs-log-hide-sm">Метод</span>
          <span>Цель</span>
          <span>Статус</span>
        </div>
        {rows.length === 0 && <p style={{ padding: "0 12px" }}>Событий не найдено.</p>}
        {rows.map((event) => {
          const expanded = expandedId === event.id;
          return (
            <div key={event.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <button type="button" className="cs-log-row" aria-expanded={expanded}
                style={{ width: "100%", textAlign: "left", backgroundColor: "transparent", color: "inherit", border: 0 }}
                onClick={() => setExpandedId(expanded ? undefined : event.id)}>
                <time>{event.time}</time>
                <span className="cs-log-hide-sm">{event.actorLabel}</span>
                <code className="cs-log-hide-sm">{event.method}</code>
                <code style={{ overflowWrap: "anywhere" }}>{event.target}</code>
                <Badge tone={event.tone}>{event.status}</Badge>
              </button>
              {expanded && <div style={{ padding: "8px 12px", background: "var(--bg-strip)", overflowWrap: "anywhere" }}>
                <strong>{event.actorLabel} · {event.method}</strong>
                <div>{event.detail}</div>
              </div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProjectWorkbench({ project }: { project: ProjectItem }) {
  const {
    role, sandboxTab, setSandboxTab, connectProjectTarget, triggerManualTargetProbe, setSandboxVersion,
    applyPatchBuild, pocSubmitted, submitManualPoc, exchangeOpen, setExchangeOpen, passportSigned, signPassport,
    telemetryLogs, runAgentAudit, notify, simulateExpiredShift,
  } = useAppStore();
  const [url, setUrl] = useState(project.targetUrl);
  const [mode, setMode] = useState(project.connectorMode);
  const [findingId, setFindingId] = useState<string>();
  const [editingTarget, setEditingTarget] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [pharmacyQuestion, setPharmacyQuestion] = useState(pharmacyQuestions[0].label);
  const [pharmacyAnswer, setPharmacyAnswer] = useState("");

  const canManage = role === "partner" || role === "l2";
  const version = project.versions.find((item) => item.ver === project.activeVer);
  const isPatched = project.activeVer === "v1.3";
  const hasPatch = project.versions.some((item) => item.ver === "v1.3");
  const signed = isPatched && Boolean(passportSigned[project.id]);
  const findings = isPatched ? project.findingsV13 : project.findingsV12;
  const finding = findings.find((item) => item.id === findingId) ?? findings[0];
  const hasStoredPoc = project.id === "P-028" && finding?.id === "F-04";
  const [, observedResult] = finding?.pocCmd.split(" -> ") ?? [];
  const canConnect = Boolean(previewUrl(url.trim()));
  const events = telemetryLogs
    .filter((event) => event.scopeType === "project" && event.scopeId === project.id)
    .map((event): TelemetryEvent => {
      if (event.actor !== "human_pentest" || (event.target !== demoSchedulePath && event.target !== demoPharmacyPath)) {
        return event;
      }
      // The store uses generic probe outcomes even for these local demo routes.
      return { ...event, actorLabel: "Демо-стенд", status: "ДЕМО", tone: "neutral",
        detail: "Взаимодействие с локальной симуляцией." };
    });
  function logDemoInteraction(method: string, path: string) {
    triggerManualTargetProbe(project.id, method, path);
    if (!simulateExpiredShift || (role !== "l1" && role !== "l2")) {
      notify("Взаимодействие с демо-стендом записано в журнал.");
    }
  }

  const report = {
    projectId: project.id,
    project: project.name,
    version: project.activeVer,
    run: version?.runCode ?? null,
    sha256: version?.sha256 ?? null,
    admission: project.dnsStatus,
    openFindings: version?.findingsCount ?? null,
    passport: signed ? "КП-031 подписан" : "Ожидает подписи",
  };

  return (
    <section style={stack}>
      <PageHeader title={project.name} meta={
        <>
          <Badge tone="mono">SHA-256 {report.sha256 ?? "н/д"}</Badge>
          <Badge tone={project.dnsStatus.endsWith("OK") ? "ok" : "warn"}>{project.dnsStatus}</Badge>
          <Badge>{project.stack}</Badge>
          {signed && <Badge tone="ok">{report.passport}</Badge>}
        </>
      } actions={
        <>
          <label htmlFor="sandbox-active-version">
            Версия
            <select id="sandbox-active-version" name="sandboxActiveVersion" className="cs-input"
              value={project.activeVer} disabled={!canManage}
              onChange={(event) => {
                const next = project.versions.find((item) => item.ver === event.target.value);
                if (next) setSandboxVersion(project.id, next.ver);
              }}>
              {project.versions.map((item) => <option key={item.ver} value={item.ver}>{item.label}</option>)}
            </select>
          </label>
          {canManage && <label style={actions} htmlFor="sandbox-exchange-open">
            <input id="sandbox-exchange-open" name="sandboxExchangeOpen" type="checkbox"
              checked={Boolean(exchangeOpen[project.id])}
              onChange={(event) => setExchangeOpen(project.id, event.target.checked)} />
            Открыть на биржу
          </label>}
        </>
      } />

      <Tabs value={sandboxTab} onValueChange={setSandboxTab} items={[
        {
          value: "app", label: "Стенд / Приложение", content: (
            <div style={stack}>
              <div className="cs-browser-frame">
                <div className="cs-browser-bar" style={{ flexWrap: "wrap" }}>
                  {project.connected && !editingTarget
                    ? <>
                        <div style={{ flex: "1 1 220px", overflowWrap: "anywhere" }}>
                          Адрес: <code>{project.targetUrl}</code>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => {
                          setUrl(project.targetUrl);
                          setMode(project.connectorMode);
                          setEditingTarget(true);
                        }}>Изменить</Button>
                      </>
                    : <form style={{ ...actions, flex: "1 1 100%", alignItems: "end" }} onSubmit={(event) => {
                        event.preventDefault();
                        if (!canConnect) return;
                        connectProjectTarget(project.id, url.trim(), mode);
                        setEditingTarget(false);
                      }}>
                        <label htmlFor="sandbox-target-url" style={{ flex: "1 1 240px" }}>
                          URL цели
                          <input id="sandbox-target-url" name="sandboxTargetUrl" className="cs-input" type="url" required
                            value={url} onChange={(event) => setUrl(event.target.value)} />
                        </label>
                        <label htmlFor="sandbox-connector-mode">
                          Коннектор
                          <select id="sandbox-connector-mode" name="sandboxConnectorMode" className="cs-input" value={mode}
                            onChange={(event) => {
                              const next = connectorModes.find((item) => item === event.target.value);
                              if (next) setMode(next);
                            }}>
                            {connectorModes.map((item) => <option key={item}>{item}</option>)}
                          </select>
                        </label>
                        <Button variant="secondary" type="submit" disabled={!canConnect}>Подключить</Button>
                        {project.connected && <Button variant="ghost" onClick={() => setEditingTarget(false)}>Отмена</Button>}
                      </form>}
                  <Button variant="primary" disabled={!project.connected}
                    onClick={() => runAgentAudit(project.id)}>Запустить аудит</Button>
                </div>
                <div style={{ ...stack, padding: 16 }}>
                  <div style={{ ...actions, justifyContent: "space-between" }}>
                    <strong>{project.name}</strong>
                    <Badge>Демо-стенд (локальная симуляция)</Badge>
                  </div>
                  {project.id === "P-028" ? <>
                    <Button variant="secondary" size="sm" style={{ justifySelf: "start" }}
                      aria-expanded={showSchedule} aria-controls="sandbox-demo-schedule" onClick={() => {
                        if (!showSchedule) logDemoInteraction("GET", demoSchedulePath);
                        setShowSchedule(!showSchedule);
                      }}>
                      Группа 10
                    </Button>
                    <div id="sandbox-demo-schedule" hidden={!showSchedule}>
                      <DataTable rows={[
                        { time: "09:00", subject: "Математика", room: "204" },
                        { time: "10:45", subject: "Информатика", room: "312" },
                      ]} rowKey={(row) => row.time} columns={[
                        { key: "time", header: "Время", render: (row) => row.time },
                        { key: "subject", header: "Предмет", render: (row) => row.subject },
                        { key: "room", header: "Кабинет", render: (row) => row.room },
                      ]} />
                    </div>
                  </> : project.id === "K-014" ? <>
                    <form style={{ ...actions, alignItems: "end" }} onSubmit={(event) => {
                      event.preventDefault();
                      const question = pharmacyQuestions.find((item) => item.label === pharmacyQuestion);
                      if (!question) return;
                      logDemoInteraction("POST", demoPharmacyPath);
                      setPharmacyAnswer(question.answer);
                    }}>
                      <label htmlFor="sandbox-demo-pharmacy-query" style={{ flex: "1 1 180px" }}>
                        Вопрос чат-боту
                        <select id="sandbox-demo-pharmacy-query" name="sandboxDemoPharmacyQuery" className="cs-input"
                          value={pharmacyQuestion} onChange={(event) => {
                            setPharmacyQuestion(event.target.value);
                            setPharmacyAnswer("");
                          }}>
                          {pharmacyQuestions.map(({ label }) => <option key={label}>{label}</option>)}
                        </select>
                      </label>
                      <Button variant="secondary" type="submit">Спросить</Button>
                    </form>
                    <div role="status" hidden={!pharmacyAnswer}>{pharmacyAnswer}</div>
                  </> : <div>Для проекта нет локальной демо-консоли.</div>}
                </div>
              </div>
            </div>
          ),
        },
        { value: "logs", label: "Логи и трафик", content: <ProjectLogs events={events} /> },
        {
          value: "patches", label: "Патчи и дефекты", content: (
            <div style={stack}>
              <Card>
                <CardHeader title="Реестр дефектов" />
                <DataTable rows={findings} rowKey={(row) => row.id} selectedKey={finding?.id}
                  onSelect={(row) => setFindingId(row.id)} columns={[
                    { key: "finding", header: "Дефект", render: (row) => (
                      <Button variant="ghost" size="sm" aria-pressed={row.id === finding?.id}
                        onClick={() => setFindingId(row.id)}>{row.id} · {row.vuln}</Button>
                    ) },
                    { key: "source", header: "Источник", render: (row) => row.source },
                    { key: "level", header: "Уровень", render: (row) => <Badge tone={row.level === "Крит" ? "crit" : "warn"}>{row.level}</Badge> },
                    { key: "status", header: "Статус", render: (row) => row.status },
                  ]} />
                {findings.length === 0 && <CardBody>Дефектов в этой версии нет.</CardBody>}
              </Card>
              {finding && <Card>
                <CardHeader title={`${finding.id} · ${finding.artifact}`} />
                <CardBody style={stack}>
                  <DiffBlock removed={finding.diffDel.replace(/^- /, "")} added={finding.diffAdd.replace(/^\+ /, "")} />
                  <div>{finding.patchNote}</div>
                  {observedResult &&
                    <div><strong>Результат PoC</strong> <code>{observedResult}</code></div>}
                  {hasStoredPoc && pocSubmitted[project.id] && <div><Badge tone="ok">PoC зарегистрирован</Badge></div>}
                </CardBody>
              </Card>}
              <div style={actions}>
                {role === "partner" && hasPatch && <Button variant="primary" disabled={isPatched}
                  onClick={() => applyPatchBuild(project.id)}>Применить патч v1.3</Button>}
                {role === "l1" && <Button variant="secondary" disabled={!hasStoredPoc}
                  onClick={() => submitManualPoc(project.id)}>Добавить PoC</Button>}
                {role === "l2" && hasPatch && <Button variant="primary" disabled={!isPatched || signed}
                  onClick={() => signPassport(project.id)}>Подписать паспорт КП-031</Button>}
              </div>
            </div>
          ),
        },
        {
          value: "report", label: "Отчет и паспорт", content: (
            <Card>
              <CardHeader title="Сводка прогона" />
              <CardBody style={stack}>
                <div>{report.version} · {report.run ?? "н/д"} · Открытых дефектов: {report.openFindings ?? "н/д"}</div>
                <div><Badge tone="mono">SHA-256 {report.sha256 ?? "н/д"}</Badge></div>
                <div>{report.admission} · {report.passport}</div>
                <div style={actions}>
                  <Button onClick={() => downloadReport(`${project.id}-${report.version}.json`, JSON.stringify(report, null, 2), "application/json")}>
                    Скачать JSON
                  </Button>
                  <Button onClick={() => downloadReport(
                    `${project.id}-${report.version}.md`,
                    `# ${report.project}\n\n- Версия: ${report.version}\n- Прогон: ${report.run ?? "н/д"}\n- SHA-256: ${report.sha256 ?? "н/д"}\n- Допуск: ${report.admission}\n- Открытых дефектов: ${report.openFindings ?? "н/д"}\n- Паспорт: ${report.passport}\n`,
                    "text/markdown;charset=utf-8",
                  )}>Скачать Markdown</Button>
                </div>
              </CardBody>
            </Card>
          ),
        },
      ]} />
    </section>
  );
}

export function SandboxPage() {
  const { projects, activeProjectId, setActiveProjectId } = useAppStore();
  const [projectsOpen, setProjectsOpen] = useState(true);
  const project = projects.find((item) => item.id === activeProjectId) ?? projects[0];

  return (
    <div className="cs-split-master" style={projectsOpen ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
      <aside style={stack}>
        <div style={{ ...actions, justifyContent: "space-between" }}>
          <strong>Проекты · {projects.length}</strong>
          <Button variant="ghost" size="sm" aria-expanded={projectsOpen} aria-controls="sandbox-projects"
            aria-label={projectsOpen ? "Скрыть список проектов" : "Показать список проектов"}
            onClick={() => setProjectsOpen(!projectsOpen)}>
            <span aria-hidden="true">{projectsOpen ? "▴" : "▾"}</span>
          </Button>
        </div>
        <div id="sandbox-projects" hidden={!projectsOpen}>
          {projects.map((item) => (
            <Button key={item.id} variant="ghost"
              aria-pressed={item.id === project?.id} onClick={() => setActiveProjectId(item.id)}
              style={{
                width: "100%", textAlign: "left", justifyContent: "start", marginBottom: 4,
                ...(item.id === project?.id ? { background: "var(--bg-active-nav)", color: "var(--active-nav-ink)" } : {}),
              }}>{item.name}</Button>
          ))}
        </div>
      </aside>
      {project ? <ProjectWorkbench key={project.id} project={project} /> : <p>Проектов нет.</p>}
    </div>
  );
}
