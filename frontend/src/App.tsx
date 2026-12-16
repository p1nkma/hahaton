import React from "react";
import { AppProvider, RBAC_ROLES, useAppStore } from "./store/appStore";
import { CommandShell } from "./templates/CommandShell";
import { AiSocPage } from "./pages/AiSocPage";
import { SandboxPage } from "./pages/SandboxPage";
import { ExchangePage } from "./pages/ExchangePage";
import { TeamOpsPage } from "./pages/TeamOpsPage";
import { AssessmentsPage } from "./pages/AssessmentsPage";
import { JuniorLabPage } from "./pages/JuniorLabPage";
import { PortfolioPage } from "./pages/PortfolioPage";
import { MspCabinetPage } from "./pages/MspCabinetPage";
import { ReportsPage } from "./pages/ReportsPage";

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
      case "team":
        return <TeamOpsPage />;
      case "assessments":
        return <AssessmentsPage />;
      case "junior":
        return <JuniorLabPage />;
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
    <CommandShell narrow={safeRoute === "junior" || safeRoute === "portfolio"}>
      {renderPage()}
    </CommandShell>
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
