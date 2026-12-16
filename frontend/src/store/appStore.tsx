import React, { createContext, useContext, useEffect, useState } from "react";

export type RoleKey =
  | "l1"
  | "l2"
  | "author"
  | "msp"
  | "org_admin"
  | "junior"
  | "methodist"
  | "director";

export type NavRoute =
  | "soc"
  | "sandbox"
  | "exchange"
  | "junior"
  | "assessments"
  | "portfolio"
  | "msp"
  | "reports";

export interface RoleMeta {
  key: RoleKey;
  label: string;
  user: string;
  shift: string;
  scope: string;
  nav: { route: NavRoute; label: string }[];
}

export const RBAC_ROLES: Record<RoleKey, RoleMeta> = {
  l2: {
    key: "l2",
    label: "Наставник L2",
    user: "Н-02 · Морозов Д.",
    shift: "Дежурный L2",
    scope: "Волна 1 (3 ОУ) · Canary: 0 · 09:42 OMST",
    nav: [
      { route: "soc", label: "AI-SOC" },
      { route: "sandbox", label: "Полигон" },
      { route: "exchange", label: "Биржа" },
      { route: "junior", label: "Тренажер Junior" },
      { route: "assessments", label: "Аттестация" },
      { route: "reports", label: "Центр отчетов" },
    ],
  },
  l1: {
    key: "l1",
    label: "Стажер L1",
    user: "С-027 · Петров А.",
    shift: "Смена N2",
    scope: "Волна 1 (3 ОУ) · Canary: 0 · 09:42 OMST",
    nav: [
      { route: "soc", label: "AI-SOC" },
      { route: "sandbox", label: "Полигон" },
      { route: "exchange", label: "Биржа" },
      { route: "assessments", label: "Аттестация" },
      { route: "portfolio", label: "Портфолио / 152-ФЗ" },
    ],
  },
  author: {
    key: "author",
    label: "Автор проекта",
    user: "Автор П-028",
    shift: "Внешний контур",
    scope: "Изолированный контур · без ОУ · 09:42 OMST",
    nav: [{ route: "sandbox", label: "Полигон" }],
  },
  msp: {
    key: "msp",
    label: "Работодатель (МСП Р-04)",
    user: "Партнер Р-04",
    shift: "Тариф МСП · NDA",
    scope: "Изолированный контур · 152-ФЗ · 09:42 OMST",
    nav: [{ route: "msp", label: "Витрина и NDA МСП" }],
  },
  org_admin: {
    key: "org_admin",
    label: "Админ ОУ-015",
    user: "Админ ОУ-015",
    shift: "Только свой org_id",
    scope: "ОУ-015 · Волна 1 · 09:42 OMST",
    nav: [
      { route: "soc", label: "AI-SOC" },
      { route: "reports", label: "Отчет 2FA ОУ-015" },
    ],
  },
  junior: {
    key: "junior",
    label: "Школьник Junior",
    user: "Ш-012 · Ковалев",
    shift: "Учебный трек",
    scope: "Изолированный контур · без ОУ · 09:42 OMST",
    nav: [{ route: "junior", label: "Тренажер Junior" }],
  },
  methodist: {
    key: "methodist",
    label: "Методист (ОмГТУ)",
    user: "М-01 · Кузнецова",
    shift: "Приемка зачета",
    scope: "Волна 1 (3 ОУ) · ГИС СЦОС · 09:42 OMST",
    nav: [{ route: "assessments", label: "Аттестация" }],
  },
  director: {
    key: "director",
    label: "Директор / MLOps",
    user: "Д-01 / MLOps",
    shift: "Мониторинг региона",
    scope: "Волна 2 (15 ОУ) · Canary: 0 · 09:42 OMST",
    nav: [{ route: "reports", label: "Центр отчетов" }],
  },
};

export interface AppState {
  theme: "light" | "dark";
  role: RoleKey;
  route: NavRoute;
  // Polygon (Э1/Э2)
  polygonVersion: "v1.2" | "v1.3";
  exchangeOpen: boolean;
  passportSigned: boolean;
  // Exchange (Э3)
  slotsUsed: number;
  bookedScenario: string | null;
  // AI-SOC (Э4)
  selectedIncidentId: "И-1042" | "И-1049";
  incidentClosed: boolean;
  nckciReceipt: string;
  orgReplyText: string;
  // AI stop-alert sync (Э7 <-> Э4)
  autoCloseBlocked: boolean;
  // Portfolio & MSP 152-FZ sync (Э6-А <-> Э6-Б)
  consentR04Active: boolean;
  // Assessments (Э5-Б)
  scosExported: boolean;
}

interface AppContextValue extends AppState {
  setTheme: (t: "light" | "dark") => void;
  setRole: (r: RoleKey) => void;
  setRoute: (r: NavRoute) => void;
  setPolygonVersion: (v: "v1.2" | "v1.3") => void;
  setExchangeOpen: (b: boolean) => void;
  signPassport: () => void;
  bookExchangeSlot: (scenario: string) => void;
  setSelectedIncidentId: (id: "И-1042" | "И-1049") => void;
  closeIncident: () => void;
  setNckciReceipt: (ref: string) => void;
  setOrgReplyText: (txt: string) => void;
  toggleAutoCloseStop: () => void;
  toggleConsentR04: () => void;
  exportScos: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>({
    theme: "light",
    role: "l2",
    route: "soc",
    polygonVersion: "v1.2",
    exchangeOpen: true,
    passportSigned: false,
    slotsUsed: 1,
    bookedScenario: null,
    selectedIncidentId: "И-1042",
    incidentClosed: false,
    nckciReceipt: "NCKCI-2026-8841",
    orgReplyText: "Сертификат прокси /auth обновлен, порт 443 проверен.",
    autoCloseBlocked: true,
    consentR04Active: true,
    scosExported: false,
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", state.theme);
  }, [state.theme]);

  const setTheme = (theme: "light" | "dark") => setState((s) => ({ ...s, theme }));

  const setRole = (role: RoleKey) => {
    setState((s) => {
      const allowed = RBAC_ROLES[role].nav.map((n) => n.route);
      const nextRoute = allowed.includes(s.route) ? s.route : allowed[0];
      return { ...s, role, route: nextRoute };
    });
  };

  const setRoute = (route: NavRoute) => {
    setState((s) => {
      const allowed = RBAC_ROLES[s.role].nav.map((n) => n.route);
      if (!allowed.includes(route)) return s;
      return { ...s, route };
    });
  };

  const value: AppContextValue = {
    ...state,
    setTheme,
    setRole,
    setRoute,
    setPolygonVersion: (polygonVersion) =>
      setState((s) => ({ ...s, polygonVersion, passportSigned: polygonVersion === "v1.3" ? s.passportSigned : false })),
    setExchangeOpen: (exchangeOpen) => setState((s) => ({ ...s, exchangeOpen })),
    signPassport: () =>
      setState((s) => (s.role === "l2" && s.polygonVersion === "v1.3" ? { ...s, passportSigned: true } : s)),
    bookExchangeSlot: (scenario) =>
      setState((s) => (s.slotsUsed < 2 ? { ...s, slotsUsed: s.slotsUsed + 1, bookedScenario: scenario } : s)),
    setSelectedIncidentId: (selectedIncidentId) => setState((s) => ({ ...s, selectedIncidentId })),
    closeIncident: () => setState((s) => (s.role === "l2" ? { ...s, incidentClosed: true } : s)),
    setNckciReceipt: (nckciReceipt) => setState((s) => ({ ...s, nckciReceipt })),
    setOrgReplyText: (orgReplyText) => setState((s) => ({ ...s, orgReplyText })),
    toggleAutoCloseStop: () => setState((s) => ({ ...s, autoCloseBlocked: !s.autoCloseBlocked })),
    toggleConsentR04: () => setState((s) => ({ ...s, consentR04Active: !s.consentR04Active })),
    exportScos: () => setState((s) => (s.role === "methodist" ? { ...s, scosExported: true } : s)),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppProvider");
  return ctx;
}
