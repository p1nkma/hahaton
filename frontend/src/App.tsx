import React from "react";
import { AppProvider, RBAC_ROLES, useAppStore } from "./store/appStore";
import { WorkbenchShell } from "./templates/WorkbenchShell";
import { SandboxPage } from "./pages/SandboxPage";
import { ExchangePage } from "./pages/ExchangePage";
import { AiSocPage } from "./pages/AiSocPage";
import { JuniorLabPage } from "./pages/JuniorLabPage";
import { AssessmentsPage } from "./pages/AssessmentsPage";
import { PortfolioPage } from "./pages/PortfolioPage";
import { MspCabinetPage } from "./pages/MspCabinetPage";
import { ReportsPage } from "./pages/ReportsPage";

const CRUMBS: Record<string, string> = {
  soc: "AI-SOC / Мониторинг и инциденты",
  sandbox: "Полигон / Среда аудита и патчи",
  exchange: "Биржа / Слоты ручного пентеста",
  junior: "Тренажер Junior / Изолированный стенд",
  assessments: "Аттестация / Группа и выгрузка в ГИС СЦОС",
  portfolio: "Портфолио / Личный зачет и согласия 152-ФЗ",
  msp: "МСП / Витрина кандидатов и заказы NDA",
  reports: "Отчеты / Кибергигиена 2FA и аудит ИИ",
};

const PortalView: React.FC = () => {
  const { role, route } = useAppStore();
  const allowed = RBAC_ROLES[role].nav.map((n) => n.route);
  const safeRoute = allowed.includes(route) ? route : allowed[0];
  const isWide = safeRoute === "sandbox" || safeRoute === "soc" || safeRoute === "junior";

  const renderPage = () => {
    switch (safeRoute) {
      case "sandbox":
        return <SandboxPage />;
      case "exchange":
        return <ExchangePage />;
      case "junior":
        return <JuniorLabPage />;
      case "assessments":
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
