import React, { useState } from "react";
import {
  Button,
  CodeBlock,
  DataTable,
  Icons,
  MonoMeta,
  OperationalStrip,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  SeverityRule,
  StateLine,
  StatusStrip,
  Tabs,
} from "../design-system";
import type { Column } from "../design-system";
import { useAppStore, type SocIncident, type TelemetryEvent } from "../store/appStore";

const SCHOOL_ORG_ID = "OU-015";
const SCHOOL_NAME = "Школа N15 г. Омск";

const EVENT_COLUMNS: Column<TelemetryEvent>[] = [
  { key: "time", header: "Время (OMST)", render: (row) => <time className="mono">{row.time}</time> },
  { key: "source", header: "Сенсор / Актор", render: (row) => row.actorLabel },
  {
    key: "event",
    header: "Событие",
    render: (row) => (
      <code className="mono" style={{ fontSize: 12 }}>
        {row.method} {row.target}
      </code>
    ),
  },
  {
    key: "status",
    header: "Вердикт",
    render: (row) => <StateLine tone={row.tone}>{row.status}</StateLine>,
  },
];

function IncidentTimelineList({ entries }: { entries: string[] }) {
  return (
    <ul className="cs-timeline">
      {entries.map((entry, idx) => {
        const [time, ...rest] = entry.split(" · ");
        return (
          <li key={idx} className="cs-timeline-item">
            <time className="mono" style={{ color: "var(--ink-muted)", fontWeight: 500 }}>
              {time}
            </time>
            <span>{rest.join(" · ")}</span>
          </li>
        );
      })}
    </ul>
  );
}

function SchoolOrgAdminView({ incident }: { incident: SocIncident }) {
  const { submitOrgReply } = useAppStore();
  const [note, setNote] = useState("");

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title={`${SCHOOL_NAME} · Инциденты организации`}
        meta={
          <>
            <MonoMeta>tenant={SCHOOL_ORG_ID}</MonoMeta>
            <MonoMeta>PII: маскированы на прокси ОУ</MonoMeta>
            <StateLine tone={incident.closed ? "ok" : "warn"}>
              {incident.closed ? "Инцидент закрыт" : "Требуется действие на стороне ОУ"}
            </StateLine>
          </>
        }
      />

      <div className="cs-grid-2">
        <Panel>
          <PanelHeader
            title={`${incident.id} · ${incident.title}`}
            right={<MonoMeta>msg: {incident.lastReplyMessageId || "ожидается"}</MonoMeta>}
          />
          <PanelBody style={{ display: "grid", gap: 14 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                Инструкция по восстановлению на узле ОУ
              </div>
              <ol style={{ margin: 0, paddingInlineStart: 18, display: "grid", gap: 6 }}>
                {incident.planSteps.map((step) => (
                  <li key={step}>{step.replace(/^\d+[.)]\s*/, "")}</li>
                ))}
              </ol>
            </div>

            {!incident.closed && (
              <form
                style={{ display: "grid", gap: 10, paddingTop: 10, borderTop: "1px solid var(--border-subtle)" }}
                onSubmit={(e) => {
                  e.preventDefault();
                  submitOrgReply(incident.id, note.trim());
                  setNote("");
                }}
              >
                <label htmlFor="org-reply-note" className="cs-field-label">
                  Комментарий администратора ОУ для дежурного SOC
                  <input
                    id="org-reply-note"
                    name="orgReplyNote"
                    className="cs-input"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Например: сертификат обновлен, nginx reload выполнен"
                  />
                </label>
                <div>
                  <Button type="submit" variant="primary">
                    <Icons.CheckmarkFilled size={15} aria-hidden />
                    Исправлено — отправить подтверждение в SOC
                  </Button>
                </div>
              </form>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Протокол взаимодействия и перепроверки SOC" />
          <PanelBody>
            <IncidentTimelineList entries={incident.timeline} />
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}

export const AiSocPage: React.FC = () => {
  const {
    role,
    incidents,
    activeIncidentId,
    setActiveIncidentId,
    autoCloseStopped,
    setRoute,
    telemetryLogs,
    runPortProbeCheck,
    closeIncident,
    sendNckci,
    saveManualIncidentNote,
  } = useAppStore();

  const [queueFilter, setQueueFilter] = useState<"active" | "closed">("active");
  const [centerTab, setCenterTab] = useState<"triage" | "events" | "nckci">("triage");
  const [eventSearch, setEventSearch] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [nckciRef, setNckciRef] = useState("");

  if (role === "org_admin") {
    const ownIncident =
      incidents.find((i) => i.orgId === SCHOOL_ORG_ID && !i.closed) ??
      incidents.find((i) => i.orgId === SCHOOL_ORG_ID);
    return ownIncident ? (
      <SchoolOrgAdminView incident={ownIncident} />
    ) : (
      <Panel>
        <PanelBody>Активных инцидентов для {SCHOOL_NAME} нет.</PanelBody>
      </Panel>
    );
  }

  if (role !== "l1" && role !== "l2") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Мониторинг AI-SOC доступен только дежурным смены L1/L2 и администраторам своих ОУ.
      </OperationalStrip>
    );
  }

  const activeList = incidents.filter((i) => !i.closed);
  const closedList = incidents.filter((i) => i.closed);
  const visibleQueue = queueFilter === "active" ? activeList : closedList;
  const selected = visibleQueue.find((i) => i.id === activeIncidentId) ?? visibleQueue[0];

  const isBlind = selected?.aiMode === "blind_no_ai";
  const allSocEvents = telemetryLogs
    .filter((ev) => ev.scopeType === "incident")
    .sort((a, b) => b.time.localeCompare(a.time));

  const selectedEvents = selected ? allSocEvents.filter((ev) => ev.scopeId === selected.id) : [];
  const filteredAllEvents = allSocEvents.filter((ev) => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return true;
    return [ev.time, ev.scopeId, ev.actorLabel, ev.method, ev.target, ev.status, ev.detail].some((v) =>
      v.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {autoCloseStopped && role === "l2" && (
        <OperationalStrip
          tag="СТОП-ПРАВИЛО ИИ"
          tone="crit"
          action={
            <Button size="sm" variant="signal" onClick={() => setRoute("reports")}>
              Разобрать пропуск EV-142
            </Button>
          }
        >
          В выборке event_review (Э7) зафиксирован 1 критический пропуск модели: автозакрытие фоновых событий заблокировано.
        </OperationalStrip>
      )}

      <div className={`cs-soc-grid ${isBlind || !selected ? "blind-mode" : ""}`}>
        {/* LEFT RAIL: Incident Queue */}
        <Panel>
          <PanelHeader
            title="Очередь смены N2"
            right={<MonoMeta>{visibleQueue.length} тик.</MonoMeta>}
          />
          <div
            role="group"
            aria-label="Фильтр очереди инцидентов"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 6,
              padding: "8px 10px",
              borderBottom: "1px solid var(--border-subtle)",
              background: "var(--bg-panel)",
            }}
          >
            <Button
              size="sm"
              variant={queueFilter === "active" ? "primary" : "ghost"}
              onClick={() => setQueueFilter("active")}
            >
              Активные ({activeList.length})
            </Button>
            <Button
              size="sm"
              variant={queueFilter === "closed" ? "primary" : "ghost"}
              onClick={() => setQueueFilter("closed")}
            >
              Закрытые ({closedList.length})
            </Button>
          </div>
          <div>
            {visibleQueue.length === 0 ? (
              <PanelBody style={{ color: "var(--ink-secondary)" }}>В этой очереди инцидентов нет.</PanelBody>
            ) : (
              visibleQueue.map((inc) => {
                const isSelected = selected?.id === inc.id;
                const isCrit = inc.priority === "Высокий";
                return (
                  <button
                    key={inc.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`cs-queue-item ${isSelected ? "selected" : ""} ${isCrit ? "crit" : ""}`}
                    onClick={() => setActiveIncidentId(inc.id)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <MonoMeta>
                        {inc.id} · {inc.orgId}
                      </MonoMeta>
                      {inc.aiMode === "blind_no_ai" ? (
                        <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: "var(--warn-ink)" }}>
                          BLIND-NO-AI
                        </span>
                      ) : (
                        <SeverityRule level={inc.priority} />
                      )}
                    </div>

                    <div style={{ fontWeight: 600, fontSize: 13 }}>{inc.title}</div>
                    <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{inc.orgName}</div>

                    <div
                      className="mono"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 11,
                        color: "var(--ink-muted)",
                        paddingTop: 2,
                      }}
                    >
                      <span>{inc.closed ? "Закрыт" : `SLA: ${inc.slaLeftMin} мин`}</span>
                      <span>MTTR: {inc.mttr}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Panel>

        {/* CENTER STAGE: Investigation Workbench */}
        {selected ? (
          <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
            <Panel>
              <PanelBody style={{ display: "grid", gap: 10 }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) auto",
                    alignItems: "start",
                    gap: 14,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <MonoMeta>{selected.id}</MonoMeta>
                      <SeverityRule level={selected.priority} />
                      <StateLine tone={selected.closed ? "ok" : selected.probeVerified ? "ok" : "warn"}>
                        {selected.closed
                          ? "Закрыт"
                          : selected.probeVerified
                          ? "Узел проверен, готов к закрытию"
                          : "Ожидает подтверждения"}
                      </StateLine>
                    </div>
                    <h1 style={{ margin: "4px 0 4px", fontSize: 18, fontWeight: 600, letterSpacing: "-0.015em" }}>
                      {selected.title}
                    </h1>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 12, color: "var(--ink-secondary)" }}>
                      <span>Организация: <strong>{selected.orgName}</strong> ({selected.orgId})</span>
                      <span className="mono">PII: masked</span>
                      <span className="mono">
                        Бюджет L2: {selected.l2MinutesUsed}/{selected.l2MinutesBudget} мин
                      </span>
                      <span className="mono">SLA: {selected.closed ? "выполнен" : `${selected.slaLeftMin} мин`}</span>
                      <span className="mono">MTTR: {selected.mttr}</span>
                    </div>
                  </div>

                  {!selected.closed && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {!selected.probeVerified && (
                        <Button size="sm" variant="secondary" onClick={() => runPortProbeCheck(selected.id)}>
                          <Icons.Play size={14} aria-hidden />
                          Проверить доступность узла
                        </Button>
                      )}
                      {role === "l2" && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={!selected.probeVerified}
                          onClick={() => closeIncident(selected.id)}
                          title={
                            selected.probeVerified
                              ? "Подтвердить устранение и закрыть тикет"
                              : "Сначала выполните проверку доступности узла"
                          }
                        >
                          <Icons.CheckmarkFilled size={14} aria-hidden />
                          Подтвердить и закрыть
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <Tabs
                  value={centerTab}
                  onValueChange={(v) => setCenterTab(v as "triage" | "events" | "nckci")}
                  items={[
                    {
                      value: "triage",
                      label: "Разбор и план",
                      content: (
                        <div style={{ display: "grid", gap: 12 }}>
                          {isBlind && (
                            <OperationalStrip tag="BLIND_NO_AI · КОНТРОЛЬ" tone="warn">
                              Серверный режим аттестационной проверки: модели ИИ, подсказки и уверенность отключены для {selected.id}.
                            </OperationalStrip>
                          )}

                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                              Сырой артефакт сенсора (обезличено)
                            </div>
                            <CodeBlock>{selected.evidenceSummary}</CodeBlock>
                          </div>

                          {isBlind && (
                            <form
                              style={{ display: "grid", gap: 8 }}
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!manualNote.trim()) return;
                                saveManualIncidentNote(selected.id, manualNote.trim());
                                setManualNote("");
                              }}
                            >
                              <label htmlFor="blind-manual-note" className="cs-field-label">
                                Самостоятельный разбор без ИИ (для аттестации 0-6)
                                <textarea
                                  id="blind-manual-note"
                                  name="blindManualNote"
                                  className="cs-textarea"
                                  rows={2}
                                  value={manualNote}
                                  onChange={(e) => setManualNote(e.target.value)}
                                  placeholder="Опишите причину события и правило блокировки..."
                                />
                              </label>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                <span style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                                  {selected.manualTraineeNote
                                    ? `Последний вывод: ${selected.manualTraineeNote}`
                                    : "Вывод еще не зафиксирован"}
                                </span>
                                <Button type="submit" size="sm" variant="primary" disabled={!manualNote.trim()}>
                                  Зафиксировать ручной разбор
                                </Button>
                              </div>
                            </form>
                          )}

                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                              План реагирования ({selected.lastReplyMessageId ? `msg=${selected.lastReplyMessageId}` : "ожидается ответ ОУ"})
                            </div>
                            <ol style={{ margin: 0, paddingInlineStart: 18, display: "grid", gap: 5 }}>
                              {selected.planSteps.map((s) => (
                                <li key={s}>{s.replace(/^\d+[.)]\s*/, "")}</li>
                              ))}
                            </ol>
                          </div>

                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 4 }}>
                              Хронология тикета
                            </div>
                            <IncidentTimelineList entries={selected.timeline} />
                          </div>

                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 6 }}>
                              События тикета ({selectedEvents.length})
                            </div>
                            <DataTable rows={selectedEvents} rowKey={(r) => r.id} columns={EVENT_COLUMNS} />
                          </div>
                        </div>
                      ),
                    },
                    {
                      value: "events",
                      label: `Поток сенсоров (${allSocEvents.length})`,
                      content: (
                        <div style={{ display: "grid", gap: 10 }}>
                          <label htmlFor="soc-stream-search" className="cs-field-label">
                            Фильтр по логу SOC (IP, хост, метод, организация)
                            <input
                              id="soc-stream-search"
                              name="socStreamSearch"
                              type="search"
                              className="cs-input"
                              value={eventSearch}
                              onChange={(e) => setEventSearch(e.target.value)}
                              placeholder="Например: deploy-svc, OU-015, TLS..."
                            />
                          </label>
                          <DataTable
                            rows={filteredAllEvents}
                            rowKey={(r) => r.id}
                            columns={[
                              ...EVENT_COLUMNS,
                              { key: "scope", header: "Тикет", render: (r) => <MonoMeta>{r.scopeId}</MonoMeta> },
                              { key: "detail", header: "Подробности", render: (r) => r.detail },
                            ]}
                          />
                        </div>
                      ),
                    },
                    {
                      value: "nckci",
                      label: `НКЦКИ 187-ФЗ${selected.nckciReceipt ? " (ok)" : ""}`,
                      content: (
                        <div style={{ display: "grid", gap: 12 }}>
                          <StatusStrip
                            left={
                              <StateLine tone={selected.nckciReceipt ? "ok" : "neutral"}>
                                {selected.nckciReceipt
                                  ? `Квитанция зарегистрирована: ${selected.nckciReceipt}`
                                  : "Уведомление в НКЦКИ не отправлялось"}
                              </StateLine>
                            }
                            right={<MonoMeta>Основание: 187-ФЗ · ОУ КИИ</MonoMeta>}
                          />
                          {role === "l2" ? (
                            <form
                              style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}
                              onSubmit={(e) => {
                                e.preventDefault();
                                const clean = nckciRef.trim();
                                if (!clean) return;
                                sendNckci(selected.id, clean);
                                setNckciRef("");
                              }}
                            >
                              <label htmlFor="soc-nckci-id" className="cs-field-label" style={{ flex: "1 1 220px" }}>
                                Номер квитанции НКЦКИ
                                <input
                                  id="soc-nckci-id"
                                  name="socNckciId"
                                  className="cs-input mono"
                                  value={nckciRef}
                                  onChange={(e) => setNckciRef(e.target.value)}
                                  placeholder="НКЦКИ-2027-097"
                                />
                              </label>
                              <Button type="submit" variant="primary" disabled={!nckciRef.trim()}>
                                Зафиксировать квитанцию
                              </Button>
                            </form>
                          ) : (
                            <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                              Отправку и регистрацию уведомления НКЦКИ выполняет Наставник L2.
                            </div>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </PanelBody>
            </Panel>
          </div>
        ) : (
          <Panel>
            <PanelBody>Выберите инцидент из очереди слева.</PanelBody>
          </Panel>
        )}

        {/* RIGHT INSPECTOR RAIL: ONLY mounted for assisted incidents (never rendered in blind_no_ai) */}
        {selected && !isBlind && (
          <aside className="cs-soc-inspector-rail" aria-label="Структурированная корреляция ИИ">
            <Panel>
              <PanelHeader
                title="Корреляция ИИ (M2)"
                right={<MonoMeta>conf {selected.confidencePct}%</MonoMeta>}
              />
              <PanelBody style={{ display: "grid", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 4 }}>
                    <span style={{ color: "var(--ink-secondary)" }}>Уверенность классификации</span>
                    <strong className="mono">{selected.confidencePct}%</strong>
                  </div>
                  <div className="cs-meter-track">
                    <div
                      className={`cs-meter-fill ${selected.confidencePct >= 85 ? "ok" : ""}`}
                      style={{ width: `${selected.confidencePct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 4 }}>
                    Вывод модели по инциденту
                  </div>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>{selected.hypothesis}</p>
                </div>

                <div
                  style={{
                    paddingTop: 10,
                    borderTop: "1px solid var(--border-subtle)",
                    fontSize: 12,
                    color: "var(--ink-secondary)",
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <div>
                    <strong>Разделение класса:</strong>{" "}
                    {selected.id === "И-1042"
                      ? "Сбой доступности (истекший X.509 TLS), компрометации ПДн нет."
                      : "Внешний подбор учетных данных, утечки данных нет."}
                  </div>
                  <div>
                    <strong>Ограничение ИИ:</strong> окончательное закрытие и квитанцию НКЦКИ подписывает только наставник L2.
                  </div>
                </div>

                {role === "l2" && (
                  <Button size="sm" variant="secondary" onClick={() => setRoute("reports")}>
                    Открыть аудит промахов ИИ
                  </Button>
                )}
              </PanelBody>
            </Panel>
          </aside>
        )}
      </div>
    </div>
  );
};
