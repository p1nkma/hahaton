import React from "react";
import { AppProvider, RBAC_ROLES, useAppStore } from "./store/appStore";
import { WorkbenchShell } from "./templates/WorkbenchShell";
import { SandboxPage } from "./pages/SandboxPage";
import { AiSocPage } from "./pages/AiSocPage";
import { AssessmentsPage } from "./pages/AssessmentsPage";
import { PortfolioPage } from "./pages/PortfolioPage";
import { MspCabinetPage } from "./pages/MspCabinetPage";
import { ReportsPage } from "./pages/ReportsPage";

const CRUMBS: Record<string, string> = {
  soc: "Мониторинг и защита организаций",
  sandbox: "Проекты и Полигон · Аудит безопасности",
  team: "Команда практики · Стажеры и отзывы",
  portfolio: "Мой профиль · Опыт и кейсы практики",
  msp: "Команды и заказы компании",
  reports: "Системы под защитой и аудит ИИ",
};

const PortalView: React.FC = () => {
  const { role, route } = useAppStore();
  const allowed = RBAC_ROLES[role].nav.map((n) => n.route);
  const safeRoute = allowed.includes(route) ? route : allowed[0];
  const isWide = safeRoute === "sandbox" || safeRoute === "soc";

  const renderPage = () => {
    switch (safeRoute) {
      case "sandbox":
        return <SandboxPage />;
      case "team":
        return <AssessmentsPage />;
      case "portfolio":
        return <PortfolioPage />;
      case "msp":
        return <MspCabinetPage />;
      case "reports":
        return <ReportsPage />;
      default:
        return <AiSocPage />;
    }
  };

  return (
    <WorkbenchShell crumbs={CRUMBS[safeRoute]} wide={isWide}>
      {renderPage()}
    </WorkbenchShell>
  );
};

export function App() {
  return (
    <AppProvider>
      <PortalView />
    </AppProvider>
  );
}

export default App;
