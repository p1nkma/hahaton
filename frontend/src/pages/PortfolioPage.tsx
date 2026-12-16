import React from "react";
import {
  Button,
  DataTable,
  LedgerBar,
  MonoMeta,
  OperationalStrip,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  StateLine,
  StatusStrip,
} from "../design-system";
import { useAppStore } from "../store/appStore";

export const PortfolioPage: React.FC = () => {
  const {
    role,
    projects,
    practiceRecords,
    team,
    consentGranted,
    toggleConsent,
    setActiveProjectId,
    setSandboxTab,
    setRoute,
  } = useAppStore();

  if (role !== "l1") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Портфолио практиканта и управление согласием 152-ФЗ доступны только Стажеру L1.
      </OperationalStrip>
    );
  }

  const workedProjects = projects.filter((p) => p.inWorkByTrainee);
  const myTeamCard = team.find((m) => m.id === "T-01");

  const openReport = (projectId: string) => {
    setActiveProjectId(projectId);
    setSandboxTab("report");
    setRoute("sandbox");
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title="Петров Антон Сергеевич · Портфолио практики (С-027)"
        meta={
          <>
            <MonoMeta>ОмГТУ · ИБ-31</MonoMeta>
            {myTeamCard && <StateLine tone="ok">{myTeamCard.readiness}</StateLine>}
            <StateLine tone={consentGranted ? "ok" : "warn"}>
              {consentGranted ? "Витрина МСП открыта (152-ФЗ)" : "Профиль скрыт от МСП (152-ФЗ)"}
            </StateLine>
          </>
        }
        actions={
          <Button variant={consentGranted ? "secondary" : "primary"} onClick={toggleConsent}>
            {consentGranted ? "Отозвать согласие 152-ФЗ" : "Включить видимость для МСП (152-ФЗ)"}
          </Button>
        }
      />

      <LedgerBar
        items={[
          { label: "Зачтенных кейсов ({xor})", value: String(practiceRecords.length), sub: "incident XOR run" },
          { label: "Закрытых тикетов SOC", value: String(myTeamCard?.closedSoc ?? 4), sub: "смена N2" },
          { label: "Подтвержденных уязвимостей", value: String(myTeamCard?.verifiedBugs ?? 3), sub: "сборки SHA-256" },
        ]}
      />

      {/* Strict {xor} verified practice ledger */}
      <Panel>
        <PanelHeader
          title="Подтвержденные артефакты практики (ограничение {xor})"
          right={<MonoMeta>Только 1 источник на запись: incident_id XOR run_id</MonoMeta>}
        />
        <DataTable
          rows={practiceRecords}
          rowKey={(r) => r.id}
          columns={[
            {
              key: "source",
              header: "Источник ({xor})",
              render: (r) =>
                r.sourceType === "run" ? (
                  <div style={{ display: "grid", gap: 2 }}>
                    <StateLine tone="ok">Прогон Полигона</StateLine>
                    <MonoMeta>
                      {r.runCode} · {r.sha256}
                    </MonoMeta>
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 2 }}>
                    <StateLine tone="neutral">Инцидент SOC</StateLine>
                    <MonoMeta>{r.incidentId}</MonoMeta>
                  </div>
                ),
            },
            {
              key: "title",
              header: "Работа и контур",
              render: (r) => (
                <div style={{ display: "grid", gap: 2 }}>
                  <strong>{r.title}</strong>
                  <span style={{ fontSize: 12, color: "var(--ink-secondary)" }}>{r.orgOrClient}</span>
                </div>
              ),
            },
            { key: "summary", header: "Зафиксированный вклад", render: (r) => r.summary },
            {
              key: "grade",
              header: "Оценка",
              render: (r) => <strong className="mono">{r.grade} / 6</strong>,
            },
            { key: "date", header: "Дата (OMST)", render: (r) => <MonoMeta>{r.verifiedAt}</MonoMeta> },
          ]}
        />
      </Panel>

      <div className="cs-grid-2">
        <Panel>
          <PanelHeader title={`Текущие проекты в Полигоне (${workedProjects.length})`} />
          <PanelBody style={{ display: "grid", gap: 10 }}>
            {workedProjects.length === 0 ? (
              <div style={{ color: "var(--ink-secondary)" }}>Нет сборок в работе — откройте Биржу для бронирования.</div>
            ) : (
              workedProjects.map((p) => (
                <div
                  key={p.id}
                  style={{
                    paddingBottom: 10,
                    borderBottom: "1px solid var(--border-subtle)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <MonoMeta>
                      {p.id} · {p.activeVer} · {p.passportIssued ? "КиберПаспорт выдан" : "Ожидает паспорта"}
                    </MonoMeta>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => openReport(p.id)}>
                    Открыть досье
                  </Button>
                </div>
              ))
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Управление публикацией данных по 152-ФЗ" />
          <PanelBody style={{ display: "grid", gap: 10 }}>
            <StatusStrip
              left={
                <StateLine tone={consentGranted ? "ok" : "warn"}>
                  {consentGranted
                    ? "Профиль включен в витрину работодателей МСП"
                    : "Согласие отозвано: карточка удалена из витрины МСП"}
                </StateLine>
              }
            />
            <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.5 }}>
              При отзыве согласия компании-партнеры мгновенно теряют доступ к вашему имени, учебной группе и перечню подтвержденных кейсов. При этом учебная статистика и зачетная ведомость внутри вуза сохраняются.
            </div>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
};
