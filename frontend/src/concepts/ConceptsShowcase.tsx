import React, { useState } from "react";
import {
  type ActiveRole,
  type ConceptId,
  INITIAL_SOC_CASES,
  type SocCaseItem,
  type WorkspaceId,
} from "./conceptData";
import { ConceptOneWorkbench } from "./ConceptOneWorkbench";
import { ConceptTwoWorkbench } from "./ConceptTwoWorkbench";
import { ConceptThreeWorkbench } from "./ConceptThreeWorkbench";
import "./concepts.css";

export const ConceptsShowcase: React.FC<{ onOpenFullApp?: () => void }> = ({ onOpenFullApp }) => {
  const [concept, setConcept] = useState<ConceptId>(() => {
    const param = new URLSearchParams(window.location.search).get("concept");
    if (param === "1" || param === "c1") return "c1";
    if (param === "2" || param === "c2") return "c2";
    if (param === "3" || param === "c3") return "c3";
    return "c1";
  });

  const [workspace, setWorkspace] = useState<WorkspaceId>(() => {
    const param = new URLSearchParams(window.location.search).get("screen");
    return param === "sandbox" ? "sandbox" : "soc";
  });

  const [role, setRole] = useState<ActiveRole>("l2");
  const [cases, setCases] = useState<SocCaseItem[]>(INITIAL_SOC_CASES);
  const [activeCaseId, setActiveCaseId] = useState<string>("И-1042");
  const [closedCaseIds, setClosedCaseIds] = useState<string[]>([]);
  const [buildVersion, setBuildVersion] = useState<"v1.2" | "v1.3">("v1.2");
  const [passportSigned, setPassportSigned] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const handleVerifyNode = (caseId: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              nodeVerified: true,
              evidence: [
                ...c.evidence,
                {
                  id: `ev-chk-${Date.now()}`,
                  time: "09:47:10",
                  source: "Контрольная проверка SOC",
                  category: "verify",
                  severity: "ok",
                  headline: "Повторная проверка шлюза пройдена успешно",
                  summary: "Целевой сервис отвечает штатно после применения мер защиты.",
                  node: c.orgName,
                  rawPayload: "Состояние порта и ответ сервиса подтверждены инструментальной проверкой.",
                  details: [{ label: "Результат", value: "Штатная работа" }],
                },
              ],
            }
          : c
      )
    );
    showToast(`Состояние узла по ${caseId} подтверждено`);
  };

  const handleSaveManualVerdict = (caseId: string, text: string) => {
    setCases((prev) => prev.map((c) => (c.id === caseId ? { ...c, l1Hypothesis: text } : c)));
    showToast(`Самостоятельное заключение стажера по ${caseId} передано наставнику L2`);
  };

  const handleCloseCase = (caseId: string) => {
    setClosedCaseIds((prev) => (prev.includes(caseId) ? prev : [...prev, caseId]));
    showToast(`Инцидент ${caseId} закрыт наставником L2`);
  };

  const handleSendNckci = (caseId: string, ref: string) => {
    setCases((prev) => prev.map((c) => (c.id === caseId ? { ...c, nckciRegisteredId: ref } : c)));
    showToast(`Уведомление ${ref} зарегистрировано по 187-ФЗ`);
  };

  const sharedProps = {
    workspace,
    setWorkspace,
    role,
    cases,
    activeCaseId,
    setActiveCaseId,
    onVerifyNode: handleVerifyNode,
    onSaveManualVerdict: handleSaveManualVerdict,
    onCloseCase: handleCloseCase,
    onSendNckci: handleSendNckci,
    closedCaseIds,
    buildVersion,
    setBuildVersion,
    passportSigned,
    onSignPassport: () => {
      setPassportSigned(true);
      showToast("КиберПаспорт КП-031 подписан и привязан к чистой сборке v1.3");
    },
  };

  return (
    <div className="cx-root">
      {/* Top Prototype Switcher Bar (clean separation between prototype switcher & product UI) */}
      <div className="cx-switcher-bar" role="region" aria-label="Переключатель 3 концепций дизайна">
        <div className="cx-switcher-group">
          <span style={{ fontWeight: 600, color: "#f3f4f6", marginRight: 6 }}>Прототипы:</span>
          {[
            { id: "c1" as const, label: "1. Поток (Linear + Sentry)" },
            { id: "c2" as const, label: "2. Обсерватория (Grafana + Burp)" },
            { id: "c3" as const, label: "3. Кейс-студия (Figma + Матрица)" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setConcept(item.id)}
              className={`cx-switcher-pill ${concept === item.id ? "active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="cx-switcher-group">
          <button
            type="button"
            onClick={() => setWorkspace("soc")}
            className={`cx-switcher-pill ${workspace === "soc" ? "active" : ""}`}
          >
            AI-SOC
          </button>
          <button
            type="button"
            onClick={() => setWorkspace("sandbox")}
            className={`cx-switcher-pill ${workspace === "sandbox" ? "active" : ""}`}
          >
            OmCTF-Sandbox
          </button>

          <span className="cx-switcher-divider" aria-hidden />

          <button
            type="button"
            onClick={() => setRole(role === "l2" ? "l1" : "l2")}
            className="cx-switcher-pill active"
            title="Переключить роль между Наставником L2 и Стажером L1"
          >
            Роль: {role === "l2" ? "Наставник L2" : "Стажер L1"}
          </button>

          {onOpenFullApp && (
            <button type="button" onClick={onOpenFullApp} className="cx-switcher-pill">
              Остальные разделы (текущий стенд)
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 20,
            right: 24,
            zIndex: 80,
            padding: "10px 16px",
            borderRadius: 8,
            background: "#141720",
            color: "#ffffff",
            fontSize: 13.5,
            fontWeight: 500,
            boxShadow: "0 10px 25px rgba(0,0,0,0.25)",
          }}
        >
          {toast}
        </div>
      )}

      {concept === "c1" && <ConceptOneWorkbench {...sharedProps} />}
      {concept === "c2" && <ConceptTwoWorkbench {...sharedProps} />}
      {concept === "c3" && <ConceptThreeWorkbench {...sharedProps} />}
    </div>
  );
};
