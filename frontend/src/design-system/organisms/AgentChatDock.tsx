import React, { useState } from "react";
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Send,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "../../store/appStore";
import { Button } from "../atoms/Button";

export const AgentChatDock: React.FC = () => {
  const {
    role,
    route,
    dockOpen,
    setDockOpen,
    activeChatScopeKey,
    chatScopes,
    setActiveChatSession,
    createChatSession,
    sendChatMessage,
    activeProjectId,
    projects,
    activeIncidentId,
    incidents,
    runAgentAudit,
    applyPatchBuild,
    setSandboxTab,
  } = useAppStore();

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [openToolId, setOpenToolId] = useState<string | null>(null);

  if (!activeChatScopeKey) return null;

  const isLocked = activeChatScopeKey.startsWith("locked:");
  const activeInc = incidents.find((i) => i.id === activeIncidentId);

  if (isLocked) {
    return (
      <aside
        className="cs-dock-rail"
        aria-label="Статус ИИ-агента"
        title={
          role === "org_admin"
            ? "ИИ-агент скрыт для представителя ОУ"
            : `Контрольный режим (${activeInc?.id ?? ""}): подсказки ИИ отключены`
        }
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            color: "var(--ink-muted)",
            padding: "4px 6px",
          }}
        >
          <Lock size={15} />
          <span
            style={{
              writingMode: "vertical-rl",
              transform: "rotate(180deg)",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: 0.4,
            }}
          >
            ИИ отключен
          </span>
        </div>
      </aside>
    );
  }

  if (!dockOpen) {
    return (
      <aside className="cs-dock-rail" aria-label="Панель ИИ-агента">
        <button
          type="button"
          className="cs-icon-btn"
          title="Открыть чат ИИ-агента"
          aria-label="Открыть чат ИИ-агента"
          onClick={() => setDockOpen(true)}
        >
          <PanelRightOpen size={15} />
        </button>
      </aside>
    );
  }

  const scope = chatScopes[activeChatScopeKey];
  const session = scope?.sessions.find((s) => s.id === scope.activeSessionId) ?? scope?.sessions[0];
  const draftKey = `${activeChatScopeKey}:${session?.id ?? "default"}`;
  const currentDraft = drafts[draftKey] ?? "";
  const activeProj = projects.find((p) => p.id === activeProjectId);
  const canApplyPatch = role === "partner" && activeProj?.activeVer === "v1.2";

  const handleAction = (kind?: string) => {
    if (kind === "run_audit") runAgentAudit(activeProjectId);
    else if (kind === "apply_patch") {
      if (canApplyPatch) applyPatchBuild(activeProjectId);
      setSandboxTab("patches");
    } else if (kind === "open_logs") {
      setSandboxTab("logs");
    } else if (kind === "export_report") {
      setSandboxTab("report");
    }
  };

  const submitPrompt = () => {
    const text = currentDraft.trim();
    if (!text) return;
    sendChatMessage(activeChatScopeKey, text);
    setDrafts((prev) => ({ ...prev, [draftKey]: "" }));
  };

  return (
    <aside className="cs-dock" aria-label="Чат с ИИ-агентом">
      <div className="cs-dock-hdr">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13 }}>
            <Bot size={15} />
            <span>ИИ-агент</span>
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {scope && (
              <button
                type="button"
                className="cs-icon-btn"
                title="Новый чат в рамках этого объекта"
                aria-label="Новый чат"
                onClick={() => createChatSession(activeChatScopeKey, `Сессия ${scope.sessions.length + 1}`)}
              >
                <Plus size={14} />
              </button>
            )}
            <button
              type="button"
              className="cs-icon-btn"
              title="Свернуть чат"
              aria-label="Свернуть чат"
              onClick={() => setDockOpen(false)}
            >
              <PanelRightClose size={15} />
            </button>
          </div>
        </div>

        <div style={{ fontSize: 12, color: "var(--ink-secondary)", fontWeight: 600 }}>{scope?.scopeLabel}</div>

        {scope && (
          <select
            id="chat-session-select"
            name="chatSession"
            aria-label="История чатов текущего объекта"
            className="cs-role-select"
            style={{ fontSize: 12, padding: "5px 8px" }}
            value={scope.activeSessionId}
            onChange={(e) => setActiveChatSession(activeChatScopeKey, e.target.value)}
          >
            {scope.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {s.updatedAt}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="cs-chat-stream">
        {(session?.messages ?? []).map((m) => (
          <div key={m.id} className={`cs-chat-msg ${m.role}`}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--ink-muted)", marginBottom: 4 }}>
              <span>{m.role === "user" ? "Вы" : "ИИ-агент"}</span>
              <span className="mono">{m.time}</span>
            </div>
            <div>{m.text}</div>

            {m.tools && m.tools.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                {m.tools.map((tc) => {
                  const opened = openToolId === tc.id;
                  const dotColor = tc.status === "warn" ? "var(--warn-dot)" : "var(--ok-dot)";
                  const targetLabel =
                    tc.targetTab === "logs" ? "Открыть журнал событий" : tc.targetTab === "patches" ? "К дефектам и патчам" : "Перейти к разделу";
                  return (
                    <div key={tc.id} className="cs-tool-card">
                      <button
                        type="button"
                        onClick={() => setOpenToolId(opened ? null : tc.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          background: "transparent",
                          border: "none",
                          padding: 0,
                          color: "var(--ink-primary)",
                          cursor: "pointer",
                          fontWeight: 600,
                          fontSize: 12,
                          textAlign: "left",
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: dotColor }} aria-hidden />
                          {opened ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          <span>{tc.tool}</span>
                        </span>
                        <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          {tc.duration}
                        </span>
                      </button>
                      <div style={{ color: "var(--ink-secondary)", fontSize: 12 }}>{tc.summary}</div>
                      {opened && (
                        <div style={{ paddingTop: 5, borderTop: "1px solid var(--border-subtle)", display: "flex", flexDirection: "column", gap: 6 }}>
                          <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{tc.detail}</div>
                          {tc.targetTab && route === "sandbox" && (
                            <Button size="sm" variant="ghost" onClick={() => setSandboxTab(tc.targetTab!)}>
                              {targetLabel}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {m.actionLabel && (m.actionKind !== "apply_patch" || canApplyPatch) && (
              <div style={{ marginTop: 8 }}>
                <Button size="sm" variant="secondary" onClick={() => handleAction(m.actionKind)}>
                  {m.actionLabel}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="cs-chat-composer">
        {route === "sandbox" && (
          <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "space-between" }}>
            <Button size="sm" variant="primary" onClick={() => runAgentAudit(activeProjectId)}>
              <Sparkles size={13} />
              Запустить аудит
            </Button>
            {canApplyPatch && (
              <Button size="sm" variant="secondary" onClick={() => applyPatchBuild(activeProjectId)}>
                Собрать патч v1.3
              </Button>
            )}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPrompt();
          }}
          style={{ display: "flex", gap: 6, alignItems: "flex-end" }}
        >
          <textarea
            id="agent-chat-input"
            name="agentChatPrompt"
            rows={2}
            className="cs-input"
            style={{ resize: "none", fontSize: 13 }}
            value={currentDraft}
            onChange={(e) => setDrafts((prev) => ({ ...prev, [draftKey]: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitPrompt();
              }
            }}
            placeholder={
              route === "sandbox"
                ? "Спросить по коду или запросить проверку..."
                : route === "soc"
                ? "Спросить по событиям инцидента..."
                : "Задать вопрос тьютору..."
            }
          />
          <Button type="submit" variant="primary" size="sm" disabled={!currentDraft.trim()} aria-label="Отправить сообщение">
            <Send size={13} />
          </Button>
        </form>
      </div>
    </aside>
  );
};
