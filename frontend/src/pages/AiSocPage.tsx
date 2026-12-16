import { useState } from "react";
import {
  Badge, Button, Card, CardBody, CardHeader, DataTable, OperationalStrip, PageHeader, StatusStrip, Tabs,
} from "../design-system";
import type { Column } from "../design-system";
import { useAppStore } from "../store/appStore";
import type { SocIncident, TelemetryEvent } from "../store/appStore";

const SCHOOL = "Школа N15 г. Омск";
const stack = { display: "grid", gap: 12, minWidth: 0 };
const inline = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 } as const;

function IncidentTimeline({ entries }: { entries: string[] }) {
  return (
    <Card>
      <CardHeader title="Ход инцидента" />
      <CardBody>
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
          {entries.map((entry, index) => {
            const [time, ...description] = entry.split(" · ");
            return (
              <li key={index} style={{ display: "grid", gridTemplateColumns: "52px minmax(0, 1fr)", gap: 8 }}>
                <time style={{ color: "var(--ink-secondary)" }}>{time}</time>
                <span>{description.join(" · ")}</span>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}

function SchoolIncident({ incident }: { incident: SocIncident }) {
  const { submitOrgReply } = useAppStore();
  const [note, setNote] = useState("");

  return (
    <div style={stack}>
      <PageHeader title={SCHOOL} />
      <Card>
        <CardHeader
          title={incident.title}
          right={incident.closed ? <Badge tone="ok">Закрыт</Badge> : <Badge>В работе</Badge>}
        />
        <CardBody style={stack}>
          {incident.closed ? <div>Инцидент закрыт командой SOC.</div> : (
            <>
              <section>
                <h2 style={{ margin: "0 0 8px", fontSize: 15 }}>Что нужно сделать сейчас</h2>
                <ol style={{ display: "grid", gap: 6, margin: 0, paddingInlineStart: 20 }}>
                  {incident.planSteps.map((step) => <li key={step}>{step.replace(/^\d+[.)]\s*/, "")}</li>)}
                </ol>
              </section>
              <form style={stack} onSubmit={(event) => {
                event.preventDefault();
                submitOrgReply(incident.id, note.trim());
                setNote("");
              }}>
                <label htmlFor="soc-school-note" style={{ display: "grid", gap: 4 }}>
                  Комментарий для SOC (необязательно)
                  <input id="soc-school-note" name="socSchoolNote" className="cs-input"
                    value={note} onChange={(event) => setNote(event.target.value)} />
                </label>
                <div><Button type="submit" variant="primary">Исправлено - отправить в SOC</Button></div>
              </form>
            </>
          )}
        </CardBody>
      </Card>
      <IncidentTimeline entries={incident.timeline} />
    </div>
  );
}

const eventColumns: Column<TelemetryEvent>[] = [
  { key: "time", header: "Время", render: (row) => <time>{row.time}</time> },
  { key: "source", header: "Источник", render: (row) => row.actorLabel },
  { key: "event", header: "Событие", render: (row) => <code>{row.method} {row.target}</code> },
  { key: "status", header: "Статус", render: (row) => <Badge tone={row.tone}>{row.status}</Badge> },
];

function EventStream({ events, incidents }: { events: TelemetryEvent[]; incidents: SocIncident[] }) {
  const [query, setQuery] = useState("");
  const orgNames = new Map(incidents.map((incident) => [incident.id, incident.orgName]));
  const search = query.trim().toLocaleLowerCase("ru");
  const rows = events.filter((row) =>
    [row.time, orgNames.get(row.scopeId), row.actorLabel, row.method, row.target, row.status, row.detail]
      .some((value) => value?.toLocaleLowerCase("ru").includes(search)),
  );

  return (
    <Card>
      <CardHeader title="Поток событий SOC" />
      <CardBody>
        <label htmlFor="soc-event-search" style={{ display: "grid", gap: 4 }}>
          Поиск по событиям
          <input type="search" id="soc-event-search" name="socEventSearch" className="cs-input"
            value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </CardBody>
      {rows.length ? <DataTable rows={rows} rowKey={(row) => row.id} columns={[
        eventColumns[0],
        { key: "org", header: "Организация", render: (row) => orgNames.get(row.scopeId) },
        ...eventColumns.slice(1),
        { key: "detail", header: "Подробности", render: (row) => row.detail },
      ]} /> : <CardBody>Событий не найдено.</CardBody>}
    </Card>
  );
}

function NckciReceipt({ incident }: { incident: SocIncident }) {
  const { role, sendNckci } = useAppStore();
  const [receipt, setReceipt] = useState("");

  return (
    <Card>
      <CardHeader title="Уведомление НКЦКИ по 187-ФЗ" />
      <CardBody style={stack}>
        {incident.nckciReceipt && <div>Зарегистрированная квитанция: <strong>{incident.nckciReceipt}</strong></div>}
        {role === "l2" ? (
          <form style={stack} onSubmit={(event) => {
            event.preventDefault();
            const reference = receipt.trim();
            if (reference) sendNckci(incident.id, reference);
          }}>
            <label htmlFor="soc-nckci-reference" style={{ display: "grid", gap: 4 }}>
              Номер квитанции
              <input id="soc-nckci-reference" name="socNckciReference" className="cs-input" required
                value={receipt} onChange={(event) => setReceipt(event.target.value)} />
            </label>
            <div><Button type="submit" variant="primary" disabled={!receipt.trim() || receipt.trim() === incident.nckciReceipt}>
              Зарегистрировать квитанцию
            </Button></div>
          </form>
        ) : <div>Квитанцию регистрирует эксперт смены.</div>}
      </CardBody>
    </Card>
  );
}

function IncidentWorkbench({ incident, events }: { incident: SocIncident; events: TelemetryEvent[] }) {
  const { role, incidents, closeIncident } = useAppStore();
  const [tab, setTab] = useState("triage");
  const incidentEvents = events.filter((event) => event.scopeId === incident.id);
  const verification = incidentEvents.find((event) => event.actorLabel === "Авто-сверка" && event.tone === "ok");

  return (
    <section style={stack}>
      <PageHeader title={incident.title} meta={<Badge>{incident.orgName}</Badge>} />
      <Tabs value={tab} onValueChange={setTab} items={[
        {
          value: "triage", label: "Разбор", content: (
            <div style={stack}>
              <Card>
                <CardHeader title="Гипотеза ИИ" right={<Badge>{incident.confidence}</Badge>} />
                <CardBody>{incident.hypothesis}</CardBody>
              </Card>
              <IncidentTimeline entries={incident.timeline} />
              <Card>
                <CardHeader title="Последние события" />
                {incidentEvents.length ? <DataTable rows={incidentEvents.slice(0, 4)}
                  rowKey={(row) => row.id} columns={eventColumns} /> : <CardBody>Событий пока нет.</CardBody>}
              </Card>
              <footer>
                <StatusStrip
                  left={<Badge tone={incident.closed || verification ? "ok" : "neutral"}>
                    {incident.closed ? "Инцидент закрыт" : verification ? "Автопроверка пройдена" : "Автопроверка ожидается"}
                  </Badge>}
                  right={role === "l2" && !incident.closed && (
                    <Button variant="primary" size="sm" onClick={() => closeIncident(incident.id)}>Закрыть инцидент</Button>
                  )}
                />
              </footer>
            </div>
          ),
        },
        { value: "logs", label: "Журнал событий", content: <EventStream events={events} incidents={incidents} /> },
        { value: "nckci", label: "НКЦКИ", content: <NckciReceipt incident={incident} /> },
      ]} />
    </section>
  );
}

export function AiSocPage() {
  const { role, incidents, activeIncidentId, setActiveIncidentId, autoCloseStopped, setRoute, telemetryLogs } = useAppStore();
  const [showClosed, setShowClosed] = useState(false);

  if (role === "org_admin") {
    const incident = incidents.find((item) => item.orgName === SCHOOL && !item.closed)
      ?? incidents.find((item) => item.orgName === SCHOOL);
    return incident ? <SchoolIncident key={incident.id} incident={incident} /> : (
      <div style={stack}><PageHeader title={SCHOOL} /><Card><CardBody>Инцидентов нет.</CardBody></Card></div>
    );
  }
  if (role !== "l1" && role !== "l2") return null;

  const closedCount = incidents.filter((incident) => incident.closed).length;
  const queue = incidents.filter((incident) => incident.closed === showClosed);
  const selected = queue.find((incident) => incident.id === activeIncidentId) ?? queue[0];
  const events = telemetryLogs.filter((event) => event.scopeType === "incident")
    .sort((a, b) => b.time.localeCompare(a.time));

  return (
    <div style={stack}>
      {autoCloseStopped && role === "l2" && (
        <OperationalStrip tag="АУДИТ ИИ" tone="warn"
          action={<Button size="sm" variant="ghost" onClick={() => setRoute("reports")}>Открыть отчёты</Button>}>
          Автозакрытие приостановлено до разбора пропуска ИИ.
        </OperationalStrip>
      )}
      <div className="cs-soc-split">
        <nav aria-label="Очередь инцидентов" style={{ ...stack, gap: 8 }}>
          <strong>Очередь инцидентов</strong>
          <div style={inline} aria-label="Фильтр по статусу" role="group">
            <Button size="sm" variant={showClosed ? "secondary" : "primary"}
              aria-pressed={!showClosed} onClick={() => setShowClosed(false)}>Активные {incidents.length - closedCount}</Button>
            <Button size="sm" variant={showClosed ? "primary" : "secondary"}
              aria-pressed={showClosed} onClick={() => setShowClosed(true)}>Закрытые {closedCount}</Button>
          </div>
          {queue.map((incident) => (
            <button key={incident.id} type="button" aria-pressed={selected?.id === incident.id}
              onClick={() => setActiveIncidentId(incident.id)}
              style={{
                display: "grid", gap: 5, padding: "8px 10px", textAlign: "left", cursor: "pointer",
                color: "var(--ink-primary)", borderRadius: "var(--radius-md)",
                border: `1px solid var(${selected?.id === incident.id ? "--border-strong" : "--border-subtle"})`,
                background: selected?.id === incident.id ? "var(--bg-active-nav)" : "var(--bg-surface)",
              }}>
              <span style={{ color: "var(--ink-secondary)", fontSize: 12 }}>{incident.orgName}</span>
              <strong>{incident.title}</strong>
              <span style={inline}>
                <Badge tone={incident.priority === "Высокий" ? "crit" : "warn"}>{incident.priority}</Badge>
                {!incident.closed && <Badge tone={incident.slaLeftMin <= 5 ? "warn" : "neutral"}>SLA {incident.slaLeftMin} мин</Badge>}
              </span>
            </button>
          ))}
        </nav>
        {selected ? <IncidentWorkbench key={selected.id} incident={selected} events={events} /> : (
          <Card><CardBody>{showClosed ? "Закрытых инцидентов пока нет." : "Активных инцидентов нет."}</CardBody></Card>
        )}
      </div>
    </div>
  );
}
