import React, { useState } from "react";
import { Icons } from "../design-system";
import {
  type ActiveRole,
  type AgentStageId,
  SANDBOX_AGENTS,
  SANDBOX_DEFECTS,
  SANDBOX_VERSIONS,
  type SocCaseItem,
  type WorkspaceId,
} from "./conceptData";

/* ==========================================================================
   CONCEPT 1: Linear Flow & Sentry Stream
   Alabaster Light (#F6F7FB) · Indigo Navigation (#4F46E5) · Deep Indigo CTA (#312E81) · Crimson Alert (#DC2626)
   Core idea: Focused active-object stage without permanent 3rd column.
   Step-by-step investigation progression + expandable evidence trace + GitHub PR diff & side-by-side probe comparison.
   ========================================================================== */

interface Props {
  workspace: WorkspaceId;
  setWorkspace: (w: WorkspaceId) => void;
  role: ActiveRole;
  cases: SocCaseItem[];
  activeCaseId: string;
  setActiveCaseId: (id: string) => void;
  onVerifyNode: (caseId: string) => void;
  onSaveManualVerdict: (caseId: string, text: string) => void;
  onCloseCase: (caseId: string) => void;
  onSendNckci: (caseId: string, ref: string) => void;
  closedCaseIds: string[];
  buildVersion: "v1.2" | "v1.3";
  setBuildVersion: (v: "v1.2" | "v1.3") => void;
  passportSigned: boolean;
  onSignPassport: () => void;
}

const STEPS = [
  { id: "facts", label: "1. Факты и доказательства" },
  { id: "plan", label: "2. План и реакция ОУ" },
  { id: "verify", label: "3. Контроль и закрытие" },
] as const;

export const ConceptOneWorkbench: React.FC<Props> = ({
  workspace,
  setWorkspace,
  role,
  cases,
  activeCaseId,
  setActiveCaseId,
  onVerifyNode,
  onSaveManualVerdict,
  onCloseCase,
  onSendNckci,
  closedCaseIds,
  buildVersion,
  setBuildVersion,
  passportSigned,
  onSignPassport,
}) => {
  const [socStep, setSocStep] = useState<(typeof STEPS)[number]["id"]>("facts");
  const [expandedEvId, setExpandedEvId] = useState<string>("ev-1");
  const [aiExpanded, setAiExpanded] = useState<boolean>(true);
  const [manualText, setManualText] = useState("");
  const [nckciDraft, setNckciDraft] = useState("НКЦКИ-2027-1042");

  // Sandbox states
  const [agentFilter, setAgentFilter] = useState<AgentStageId | "ALL">("ALL");
  const [selectedDefectId, setSelectedDefectId] = useState(SANDBOX_DEFECTS[0].id);
  const [probeRanFor, setProbeRanFor] = useState<Record<string, boolean>>({ "F-01": true });

  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0];
  const isClosed = closedCaseIds.includes(activeCase.id);

  const filteredDefects =
    agentFilter === "ALL" || agentFilter === "M3" || agentFilter === "M5"
      ? SANDBOX_DEFECTS
      : SANDBOX_DEFECTS.filter((d) => d.agent === agentFilter);
  const activeDefect = filteredDefects.find((d) => d.id === selectedDefectId) ?? filteredDefects[0];
  const buildMeta = SANDBOX_VERSIONS.find((v) => v.id === buildVersion) ?? SANDBOX_VERSIONS[0];

  return (
    <div className="cx-c1" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* Top Studio Header (Indigo Active Navigation, completely separated from red errors) */}
      <header
        style={{
          height: 54,
          padding: "0 24px",
          background: "var(--c-surface)",
          borderBottom: "1px solid var(--c-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, fontSize: 15 }}>
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                background: "var(--c-nav)",
                color: "#fff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 13,
              }}
            >
              КЩ
            </span>
            <span>КиберЩит · Поток</span>
          </div>

          <nav style={{ display: "flex", gap: 4 }} aria-label="Концепция 1 навигация">
            {[
              { id: "soc" as const, label: "Оперативный центр (AI-SOC)", icon: <Icons.Activity size={16} /> },
              { id: "sandbox" as const, label: "Полигон проверок (OmCTF-Sandbox)", icon: <Icons.Code size={16} /> },
            ].map((item) => {
              const active = workspace === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWorkspace(item.id)}
                  style={{
                    height: 36,
                    padding: "0 14px",
                    borderRadius: 6,
                    border: "none",
                    background: active ? "var(--c-nav-tint)" : "transparent",
                    color: active ? "var(--c-nav)" : "var(--c-ink-sec)",
                    fontWeight: active ? 600 : 500,
                    fontSize: 13.5,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 13, color: "var(--c-ink-sec)" }}>
          {role === "l1" && (
            <span className="cx-tag ok">
              Стажировка: допуск без ИИ сдан (5 / 6)
            </span>
          )}
          <span>{role === "l2" ? "Наставник L2 · Морозов Д.А." : "Стажер L1 · Петров А.С."}</span>
          <span style={{ color: "var(--c-ink-muted)" }}>Омск (UTC+6)</span>
        </div>
      </header>

      {/* BODY */}
      {workspace === "soc" ? (
        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: "300px minmax(0, 1fr)",
            maxWidth: 1680,
            width: "100%",
            margin: "0 auto",
          }}
        >
          {/* LEFT: Clean Linear Inbox Queue */}
          <aside
            style={{
              background: "var(--c-surface)",
              borderRight: "1px solid var(--c-border)",
              padding: "18px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 6px" }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--c-ink-sec)" }}>Входящие инциденты</span>
              <span className="cx-tag neutral">{cases.length} в смене</span>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              {cases.map((c) => {
                const selected = c.id === activeCase.id;
                const done = closedCaseIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveCaseId(c.id);
                      setExpandedEvId(c.evidence[0]?.id ?? "");
                    }}
                    style={{
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: 8,
                      border: `1px solid ${selected ? "var(--c-nav)" : "var(--c-border)"}`,
                      background: selected ? "var(--c-nav-tint)" : "var(--c-surface)",
                      cursor: "pointer",
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: selected ? "var(--c-nav)" : "var(--c-ink-muted)" }}>
                        {c.id} · {c.orgName}
                      </span>
                      {!c.hasAiSupport ? (
                        <span className="cx-tag warn">Без ИИ</span>
                      ) : done ? (
                        <span className="cx-tag ok">Закрыт</span>
                      ) : (
                        <span className="cx-tag crit">{c.severity}</span>
                      )}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "var(--c-ink)", lineHeight: 1.35 }}>
                      {c.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--c-ink-sec)" }}>
                      {done ? "Закрыто дежурным L2" : `Осталось на реакцию: ${c.slaRemainingMin} мин`}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* CENTER STAGE: Single Focused Investigation Flow (full responsive width for 1440 & 1920) */}
          <main style={{ padding: "24px 32px", maxWidth: 1460, width: "100%", display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Top Stop-Rule Notification (when AI audit missed an event & role is L2) */}
            {role === "l2" && activeCase.aiAuditStopAlert && (
              <div
                role="status"
                style={{
                  padding: "11px 16px",
                  borderRadius: 8,
                  background: "var(--c-crit-bg)",
                  border: "1px solid var(--c-crit-border)",
                  color: "var(--c-crit)",
                  fontSize: 13.5,
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <Icons.WarningAltFilled size={18} />
                <span>{activeCase.aiAuditStopAlert}</span>
              </div>
            )}

            {/* Case Header: Large Google Sans Hierarchy + Separated Timings */}
            <section style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span className="cx-tag neutral">{activeCase.kind}</span>
                    {!activeCase.hasAiSupport && (
                      <span className="cx-tag warn">Контрольный разбор без подсказок ИИ</span>
                    )}
                    {isClosed ? (
                      <span className="cx-tag ok">Инцидент закрыт</span>
                    ) : activeCase.nodeVerified ? (
                      <span className="cx-tag ok">Узел проверен и доступен</span>
                    ) : (
                      <span className="cx-tag crit">Требуется проверка и решение</span>
                    )}
                  </div>
                  <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                    {activeCase.id}: {activeCase.title}
                  </h1>
                </div>

                <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
                  {!activeCase.nodeVerified && !isClosed && (
                    <button type="button" className="cx-btn cx-btn-secondary" onClick={() => onVerifyNode(activeCase.id)}>
                      <Icons.Play size={15} />
                      Проверить узел
                    </button>
                  )}
                  {role === "l2" && !isClosed && (
                    <button
                      type="button"
                      className="cx-btn cx-btn-cta"
                      disabled={!activeCase.nodeVerified}
                      onClick={() => onCloseCase(activeCase.id)}
                    >
                      <Icons.CheckmarkFilled size={15} />
                      Закрыть инцидент
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Typographic Metric Strip (Human Readable, Clear Meaning Separation) */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 12,
                  padding: "12px 16px",
                  borderRadius: 8,
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                }}
              >
                <div>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Срок реакции (SLA)</div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>
                    {isClosed ? "Выполнено в срок" : `Осталось ${activeCase.slaRemainingMin} мин`}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Время устранения (MTTR)</div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>
                    {activeCase.mttrLabel}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>{activeCase.regionAvgMttr}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Участие наставника L2</div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{activeCase.l2AttentionMin} мин на инцидент</div>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Данные учеников скрыты на узле школы</div>
                </div>
              </div>
            </section>

            {/* Stepper Focus Switcher */}
            <div
              role="tablist"
              aria-label="Этапы расследования"
              style={{
                display: "flex",
                gap: 6,
                borderBottom: "1px solid var(--c-border)",
                paddingBottom: 2,
              }}
            >
              {STEPS.map((st) => {
                const active = socStep === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSocStep(st.id)}
                    style={{
                      padding: "10px 16px",
                      border: "none",
                      borderBottom: `2px solid ${active ? "var(--c-nav)" : "transparent"}`,
                      background: "transparent",
                      color: active ? "var(--c-nav)" : "var(--c-ink-sec)",
                      fontWeight: active ? 600 : 500,
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            {/* DYNAMIC STAGE CONTENT (Changes cleanly per step!) */}
            {socStep === "facts" && (
              <div style={{ display: "grid", gap: 16 }}>
                {/* AI Support Banner OR Blind Manual Workspace */}
                {activeCase.hasAiSupport && activeCase.aiAssessment ? (
                  <div
                    style={{
                      background: "var(--c-surface)",
                      border: "1px solid var(--c-border)",
                      borderLeft: "4px solid var(--c-nav)",
                      borderRadius: 8,
                      padding: "14px 18px",
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: 14, color: "var(--c-nav)" }}>
                        Предварительный разбор ИИ: {activeCase.aiAssessment.summary}
                      </strong>
                      <button type="button" className="cx-btn cx-btn-ghost cx-btn-sm" onClick={() => setAiExpanded(!aiExpanded)}>
                        {aiExpanded ? "Свернуть пояснение" : "Показать пояснение"}
                      </button>
                    </div>
                    {aiExpanded && (
                      <>
                        <p style={{ margin: 0, fontSize: 14, color: "var(--c-ink-sec)" }}>
                          {activeCase.aiAssessment.reasoning}
                        </p>
                        <div style={{ fontSize: 13.5, fontWeight: 500, color: "var(--c-ink)" }}>
                          Рекомендация: {activeCase.aiAssessment.recommendation}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      background: "var(--c-surface)",
                      border: "1px solid var(--c-warn-border)",
                      borderRadius: 8,
                      padding: 18,
                      display: "grid",
                      gap: 12,
                    }}
                  >
                    <strong style={{ fontSize: 15, color: "var(--c-warn)" }}>
                      Контрольный разбор без подсказок ИИ
                    </strong>
                    <p style={{ margin: 0, fontSize: 14, color: "var(--c-ink-sec)" }}>
                      В этом задании система скрывает автоматические выводы, чтобы проверить вашу самостоятельную диагностику по сырым доказательствам.
                    </p>
                    {role === "l1" ? (
                      <form
                        style={{ display: "grid", gap: 10 }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!manualText.trim()) return;
                          onSaveManualVerdict(activeCase.id, manualText.trim());
                          setManualText("");
                        }}
                      >
                        <textarea
                          aria-label="Собственный вывод по доказательствам"
                          rows={3}
                          value={manualText}
                          onChange={(e) => setManualText(e.target.value)}
                          placeholder="Сформулируйте причину инцидента по журналу SSH и предложите правило защиты..."
                          style={{
                            padding: 12,
                            borderRadius: 6,
                            border: "1px solid var(--c-border-strong)",
                            fontSize: 14,
                          }}
                        />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
                            {activeCase.l1Hypothesis ? `Передано L2: ${activeCase.l1Hypothesis}` : "Ожидает вашего заключения"}
                          </span>
                          <button type="submit" className="cx-btn cx-btn-cta" disabled={!manualText.trim()}>
                            Отправить заключение наставнику L2
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div style={{ fontSize: 14 }}>
                        <strong>Заключение стажера L1:</strong>{" "}
                        {activeCase.l1Hypothesis || "Стажер еще оформляет разбор без помощи ИИ."}
                      </div>
                    )}
                  </div>
                )}

                {/* Sentry-style Interactive Evidence Breadcrumbs (Single Source of Truth, NO duplicate tables) */}
                <div
                  style={{
                    background: "var(--c-surface)",
                    border: "1px solid var(--c-border)",
                    borderRadius: 8,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      padding: "12px 18px",
                      borderBottom: "1px solid var(--c-border)",
                      background: "var(--c-surface-alt)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>Лента доказательств и откликов ({activeCase.evidence.length})</strong>
                    <span style={{ fontSize: 12.5, color: "var(--c-ink-muted)" }}>
                      Нажмите на событие для просмотра сырых полей
                    </span>
                  </div>
                  <div>
                    {activeCase.evidence.map((ev) => {
                      const open = expandedEvId === ev.id;
                      return (
                        <div key={ev.id} style={{ borderBottom: "1px solid var(--c-border)" }}>
                          <button
                            type="button"
                            onClick={() => setExpandedEvId(open ? "" : ev.id)}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              padding: "13px 18px",
                              background: open ? "var(--c-nav-tint)" : "transparent",
                              border: "none",
                              cursor: "pointer",
                              display: "grid",
                              gridTemplateColumns: "78px 180px minmax(0, 1fr) auto",
                              gap: 14,
                              alignItems: "center",
                            }}
                          >
                            <span style={{ fontSize: 13, color: "var(--c-ink-muted)", fontWeight: 500 }}>{ev.time}</span>
                            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--c-ink-sec)" }}>{ev.source}</span>
                            <span style={{ fontSize: 14, fontWeight: 600, color: "var(--c-ink)" }}>{ev.headline}</span>
                            <span className={`cx-tag ${ev.severity === "critical" ? "crit" : ev.severity === "warning" ? "warn" : ev.severity === "ok" ? "ok" : "neutral"}`}>
                              {ev.node}
                            </span>
                          </button>
                          {open && (
                            <div style={{ padding: "0 18px 16px 96px", display: "grid", gap: 10 }}>
                              <div style={{ fontSize: 13.5, color: "var(--c-ink-sec)" }}>{ev.summary}</div>
                              <div className="cx-code-block">{ev.rawPayload}</div>
                              <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
                                {ev.details.map((d) => (
                                  <span key={d.label}>
                                    <span style={{ color: "var(--c-ink-muted)" }}>{d.label}: </span>
                                    <strong>{d.value}</strong>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {socStep === "plan" && (
              <div
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 20,
                  display: "grid",
                  gap: 16,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>План действий для организации ({activeCase.orgName})</h2>
                  <span style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
                    Последний ответ: {activeCase.orgReplyTime}
                  </span>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  {activeCase.planSteps.map((step, idx) => (
                    <div
                      key={step.id}
                      style={{
                        padding: "12px 14px",
                        borderRadius: 6,
                        border: "1px solid var(--c-border)",
                        background: "var(--c-surface-alt)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 500 }}>
                        {idx + 1}. {step.title}
                      </div>
                      <span className={`cx-tag ${step.status === "done" ? "ok" : "warn"}`}>
                        {step.status === "done" ? `Выполнено (${step.owner})` : `Ожидает (${step.owner})`}
                      </span>
                    </div>
                  ))}
                </div>
                {activeCase.orgReplyText && (
                  <div style={{ padding: "12px 14px", borderRadius: 6, background: "var(--c-ok-bg)", border: "1px solid var(--c-ok-border)", fontSize: 14 }}>
                    <strong>Подтверждение от учреждения:</strong> {activeCase.orgReplyText} ({activeCase.orgReplyTime})
                  </div>
                )}
                {role === "l1" && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--c-border)", paddingTop: 12 }}>
                    <span style={{ fontSize: 13.5, color: "var(--c-ink-sec)" }}>
                      <strong>Вердикт стажера L1:</strong> {activeCase.l1Hypothesis || "Подготовьте вывод перед передачей наставнику"}
                    </span>
                    <button type="button" className="cx-btn cx-btn-cta" onClick={() => setSocStep("verify")}>
                      Передать наставнику L2
                    </button>
                  </div>
                )}
              </div>
            )}

            {socStep === "verify" && (
              <div
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 20,
                  display: "grid",
                  gap: 16,
                }}
              >
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Итоговая проверка восстановления и уведомление по 187-ФЗ</h2>
                <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
                  <span className={`cx-tag ${activeCase.nodeVerified ? "ok" : "warn"}`}>
                    {activeCase.nodeVerified ? "Контрольный зонд SOC: узел работает штатно" : "Узел еще не перепроверен"}
                  </span>
                  {!activeCase.nodeVerified && (
                    <button type="button" className="cx-btn cx-btn-secondary" onClick={() => onVerifyNode(activeCase.id)}>
                      Запустить живую проверку узла
                    </button>
                  )}
                </div>
                {role === "l2" ? (
                  <form
                    style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap", borderTop: "1px solid var(--c-border)", paddingTop: 14 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      onSendNckci(activeCase.id, nckciDraft);
                    }}
                  >
                    <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600, flex: "1 1 240px" }}>
                      Регистрация уведомления в НКЦКИ (187-ФЗ)
                      <input
                        value={nckciDraft}
                        onChange={(e) => setNckciDraft(e.target.value)}
                        style={{ height: 36, padding: "0 12px", borderRadius: 6, border: "1px solid var(--c-border-strong)", fontSize: 14 }}
                      />
                    </label>
                    <button type="submit" className="cx-btn cx-btn-secondary">
                      Зафиксировать квитанцию НКЦКИ
                    </button>
                  </form>
                ) : (
                  <div style={{ fontSize: 13.5, color: "var(--c-ink-sec)" }}>
                    Итоговое закрытие тикета и отправку в НКЦКИ выполняет Наставник L2 после вашей первичной оценки.
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      ) : (
        /* SANDBOX IN CONCEPT 1: Agent Pipeline Bar (M3-M5/L1) + GitHub PR Code Review & Side-by-Side Probe v1.2 vs v1.3 */
        <main style={{ flex: 1, padding: "22px 28px", maxWidth: 1580, width: "100%", margin: "0 auto", display: "grid", gap: 18, alignContent: "start" }}>
          {/* Top Pipeline + Version Control Bar */}
          <section
            style={{
              background: "var(--c-surface)",
              border: "1px solid var(--c-border)",
              borderRadius: 8,
              padding: "16px 20px",
              display: "grid",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: 12.5, color: "var(--c-ink-muted)" }}>Портал расписания · Омский ИТ-колледж</div>
                <h1 style={{ margin: "2px 0 0", fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em" }}>
                  {buildMeta.title}
                </h1>
              </div>

              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ display: "inline-flex", border: "1px solid var(--c-border-strong)", borderRadius: 6, overflow: "hidden" }}>
                  {SANDBOX_VERSIONS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setBuildVersion(v.id)}
                      style={{
                        height: 36,
                        padding: "0 14px",
                        border: "none",
                        background: buildVersion === v.id ? "var(--c-nav)" : "var(--c-surface)",
                        color: buildVersion === v.id ? "#fff" : "var(--c-ink-sec)",
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      {v.id} ({v.openCriticalCount === 0 ? "Чистая" : `${v.openCriticalCount} крит.`})
                    </button>
                  ))}
                </div>

                {role === "l2" && (
                  <button
                    type="button"
                    className="cx-btn cx-btn-cta"
                    disabled={!buildMeta.passportReady || passportSigned}
                    onClick={onSignPassport}
                  >
                    <Icons.CertificateCheck size={16} />
                    {passportSigned ? "КиберПаспорт выдан (КП-031)" : "Выдать КиберПаспорт КП-031"}
                  </button>
                )}
              </div>
            </div>

            {/* 4-Stage Real Pipeline Cards (M3 -> M4 -> L1 -> M5) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
              {SANDBOX_AGENTS.map((ag) => {
                const selected = agentFilter === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setAgentFilter(selected ? "ALL" : ag.id)}
                    style={{
                      textAlign: "left",
                      padding: "11px 14px",
                      borderRadius: 6,
                      border: `1px solid ${selected ? "var(--c-nav)" : "var(--c-border)"}`,
                      background: selected ? "var(--c-nav-tint)" : "var(--c-surface-alt)",
                      cursor: "pointer",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: selected ? "var(--c-nav)" : "var(--c-ink)" }}>
                      {ag.shortTitle}
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--c-ink-sec)" }}>{ag.statusLabel}</div>
                    <div style={{ fontSize: 11.5, color: "var(--c-ink-muted)" }}>{ag.metricsLabel}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Split Review Workspace: Left File Findings + Right Code Context + Side-by-Side Live v1.2 vs v1.3 Comparison */}
          <div style={{ display: "grid", gridTemplateColumns: "340px minmax(0, 1fr)", gap: 18, alignItems: "start" }}>
            <aside
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              <div style={{ padding: "12px 16px", background: "var(--c-surface-alt)", borderBottom: "1px solid var(--c-border)", fontWeight: 600, fontSize: 13.5 }}>
                Измененные файлы и уязвимости ({filteredDefects.length})
              </div>
              {filteredDefects.map((def) => {
                const active = def.id === activeDefect.id;
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => setSelectedDefectId(def.id)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "13px 16px",
                      border: "none",
                      borderBottom: "1px solid var(--c-border)",
                      borderLeft: `3px solid ${active ? "var(--c-nav)" : "transparent"}`,
                      background: active ? "var(--c-nav-tint)" : "transparent",
                      cursor: "pointer",
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--c-ink-sec)" }}>{def.agentLabel}</span>
                      <span className={`cx-tag ${def.severity === "Критичная" ? "crit" : "warn"}`}>{def.severity}</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--c-ink)" }}>{def.title}</div>
                    <div style={{ fontSize: 12.5, color: "var(--c-ink-muted)", fontFamily: "var(--font-mono)" }}>
                      {def.filePath}:{def.lineStart}
                    </div>
                  </button>
                );
              })}
            </aside>

            <section style={{ display: "grid", gap: 16, minWidth: 0 }}>
              {/* PR Code Diff with Context */}
              <div className="cx-diff-frame">
                <div className="cx-diff-hdr">
                  <span>
                    {activeDefect.filePath} · Правка агента M5
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {buildVersion === "v1.2" && (
                      <button type="button" className="cx-btn cx-btn-cta cx-btn-sm" onClick={() => setBuildVersion("v1.3")}>
                        Применить патч M5 -&gt; v1.3
                      </button>
                    )}
                    <span className={`cx-tag ${buildVersion === "v1.3" ? "ok" : "warn"}`}>
                      {buildVersion === "v1.3" ? "Применено в v1.3" : "Ожидает сборки v1.3"}
                    </span>
                  </div>
                </div>
                <div style={{ padding: "12px 16px", background: "var(--c-surface)", borderBottom: "1px solid var(--c-border)", fontFamily: "var(--font-sans)", fontSize: 14 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{activeDefect.title}</div>
                  <div style={{ color: "var(--c-ink-sec)" }}>{activeDefect.riskSummary}</div>
                </div>
                <div>
                  {activeDefect.contextBefore.map((line, i) => (
                    <div key={i} className="cx-diff-row">
                      <span className="cx-diff-ln">{activeDefect.lineStart + i}</span>
                      <span />
                      <span>{line}</span>
                    </div>
                  ))}
                  <div className="cx-diff-row del">
                    <span className="cx-diff-ln">{activeDefect.lineStart + activeDefect.contextBefore.length}</span>
                    <span>-</span>
                    <span>{activeDefect.removedLine}</span>
                  </div>
                  <div className="cx-diff-row add">
                    <span className="cx-diff-ln">{activeDefect.lineStart + activeDefect.contextBefore.length}</span>
                    <span>+</span>
                    <span>{activeDefect.addedLine}</span>
                  </div>
                  {activeDefect.contextAfter.map((line, i) => (
                    <div key={i} className="cx-diff-row">
                      <span className="cx-diff-ln">{activeDefect.lineStart + activeDefect.contextBefore.length + i + 1}</span>
                      <span />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Side-by-Side Live Proof Comparison: v1.2 vs v1.3 */}
              <div
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 18,
                  display: "grid",
                  gap: 14,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <strong style={{ fontSize: 15 }}>Сопоставление контрольной проверки стенда: v1.2 против v1.3</strong>
                    <div style={{ fontSize: 13, color: "var(--c-ink-sec)", marginTop: 2 }}>
                      Запрос: <code>{activeDefect.probeRequest.method} {activeDefect.probeRequest.endpoint}</code> ({activeDefect.probeRequest.headers})
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cx-btn cx-btn-cta"
                    onClick={() => setProbeRanFor((prev) => ({ ...prev, [activeDefect.id]: true }))}
                  >
                    <Icons.Play size={15} />
                    Запустить проверку v1.2 и v1.3
                  </button>
                </div>

                {probeRanFor[activeDefect.id] ? (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div style={{ padding: 14, borderRadius: 6, background: "var(--c-crit-bg)", border: "1px solid var(--c-crit-border)", display: "grid", gap: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ color: "var(--c-crit)" }}>Сборка v1.2 · {activeDefect.responseV12.statusCode}</strong>
                        <span className="cx-tag crit">{activeDefect.responseV12.verdict}</span>
                      </div>
                      <pre className="cx-code-block" style={{ margin: 0 }}>{activeDefect.responseV12.body}</pre>
                    </div>
                    <div style={{ padding: 14, borderRadius: 6, background: "var(--c-ok-bg)", border: "1px solid var(--c-ok-border)", display: "grid", gap: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ color: "var(--c-ok)" }}>Сборка v1.3 · {activeDefect.responseV13.statusCode}</strong>
                        <span className="cx-tag ok">{activeDefect.responseV13.verdict}</span>
                      </div>
                      <pre className="cx-code-block" style={{ margin: 0 }}>{activeDefect.responseV13.body}</pre>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 13.5, color: "var(--c-ink-muted)" }}>
                    Нажмите «Запустить проверку», чтобы сравнить реакцию уязвимой и исправленной сборок.
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      )}
    </div>
  );
};
