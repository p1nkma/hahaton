import React from "react";
import { AppProvider, RBAC_ROLES, useAppStore } from "./store/appStore";
import { AppShell } from "./templates/AppShell";
import { SandboxPage } from "./pages/SandboxPage";
import { ExchangePage } from "./pages/ExchangePage";
import { AiSocPage } from "./pages/AiSocPage";
import { JuniorLabPage } from "./pages/JuniorLabPage";
import { AssessmentsPage } from "./pages/AssessmentsPage";
import { PortfolioPage } from "./pages/PortfolioPage";
import { MspCabinetPage } from "./pages/MspCabinetPage";
import { ReportsPage } from "./pages/ReportsPage";

const CRUMBS: Record<string, string> = {
  soc: "AI-SOC / Смена N2",
  sandbox: "Полигон / П-028 · Расписание колледжа",
  exchange: "Биржа / Каталог ручного пентеста",
  junior: "Тренажер Junior / Кейс N4",
  assessments: "Аттестация / Зачет без ИИ (ГИС СЦОС)",
  portfolio: "Портфолио / С-027 / Согласия 152-ФЗ",
  msp: "МСП / Витрина кандидатов и заказы NDA",
  reports: "Центр отчетов / Сводка без ПДн",
};

const PortalView: React.FC = () => {
  const { role, route } = useAppStore();
  const allowed = RBAC_ROLES[role].nav.map((n) => n.route);
  const safeRoute = allowed.includes(route) ? route : allowed[0];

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

  return <AppShell crumbs={CRUMBS[safeRoute]}>{renderPage()}</AppShell>;
};

export function App() {
  return (
    <AppProvider>
      <PortalView />
    </AppProvider>
  );
}

export default App;
