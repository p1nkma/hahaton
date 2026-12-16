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
   CONCEPT 2: Grafana Explore + Burp Suite Dark Observatory
   Obsidian (#0B0F17) · Cyan Navigation (#38BDF8) · Royal Blue CTA (#2563EB) · Carmine Alert (#FB7185)
   Core idea: High-contrast telemetry & network/request-response observatory.
   AI-SOC uses Grafana Explore timeline + event stream + raw frame inspector + action strip.
   Sandbox works like Burp Repeater (live request editor -> response against v1.2 vs v1.3 + M5 patch view).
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

const TIMELINE_BUCKETS = [
  { label: "09:15", count: 1, crit: 0 },
  { label: "09:18", count: 4, crit: 4 },
  { label: "09:21", count: 1, crit: 0 },
  { label: "09:24", count: 2, crit: 0 },
  { label: "09:28", count: 2, crit: 0 },
  { label: "09:31", count: 6, crit: 5 },
];

export const ConceptTwoWorkbench: React.FC<Props> = ({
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
  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0];
  const [catFilter, setCatFilter] = useState<string>("all");
  const [selectedEvId, setSelectedEvId] = useState<string>(activeCase.evidence[0]?.id ?? "");
  const [manualInput, setManualInput] = useState("");
  const [nckciInput, setNckciInput] = useState("НКЦКИ-2027-1042");

  // Burp Repeater Sandbox state
  const [selectedDefectId, setSelectedDefectId] = useState<string>(SANDBOX_DEFECTS[0].id);
  const [repeaterPayload, setRepeaterPayload] = useState<string>("");
  const [repeaterResponse, setRepeaterResponse] = useState<{ ver: "v1.2" | "v1.3"; status: string; verdict: string; body: string } | null>(null);

  const isClosed = closedCaseIds.includes(activeCase.id);
  const visibleEvidence = activeCase.evidence.filter((e) => catFilter === "all" || e.category === catFilter);
  const selectedEv = visibleEvidence.find((e) => e.id === selectedEvId) ?? visibleEvidence[0] ?? activeCase.evidence[0];

  const activeDefect = SANDBOX_DEFECTS.find((d) => d.id === selectedDefectId) ?? SANDBOX_DEFECTS[0];
  const buildMeta = SANDBOX_VERSIONS.find((v) => v.id === buildVersion) ?? SANDBOX_VERSIONS[0];

  const activeResponse =
    repeaterResponse && repeaterResponse.ver === buildVersion
      ? repeaterResponse
      : {
          ver: buildVersion,
          status: buildVersion === "v1.2" ? activeDefect.responseV12.statusCode : activeDefect.responseV13.statusCode,
          verdict: buildVersion === "v1.2" ? activeDefect.responseV12.verdict : activeDefect.responseV13.verdict,
          body: buildVersion === "v1.2" ? activeDefect.responseV12.body : activeDefect.responseV13.body,
        };

  const caseBuckets = activeCase.hasAiSupport
    ? TIMELINE_BUCKETS.slice(0, 5)
    : [
        { label: "09:28", count: 1, crit: 0 },
        { label: "09:30", count: 3, crit: 2 },
        { label: "09:31", count: 6, crit: 6 },
        { label: "09:32", count: 4, crit: 3 },
      ];

  const sendRepeaterProbe = () => {
    const res = buildVersion === "v1.2" ? activeDefect.responseV12 : activeDefect.responseV13;
    setRepeaterResponse({
      ver: buildVersion,
      status: res.statusCode,
      verdict: res.verdict,
      body: res.body,
    });
  };

  return (
    <div className="cx-c2" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      {/* Top Dark Observatory Header */}
      <header
        style={{
          height: 52,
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
          <div style={{ fontWeight: 700, fontSize: 15, display: "flex", alignItems: "center", gap: 9 }}>
            <Icons.Terminal size={18} style={{ color: "var(--c-nav)" }} />
            <span>КиберЩит · Наблюдатель</span>
          </div>

          <nav style={{ display: "flex", gap: 4 }} aria-label="Концепция 2 навигация">
            {[
              { id: "soc" as const, label: "Explore / Поток AI-SOC" },
              { id: "sandbox" as const, label: "Repeater / Полигон M3-M5" },
            ].map((tab) => {
              const active = workspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWorkspace(tab.id)}
                  style={{
                    height: 36,
                    padding: "0 14px",
                    border: "none",
                    borderBottom: `2px solid ${active ? "var(--c-nav)" : "transparent"}`,
                    background: active ? "var(--c-nav-tint)" : "transparent",
                    color: active ? "var(--c-nav)" : "var(--c-ink-sec)",
                    fontWeight: active ? 600 : 500,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 13 }}>
          {role === "l1" && <span className="cx-tag ok">Стажер L1 · Зачет без ИИ: 5/6</span>}
          <span style={{ color: "var(--c-ink-sec)" }}>
            {role === "l2" ? "Наставник L2 · Морозов Д.А." : "Стажер L1 · Петров А.С."}
          </span>
          <span style={{ color: "var(--c-ink-muted)" }}>OMST +06:00</span>
        </div>
      </header>

      {workspace === "soc" ? (
        <div style={{ flex: 1, padding: "16px 20px", display: "grid", gap: 14, alignContent: "start", maxWidth: 1840, width: "100%", margin: "0 auto" }}>
          {role === "l2" && activeCase.aiAuditStopAlert && (
            <div
              role="status"
              style={{
                padding: "10px 16px",
                borderRadius: 6,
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
              <Icons.WarningAltFilled size={17} />
              <span>{activeCase.aiAuditStopAlert}</span>
            </div>
          )}

          {/* Grafana Explore Top Query & Case Switcher Bar */}
          <div
            style={{
              background: "var(--c-surface)",
              border: "1px solid var(--c-border)",
              borderRadius: 8,
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--c-ink-muted)" }}>АКТИВНЫЙ ИНЦИДЕНТ:</span>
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
                      height: 34,
                      padding: "0 12px",
                      borderRadius: 6,
                      border: `1px solid ${active ? "var(--c-nav)" : "var(--c-border)"}`,
                      background: active ? "var(--c-nav-tint)" : "var(--c-surface-alt)",
                      color: active ? "var(--c-nav)" : "var(--c-ink)",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>{c.id} · {c.orgName}</span>
                    {!c.hasAiSupport && <span className="cx-tag warn">Без ИИ</span>}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12.5, color: "var(--c-ink-sec)" }}>Поток событий:</span>
              {[
                { id: "all", label: "Все" },
                { id: "proxy", label: "Прокси" },
                { id: "network", label: "Сеть" },
                { id: "org", label: "Ответы ОУ" },
                { id: "verify", label: "Проверки" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCatFilter(f.id)}
                  className="cx-btn cx-btn-sm"
                  style={{
                    background: catFilter === f.id ? "var(--c-nav-tint)" : "var(--c-surface-alt)",
                    color: catFilter === f.id ? "var(--c-nav)" : "var(--c-ink-sec)",
                    borderColor: catFilter === f.id ? "var(--c-nav)" : "var(--c-border)",
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grafana-style Event Histogram + Incident Summary Banner */}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) minmax(360px, 0.9fr)", gap: 14 }}>
            <section
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                padding: "14px 18px",
                display: "grid",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                    <span className={`cx-tag ${activeCase.hasAiSupport ? "crit" : "warn"}`}>
                      {activeCase.hasAiSupport ? activeCase.severity : "Контрольный разбор без ИИ"}
                    </span>
                    <span style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>{activeCase.kind}</span>
                  </div>
                  <h1 style={{ margin: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>
                    {activeCase.title}
                  </h1>
                </div>

                {!isClosed && (
                  <div style={{ display: "flex", gap: 8 }}>
                    {!activeCase.nodeVerified && (
                      <button type="button" className="cx-btn cx-btn-secondary cx-btn-sm" onClick={() => onVerifyNode(activeCase.id)}>
                        Проверить узел
                      </button>
                    )}
                    {role === "l2" && (
                      <button
                        type="button"
                        className="cx-btn cx-btn-cta cx-btn-sm"
                        disabled={!activeCase.nodeVerified}
                        onClick={() => onCloseCase(activeCase.id)}
                      >
                        Подтвердить и закрыть
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Temporal Bar Chart (SVG Spike Histogram scoped to selected incident) */}
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${caseBuckets.length}, 1fr)`, gap: 8, alignItems: "end", height: 54, paddingTop: 6 }}>
                {caseBuckets.map((b) => (
                  <div key={b.label} style={{ display: "grid", gap: 4, justifyItems: "center" }}>
                    <div
                      style={{
                        width: "100%",
                        height: `${Math.max(8, b.count * 6)}px`,
                        borderRadius: 3,
                        background: b.crit > 0 ? "var(--c-crit)" : "var(--c-nav)",
                        opacity: b.crit > 0 ? 0.9 : 0.45,
                      }}
                      title={`${b.label}: событий ${b.count}`}
                    />
                    <span style={{ fontSize: 11, color: "var(--c-ink-muted)", fontFamily: "var(--font-mono)" }}>{b.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Operational Timing & AI/Manual Synthesis Box */}
            <section
              style={{
                background: "var(--c-surface)",
                border: "1px solid var(--c-border)",
                borderRadius: 8,
                padding: "14px 18px",
                display: "grid",
                gap: 10,
                alignContent: "start",
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, borderBottom: "1px solid var(--c-border)", paddingBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--c-ink-muted)" }}>Срок реакции (SLA)</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: isClosed ? "var(--c-ok)" : "var(--c-warn)" }}>
                    {isClosed ? "Выполнен" : `Осталось ${activeCase.slaRemainingMin} мин`}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--c-ink-muted)" }}>Устранение / Пилот</div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{activeCase.mttrLabel}</div>
                  <div style={{ fontSize: 11.5, color: "var(--c-ink-muted)" }}>Среднее по 15 ОУ: 18 ч 20 мин</div>
                </div>
              </div>

              {activeCase.hasAiSupport && activeCase.aiAssessment ? (
                <div style={{ display: "grid", gap: 4 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-nav)" }}>ГИПОТЕЗА КОРРЕЛЯЦИИ (С ПОМОЩЬЮ ИИ)</div>
                  <div style={{ fontSize: 13.5 }}>{activeCase.aiAssessment.reasoning}</div>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-warn)" }}>
                    САМОСТОЯТЕЛЬНЫЙ РАЗБОР (ИИ ОТКЛЮЧЕН)
                  </div>
                  <div style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
                    Изучите сырой пакет слева и сформулируйте вывод без автоматических подсказок.
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* SPLIT EXPLORE: Balanced Left (Events + Remediation Plan) vs Right (Raw Packet Inspector + NCKCI / Manual Verdict) */}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.15fr) minmax(380px, 0.85fr)", gap: 14, alignItems: "start" }}>
            <div style={{ display: "grid", gap: 14 }}>
              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  overflow: "hidden",
                }}
              >
                <div style={{ padding: "11px 16px", background: "var(--c-surface-alt)", borderBottom: "1px solid var(--c-border)", display: "flex", justifyContent: "space-between", fontWeight: 600, fontSize: 13.5 }}>
                  <span>Зафиксированные события сенсоров ({visibleEvidence.length})</span>
                  <span style={{ color: "var(--c-ink-muted)", fontWeight: 400 }}>Выберите строку для разбора пакета</span>
                </div>
                <div>
                  {visibleEvidence.map((ev) => {
                    const active = ev.id === selectedEv?.id;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEvId(ev.id)}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "12px 16px",
                          border: "none",
                          borderBottom: "1px solid var(--c-border)",
                          borderLeft: `3px solid ${active ? "var(--c-nav)" : "transparent"}`,
                          background: active ? "var(--c-nav-tint)" : "transparent",
                          color: "var(--c-ink)",
                          cursor: "pointer",
                          display: "grid",
                          gridTemplateColumns: "74px 150px minmax(0, 1fr)",
                          gap: 12,
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5, color: "var(--c-ink-muted)" }}>{ev.time}</span>
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: ev.severity === "critical" ? "var(--c-crit)" : ev.severity === "ok" ? "var(--c-ok)" : "var(--c-ink-sec)" }}>
                          {ev.source}
                        </span>
                        <span style={{ fontSize: 13.5, fontWeight: 500 }}>{ev.headline}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Remediation Steps placed under Events so both columns balance cleanly */}
              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 16,
                  display: "grid",
                  gap: 10,
                }}
              >
                <strong style={{ fontSize: 14 }}>План реагирования и отклик ({activeCase.orgName})</strong>
                {activeCase.planSteps.map((s) => (
                  <div key={s.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5, padding: "6px 0", borderBottom: "1px solid var(--c-border)" }}>
                    <span>{s.title}</span>
                    <span className={`cx-tag ${s.status === "done" ? "ok" : "warn"}`}>
                      {s.status === "done" ? "Готово" : "Ждет"}
                    </span>
                  </div>
                ))}
                {activeCase.orgReplyText && (
                  <div style={{ fontSize: 13, color: "var(--c-ok)" }}>
                    Ответ учреждения ({activeCase.orgReplyTime}): {activeCase.orgReplyText}
                  </div>
                )}
              </section>
            </div>

            {/* Right Inspector: Selected Log Payload + Manual Verdict or NCKCI */}
            <aside style={{ display: "grid", gap: 14 }}>
              {selectedEv && (
                <section
                  style={{
                    background: "var(--c-surface)",
                    border: "1px solid var(--c-border)",
                    borderRadius: 8,
                    padding: 16,
                    display: "grid",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 14, color: "var(--c-nav)" }}>Инспектор доказательства · {selectedEv.time}</strong>
                    <span className="cx-tag neutral">{selectedEv.node}</span>
                  </div>
                  <div style={{ fontSize: 13.5, color: "var(--c-ink-sec)" }}>{selectedEv.summary}</div>
                  <div className="cx-code-block">{selectedEv.rawPayload}</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    {selectedEv.details.map((d) => (
                      <div key={d.label} style={{ padding: "8px 10px", background: "var(--c-surface-alt)", borderRadius: 5 }}>
                        <div style={{ fontSize: 11.5, color: "var(--c-ink-muted)" }}>{d.label}</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{d.value}</div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 16,
                  display: "grid",
                  gap: 10,
                }}
              >
                {!activeCase.hasAiSupport && role === "l1" ? (
                  <form
                    style={{ display: "grid", gap: 8 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!manualInput.trim()) return;
                      onSaveManualVerdict(activeCase.id, manualInput.trim());
                      setManualInput("");
                    }}
                  >
                    <strong style={{ fontSize: 14, color: "var(--c-warn)" }}>Вывод стажера L1 (без подсказок ИИ)</strong>
                    <textarea
                      aria-label="Вывод стажера без ИИ"
                      rows={3}
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="Сформулируйте причину инцидента по логам..."
                      style={{
                        padding: 10,
                        borderRadius: 6,
                        background: "var(--c-surface-alt)",
                        border: "1px solid var(--c-border-strong)",
                        color: "var(--c-ink)",
                        fontSize: 13.5,
                      }}
                    />
                    <button type="submit" className="cx-btn cx-btn-cta cx-btn-sm" disabled={!manualInput.trim()}>
                      Сохранить вывод и передать L2
                    </button>
                  </form>
                ) : role === "l2" ? (
                  <form
                    style={{ display: "grid", gap: 8 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      onSendNckci(activeCase.id, nckciInput);
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>Регистрация уведомления НКЦКИ (187-ФЗ)</strong>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        aria-label="Квитанция НКЦКИ"
                        value={nckciInput}
                        onChange={(e) => setNckciInput(e.target.value)}
                        style={{
                          flex: 1,
                          height: 34,
                          padding: "0 10px",
                          borderRadius: 6,
                          background: "var(--c-surface-alt)",
                          border: "1px solid var(--c-border-strong)",
                          color: "var(--c-ink)",
                          fontSize: 13,
                        }}
                      />
                      <button type="submit" className="cx-btn cx-btn-secondary cx-btn-sm">
                        Отправить
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ fontSize: 13.5, color: "var(--c-ink-sec)" }}>
                    Закрытие инцидента и передачу в НКЦКИ выполняет Наставник L2.
                  </div>
                )}
              </section>
            </aside>
          </div>
        </div>
      ) : (
        /* SANDBOX IN CONCEPT 2: Burp Suite Repeater + Target Tree */
        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: "310px minmax(0, 1fr)",
            maxWidth: 1840,
            width: "100%",
            margin: "0 auto",
          }}
        >
          {/* Left Target & Pipeline Tree */}
          <aside
            style={{
              background: "var(--c-surface)",
              borderRight: "1px solid var(--c-border)",
              padding: 16,
              display: "grid",
              gap: 14,
              alignContent: "start",
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)", marginBottom: 8 }}>
                ЦЕЛЬ И СБОРКА
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {SANDBOX_VERSIONS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setBuildVersion(v.id);
                      setRepeaterResponse(null);
                    }}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: `1px solid ${buildVersion === v.id ? "var(--c-nav)" : "var(--c-border)"}`,
                      background: buildVersion === v.id ? "var(--c-nav-tint)" : "var(--c-surface-alt)",
                      color: buildVersion === v.id ? "var(--c-nav)" : "var(--c-ink)",
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    {v.id}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)", marginBottom: 8 }}>
                АГЕНТЫ ПРОВЕРКИ (M3–M5 + L1)
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {SANDBOX_AGENTS.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 5,
                      background: "var(--c-surface-alt)",
                      border: "1px solid var(--c-border)",
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ fontWeight: 600, color: "var(--c-ink)" }}>{a.shortTitle}</div>
                    <div style={{ color: "var(--c-ink-sec)", fontSize: 12 }}>{a.statusLabel}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--c-ink-muted)", marginBottom: 8 }}>
                МАРШРУТЫ ДЛЯ REPEATER
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {SANDBOX_DEFECTS.map((d) => {
                  const active = d.id === activeDefect.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setSelectedDefectId(d.id);
                        setRepeaterPayload("");
                        setRepeaterResponse(null);
                      }}
                      style={{
                        textAlign: "left",
                        padding: "10px 12px",
                        borderRadius: 6,
                        border: `1px solid ${active ? "var(--c-nav)" : "var(--c-border)"}`,
                        background: active ? "var(--c-nav-tint)" : "transparent",
                        color: "var(--c-ink)",
                        cursor: "pointer",
                        display: "grid",
                        gap: 4,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <span style={{ color: "var(--c-nav)", fontWeight: 600 }}>{d.agent}</span>
                        <span style={{ color: d.severity === "Критичная" ? "var(--c-crit)" : "var(--c-warn)", fontWeight: 600 }}>
                          {d.severity}
                        </span>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{d.probeRequest.endpoint}</div>
                      <div style={{ fontSize: 12, color: "var(--c-ink-sec)" }}>{d.title}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Burp Repeater Dual Request / Response + M5 Code Patch Workspace */}
          <main style={{ padding: 20, display: "grid", gap: 16, alignContent: "start" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                  {activeDefect.title}
                </h1>
                <div style={{ fontSize: 13, color: "var(--c-ink-sec)", marginTop: 2 }}>
                  Активный контур стенда: <strong>{buildMeta.label}</strong> · Выявлено: {activeDefect.agentLabel}
                </div>
              </div>

              {role === "l2" && (
                <button
                  type="button"
                  className="cx-btn cx-btn-cta"
                  disabled={!buildMeta.passportReady || passportSigned}
                  onClick={onSignPassport}
                >
                  <Icons.CertificateCheck size={16} />
                  {passportSigned ? "КиберПаспорт выдан (КП-031)" : "Подписать КиберПаспорт КП-031"}
                </button>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
              {/* LEFT PANE: Editable Burp Request Repeater */}
              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 16,
                  display: "grid",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: 14, color: "var(--c-nav)" }}>1. Запрос на стенд ({buildVersion})</strong>
                  <button type="button" className="cx-btn cx-btn-cta cx-btn-sm" onClick={sendRepeaterProbe}>
                    <Icons.Play size={14} />
                    Отправить на стенд {buildVersion}
                  </button>
                </div>

                <textarea
                  aria-label="Сырой HTTP-запрос для стенда"
                  rows={9}
                  value={
                    repeaterPayload ||
                    `${activeDefect.probeRequest.method} ${activeDefect.probeRequest.endpoint} HTTP/1.1\nHost: omsk-college.local\n${activeDefect.probeRequest.headers}${
                      activeDefect.probeRequest.body ? `\n\n${activeDefect.probeRequest.body}` : ""
                    }`
                  }
                  onChange={(e) => setRepeaterPayload(e.target.value)}
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 12.5,
                    lineHeight: 1.6,
                    padding: 12,
                    borderRadius: 6,
                    background: "var(--c-surface-alt)",
                    border: "1px solid var(--c-border-strong)",
                    color: "var(--c-ink)",
                    resize: "vertical",
                  }}
                />
                <div style={{ fontSize: 13, color: "var(--c-ink-sec)" }}>
                  Риск: {activeDefect.riskSummary}
                </div>
              </section>

              {/* RIGHT PANE: Pre-populated Live Response (no blank right pane!) */}
              <section
                style={{
                  background: "var(--c-surface)",
                  border: "1px solid var(--c-border)",
                  borderRadius: 8,
                  padding: 16,
                  display: "grid",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: 14, color: "var(--c-nav)" }}>
                    2. Ответ стенда ({activeResponse.ver} · {activeResponse.status})
                  </strong>
                  <span className={`cx-tag ${activeResponse.ver === "v1.3" ? "ok" : "crit"}`}>
                    {activeResponse.verdict}
                  </span>
                </div>
                <pre className="cx-code-block" style={{ margin: 0 }}>{activeResponse.body}</pre>
                <div style={{ fontSize: 12.5, color: "var(--c-ink-sec)" }}>
                  Переключите целевую сборку слева на {buildVersion === "v1.2" ? "v1.3" : "v1.2"}, чтобы сопоставить реакцию с патчем и без него.
                </div>
              </section>
            </div>

            {/* FULL-WIDTH CODE PATCH M5 DIRECTLY BELOW REQUEST/RESPONSE (fills vertical workspace meaningfully) */}
            <section className="cx-diff-frame">
              <div className="cx-diff-hdr">
                <span>3. Патч M5 Zero-to-Fix · {activeDefect.filePath}</span>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {buildVersion === "v1.2" && (
                    <button type="button" className="cx-btn cx-btn-cta cx-btn-sm" onClick={() => setBuildVersion("v1.3")}>
                      Применить патч -&gt; v1.3
                    </button>
                  )}
                  <span className={`cx-tag ${buildVersion === "v1.3" ? "ok" : "warn"}`}>
                    {buildVersion === "v1.3" ? "Активно в v1.3" : "К применению в v1.3"}
                  </span>
                </div>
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
            </section>
          </main>
        </div>
      )}
    </div>
  );
};
