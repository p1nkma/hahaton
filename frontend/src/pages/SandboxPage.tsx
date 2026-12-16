import { Fragment, useState } from "react";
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
          <Button variant="secondary" size="sm" aria-pressed={Boolean(snapshot)}
            onClick={() => setSnapshot(snapshot ? undefined : events)}>
            {snapshot ? "Возобновить" : "Пауза"}
          </Button>
        </div>
      </div>
      <div className="cs-table-wrap">
        <table className="cs-table" aria-label="Журнал событий проекта">
          <thead>
            <tr><th>Время</th><th>Источник</th><th>Метод</th><th>Цель</th><th>Статус</th><th>Детали</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6}>Событий не найдено.</td></tr>}
            {rows.map((event) => {
              const expanded = expandedId === event.id;
              const detailId = `sandbox-log-detail-${event.id}`;
              return (
                <Fragment key={event.id}>
                  <tr>
                    <td><time>{event.time}</time></td>
                    <td>{event.actorLabel}</td>
                    <td><code>{event.method}</code></td>
                    <td><code>{event.target}</code></td>
                    <td><Badge tone={event.tone}>{event.status}</Badge></td>
                    <td><Button variant="ghost" size="sm" aria-expanded={expanded} aria-controls={detailId}
                      onClick={() => setExpandedId(expanded ? undefined : event.id)}>
                      {expanded ? "Скрыть" : "Подробнее"}
                    </Button></td>
                  </tr>
                  <tr id={detailId} hidden={!expanded}>
                    <td colSpan={6} style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>{event.detail}</td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProjectWorkbench({ project }: { project: ProjectItem }) {
  const {
    role, sandboxTab, setSandboxTab, connectProjectTarget, triggerManualTargetProbe, setSandboxVersion,
    applyPatchBuild, toggleOpenForPractice, telemetryLogs, runAgentAudit,
    saveTraineeComment, saveExpertComment, signPassport,
  } = useAppStore();
  const [url, setUrl] = useState(project.targetUrl);
  const [mode, setMode] = useState(project.connectorMode);
  const [findingId, setFindingId] = useState<string>();
  const [editingTarget, setEditingTarget] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [pharmacyQuestion, setPharmacyQuestion] = useState(pharmacyQuestions[0].label);
  const [pharmacyAnswer, setPharmacyAnswer] = useState("");
  const [traineeDraft, setTraineeDraft] = useState<string>();
  const [expertDraft, setExpertDraft] = useState<string>();

  const canManage = role === "partner" || role === "l2";
  const version = project.versions.find((item) => item.ver === project.activeVer);
  const isPatched = project.activeVer === "v1.3";
  const hasPatch = project.versions.some((item) => item.ver === "v1.3");
  const findings = isPatched ? project.findingsV13 : project.findingsV12;
  const finding = findings.find((item) => item.id === findingId) ?? findings[0];
  const observedResult = finding?.pocCmd.split(" -> ").slice(1).join(" -> ");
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
  const report = {
    projectId: project.id,
    project: project.name,
    version: project.activeVer,
    run: version?.runCode ?? null,
    sha256: version?.sha256 ?? null,
    admission: project.dnsStatus,
    openFindings: version?.findingsCount ?? null,
    passportIssued: project.passportIssued,
    passport: project.passportIssued ? "Заключение подписано" : "Ожидает подписи",
    aiSummary: project.aiSummary,
    findingRecords: findings.length,
    traineeAuthor: project.traineeAuthor,
    traineeComment: project.traineeComment,
    expertAuthor: project.expertAuthor,
    expertComment: project.expertComment,
  };

  return (
    <section style={stack}>
      <PageHeader title={project.name} meta={
        <>
          <Badge tone="mono">SHA-256 {report.sha256 ?? "н/д"}</Badge>
          <Badge tone={project.dnsStatus.includes("подтвержде") ? "ok" : "warn"}>{project.dnsStatus}</Badge>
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
          {role === "partner" && <label style={actions} htmlFor="sandbox-practice-open">
            <input id="sandbox-practice-open" name="sandboxPracticeOpen" type="checkbox"
              checked={project.openForPractice} onChange={() => toggleOpenForPractice(project.id)} />
            Привлечь стажеров и эксперта к проверке
          </label>}
        </>
      } />

      <Tabs value={sandboxTab} onValueChange={setSandboxTab} items={[
        {
          value: "app", label: "Стенд / Приложение", content: (
            <div style={stack}>
              <div className="cs-browser-bar" style={{ minWidth: 0, border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)" }}>
                <div title={project.targetUrl} style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  Адрес: <code>{project.targetUrl}</code>
                </div>
                <Button variant="ghost" size="sm" aria-expanded={editingTarget}
                  onClick={() => {
                    setUrl(project.targetUrl);
                    setMode(project.connectorMode);
                    setEditingTarget(!editingTarget);
                  }}>Изменить</Button>
                <Button variant="primary" size="sm" style={{ whiteSpace: "nowrap" }}
                  disabled={!project.connected} onClick={() => runAgentAudit(project.id)}>Запустить аудит</Button>
              </div>
              {editingTarget && (
                <form className="cs-strip" style={{ alignItems: "end" }} onSubmit={(event) => {
                  event.preventDefault();
                  if (!canConnect) return;
                  connectProjectTarget(project.id, url.trim(), mode);
                  setEditingTarget(false);
                }}>
                  <label htmlFor="sandbox-target-url" style={{ flex: "1 1 200px" }}>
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
                  <Button type="submit" disabled={!canConnect}>Сохранить адрес</Button>
                  <Button variant="ghost" onClick={() => setEditingTarget(false)}>Отмена</Button>
                </form>
              )}
              <div className="cs-browser-frame">
                <div style={{ ...stack, padding: 16 }}>
                  <div style={{ ...actions, justifyContent: "space-between" }}>
                    <strong>{project.id === "K-014" ? "Чат-бот аптеки" : "Портал расписания"}</strong>
                    <Badge>Локальный стенд (демо)</Badge>
                  </div>
                  {project.id !== "K-014" ? <>
                    <Button variant="secondary" size="sm" style={{ justifySelf: "start" }}
                      aria-expanded={showSchedule} aria-controls="sandbox-demo-schedule" onClick={() => {
                        if (!showSchedule) triggerManualTargetProbe(project.id, "GET", demoSchedulePath);
                        setShowSchedule(!showSchedule);
                      }}>
                      {showSchedule ? "Скрыть расписание" : "Показать расписание группы 10"}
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
                  </> : <>
                    <form style={{ ...actions, alignItems: "end" }} onSubmit={(event) => {
                      event.preventDefault();
                      const question = pharmacyQuestions.find((item) => item.label === pharmacyQuestion);
                      if (!question) return;
                      triggerManualTargetProbe(project.id, "POST", demoPharmacyPath);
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
                  </>}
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
                  <section>
                    <strong>Результат PoC</strong>
                    <div>{observedResult || (isPatched ? "Результат повторной проверки отражен в статусе дефекта." : finding.status)}</div>
                  </section>
                </CardBody>
              </Card>}
              {role === "partner" && <div style={actions}>
                <Button variant="primary" disabled={!hasPatch || isPatched}
                  onClick={() => applyPatchBuild(project.id)}>Применить патч -&gt; v1.3</Button>
              </div>}
            </div>
          ),
        },
        {
          value: "report", label: "Отчет по проекту", content: (
            <div style={stack}>
              <div style={actions}>
                <Button onClick={() => downloadReport(`${project.id}-${report.version}.json`, JSON.stringify(report, null, 2), "application/json")}>
                  Скачать JSON
                </Button>
                <Button onClick={() => downloadReport(
                  `${project.id}-${report.version}.md`,
                  [
                    `# ${report.project}`,
                    `- Версия: ${report.version}\n- Прогон: ${report.run ?? "н/д"}\n- SHA-256: ${report.sha256 ?? "н/д"}\n- Допуск: ${report.admission}`,
                    "## 1. Заключение ИИ-агента",
                    report.aiSummary,
                    `- Открытых дефектов: ${report.openFindings ?? "н/д"}\n- Записей в реестре: ${report.findingRecords}`,
                    "## 2. Комментарий стажера-практиканта",
                    report.traineeAuthor,
                    report.traineeComment,
                    "## 3. Вердикт эксперта-наставника",
                    report.expertAuthor,
                    report.expertComment,
                    report.passport,
                  ].join("\n\n") + "\n",
                  "text/markdown;charset=utf-8",
                )}>Скачать Markdown</Button>
              </div>
              <section className="cs-verdict-card" aria-labelledby="sandbox-ai-verdict">
                <strong id="sandbox-ai-verdict">1. Заключение ИИ-агента</strong>
                <div>{report.aiSummary}</div>
                <div style={actions}>
                  <Badge>Открытых дефектов: {report.openFindings ?? "н/д"}</Badge>
                  <Badge>Записей в реестре: {report.findingRecords}</Badge>
                </div>
              </section>
              <section className="cs-verdict-card" aria-labelledby="sandbox-trainee-verdict">
                <strong id="sandbox-trainee-verdict">2. Комментарий стажера-практиканта</strong>
                <div>{report.traineeAuthor}</div>
                {role === "l1" ? (
                  <>
                    <textarea id="sandbox-trainee-comment" name="sandboxTraineeComment" className="cs-input" rows={3}
                      aria-labelledby="sandbox-trainee-verdict" value={traineeDraft ?? report.traineeComment}
                      onChange={(event) => setTraineeDraft(event.target.value)} />
                    <div style={actions}>
                      <Button onClick={() => saveTraineeComment(project.id, traineeDraft ?? report.traineeComment)}>
                        Сохранить комментарий в отчёт
                      </Button>
                    </div>
                  </>
                ) : <div style={{ whiteSpace: "pre-wrap" }}>{report.traineeComment}</div>}
              </section>
              <section className="cs-verdict-card" aria-labelledby="sandbox-expert-verdict">
                <strong id="sandbox-expert-verdict">3. Вердикт эксперта-наставника</strong>
                <div>{report.expertAuthor}</div>
                <div><Badge tone={report.passportIssued ? "ok" : "warn"}>{report.passport}</Badge></div>
                {role === "l2" ? (
                  <>
                    <textarea id="sandbox-expert-comment" name="sandboxExpertComment" className="cs-input" rows={3}
                      aria-labelledby="sandbox-expert-verdict" value={expertDraft ?? report.expertComment}
                      onChange={(event) => setExpertDraft(event.target.value)} />
                    <div style={actions}>
                      <Button onClick={() => saveExpertComment(project.id, expertDraft ?? report.expertComment)}>
                        Сохранить вердикт эксперта
                      </Button>
                      <Button variant="primary" disabled={report.passportIssued} onClick={() => signPassport(project.id)}>
                        Подписать заключение
                      </Button>
                    </div>
                  </>
                ) : <div style={{ whiteSpace: "pre-wrap" }}>{report.expertComment}</div>}
              </section>
            </div>
          ),
        },
      ]} />
    </section>
  );
}

export function SandboxPage() {
  const { role, projects, activeProjectId, setActiveProjectId, takeProjectInWork } = useAppStore();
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
          <div style={{ ...stack, gap: 6 }}>
            {projects.map((item) => {
              const selected = item.id === project?.id;
              return (
                <div key={item.id} style={{
                  ...stack, gap: 4, padding: 4, borderRadius: "var(--radius-md)",
                  background: selected ? "var(--bg-active-nav)" : undefined,
                }}>
                  <Button variant="ghost" aria-pressed={selected} onClick={() => setActiveProjectId(item.id)}
                    style={{ width: "100%", whiteSpace: "normal", textAlign: "left", justifyContent: "start" }}>
                    {item.name}
                  </Button>
                  {role === "l1" && <div style={{ ...actions, paddingInline: 8 }}>
                    {item.inWorkByTrainee ? <Badge tone="ok">В работе</Badge> : (
                      <Button size="sm" onClick={() => takeProjectInWork(item.id)}>Взять в работу</Button>
                    )}
                  </div>}
                </div>
              );
            })}
          </div>
        </div>
      </aside>
      {project ? <ProjectWorkbench key={project.id} project={project} /> : <p>Проектов нет.</p>}
    </div>
  );
}
