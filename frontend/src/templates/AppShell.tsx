import React from "react";
import {
  Activity,
  BookOpen,
  Briefcase,
  CheckSquare,
  Code2,
  ClipboardList,
  LineChart,
  Moon,
  Shield,
  Sun,
} from "lucide-react";
import { RBAC_ROLES, useAppStore, type NavRoute, type RoleKey } from "../store/appStore";
import { Badge, Button } from "../design-system";

const NAV_ICONS: Record<NavRoute, React.ReactNode> = {
  soc: <Activity size={15} aria-hidden />,
  sandbox: <Code2 size={15} aria-hidden />,
  exchange: <ClipboardList size={15} aria-hidden />,
  junior: <BookOpen size={15} aria-hidden />,
  assessments: <CheckSquare size={15} aria-hidden />,
  portfolio: <Briefcase size={15} aria-hidden />,
  msp: <Briefcase size={15} aria-hidden />,
  reports: <LineChart size={15} aria-hidden />,
};

export const AppShell: React.FC<{ crumbs: string; children: React.ReactNode }> = ({ crumbs, children }) => {
  const { role, setRole, route, setRoute, theme, setTheme } = useAppStore();
  const meta = RBAC_ROLES[role];

  return (
    <div className="cs-shell">
      <aside className="cs-sidebar" aria-label="Основная навигация">
        <div className="cs-brand">
          <Shield size={19} aria-hidden />
          <div>
            <div className="cs-brand-title">КИБЕРЩИТ-55</div>
            <div className="cs-brand-sub">Омский регион · Пилот</div>
          </div>
        </div>

        <div className="cs-nav-label">НАВИГАЦИЯ</div>
        <nav className="cs-nav-list">
          {meta.nav.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => setRoute(item.route)}
              className={`cs-nav-btn ${route === item.route ? "active" : ""}`}
            >
              {NAV_ICONS[item.route]}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="cs-spacer" />

        <div className="cs-role-panel">
          <div style={{ fontWeight: 700, fontSize: 13 }}>{meta.user}</div>
          <div style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{meta.shift}</div>
          <label htmlFor="demo-role-select" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 4 }}>
            Demo Role Switcher
          </label>
          <select
            id="demo-role-select"
            className="cs-role-select"
            value={role}
            onChange={(e) => setRole(e.target.value as RoleKey)}
          >
            {Object.values(RBAC_ROLES).map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </aside>

      <div className="cs-main-col">
        <header className="cs-topbar">
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-secondary)" }}>{crumbs}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{meta.scope}</span>
            <Badge>Роль: {meta.label}</Badge>
            <Button
              variant="ghost"
              size="sm"
              aria-label={theme === "light" ? "Включить Graphite Dark" : "Включить Light тему"}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
              <span>{theme === "light" ? "Graphite Dark" : "Light"}</span>
            </Button>
          </div>
        </header>

        <main className="cs-workspace">{children}</main>
      </div>
    </div>
  );
};
