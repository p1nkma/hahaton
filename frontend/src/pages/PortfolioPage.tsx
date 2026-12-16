import React from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  OperationalStrip,
  PageHeader,
} from "../design-system";
import { useAppStore } from "../store/appStore";

export const PortfolioPage: React.FC = () => {
  const {
    role,
    projects,
    incidents,
    team,
    consentGranted,
    toggleConsent,
    setActiveProjectId,
    setRoute,
    setSandboxTab,
  } = useAppStore();

  if (role !== "l1") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Раздел «Мой профиль и практика» доступен только стажеру-практиканту.
      </OperationalStrip>
    );
  }

  const workedProjects = projects.filter((p) => p.inWorkByTrainee);
  const myTeamCard = team.find((m) => m.id === "T-01");

  const openProjectReport = (projectId: string) => {
    setActiveProjectId(projectId);
    setSandboxTab("report");
    setRoute("sandbox");
  };

  return (
    <>
      <PageHeader
        title="Антон Петров (ОмГТУ · ИБ-31)"
        meta={
          <>
            <Badge tone="mono">Мой профиль и практика</Badge>
            {myTeamCard && <Badge tone="ok">{myTeamCard.readiness}</Badge>}
            <Badge tone={consentGranted ? "ok" : "warn"}>
              {consentGranted ? "Профиль открыт партнерам МСП" : "Профиль скрыт (152-ФЗ)"}
            </Badge>
          </>
        }
      />

      <Card>
        <CardHeader
          title="Проекты и разборы в моей практике"
          right={<Badge tone="mono">В работе: {workedProjects.length}</Badge>}
        />
        <CardBody style={{ display: "grid", gap: 12 }}>
          {workedProjects.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--ink-secondary)" }}>
              Пока нет проектов в работе - выберите открытый стенд в разделе «Проекты и Полигон».
            </div>
          ) : (
            workedProjects.map((project) => {
              const findingsCount =
                project.activeVer === "v1.3"
                  ? project.findingsV13.length
                  : project.findingsV12.length;
              return (
                <div
                  key={project.id}
                  style={{
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)",
                    padding: 12,
                    display: "grid",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong>{project.name}</strong>
                      <Badge tone="mono">{project.id}</Badge>
                      <Badge>{project.stack}</Badge>
                      <Badge tone="ok">Находок: {findingsCount}</Badge>
                      {project.passportIssued && <Badge tone="ok">КиберПаспорт выдан</Badge>}
                    </div>
                    <Button
                      variant="primary"
                      style={{ minHeight: 44 }}
                      onClick={() => openProjectReport(project.id)}
                    >
                      Открыть отчёт в Полигоне
                    </Button>
                  </div>

                  <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                    <strong>Отзыв эксперта ({project.expertAuthor}):</strong>{" "}
                    {project.expertComment}
                  </div>
                </div>
              );
            })
          )}
        </CardBody>
      </Card>

      <div className="cs-grid-2">
        <Card>
          <CardHeader
            title="Инциденты SOC"
            right={<Badge tone="mono">Кейсов: {incidents.length}</Badge>}
          />
          <CardBody style={{ display: "grid", gap: 10 }}>
            {incidents.map((inc) => (
              <div
                key={inc.id}
                style={{
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: 10,
                  display: "grid",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Badge tone="mono">{inc.id}</Badge>
                    <strong>{inc.title}</strong>
                  </div>
                  <Badge tone={inc.closed ? "ok" : "warn"}>
                    {inc.closed ? "Закрыт" : "В работе"}
                  </Badge>
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                  {inc.orgName} · {inc.shortDesc}
                </div>
                <div style={{ fontSize: 12.5 }}>{inc.hypothesis}</div>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Видимость резюме для компаний (152-ФЗ)"
            right={
              <Badge tone={consentGranted ? "ok" : "warn"}>
                {consentGranted ? "Открыт партнерам МСП" : "Скрыт от партнеров МСП"}
              </Badge>
            }
          />
          <CardBody style={{ display: "grid", gap: 12 }}>
            <div style={{ fontSize: 13, lineHeight: 1.5 }}>
              {consentGranted
                ? "Ваш профиль практиканта сейчас открыт для партнеров МСП: компании видят ваши практические кейсы, стек и могут пригласить вас в закрытый проект."
                : "Ваш профиль сейчас скрыт от партнеров МСП по 152-ФЗ: компании не видят ваше имя и кейсы в списке кандидатов."}
            </div>
            <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
              Переключение работает мгновенно и затрагивает только витрину кандидатов для компаний.
            </div>
            <div>
              <Button
                variant={consentGranted ? "secondary" : "primary"}
                style={{ minHeight: 44 }}
                onClick={toggleConsent}
              >
                {consentGranted
                  ? "Скрыть профиль от партнеров МСП"
                  : "Открыть профиль для партнеров МСП"}
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
};
