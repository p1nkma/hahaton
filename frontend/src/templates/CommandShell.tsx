import React, { useState } from "react";
import { CyberShieldMark, Icons, ModalDialog, Button } from "../design-system";
import { RBAC_ROLES, type NavRoute, type RoleKey, useAppStore } from "../store/appStore";

const NAV_ICONS: Record<NavRoute, React.ReactNode> = {
  soc: <Icons.Activity size={15} aria-hidden />,
  sandbox: <Icons.Code size={15} aria-hidden />,
  exchange: <Icons.RuleDraft size={15} aria-hidden />,
  team: <Icons.UserMultiple size={15} aria-hidden />,
  assessments: <Icons.UserCertification size={15} aria-hidden />,
  junior: <Icons.Terminal size={15} aria-hidden />,
  portfolio: <Icons.FolderDetails size={15} aria-hidden />,
  msp: <Icons.NetworkEnterprise size={15} aria-hidden />,
  reports: <Icons.Analytics size={15} aria-hidden />,
};

export const CommandShell: React.FC<{
  narrow?: boolean;
  children: React.ReactNode;
}> = ({ narrow = false, children }) => {
  const {
    role,
    setRole,
    route,
    setRoute,
    theme,
    setTheme,
    simulateExpiredShift,
    setSimulateExpiredShift,
    resetDemoState,
    toastMessage,
  } = useAppStore();

  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const meta = RBAC_ROLES[role];
  const isJunior = role === "junior";

  return (
    <div className="cs-app">
      <header className="cs-topbar">
        <div className="cs-topbar-left">
          <div className="cs-brand">
            <CyberShieldMark size={20} />
            <span className="cs-brand-name">КИБЕРЩИТ-55</span>
          </div>
          <span className="cs-brand-divider" aria-hidden />
          <span className="cs-topbar-scope">{meta.scope}</span>
        </div>

        <div className="cs-topbar-right">
          <span className="cs-clock" title="Часовой пояс пилота Омской области">
            <Icons.Time size={13} aria-hidden />
            <span>09:42 OMST</span>
          </span>

          <button
            type="button"
            className="cs-role-btn"
            onClick={() => setRoleDialogOpen(true)}
            aria-label="Переключить роль или настройки"
            title="Переключить роль RBAC и параметры стенда"
          >
            <span className="mono" style={{ color: "var(--chrome-ink-muted)", fontSize: 11 }}>
              [{meta.code}]
            </span>
            <span>{meta.user}</span>
            <Icons.ChevronDown size={14} aria-hidden />
          </button>

          <button
            type="button"
            className="cs-chrome-action"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            aria-label={theme === "light" ? "Включить темную тему" : "Включить светлую тему"}
            title="Переключить тему интерфейса"
          >
            <Icons.Contrast size={14} aria-hidden />
          </button>
        </div>
      </header>

      {!isJunior && (
        <nav className="cs-subnav" aria-label="Рабочие модули">
          <div className="cs-subnav-tabs">
            {meta.nav.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => setRoute(item.route)}
                className={`cs-subnav-link ${route === item.route ? "active" : ""}`}
                aria-current={route === item.route ? "page" : undefined}
              >
                {NAV_ICONS[item.route]}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="cs-subnav-right">
            {simulateExpiredShift && (role === "l1" || role === "l2") && (
              <span className="cs-shift-flag">
                <Icons.Locked size={13} aria-hidden />
                Смена завершена (только чтение)
              </span>
            )}
            <span className="mono" style={{ fontSize: 11.5 }}>
              {meta.shift}
            </span>
          </div>
        </nav>
      )}

      <main className={`cs-main ${narrow ? "cs-main-narrow" : ""}`}>
        {toastMessage && (
          <div role="status" className="cs-toast">
            <span>{toastMessage}</span>
          </div>
        )}
        {children}
      </main>

      <ModalDialog
        open={roleDialogOpen}
        onOpenChange={setRoleDialogOpen}
        title="Контур доступа RBAC и настройки стенда"
        description="Выберите активного участника для проверки изоляции данных, ролевых запретов и сценариев"
      >
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 6 }}>
            {Object.values(RBAC_ROLES).map((r) => {
              const active = r.key === role;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setRole(r.key as RoleKey);
                    setRoleDialogOpen(false);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "9px 12px",
                    borderRadius: "var(--radius-4)",
                    border: `1px solid ${active ? "var(--cta-bg)" : "var(--border-subtle)"}`,
                    borderLeft: active ? "3px solid var(--signal)" : "1px solid var(--border-subtle)",
                    background: active ? "var(--bg-active)" : "var(--bg-panel)",
                    color: "var(--ink-primary)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      <span className="mono" style={{ color: "var(--ink-secondary)", marginRight: 6 }}>
                        [{r.code}]
                      </span>
                      {r.label}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                      {r.user} · {r.scope}
                    </div>
                  </div>
                  {active && (
                    <span className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: "var(--signal-ink)" }}>
                      АКТИВНА
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              paddingTop: 10,
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: 12.5 }}>Режим истекшей смены (L1 / L2)</div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                Блокирует изменения и оставляет только просмотр по регламенту сменности
              </div>
            </div>
            <input
              id="shift-expired-toggle"
              name="shiftExpiredToggle"
              type="checkbox"
              checked={simulateExpiredShift}
              onChange={(e) => setSimulateExpiredShift(e.target.checked)}
            />
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingTop: 10,
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                resetDemoState();
                setRoleDialogOpen(false);
              }}
            >
              <Icons.Reset size={14} aria-hidden />
              Сбросить данные стенда
            </Button>
            <Button size="sm" variant="primary" onClick={() => setRoleDialogOpen(false)}>
              Закрыть
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};

export const WorkbenchShell = CommandShell;
