import React, { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  KpiTile,
  OperationalStrip,
  PageHeader,
} from "../design-system";
import { type TraineeMember, useAppStore } from "../store/appStore";

function readinessTone(readiness: TraineeMember["readiness"]): "ok" | "warn" | "neutral" {
  if (readiness === "Рекомендован к найму") return "ok";
  if (readiness === "Требует ревью") return "warn";
  return "neutral";
}

export const AssessmentsPage: React.FC = () => {
  const { role, team, updateTeamNote } = useAppStore();
  const [selectedId, setSelectedId] = useState<string>(() => team[0]?.id ?? "");

  const selected = team.find((m) => m.id === selectedId) ?? team[0];
  const [readiness, setReadiness] = useState<TraineeMember["readiness"]>(
    selected?.readiness ?? "Набирает опыт"
  );
  const [note, setNote] = useState<string>(selected?.mentorNote ?? "");

  useEffect(() => {
    if (!selected) return;
    setReadiness(selected.readiness);
    setNote(selected.mentorNote);
  }, [selected?.id, selected?.readiness, selected?.mentorNote]);

  if (role !== "l2") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Раздел «Команда практики» доступен только эксперту-наставнику.
      </OperationalStrip>
    );
  }

  const readyCount = team.filter((m) => m.readiness === "Рекомендован к найму").length;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    updateTeamNote(selected.id, readiness, note);
  };

  return (
    <>
      <PageHeader
        title="Команда практики · Стажеры"
        meta={
          <>
            <Badge tone="mono">Стажеров в смене: {team.length}</Badge>
            <Badge tone="ok">Рекомендованы к найму: {readyCount}</Badge>
          </>
        }
      />

      <div className="cs-split-master">
        <aside aria-label="Стажеры на практике" style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)" }}>
            Состав смены
          </div>
          {team.map((member) => {
            const isSelected = selected?.id === member.id;
            return (
              <Button
                key={member.id}
                aria-pressed={isSelected}
                onClick={() => setSelectedId(member.id)}
                style={{
                  minHeight: 44,
                  height: "auto",
                  padding: "10px 12px",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 6,
                  textAlign: "left",
                  background: isSelected ? "var(--bg-active-nav)" : undefined,
                  borderColor: isSelected ? "var(--cta-bg)" : undefined,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 2, width: "100%" }}>
                  <strong>{member.name}</strong>
                  <span style={{ fontSize: 12, color: "var(--ink-secondary)", fontWeight: 400 }}>
                    {member.group}
                  </span>
                </div>
                <Badge tone={readinessTone(member.readiness)}>{member.readiness}</Badge>
              </Button>
            );
          })}
        </aside>

        {selected && (
          <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
            <Card>
              <CardHeader
                title={
                  <span>
                    {selected.name} ·{" "}
                    <span style={{ color: "var(--ink-secondary)", fontWeight: 500 }}>
                      {selected.group}
                    </span>
                  </span>
                }
                right={<Badge tone={readinessTone(selected.readiness)}>{selected.readiness}</Badge>}
              />
              <CardBody style={{ display: "grid", gap: 12 }}>
                <div style={{ fontSize: 13 }}>
                  <span style={{ color: "var(--ink-secondary)" }}>Активный проект: </span>
                  <strong>{selected.activeProject}</strong>
                </div>
                <div className="cs-grid-2">
                  <KpiTile value={String(selected.closedSoc)} label="Закрытых кейсов SOC" />
                  <KpiTile value={String(selected.verifiedBugs)} label="Подтвержденных багов" />
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Отзыв наставника" />
              <CardBody>
                <form onSubmit={handleSave} style={{ display: "grid", gap: 12 }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    <label htmlFor="team-readiness" style={{ fontSize: 12.5, fontWeight: 600 }}>
                      Готовность к реальным проектам и найму
                    </label>
                    <select
                      id="team-readiness"
                      name="teamReadiness"
                      className="cs-input"
                      style={{ minHeight: 44 }}
                      value={readiness}
                      onChange={(e) => setReadiness(e.target.value as TraineeMember["readiness"])}
                    >
                      <option value="Рекомендован к найму">Рекомендован к найму</option>
                      <option value="Набирает опыт">Набирает опыт</option>
                      <option value="Требует ревью">Требует ревью</option>
                    </select>
                  </div>

                  <div style={{ display: "grid", gap: 6 }}>
                    <label htmlFor="team-note" style={{ fontSize: 12.5, fontWeight: 600 }}>
                      Заметка наставника по итогам смены
                    </label>
                    <textarea
                      id="team-note"
                      name="teamNote"
                      className="cs-input"
                      rows={4}
                      style={{ resize: "vertical", minHeight: 96 }}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Опишите сильные стороны стажера и зоны роста..."
                    />
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <Button type="submit" variant="primary" style={{ minHeight: 44 }}>
                      Сохранить отзыв наставника
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>
          </div>
        )}
      </div>
    </>
  );
};
