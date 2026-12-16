import React, { useEffect, useState } from "react";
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
} from "../design-system";
import { useAppStore, type TraineeMember } from "../store/appStore";

function readinessTone(readiness: TraineeMember["readiness"]): "ok" | "warn" | "neutral" {
  if (readiness === "Рекомендован к найму") return "ok";
  if (readiness === "Требует ревью") return "warn";
  return "neutral";
}

export const TeamOpsPage: React.FC = () => {
  const { role, team, updateTeamNote, setRoute } = useAppStore();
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
  }, [selected]);

  if (role !== "l2") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Управление сменой и нагрузкой стажеров доступно только Наставнику L2.
      </OperationalStrip>
    );
  }

  const readyCount = team.filter((m) => m.readiness === "Рекомендован к найму").length;
  const avgMentorMin = Math.round(team.reduce((acc, m) => acc + m.mentorMinutesWeek, 0) / team.length);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title="Команда практики · Операционное управление сменой N2"
        meta={
          <>
            <MonoMeta>Наставник смены: Морозов Д.А. (Н-02)</MonoMeta>
            <MonoMeta>Недельный бюджет L2: &lt;= 20 мин / стажера</MonoMeta>
          </>
        }
        actions={
          <Button size="sm" variant="secondary" onClick={() => setRoute("assessments")}>
            Перейти к аттестации 0-6
          </Button>
        }
      />

      <LedgerBar
        items={[
          { label: "Стажеров на смене", value: String(team.length), sub: "ОмГТУ · ОмГУ · Школа 21" },
          { label: "Рекомендованы к найму", value: String(readyCount), sub: "витрина МСП (152-ФЗ)" },
          { label: "Среднее время ревью L2", value: `${avgMentorMin} мин`, sub: "лимит 20 мин/нед" },
        ]}
      />

      <div className="cs-split-master" style={{ gridTemplateColumns: "1.2fr 1fr" }}>
        {/* Roster Table */}
        <Panel>
          <PanelHeader title="Распределение нагрузки и прогресс смены" />
          <DataTable
            rows={team}
            rowKey={(m) => m.id}
            selectedKey={selected?.id}
            onSelect={(m) => setSelectedId(m.id)}
            columns={[
              {
                key: "name",
                header: "Участник",
                render: (m) => (
                  <div style={{ display: "grid", gap: 2 }}>
                    <strong>{m.name}</strong>
                    <span style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{m.group}</span>
                  </div>
                ),
              },
              { key: "proj", header: "Назначение", render: (m) => m.activeProject },
              {
                key: "kpi",
                header: "SOC / Баги",
                render: (m) => (
                  <span className="mono">
                    {m.closedSoc} / {m.verifiedBugs}
                  </span>
                ),
              },
              {
                key: "budget",
                header: "L2 мин",
                render: (m) => (
                  <MonoMeta>{m.mentorMinutesWeek}/20 мин</MonoMeta>
                ),
              },
              {
                key: "status",
                header: "Статус",
                render: (m) => <StateLine tone={readinessTone(m.readiness)}>{m.readiness}</StateLine>,
              },
            ]}
          />
        </Panel>

        {/* Mentor Shift Review Editor */}
        {selected && (
          <Panel>
            <PanelHeader
              title={`Характеристика: ${selected.name}`}
              right={<MonoMeta>{selected.group}</MonoMeta>}
            />
            <PanelBody>
              <form
                style={{ display: "grid", gap: 12 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  updateTeamNote(selected.id, readiness, note);
                }}
              >
                <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  Текущее назначение: <strong style={{ color: "var(--ink-primary)" }}>{selected.activeProject}</strong>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 4 }}>
                    <span style={{ color: "var(--ink-secondary)" }}>Использованный недельный бюджет L2</span>
                    <span className="mono">{selected.mentorMinutesWeek} / 20 мин</span>
                  </div>
                  <div className="cs-meter-track">
                    <div
                      className={`cs-meter-fill ${selected.mentorMinutesWeek >= 19 ? "signal" : "ok"}`}
                      style={{ width: `${Math.min(100, (selected.mentorMinutesWeek / 20) * 100)}%` }}
                    />
                  </div>
                </div>

                <label htmlFor="team-ops-readiness" className="cs-field-label">
                  Рекомендация для партнеров МСП
                  <select
                    id="team-ops-readiness"
                    className="cs-select"
                    value={readiness}
                    onChange={(e) => setReadiness(e.target.value as TraineeMember["readiness"])}
                  >
                    <option value="Рекомендован к найму">Рекомендован к найму</option>
                    <option value="Набирает опыт">Набирает опыт</option>
                    <option value="Требует ревью">Требует ревью</option>
                  </select>
                </label>

                <label htmlFor="team-ops-note" className="cs-field-label">
                  Оперативная заметка наставника смены
                  <textarea
                    id="team-ops-note"
                    className="cs-textarea"
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button type="submit" variant="primary">
                    Сохранить отзыв смены
                  </Button>
                </div>
              </form>
            </PanelBody>
          </Panel>
        )}
      </div>
    </div>
  );
};
