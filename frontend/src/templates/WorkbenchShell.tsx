import React, { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Briefcase,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Code2,
  LineChart,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Shield,
  Sun,
} from "lucide-react";
import { RBAC_ROLES, useAppStore, type NavRoute, type RoleKey } from "../store/appStore";
import { Button } from "../design-system";
import { AgentChatDock } from "../design-system/organisms/AgentChatDock";
import { ModalDialog } from "../design-system/organisms/ModalDialog";

const NAV_ICONS: Record<NavRoute, React.ReactNode> = {
  soc: <Activity size={16} aria-hidden />,
  sandbox: <Code2 size={16} aria-hidden />,
  exchange: <ClipboardList size={16} aria-hidden />,
  junior: <BookOpen size={16} aria-hidden />,
  assessments: <CheckSquare size={16} aria-hidden />,
  portfolio: <Briefcase size={16} aria-hidden />,
  msp: <Briefcase size={16} aria-hidden />,
  reports: <LineChart size={16} aria-hidden />,
};

export const WorkbenchShell: React.FC<{
  crumbs: string;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ crumbs, wide = false, children }) => {
  const {
    role,
    setRole,
    route,
    setRoute,
    theme,
    setTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    dockOpen,
    activeChatScopeKey,
    simulateExpiredShift,
    setSimulateExpiredShift,
    resetDemoState,
    toastMessage,
  } = useAppStore();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const meta = RBAC_ROLES[role];
  const isJunior = role === "junior";
  const effectiveCollapsed = isJunior ? true : sidebarCollapsed;
  const isDockLocked = Boolean(activeChatScopeKey?.startsWith("locked:"));

  useEffect(() => {
    const syncWidth = () => {
      if (window.innerWidth < 1380 && window.innerWidth >= 820) {
        setSidebarCollapsed(true);
      }
    };
    syncWidth();
    window.addEventListener("resize", syncWidth);
    return () => window.removeEventListener("resize", syncWidth);
  }, [setSidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !isJunior) {
        e.preventDefault();
        setSidebarCollapsed(!sidebarCollapsed);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isJunior, setSidebarCollapsed, sidebarCollapsed]);

  return (
    <div className={`cs-shell ${effectiveCollapsed ? "rail-collapsed" : ""}`}>
      <aside className={`cs-sidebar ${effectiveCollapsed ? "collapsed" : ""}`} aria-label="Основная навигация">
        <div className="cs-brand">
          <div className="cs-brand-left">
            <Shield size={18} aria-hidden style={{ flexShrink: 0, color: "var(--cta-bg)" }} />
            {!effectiveCollapsed && (
              <div>
                <div className="cs-brand-title">КИБЕРЩИТ-55</div>
                <div className="cs-brand-sub">Омский регион · Пилот</div>
              </div>
            )}
          </div>
          {!isJunior && (
            <button
              type="button"
              className="cs-icon-btn"
              title={effectiveCollapsed ? "Развернуть панель (Ctrl+B)" : "Свернуть панель (Ctrl+B)"}
              aria-label={effectiveCollapsed ? "Развернуть панель" : "Свернуть панель"}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            >
              {effectiveCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          )}
        </div>

        <nav className="cs-nav-list">
          {meta.nav.map((item) => (
            <button
              key={item.route}
              type="button"
              title={item.label}
              onClick={() => setRoute(item.route)}
              className={`cs-nav-btn ${route === item.route ? "active" : ""}`}
            >
              {NAV_ICONS[item.route]}
              {!effectiveCollapsed && <span>{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="cs-spacer" />

        <div className="cs-profile-footer">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Переключить роль (Демо) или настройки"
            aria-label="Переключить роль или открыть настройки"
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: effectiveCollapsed ? "center" : "space-between",
              gap: 8,
              padding: effectiveCollapsed ? "7px 4px" : "7px 9px",
              borderRadius: "var(--ui-atoms-little-button)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--ink-primary)",
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            {effectiveCollapsed ? (
              <span style={{ fontWeight: 700, fontSize: 11 }}>{meta.key.toUpperCase()}</span>
            ) : (
              <>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {meta.user}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--ink-secondary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {meta.label} · Демо
                  </div>
                </div>
                <ChevronDown size={14} style={{ color: "var(--ink-muted)", flexShrink: 0 }} />
              </>
            )}
          </button>
        </div>
      </aside>

      <div className="cs-main-col">
        <header className="cs-topbar">
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-primary)" }}>{crumbs}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{meta.scope}</span>
          </div>
        </header>

        <div
          className={`cs-workbench-body ${activeChatScopeKey ? "has-dock" : ""} ${
            activeChatScopeKey && !dockOpen ? "dock-collapsed" : ""
          } ${isDockLocked ? "dock-locked" : ""}`.trim()}
        >
          <main className={wide ? "cs-workspace-wide" : "cs-workspace"}>
            {toastMessage && (
              <div
                role="status"
                style={{
                  background: "var(--bg-surface)",
                  color: "var(--ink-primary)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: 12.5,
                  fontWeight: 600,
                  border: "1px solid var(--border-medium)",
                  borderLeft: "3px solid var(--cta-bg)",
                }}
              >
                {toastMessage}
              </div>
            )}
            {children}
          </main>

          {activeChatScopeKey && <AgentChatDock />}
        </div>
      </div>

      <ModalDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="Переключение роли и настройки среды"
        description="Выберите профиль участника, тему оформления или симуляцию ограничения смены"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-secondary)" }}>Профиль (Demo Role Switcher)</div>
            <div style={{ display: "grid", gap: 6 }}>
              {Object.values(RBAC_ROLES).map((r) => {
                const active = r.key === role;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => {
                      setRole(r.key as RoleKey);
                      setSettingsOpen(false);
                    }}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 11px",
                      borderRadius: "var(--ui-atoms-little-button)",
                      border: `1px solid ${active ? "var(--cta-bg)" : "var(--border-subtle)"}`,
                      background: active ? "var(--bg-active-nav)" : "var(--bg-surface)",
                      color: "var(--ink-primary)",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 12.5 }}>{r.label}</div>
                      <div style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>
                        {r.user} · {r.shift}
                      </div>
                    </div>
                    {active && <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--active-nav-ink)" }}>Активна</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              paddingTop: 10,
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 12.5 }}>Тема оформления</div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>Light Slate или Graphite Dark</div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
              {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
              <span>{theme === "light" ? "Graphite Dark" : "Figma Light"}</span>
            </Button>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 12.5 }}>Симуляция просроченной смены</div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>Блокирует действия L1/L2 (403 при истекшем сроке)</div>
            </div>
            <input
              id="t05-shift-toggle"
              name="t05Shift"
              type="checkbox"
              checked={simulateExpiredShift}
              onChange={(e) => setSimulateExpiredShift(e.target.checked)}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                resetDemoState();
                setSettingsOpen(false);
              }}
            >
              <RotateCcw size={14} />
              Сбросить демо
            </Button>
            <Button size="sm" variant="primary" onClick={() => setSettingsOpen(false)}>
              Закрыть
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};

export const AppShell = WorkbenchShell;
