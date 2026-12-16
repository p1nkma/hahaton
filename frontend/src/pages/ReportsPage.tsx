import { useState } from "react";
import { Download } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CodeBlock, DataTable, KpiTile, PageHeader, Tabs } from "../design-system";
import { useAppStore } from "../store/appStore";
import type { AiAuditEvent, SocIncident } from "../store/appStore";

const SCHOOL = "Школа N15 г. Омск";
const stack = { display: "grid", gap: 12, minWidth: 0 };

const COHORTS = [
  { cohort: "Май 2027 (до обучения)", delivered: 200, clicks: 40, clickRate: 20, mfa: 26 },
  { cohort: "Ноябрь 2027 (после обучения)", delivered: 200, clicks: 14, clickRate: 7, mfa: 91 },
];

const AUDIT_STATUS = {
  missed: { label: "Пропущено", tone: "crit" },
  borderline: { label: "На проверке", tone: "warn" },
  filtered: { label: "Фоновое событие", tone: "neutral" },
  resolved: { label: "Передано в SOC", tone: "ok" },
} as const;

function downloadCohortReport() {
  const snapshot = { generatedAt: new Date().toISOString(), orgName: SCHOOL, cohorts: COHORTS };
  const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "school-n15-cyber-hygiene.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SchoolReport() {
  return (
    <div style={stack}>
      <PageHeader title={`Кибергигиена и обучение сотрудников (${SCHOOL})`}
        actions={<Button variant="primary" onClick={downloadCohortReport}>
          <Download size={15} aria-hidden /> Экспорт JSON
        </Button>} />
      <Card>
        <CardHeader title="Учебная рассылка и подключение 2FA" />
        <DataTable rows={COHORTS} rowKey={(row) => row.cohort} columns={[
          { key: "cohort", header: "Когорта", render: (row) => row.cohort },
          { key: "delivered", header: "Писем доставлено", render: (row) => row.delivered },
          { key: "clicks", header: "Переходы по учебной фишинговой ссылке", render: (row) => `${row.clicks} (${row.clickRate}%)` },
          { key: "mfa", header: "Охват 2FA", render: (row) => `${row.mfa}%` },
        ]} />
      </Card>
    </div>
  );
}

function OrganizationProtection({ incidents }: { incidents: SocIncident[] }) {
  const organizations = [
    { name: SCHOOL, mttr: incidents.find((item) => item.orgName === SCHOOL)?.mttr ?? "Нет данных", mfa: COHORTS[1].mfa },
    { name: "Омский ИТ-колледж", mttr: incidents.find((item) => item.orgName === "Омский ИТ-колледж")?.mttr ?? "Нет данных", mfa: 86 },
    { name: "Лицей N64", mttr: "5 ч 10 мин", mfa: 78 },
  ];
  const receipts = [
    ...incidents.filter((incident) => incident.nckciReceipt).map((incident) => ({
      id: incident.id, org: incident.orgName, receipt: incident.nckciReceipt, sample: false,
    })),
    { id: "sample", org: "Лицей N64", receipt: "НКЦКИ-2027-096", sample: true },
  ];

  return (
    <div style={stack}>
      <div className="cs-grid-4">
        <KpiTile value="15/15" label="Организаций на связи" />
        <KpiTile value="18 ч 20 мин" label="Среднее время устранения" />
        <KpiTile value="24 ч" label="Целевое время устранения" />
        <KpiTile value={`${COHORTS[1].mfa}%`} label="Охват 2FA в школе N15" />
      </div>
      <div className="cs-grid-2" style={{ alignItems: "start" }}>
        <Card style={{ minWidth: 0 }}>
          <CardHeader title="Организации под защитой" />
          <DataTable rows={organizations} rowKey={(row) => row.name} columns={[
            { key: "name", header: "Организация", render: (row) => row.name },
            { key: "mttr", header: "MTTR", render: (row) => row.mttr },
            { key: "mfa", header: "Охват 2FA", render: (row) => `${row.mfa}%` },
          ]} />
        </Card>
        <Card style={{ minWidth: 0 }}>
          <CardHeader title="Журнал уведомлений НКЦКИ 187-ФЗ" />
          <DataTable rows={receipts} rowKey={(row) => row.id} columns={[
            { key: "org", header: "Организация", render: (row) => row.org },
            { key: "receipt", header: "Квитанция", render: (row) => <code>{row.receipt}</code> },
            { key: "status", header: "Статус", render: (row) => (
              <Badge tone="ok">{row.sample ? "Доставлено (пример)" : "Зарегистрировано"}</Badge>
            ) },
          ]} />
        </Card>
      </div>
    </div>
  );
}

function AiAudit() {
  const { aiAuditEvents, escalateMissedEvent } = useAppStore();
  const [selectedId, setSelectedId] = useState("");
  const selected = aiAuditEvents.find((event) => event.id === selectedId)
    ?? aiAuditEvents.find((event) => event.status === "missed")
    ?? aiAuditEvents[0];

  function select(event: AiAuditEvent) {
    setSelectedId(event.id);
  }

  return (
    <div style={stack}>
      <div className="cs-grid-3">
        <KpiTile value="87%" label="Отсев шума" />
        <KpiTile value={String(aiAuditEvents.filter((event) => event.status === "missed").length)} label="Пропуски ИИ" />
        <KpiTile value="85%" label="Порог уверенности" />
      </div>
      <Card>
        <CardHeader title="Решения ИИ по событиям" />
        {aiAuditEvents.length ? <DataTable rows={aiAuditEvents} rowKey={(event) => event.id}
          selectedKey={selected?.id} onSelect={select} columns={[
            { key: "time", header: "Время", render: (event) => <time>{event.time}</time> },
            { key: "org", header: "Организация", render: (event) => event.orgName },
            { key: "event", header: "Событие", render: (event) => (
              <Button size="sm" variant="ghost" aria-pressed={selected?.id === event.id}
                style={{ whiteSpace: "normal", textAlign: "left", height: "auto", minHeight: 24 }}
                onClick={(click) => {
                  click.stopPropagation();
                  select(event);
                }}>{event.eventTitle}</Button>
            ) },
            { key: "decision", header: "Решение ИИ", render: (event) => event.modelDecision },
            { key: "status", header: "Статус", render: (event) => (
              <Badge tone={AUDIT_STATUS[event.status].tone}>{AUDIT_STATUS[event.status].label}</Badge>
            ) },
          ]} /> : <CardBody>Событий для разбора пока нет.</CardBody>}
      </Card>
      {selected && (
        <Card style={{ minWidth: 0 }}>
          <CardHeader title={selected.eventTitle}
            right={<Badge tone={AUDIT_STATUS[selected.status].tone}>{AUDIT_STATUS[selected.status].label}</Badge>} />
          <CardBody style={stack}>
            <div>
              <strong>Исходная запись</strong>
              <CodeBlock>{selected.rawLog}</CodeBlock>
            </div>
            <div><strong>Причина решения</strong><div>{selected.reason}</div></div>
            {selected.status === "missed" && <div>
              <Button variant="primary" onClick={() => {
                select(selected);
                escalateMissedEvent(selected.id);
              }}>Передать пропуск в SOC и снять стоп-кран</Button>
            </div>}
          </CardBody>
        </Card>
      )}
    </div>
  );
}

export function ReportsPage() {
  const { role, incidents } = useAppStore();
  const [tab, setTab] = useState("orgs");

  if (role === "org_admin") return <SchoolReport />;
  if (role !== "l2") return null;

  return (
    <div style={stack}>
      <PageHeader title="Отчёты SOC" />
      <Tabs value={tab} onValueChange={setTab} items={[
        { value: "orgs", label: "Защита организаций", content: <OrganizationProtection incidents={incidents} /> },
        { value: "ai_audit", label: "Разбор промахов ИИ", content: <AiAudit /> },
      ]} />
    </div>
  );
}
