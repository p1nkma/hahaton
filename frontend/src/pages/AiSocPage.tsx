import { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, DataTable, OperationalStrip, PageHeader, Tabs } from "../design-system";
import type { TabDef } from "../design-system";
import { useAppStore } from "../store/appStore";
import type { SocIncident, TelemetryEvent } from "../store/appStore";

const stack = { display: "grid", gap: 12, minWidth: 0 };

const inline = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 } as const;

function priorityDot(color: string) {
  return <span aria-hidden="true" style={{
    display: "inline-block", width: 7, height: 7, flexShrink: 0, borderRadius: "50%", background: color,
  }} />;
}

function slaRemaining(value: string) {
  const match = /^(\d+)\s*\/\s*(\d+) мин$/.exec(value);
  return match ? `${Math.max(0, Number(match[2]) - Number(match[1]))} мин` : value;
}

function IncidentTelemetry({ events, compact = false }: { events: TelemetryEvent[]; compact?: boolean }) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const rows = events.filter((event) =>
    [event.time, event.actorLabel, event.method, event.target, event.status, event.detail]
      .some((value) => value.toLowerCase().includes(search)),
  );

  return (
    <div style={stack}>
      {!compact && <label htmlFor="soc-kuma-search">
          Поиск по событиям
          <input id="soc-kuma-search" name="socKumaSearch" className="cs-input" type="search"
            value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>}
      <Card>
        {compact && <CardHeader title="Последние события KUMA" />}
        <DataTable rows={rows} rowKey={(row) => row.id} columns={[
          { key: "time", header: "Время", render: (row) => <time>{row.time}</time> },
          { key: "actor", header: "Источник", render: (row) => row.actorLabel },
          { key: "method", header: "Событие", render: (row) => <code>{row.method} {row.target}</code> },
          { key: "status", header: "Статус", render: (row) => <Badge tone={row.tone}>{row.status}</Badge> },
          ...(compact ? [] : [{ key: "detail", header: "Детали", render: (row: TelemetryEvent) => row.detail }]),
        ]} />
        {rows.length === 0 && <CardBody>Событий не найдено.</CardBody>}
      </Card>
    </div>
  );
}

function IncidentWorkbench({ inc }: { inc: SocIncident }) {
  const { role, telemetryLogs, submitOrgReply, submitL1Verdict, closeIncident, sendNckci } = useAppStore();
  const [tab, setTab] = useState("triage");
  const [messageId, setMessageId] = useState(inc.lastReplyMessageId || "msg-");
  const [reply, setReply] = useState("");
  const [replyNote, setReplyNote] = useState("");
  const [verdict, setVerdict] = useState(inc.l1Verdict);
  const [receipt, setReceipt] = useState(inc.nckciReceipt);
  const orgUser = role === "org_admin";
  const blindMode = inc.aiMode === "blind_no_ai";
  const showHypothesis = inc.aiMode === "assisted" && !orgUser;
  const timeline = inc.timeline
    .filter((entry) => !orgUser || /^\d{2}:\d{2} · (План N2 подписан L2|Ответ ОУ-015 \()/.test(entry))
    .map((entry) => {
      const match = /^(\d{2}:\d{2}) · (.*)$/s.exec(entry);
      return { time: match?.[1], text: (match?.[2] ?? entry).replace(/blind_no_ai/g, "Без ИИ") };
    })
    .sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
  const events = telemetryLogs.filter((event) =>
    event.scopeType === "incident" && event.scopeId === inc.id &&
    (!orgUser || (event.actor === "target_app" && event.actorLabel === "Ответ ОУ-015")),
  );
  const recentEvents = [...events].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 6);
  const verified = events.some((event) => event.status === "VERIFIED");
  const assignments = inc.timeline.filter((entry) =>
    /^\d{2}:\d{2} · (Передача смены|Смена назначена|assignment_history)/i.test(entry),
  );

  const items: TabDef[] = [
    {
      value: "triage", label: "Триаж и план ОУ", content: (
        <div style={stack}>
          {showHypothesis && <Card>
            <CardHeader title="Гипотеза ИИ" right={<Badge tone="ok">{inc.confidence}</Badge>} />
            <CardBody>{inc.hypothesis}</CardBody>
          </Card>}
          <Card>
            <CardHeader title="Таймлайн и план ОУ" />
            <CardBody>
              {timeline.length ? <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {timeline.map(({ time, text }, index) => <li key={`${time}-${index}`} style={{
                  display: "grid", gridTemplateColumns: "44px 14px minmax(0, 1fr)", gap: 8,
                  paddingBlock: 6, alignItems: "baseline",
                  borderTop: index ? "1px solid var(--border-subtle)" : undefined,
                }}>
                  <time style={{ color: "var(--ink-secondary)", fontVariantNumeric: "tabular-nums" }}>{time ?? "-"}</time>
                  <span aria-hidden="true" style={{ color: "var(--active-nav-ink)" }}>●</span>
                  <span style={{ overflowWrap: "anywhere" }}>{text}</span>
                </li>)}
              </ol> : <p>Записей пока нет.</p>}
            </CardBody>
          </Card>
          {orgUser
            ? <Card>
                <CardHeader title="Последние ответы ОУ-015" />
                <CardBody>
                  {recentEvents.length ? <ul style={{ margin: 0, paddingInlineStart: 20 }}>
                    {recentEvents.map((event) => <li key={event.id}><time>{event.time}</time> · {event.target} · {event.status}</li>)}
                  </ul> : "Ответов пока нет."}
                </CardBody>
              </Card>
            : <IncidentTelemetry events={recentEvents} compact />}
          {orgUser && <Card>
            <CardHeader title="Ответ по плану ОУ" />
            <CardBody>
              <form style={stack} onSubmit={(event) => {
                event.preventDefault();
                if (!messageId.trim() || !reply.trim()) return;
                const result = submitOrgReply(inc.id, messageId.trim(), reply.trim());
                setReplyNote(result.note);
              }}>
                <label htmlFor="soc-org-message-id">
                  message_id
                  <input id="soc-org-message-id" name="socOrgMessageId" className="cs-input" required
                    value={messageId} onChange={(event) => setMessageId(event.target.value)} />
                </label>
                <label htmlFor="soc-org-reply">
                  Отчет о выполнении плана
                  <textarea id="soc-org-reply" name="socOrgReply" className="cs-input" rows={3} required
                    value={reply} onChange={(event) => setReply(event.target.value)} />
                </label>
                <Button style={{ justifySelf: "start" }} type="submit" variant="primary"
                  disabled={!messageId.trim() || !reply.trim()}>Отправить ответ</Button>
                {replyNote && <div role="status">{replyNote}</div>}
              </form>
            </CardBody>
          </Card>}
          {role === "l1" && blindMode && <Card>
            <CardHeader title="Самостоятельный вердикт L1" />
            <CardBody>
              <form style={stack} onSubmit={(event) => {
                event.preventDefault();
                if (verdict.trim()) submitL1Verdict(inc.id, verdict.trim());
              }}>
                <label htmlFor="soc-l1-verdict">
                  Причина события и действия для ОУ
                  <textarea id="soc-l1-verdict" name="socL1Verdict" className="cs-input" rows={3} required
                    value={verdict} onChange={(event) => setVerdict(event.target.value)} />
                </label>
                <Button type="submit" variant="primary" style={{ justifySelf: "start" }}
                  disabled={!verdict.trim()}>Передать вердикт L2</Button>
              </form>
            </CardBody>
          </Card>}
          {role === "l2" && <Card>
            <CardBody style={{ ...inline, justifyContent: "space-between" }}>
              <strong>{inc.closed ? "Проверка завершена" : verified ? "Готово к закрытию" : "Ручная проверка L2"}</strong>
              <Button variant="primary" disabled={inc.closed} style={{ marginInlineStart: "auto" }}
                onClick={() => closeIncident(inc.id)}>{inc.closed ? "Инцидент закрыт" : "Закрыть инцидент"}</Button>
            </CardBody>
          </Card>}
        </div>
      ),
    },
    { value: "kuma", label: orgUser ? "Журнал ответов" : "События KUMA и трафик", content: <IncidentTelemetry events={events} /> },
  ];

  if (role === "l2") {
    items.push({
      value: "nckci", label: "НКЦКИ / Аудит смены", content: (
        <div style={stack}>
          <Card>
            <CardHeader title="Уведомление НКЦКИ (187-ФЗ)" />
            <CardBody>
              <form style={stack} onSubmit={(event) => {
                event.preventDefault();
                if (receipt.trim()) sendNckci(inc.id, receipt.trim());
              }}>
                {inc.nckciReceipt && <div>Принятая квитанция <code>{inc.nckciReceipt}</code></div>}
                <label htmlFor="soc-nckci-receipt">
                  Квитанция приема (receipt_ref)
                  <input id="soc-nckci-receipt" name="socNckciReceipt" className="cs-input" required
                    value={receipt} onChange={(event) => setReceipt(event.target.value)} />
                </label>
                <Button type="submit" variant="primary" style={{ justifySelf: "start" }}
                  disabled={!receipt.trim()}>Зафиксировать квитанцию</Button>
              </form>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="История передач смены" />
            <CardBody>
              {assignments.length ? <ul>
                {assignments.map((entry, index) => <li key={index}>{entry}</li>)}
              </ul> : "Для этого инцидента нет записей о передаче смены."}
            </CardBody>
          </Card>
        </div>
      ),
    });
  }

  return (
    <section style={stack}>
      <PageHeader title={inc.title} meta={
        <>
          <Badge>PII: masked</Badge>
          {!orgUser && <Badge>L2: {inc.l2Minutes}</Badge>}
          <Badge>MTTR: {inc.mttr}</Badge>
          {blindMode && !orgUser && <Badge>Без ИИ</Badge>}
          {inc.closed && <Badge tone="ok">Закрыто L2</Badge>}
        </>
      } />
      <Tabs value={items.some((item) => item.value === tab) ? tab : "triage"} onValueChange={setTab} items={items} />
    </section>
  );
}

export function AiSocPage() {
  const { role, incidents, activeIncidentId, setActiveIncidentId, autoCloseStopped, telemetryLogs } = useAppStore();
  const orgUser = role === "org_admin";
  const visibleIncidents = incidents.filter((incident) => !orgUser || incident.orgId === "OU-015");
  const closedCount = visibleIncidents.filter((incident) => incident.closed).length;
  const activeIncident = visibleIncidents.find((incident) => incident.id === activeIncidentId) ?? visibleIncidents[0];

  return (
    <div style={stack}>
      {autoCloseStopped && <OperationalStrip tag="STOP-RULE">Автозакрытие инцидентов приостановлено.</OperationalStrip>}
      <div className="cs-soc-split">
        <nav aria-label="Очередь инцидентов" style={{ ...stack, gap: 6, alignContent: "start" }}>
          <strong>{orgUser ? "Инциденты ОУ-015" : "Очередь смены N2"}</strong>
          <div style={inline}>
            <Badge>Активные: {visibleIncidents.length - closedCount}</Badge>
            <Badge>Закрытые: {closedCount}</Badge>
          </div>
          {visibleIncidents.map((incident) => {
            const selected = incident.id === activeIncident?.id;
            const incidentEvents = orgUser ? [] : telemetryLogs.filter(
              (event) => event.scopeType === "incident" && event.scopeId === incident.id,
            );
            const priority = incidentEvents.some((event) => event.tone === "crit") ? "crit"
              : incidentEvents.some((event) => event.tone === "warn") ? "warn" : undefined;
            return (
              <button key={incident.id} type="button" aria-pressed={selected}
                onClick={() => setActiveIncidentId(incident.id)}
                style={{
                  padding: "7px 9px",
                  display: "grid",
                  gap: 4,
                  textAlign: "left",
                  cursor: "pointer",
                  color: "var(--ink-primary)",
                  borderRadius: "var(--radius-md)",
                  border: `1px solid var(${selected ? "--border-strong" : "--border-subtle"})`,
                  background: selected ? "var(--bg-active-nav)" : "var(--bg-surface)",
                }}>
                <strong style={{ display: "flex", gap: 7, alignItems: "center" }}>
                  {priority && <span role="img" aria-label={priority === "crit" ? "Критические события" : "Есть предупреждения"}
                    style={{ display: "inline-flex" }}>{priorityDot(`var(--${priority}-dot)`)}</span>}
                  {incident.title}
                </strong>
                <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                  {incident.shortDesc.replace(/ · blind_no_ai$/, "")}
                </div>
                <div style={inline}>
                  {incident.closed ? <Badge tone="ok">Закрыто</Badge>
                    : !orgUser && <Badge tone="warn">SLA: {slaRemaining(incident.l2Minutes)}</Badge>}
                  <Badge>PII: masked</Badge>
                  {incident.aiMode === "blind_no_ai" && !orgUser && <Badge>Без ИИ</Badge>}
                </div>
              </button>
            );
          })}
        </nav>
        {activeIncident
          ? <IncidentWorkbench key={`${role}:${activeIncident.id}`} inc={activeIncident} />
          : <p>Инцидентов нет.</p>}
      </div>
    </div>
  );
}
