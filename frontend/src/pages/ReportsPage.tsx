import React, { useState } from "react";
import {
  Button,
  CodeBlock,
  DataTable,
  Icons,
  LedgerBar,
  MonoMeta,
  OperationalStrip,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  StateLine,
  Tabs,
} from "../design-system";
import { useAppStore, type AiAuditEvent } from "../store/appStore";

const SCHOOL = "Школа N15 г. Омск";

const COHORT_DELTAS = [
  { cohort: "Май 2027 (база до обучения)", delivered: 200, clicks: 40, clickPct: 20, mfaPct: 26 },
  { cohort: "Ноябрь 2027 (после обучения)", delivered: 200, clicks: 14, clickPct: 7, mfaPct: 91 },
];

const AUDIT_MAP = {
  missed: { label: "Критический пропуск", tone: "crit" },
  borderline: { label: "На проверке (<85%)", tone: "warn" },
  filtered: { label: "Штатный фон", tone: "neutral" },
  resolved: { label: "Передано в SOC", tone: "ok" },
} as const;

function exportHygieneJson() {
  const payload = { generatedAtOmst: "2026-12-16T09:42:00+06:00", orgName: SCHOOL, cohorts: COHORT_DELTAS };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "school-n15-cyber-hygiene.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function OrgHygieneView() {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title={`Кибергигиена и учения персонала · ${SCHOOL}`}
        meta={
          <>
            <MonoMeta>tenant=OU-015</MonoMeta>
            <MonoMeta>Сравнение когорт: Май vs Ноябрь 2027</MonoMeta>
          </>
        }
        actions={
          <Button variant="primary" size="sm" onClick={exportHygieneJson}>
            <Icons.Download size={14} aria-hidden />
            Выгрузить JSON-отчет ОУ
          </Button>
        }
      />

      <LedgerBar
        items={[
          { label: "Клики по учебному фишингу", value: "20% -> 7%", sub: "снижение в 2.8 раза" },
          { label: "Охват 2FA сотрудников", value: "26% -> 91%", sub: "цель > 85% выполнена" },
          { label: "Доставлено писем учений", value: "200 / волна", sub: "без утечки ПДн" },
        ]}
      />

      <Panel>
        <PanelHeader title="Динамика устойчивости сотрудников ОУ-015" />
        <PanelBody style={{ display: "grid", gap: 14 }}>
          {COHORT_DELTAS.map((c) => (
            <div key={c.cohort} style={{ display: "grid", gap: 6, paddingBottom: 10, borderBottom: "1px solid var(--border-subtle)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600, fontSize: 13 }}>
                <span>{c.cohort}</span>
                <MonoMeta>
                  фишинг: {c.clicks}/{c.delivered} ({c.clickPct}%) · 2FA: {c.mfaPct}%
                </MonoMeta>
              </div>
              <div className="cs-grid-2">
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-secondary)", marginBottom: 3 }}>
                    Доля переходов по фишингу ({c.clickPct}%)
                  </div>
                  <div className="cs-meter-track">
                    <div className={`cs-meter-fill ${c.clickPct >= 15 ? "signal" : "ok"}`} style={{ width: `${c.clickPct}%` }} />
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-secondary)", marginBottom: 3 }}>
                    Охват 2FA ({c.mfaPct}%)
                  </div>
                  <div className="cs-meter-track">
                    <div className={`cs-meter-fill ${c.mfaPct >= 80 ? "ok" : ""}`} style={{ width: `${c.mfaPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </PanelBody>
      </Panel>
    </div>
  );
}

export const ReportsPage: React.FC = () => {
  const { role, incidents, aiAuditEvents, autoCloseStopped, escalateMissedEvent } = useAppStore();
  const [tab, setTab] = useState(role === "curator" ? "ai_audit" : "ops");
  const [selectedEventId, setSelectedEventId] = useState<string>("");

  if (role === "org_admin") return <OrgHygieneView />;

  if (role !== "l2" && role !== "curator") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Отчеты SLA, НКЦКИ и аудит ИИ доступны только Наставнику L2 и Куратору / MLOps.
      </OperationalStrip>
    );
  }

  const selectedAudit: AiAuditEvent | undefined =
    aiAuditEvents.find((e) => e.id === selectedEventId) ??
    aiAuditEvents.find((e) => e.status === "missed") ??
    aiAuditEvents[0];

  const missedCount = aiAuditEvents.filter((e) => e.status === "missed").length;

  const orgRows = [
    {
      name: SCHOOL,
      type: "Сбой доступности (TLS)",
      mttr: incidents.find((i) => i.orgName === SCHOOL)?.mttr ?? "3ч 30м",
      mfa: "91%",
      phishDelta: "20% -> 7%",
    },
    {
      name: "Омский ИТ-колледж",
      type: "Угроза ИБ (SSH)",
      mttr: incidents.find((i) => i.orgName === "Омский ИТ-колледж")?.mttr ?? "в работе",
      mfa: "86%",
      phishDelta: "18% -> 8%",
    },
    {
      name: "Лицей N64",
      type: "Атака WAF / Логин",
      mttr: "4ч 10м",
      mfa: "78%",
      phishDelta: "22% -> 9%",
    },
  ];

  const receipts = [
    ...incidents
      .filter((i) => i.nckciReceipt)
      .map((i) => ({ id: i.id, org: i.orgName, receipt: i.nckciReceipt, live: true })),
    { id: "sample", org: "Омский ИТ-колледж", receipt: "Черновик квитанции НКЦКИ", live: false },
  ];

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title="Операционная отчетность, SLA и контроль качества ИИ (MLOps)"
        meta={
          <>
            <MonoMeta>Региональный контур: 15 ОУ Омской области</MonoMeta>
            <MonoMeta>Выборка контроля отсева: n = 150 событий</MonoMeta>
          </>
        }
      />

      {autoCloseStopped && (
        <OperationalStrip tag="СТОП-ПРАВИЛО АКТИВНО" tone="crit">
          Автозакрытие фоновых событий ИИ в AI-SOC заблокировано: обнаружен 1 критический пропуск в выборке event_review (EV-142).
        </OperationalStrip>
      )}

      <LedgerBar
        items={[
          { label: "Пилот ОУ на связи", value: "15 / 15", sub: "0 утечек ПДн" },
          { label: "MTTR с ИИ vs база", value: "3ч 30м", sub: "цель SLA <= 24 ч" },
          { label: "Отсев шума ИИ", value: "87%", sub: `пропусков сейчас: ${missedCount}` },
          { label: "Эффект кибергигиены", value: "20% -> 7%", sub: "охват 2FA: 91%" },
        ]}
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          ...(role === "l2"
            ? [
                {
                  value: "ops",
                  label: "Операции ОУ и НКЦКИ",
                  content: (
                    <div className="cs-grid-2">
                      <Panel>
                        <PanelHeader title="Отклонения по организациям (доступность vs ИБ)" />
                        <DataTable
                          rows={orgRows}
                          rowKey={(r) => r.name}
                          columns={[
                            { key: "n", header: "Организация", render: (r) => <strong>{r.name}</strong> },
                            { key: "t", header: "Класс событий", render: (r) => r.type },
                            { key: "m", header: "MTTR", render: (r) => <MonoMeta>{r.mttr}</MonoMeta> },
                            { key: "f", header: "Фишинг", render: (r) => <MonoMeta>{r.phishDelta}</MonoMeta> },
                            { key: "mfa", header: "2FA", render: (r) => <strong className="mono">{r.mfa}</strong> },
                          ]}
                        />
                      </Panel>

                      <Panel>
                        <PanelHeader title="Реестр уведомлений НКЦКИ (187-ФЗ)" />
                        <DataTable
                          rows={receipts}
                          rowKey={(r) => r.id}
                          columns={[
                            { key: "o", header: "Организация", render: (r) => r.org },
                            { key: "c", header: "Квитанция", render: (r) => <MonoMeta>{r.receipt}</MonoMeta> },
                            {
                              key: "s",
                              header: "Статус",
                              render: (r) => (
                                <StateLine tone={r.live ? "ok" : "warn"}>
                                  {r.live ? "Подтверждена 187-ФЗ" : "Готовится"}
                                </StateLine>
                              ),
                            },
                          ]}
                        />
                      </Panel>
                    </div>
                  ),
                },
              ]
            : []),
          {
            value: "ai_audit",
            label: `Аудит ИИ и стоп-кран (${missedCount} пропуск)`,
            content: (
              <div className="cs-split-master" style={{ gridTemplateColumns: "1.2fr 1fr" }}>
                <Panel>
                  <PanelHeader
                    title="Выборка event_review (контроль точности модели)"
                    right={<MonoMeta>Порог авто-отсева: 85%</MonoMeta>}
                  />
                  <DataTable
                    rows={aiAuditEvents}
                    rowKey={(ev) => ev.id}
                    selectedKey={selectedAudit?.id}
                    onSelect={(ev) => setSelectedEventId(ev.id)}
                    columns={[
                      { key: "id", header: "ID", render: (ev) => <MonoMeta>{ev.id}</MonoMeta> },
                      {
                        key: "ev",
                        header: "Событие",
                        render: (ev) => (
                          <div style={{ display: "grid", gap: 2 }}>
                            <strong>{ev.eventTitle}</strong>
                            <span style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{ev.orgName}</span>
                          </div>
                        ),
                      },
                      { key: "dec", header: "Решение ИИ", render: (ev) => ev.modelDecision },
                      {
                        key: "st",
                        header: "Вердикт",
                        render: (ev) => (
                          <StateLine tone={AUDIT_MAP[ev.status].tone}>{AUDIT_MAP[ev.status].label}</StateLine>
                        ),
                      },
                    ]}
                  />
                </Panel>

                {selectedAudit && (
                  <Panel>
                    <PanelHeader
                      title={`Инспектор решения · ${selectedAudit.id}`}
                      right={
                        <StateLine tone={AUDIT_MAP[selectedAudit.status].tone}>
                          {AUDIT_MAP[selectedAudit.status].label}
                        </StateLine>
                      }
                    />
                    <PanelBody style={{ display: "grid", gap: 12 }}>
                      <div style={{ fontWeight: 600 }}>{selectedAudit.eventTitle}</div>
                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 4 }}>
                          Исходная запись (обезличено)
                        </div>
                        <CodeBlock>{selectedAudit.rawLog}</CodeBlock>
                      </div>
                      <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                        <strong>Причина ошибки / пограничной оценки:</strong> {selectedAudit.reason}
                      </div>
                      {selectedAudit.status === "missed" && (
                        <div>
                          <Button variant="signal" onClick={() => escalateMissedEvent(selectedAudit.id)}>
                            Передать в смену SOC и снять стоп-кран ИИ
                          </Button>
                        </div>
                      )}
                    </PanelBody>
                  </Panel>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
