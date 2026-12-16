import React, { useState } from "react";
import { Icons } from "../design-system";
import {
  type ActiveRole,
  SANDBOX_AGENTS,
  SANDBOX_DEFECTS,
  SANDBOX_VERSIONS,
  type SocCaseItem,
  type WorkspaceId,
} from "./conceptData";

/* ==========================================================================
   CONCEPT 3: Figma Panels + Tactile Case Workbench
   Warm Stone (#F1EDE5) · Sapphire Navigation (#1D4ED8) · Pine Teal CTA (#0F766E) · Ruby Alert (#B91C1C)
   Core idea: Manageable collapsible properties panel + deep evidence & checklist canvas.
   AI-SOC separates case document (interactive plan, selectable evidence, L1 verdict/AI note) from collapsible right Properties Inspector.
   Sandbox turns release gate into live 4-invariant Passport Readiness Matrix + 3-step proof canvas.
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

export const ConceptThreeWorkbench: React.FC<Props> = ({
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
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [selectedEvId, setSelectedEvId] = useState("ev-1");
  const [aiAccepted, setAiAccepted] = useState(true);
  const [manualText, setManualText] = useState("");
  const [nckciDraft, setNckciDraft] = useState("НКЦКИ-2027-1042");
  const [selectedDefectId, setSelectedDefectId] = useState(SANDBOX_DEFECTS[0].id);

  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0];
  const isClosed = closedCaseIds.includes(activeCase.id);
  const selectedEv = activeCase.evidence.find((e) => e.id === selectedEvId) ?? activeCase.evidence[0];

  const activeDefect = SANDBOX_DEFECTS.find((d) => d.id === selectedDefectId) ?? SANDBOX_DEFECTS[0];
  const buildMeta = SANDBOX_VERSIONS.find((v) => v.id === buildVersion) ?? SANDBOX_VERSIONS[0];

  const passportChecks = [
    { label: "1. Подтвержден домен и допуск (M3)", ok: true },
    { label: "2. Критичные уязвимости устранены (M4 / v1.3)", ok: buildVersion === "v1.3" },
    { label: "3. Ручная регрессия пройдена стажером (L1)", ok: buildVersion === "v1.3" },
    { label: "4. Повторный тест выполнен (M5)", ok: buildVersion === "v1.3" },
  ];

  return (
    <div className="cx-c3" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* Warm Editorial Workspace Bar */}
      <header
        style={{
          height: 54,
          padding: "0 20px",
          background: "var(--c-surface)",
          borderBottom: "1px solid var(--c-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 15.5, display: "flex", alignItems: "center", gap: 9 }}>
            <Icons.Security size={18} style={{ color: "var(--c-cta)" }} />
            <span>КиберЩит · Кейс-Студия</span>
          </div>

          <nav style={{ display: "flex", gap: 6 }} aria-label="Концепция 3 навигация">
            {[
              { id: "soc" as const, label: "Протокол инцидентов (AI-SOC)" },
              { id: "sandbox" as const, label: "Матрица паспорта (OmCTF-Sandbox)" },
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
                    border: `1px solid ${active ? "var(--c-nav)" : "transparent"}`,
                    background: active ? "var(--c-nav-tint)" : "transparent",
                    color: active ? "var(--c-nav)" : "var(--c-ink-sec)",
                    fontWeight: active ? 600 : 500,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
            {role === "l2" ? "Наставник L2 · Морозов Д.А." : "Стажер L1 · Петров А.С."}
          </span>
          <button
            type="button"
            className="cx-btn cx-btn-ghost cx-btn-sm"
            onClick={() => setInspectorOpen(!inspectorOpen)}
          >
            <Icons.ArrowsHorizontal size={14} />
            {inspectorOpen ? "Скрыть инспектор" : "Показать инспектор"}
          </button>
        </div>
      </header>

      {workspace === "soc" ? (
        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: inspectorOpen ? "260px minmax(0, 1fr) 330px" : "260px minmax(0, 1fr)",
            maxWidth: 1840,
            width: "100%",
            margin: "0 auto",
          }}
        >
          {/* Left Panel: Cases & L1 Practice Context */}
          <aside
            style={{
              background: "var(--c-surface-alt)",
              borderRight: "1px solid var(--c-border)",
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>ДЕЛА НА СМЕНЕ</div>
            <div style={{ display: "grid", gap: 8 }}>
              {cases.map((c) => {
                const active = c.id === activeCase.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveCaseId(c.id);
                      setSelectedEvId(c.evidence[0]?.id ?? "");
                    }}
                    style={{
                      textAlign: "left",
                      padding: "11px 12px",
                      borderRadius: 7,
                      border: `1px solid ${active ? "var(--c-nav)" : "var(--c-border)"}`,
                      background: active ? "var(--c-surface)" : "transparent",
                      cursor: "pointer",
                      display: "grid",
                      gap: 5,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <strong style={{ color: active ? "var(--c-nav)" : "var(--c-ink-sec)" }}>{c.id}</strong>
                      <span style={{ color: !c.hasAiSupport ? "var(--c-warn)" : "var(--c-crit)", fontWeight: 600 }}>
                        {!c.hasAiSupport ? "Без ИИ" : c.severity}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.35 }}>{c.orgName}</div>
                    <div style={{ fontSize: 12.5, color: "var(--c-ink-sec)" }}>{c.stageLabel}</div>
                  </button>
                );
              })}
            </div>

            {role === "l1" ? (
              <div
                style={{
                  marginTop: "auto",
                  padding: 12,
                  borderRadius: 7,
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  display: "grid",
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-cta)" }}>МОЯ АТТЕСТАЦИЯ</div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Итог без ИИ: 5 / 6 (Зачтено)</div>
                <div style={{ fontSize: 12, color: "var(--c-ink-sec)" }}>Слепая перепроверка пройдена</div>
              </div>
            ) : (
              <div
                style={{
                  marginTop: "auto",
                  padding: 12,
                  borderRadius: 7,
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  display: "grid",
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-crit)" }}>КОНТРОЛЬ КАЧЕСТВА ИИ</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Автозакрытие фона на паузе</div>
                <div style={{ fontSize: 12, color: "var(--c-ink-sec)" }}>
                  Обнаружено 1 пропущенное медленное сканирование в выборке аудита.
                </div>
              </div>
            )}
          </aside>

          {/* Center Tactile Case Canvas */}
          <main style={{ padding: "24px 28px", display: "grid", gap: 18, alignContent: "start" }}>
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span className="cx-tag nav">{activeCase.orgName}</span>
                <span className="cx-tag neutral">{activeCase.kind}</span>
                {!activeCase.hasAiSupport && <span className="cx-tag warn">Контроль без ИИ</span>}
              </div>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>
                {activeCase.id} · {activeCase.title}
              </h1>
            </div>

            {/* AI Verdict Accept/Dismiss OR Manual Blind Block */}
            {activeCase.hasAiSupport && activeCase.aiAssessment ? (
              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: "16px 18px",
                  display: "grid",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <strong style={{ fontSize: 15 }}>Гипотеза ассистента ИИ: {activeCase.aiAssessment.summary}</strong>
                  <button type="button" className="cx-btn cx-btn-ghost cx-btn-sm" style={{ flexShrink: 0 }} onClick={() => setAiAccepted(!aiAccepted)}>
                    {aiAccepted ? "Включено в решение" : "Принять в решение"}
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: "var(--c-ink-sec)" }}>{activeCase.aiAssessment.reasoning}</p>
              </section>
            ) : (
              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-warn-border)",
                  borderRadius: 8,
                  padding: 18,
                  display: "grid",
                  gap: 10,
                }}
              >
                <strong style={{ fontSize: 15, color: "var(--c-warn)" }}>
                  Самостоятельный разбор без подсказок ИИ
                </strong>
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
                      aria-label="Самостоятельное заключение"
                      rows={3}
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder="Укажите корневую причину перебора и меры защиты для колледжа..."
                      style={{
                        padding: 12,
                        borderRadius: 6,
                        border: "1px solid var(--c-border-strong)",
                        background: "var(--c-surface)",
                        fontSize: 14,
                      }}
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
                        {activeCase.l1Hypothesis || "Заключение пока не зафиксировано"}
                      </span>
                      <button type="submit" className="cx-btn cx-btn-cta" disabled={!manualText.trim()}>
                        Отправить вердикт наставнику
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ fontSize: 14 }}>
                    <strong>Представлено стажером:</strong> {activeCase.l1Hypothesis || "Ожидается заполнение бланка L1."}
                  </div>
                )}
              </section>
            )}

            {/* Split Evidence Matrix: Clickable Artifacts -> Detail Viewer */}
            <section
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                display: "grid",
                gridTemplateColumns: "280px minmax(0, 1fr)",
                overflow: "hidden",
              }}
            >
              <div style={{ borderRight: "1px solid var(--c-border)", background: "var(--c-surface-alt)" }}>
                <div style={{ padding: "11px 14px", fontWeight: 700, fontSize: 12.5, borderBottom: "1px solid var(--c-border)", color: "var(--c-ink-muted)" }}>
                  ДОКАЗАТЕЛЬСТВА И ОТКЛИКИ
                </div>
                {activeCase.evidence.map((ev) => {
                  const selected = ev.id === selectedEv.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEvId(ev.id)}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "11px 14px",
                        border: "none",
                        borderBottom: "1px solid var(--c-border)",
                        background: selected ? "var(--c-surface)" : "transparent",
                        cursor: "pointer",
                        display: "grid",
                        gap: 3,
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 600, color: selected ? "var(--c-nav)" : "var(--c-ink-muted)" }}>
                        {ev.time} · {ev.source}
                      </span>
                      <span style={{ fontSize: 13.5, fontWeight: 600 }}>{ev.headline}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ padding: 18, display: "grid", gap: 12, alignContent: "start" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: 15 }}>{selectedEv.headline}</strong>
                  <span className="cx-tag neutral">{selectedEv.node}</span>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: "var(--c-ink-sec)" }}>{selectedEv.summary}</p>
                <div className="cx-code-block">{selectedEv.rawPayload}</div>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13.5 }}>
                  {selectedEv.details.map((d) => (
                    <span key={d.label}>
                      <span style={{ color: "var(--c-ink-muted)" }}>{d.label}: </span>
                      <strong>{d.value}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Interactive Remediation Steps */}
            <section
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                padding: 18,
                display: "grid",
                gap: 10,
              }}
            >
              <strong style={{ fontSize: 15 }}>Шаги устранения на узле учреждения</strong>
              {activeCase.planSteps.map((st, idx) => (
                <div key={st.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--c-border)" }}>
                  <span style={{ fontSize: 14 }}>{idx + 1}. {st.title}</span>
                  <span className={`cx-tag ${st.status === "done" ? "ok" : "warn"}`}>
                    {st.status === "done" ? "Подтверждено" : "В работе у ОУ"}
                  </span>
                </div>
              ))}
            </section>
          </main>

          {/* Right Figma-like Collapsible Properties & Decision Inspector */}
          {inspectorOpen && (
            <aside
              style={{
                background: "var(--c-surface-alt)",
                borderLeft: "1px solid var(--c-border)",
                padding: 18,
                display: "grid",
                gap: 16,
                alignContent: "start",
              }}
            >
              <div style={{ display: "grid", gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>ДЕЙСТВИЯ ПО ДЕЛУ</div>
                {!activeCase.nodeVerified && !isClosed && (
                  <button type="button" className="cx-btn cx-btn-secondary" onClick={() => onVerifyNode(activeCase.id)}>
                    Проверить доступность узла
                  </button>
                )}
                {role === "l2" && !isClosed && (
                  <button
                    type="button"
                    className="cx-btn cx-btn-cta"
                    disabled={!activeCase.nodeVerified}
                    onClick={() => onCloseCase(activeCase.id)}
                  >
                    <Icons.CheckmarkFilled size={16} />
                    Подтвердить и закрыть
                  </button>
                )}
                <div className={`cx-tag ${isClosed ? "ok" : activeCase.nodeVerified ? "ok" : "warn"}`}>
                  {isClosed ? "Дело закрыто" : activeCase.nodeVerified ? "Узел проверен (TLS 1.3)" : "Ожидается проверка узла"}
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--c-border)", paddingTop: 14, display: "grid", gap: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>РАЗДЕЛЕНИЕ ВРЕМЕНИ</div>
                <div style={{ padding: 10, borderRadius: 6, background: "var(--c-surface)", border: "1px solid var(--c-border)" }}>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Норматив реакции (SLA)</div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {isClosed ? "Выполнен" : `Осталось ${activeCase.slaRemainingMin} мин`}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: "var(--c-surface)", border: "1px solid var(--c-border)" }}>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Длительность / MTTR</div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{activeCase.mttrLabel}</div>
                  <div style={{ fontSize: 11.5, color: "var(--c-ink-sec)", marginTop: 2 }}>{activeCase.regionAvgMttr}</div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: "var(--c-surface)", border: "1px solid var(--c-border)" }}>
                  <div style={{ fontSize: 12, color: "var(--c-ink-muted)" }}>Время наставника L2</div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{activeCase.l2AttentionMin} мин (из недельного лимита)</div>
                </div>
              </div>

              {role === "l2" && (
                <form
                  style={{ borderTop: "1px solid var(--c-border)", paddingTop: 14, display: "grid", gap: 8 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSendNckci(activeCase.id, nckciDraft);
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>УВЕДОМЛЕНИЕ НКЦКИ (187-ФЗ)</div>
                  <input
                    aria-label="Номер квитанции НКЦКИ"
                    value={nckciDraft}
                    onChange={(e) => setNckciDraft(e.target.value)}
                    style={{
                      height: 34,
                      padding: "0 10px",
                      borderRadius: 6,
                      border: "1px solid var(--c-border-strong)",
                      background: "var(--c-surface)",
                      fontSize: 13.5,
                    }}
                  />
                  <button type="submit" className="cx-btn cx-btn-secondary cx-btn-sm">
                    Зарегистрировать квитанцию
                  </button>
                </form>
              )}
            </aside>
          )}
        </div>
      ) : (
        /* SANDBOX IN CONCEPT 3: Case Matrix + 3-Step Evidence + Passport Readiness Checklist Inspector */
        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: inspectorOpen ? "290px minmax(0, 1fr) 330px" : "290px minmax(0, 1fr)",
            maxWidth: 1840,
            width: "100%",
            margin: "0 auto",
          }}
        >
          {/* Left Stage & Findings Tree */}
          <aside
            style={{
              background: "var(--c-surface-alt)",
              borderRight: "1px solid var(--c-border)",
              padding: 16,
              display: "grid",
              gap: 14,
              alignContent: "start",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>АГЕНТЫ КОНВЕЙЕРА</div>
            <div style={{ display: "grid", gap: 6 }}>
              {SANDBOX_AGENTS.map((a) => (
                <div key={a.id} style={{ padding: "8px 10px", borderRadius: 6, background: "var(--c-surface)", border: "1px solid var(--c-border)" }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{a.shortTitle}</div>
                  <div style={{ fontSize: 12, color: "var(--c-ink-sec)" }}>{a.statusLabel}</div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>ВЫЯВЛЕННЫЕ ПРОБЛЕМЫ</div>
            <div style={{ display: "grid", gap: 6 }}>
              {SANDBOX_DEFECTS.map((d) => {
                const active = d.id === activeDefect.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDefectId(d.id)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 6,
                      border: `1px solid ${active ? "var(--c-nav)" : "var(--c-border)"}`,
                      background: active ? "var(--c-surface)" : "transparent",
                      cursor: "pointer",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <strong style={{ color: "var(--c-nav)" }}>{d.agent}</strong>
                      <span style={{ color: d.severity === "Критичная" ? "var(--c-crit)" : "var(--c-warn)", fontWeight: 600 }}>{d.severity}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{d.title}</div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center 3-Step Verification Canvas */}
          <main style={{ padding: "24px 28px", display: "grid", gap: 16, alignContent: "start" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <span className="cx-tag nav">{activeDefect.agentLabel}</span>
                <h1 style={{ margin: "6px 0 0", fontSize: 21, fontWeight: 700 }}>{activeDefect.title}</h1>
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                {SANDBOX_VERSIONS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setBuildVersion(v.id)}
                    className="cx-btn cx-btn-sm"
                    style={{
                      background: buildVersion === v.id ? "var(--c-nav)" : "var(--c-surface)",
                      color: buildVersion === v.id ? "#fff" : "var(--c-ink)",
                      borderColor: buildVersion === v.id ? "var(--c-nav)" : "var(--c-border-strong)",
                    }}
                  >
                    Сборка {v.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 1: Code Context & M5 Patch */}
            <div className="cx-diff-frame">
              <div className="cx-diff-hdr">
                <span>Шаг 1 · Место в коде и исправление M5 ({activeDefect.filePath})</span>
                <span style={{ color: "var(--c-ink-sec)" }}>Строка {activeDefect.lineStart}</span>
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
              </div>
            </div>

            {/* Step 2: Verification Outcome on Active Build */}
            <section
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                padding: 18,
                display: "grid",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: 15 }}>Шаг 2 · Поведение стенда на выбранной сборке ({buildVersion})</strong>
                <span className={`cx-tag ${buildVersion === "v1.3" ? "ok" : "crit"}`}>
                  {buildVersion === "v1.3" ? activeDefect.responseV13.verdict : activeDefect.responseV12.verdict}
                </span>
              </div>
              <div style={{ fontSize: 13.5, color: "var(--c-ink-sec)" }}>
                Запрос проверки: <code>{activeDefect.probeRequest.method} {activeDefect.probeRequest.endpoint}</code>
              </div>
              <pre className="cx-code-block" style={{ margin: 0 }}>
                {buildVersion === "v1.3"
                  ? `${activeDefect.responseV13.statusCode}\n${activeDefect.responseV13.body}`
                  : `${activeDefect.responseV12.statusCode}\n${activeDefect.responseV12.body}`}
              </pre>
            </section>

            {/* Step 3: Risk Justification & Direct Apply Patch M5 */}
            <section
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                padding: 18,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                flexWrap: "wrap",
              }}
            >
              <div style={{ maxWidth: 680 }}>
                <strong style={{ fontSize: 15 }}>Шаг 3 · Риск и рекомендация по выпуску</strong>
                <div style={{ fontSize: 13.5, color: "var(--c-ink-sec)", marginTop: 4 }}>{activeDefect.riskSummary}</div>
              </div>
              {buildVersion === "v1.2" ? (
                <button type="button" className="cx-btn cx-btn-cta" onClick={() => setBuildVersion("v1.3")}>
                  Применить патч M5 -&gt; v1.3
                </button>
              ) : (
                <span className="cx-tag ok">Регрессия пройдена в сборке v1.3</span>
              )}
            </section>
          </main>

          {/* Right Figma Inspector: Live 4-Condition Passport Readiness Matrix */}
          {inspectorOpen && (
            <aside
              style={{
                background: "var(--c-surface-alt)",
                borderLeft: "1px solid var(--c-border)",
                padding: 18,
                display: "grid",
                gap: 16,
                alignContent: "start",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)" }}>
                ГОТОВНОСТЬ К КИБЕРПАСПОРТУ
              </div>

              <div style={{ display: "grid", gap: 8 }}>
                {passportChecks.map((chk) => (
                  <div
                    key={chk.label}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 6,
                      background: "var(--c-surface)",
                      border: `1px solid ${chk.ok ? "var(--c-ok-border)" : "var(--c-border)"}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 13,
                    }}
                  >
                    <span>{chk.label}</span>
                    <strong style={{ color: chk.ok ? "var(--c-ok)" : "var(--c-warn)" }}>
                      {chk.ok ? "Готово" : "Ждет"}
                    </strong>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: "1px solid var(--c-border)", paddingTop: 14, display: "grid", gap: 10 }}>
                <div style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
                  {buildMeta.passportReady
                    ? "Сборка v1.3 прошла все проверки безопасности."
                    : "Переключите сборку на v1.3 после применения патча, чтобы разрешить выпуск паспорта."}
                </div>

                {role === "l2" && (
                  <button
                    type="button"
                    className="cx-btn cx-btn-cta"
                    disabled={!buildMeta.passportReady || passportSigned}
                    onClick={onSignPassport}
                  >
                    <Icons.CertificateCheck size={16} />
                    {passportSigned ? "КиберПаспорт выдан (КП-031)" : "Выпустить КиберПаспорт КП-031"}
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
