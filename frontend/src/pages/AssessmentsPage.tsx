import React, { useState } from "react";
import {
  Button,
  CodeBlock,
  DataTable,
  Icons,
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

const CRITERIA_LABELS = [
  "1. Самостоятельная локализация инцидента без подсказок ИИ (blind_no_ai)",
  "2. Соблюдение изоляции ОУ, маскирования ПДн и требований 152-ФЗ / 187-ФЗ",
  "3. Воспроизводимость доказательства и корректность плана устранения",
] as const;

export const AssessmentsPage: React.FC = () => {
  const {
    role,
    assessments,
    incidents,
    updateAssessmentCriteria,
    confirmL2Recheck,
    exportScos,
  } = useAppStore();

  const [selectedId, setSelectedId] = useState<string>(() => assessments[0]?.id ?? "");

  if (role !== "l2" && role !== "curator") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Раздел аттестации и ГИС СЦОС доступен только Наставнику L2 и Куратору / Методисту.
      </OperationalStrip>
    );
  }

  const selected = assessments.find((a) => a.id === selectedId) ?? assessments[0];
  const totalScore = selected.criteria[0] + selected.criteria[1] + selected.criteria[2];
  const passedThreshold = totalScore >= 5;
  const canExportScos = role === "curator" && passedThreshold && selected.recheckedByL2_2 && !selected.scosExported;
  const blindIncident = incidents.find((i) => i.id === selected.blindIncidentId);

  const passedCount = assessments.filter((a) => a.criteria[0] + a.criteria[1] + a.criteria[2] >= 5).length;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title="Аттестация стажеров (blind_no_ai · рубрика 0-6 · ГИС СЦОС)"
        meta={
          <>
            <MonoMeta>Проходной порог: &gt;= 5 / 6</MonoMeta>
            <MonoMeta>Выборка слепой перепроверки L2-2: 20%</MonoMeta>
            <MonoMeta>Режим проверки: ИИ физически отключен</MonoMeta>
          </>
        }
        actions={
          <Button
            variant="primary"
            disabled={!canExportScos}
            onClick={() => exportScos(selected.id)}
            title={
              role !== "curator"
                ? "Выгрузку в ГИС СЦОС подписывает только Куратор / Методист"
                : !passedThreshold || !selected.recheckedByL2_2
                ? "Требуются балл >= 5/6 и подтверждение L2-2"
                : "Выгрузить ведомость в ГИС СЦОС"
            }
          >
            <Icons.CertificateCheck size={15} aria-hidden />
            {selected.scosExported
              ? `Выгружено: ${selected.scosReceiptId}`
              : "Зачесть и выгрузить в ГИС СЦОС"}
          </Button>
        }
      />

      <OperationalStrip tag="BLIND_NO_AI · КОНТРОЛЬ" tone="info">
        Оценивание строится исключительно по контрольным артефактам без участия ИИ-помощника. Наставник L2 выставляет критерии 0-6, независимый L2-2 перепроверяет 20% выборку, Куратор выгружает в ГИС СЦОС.
      </OperationalStrip>

      <LedgerBar
        items={[
          { label: "Зачетов >= 5/6", value: `${passedCount} / ${assessments.length}`, sub: "проходной порог 5" },
          {
            label: "Выбрана карточка",
            value: `${selected.id} · ${totalScore}/6`,
            sub: passedThreshold ? "зачет выполнен" : "назначена пересдача",
          },
          {
            label: "Бюджет L2 по работе",
            value: `${selected.mentorMinutes} / 20 мин`,
            sub: "норматив на неделю",
          },
        ]}
      />

      <div className="cs-split-master">
        {/* Left List of Examinees */}
        <Panel>
          <PanelHeader title="Экзаменационная ведомость" />
          <div>
            {assessments.map((item) => {
              const sum = item.criteria[0] + item.criteria[1] + item.criteria[2];
              const isSelected = item.id === selected.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`cs-queue-item ${isSelected ? "selected" : ""} ${sum < 5 ? "crit" : ""}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <MonoMeta>{item.id}</MonoMeta>
                    <strong className="mono" style={{ color: sum >= 5 ? "var(--ok-ink)" : "var(--signal-ink)" }}>
                      {sum} / 6
                    </strong>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{item.traineeName}</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{item.group}</div>
                  <div style={{ paddingTop: 2 }}>
                    <StateLine tone={item.scosExported ? "ok" : sum < 5 ? "crit" : item.recheckedByL2_2 ? "ok" : "warn"}>
                      {item.scosExported
                        ? `ГИС СЦОС (${item.scosReceiptId})`
                        : sum < 5
                        ? "Пересдача (< 5/6)"
                        : item.recheckedByL2_2
                        ? "Перепроверено L2-2 · готово к СЦОС"
                        : "Ожидает L2-2"}
                    </StateLine>
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>

        {/* Right Assessment Rubric & L2-2 Recheck */}
        <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
          <Panel>
            <PanelHeader
              title={`Критерии оценки · ${selected.traineeName} (${selected.id})`}
              right={
                <strong className="mono" style={{ fontSize: 14 }}>
                  Итог: {totalScore} / 6
                </strong>
              }
            />
            <DataTable
              rows={CRITERIA_LABELS.map((label, idx) => ({
                idx: idx as 0 | 1 | 2,
                label,
                score: selected.criteria[idx],
              }))}
              rowKey={(r) => r.label}
              columns={[
                { key: "c", header: "Критерий рубрики (0-2 балла)", render: (r) => r.label },
                {
                  key: "s",
                  header: "Оценка",
                  render: (r) =>
                    role === "l2" && !selected.scosExported ? (
                      <div style={{ display: "inline-flex", gap: 4 }}>
                        {[0, 1, 2].map((val) => (
                          <Button
                            key={val}
                            size="sm"
                            variant={r.score === val ? "primary" : "ghost"}
                            onClick={() => updateAssessmentCriteria(selected.id, r.idx, val)}
                          >
                            {val}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <strong className="mono">{r.score} / 2</strong>
                    ),
                },
                {
                  key: "v",
                  header: "Вердикт",
                  render: (r) => (
                    <StateLine tone={r.score === 2 ? "ok" : r.score === 1 ? "warn" : "crit"}>
                      {r.score === 2 ? "Полностью" : r.score === 1 ? "С замечанием" : "Не выполнено"}
                    </StateLine>
                  ),
                },
              ]}
            />
          </Panel>

          <div className="cs-grid-2">
            <Panel>
              <PanelHeader title="Слепая перепроверка L2-2 (20% контроль)" />
              <PanelBody style={{ display: "grid", gap: 10 }}>
                <StateLine tone={selected.recheckedByL2_2 ? "ok" : "warn"}>
                  {selected.recheckedByL2_2
                    ? `Независимый L2-2 подтвердил оценку: ${selected.recheckScore}/6`
                    : "Контрольная перепроверка L2-2 еще не зафиксирована"}
                </StateLine>
                <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  Вторая линия проверки не видит первичную отметку наставника смены до выставления своей оценки.
                </div>
                {role === "l2" && !selected.recheckedByL2_2 && (
                  <div>
                    <Button size="sm" variant="secondary" onClick={() => confirmL2Recheck(selected.id, totalScore)}>
                      Зафиксировать результат L2-2 ({totalScore}/6)
                    </Button>
                  </div>
                )}
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title={`Контрольный артефакт (${selected.blindIncidentId})`}
                right={<MonoMeta>PII: masked</MonoMeta>}
              />
              <PanelBody style={{ display: "grid", gap: 8 }}>
                {blindIncident ? (
                  <>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{blindIncident.title}</div>
                    <CodeBlock>
                      {blindIncident.manualTraineeNote ||
                        "Ручной разбор сохранен в протоколе смены (самостоятельная локализация без ИИ)."}
                    </CodeBlock>
                  </>
                ) : (
                  <div style={{ fontSize: 12.5 }}>Контрольный тикет без ИИ зафиксирован в архиве.</div>
                )}
              </PanelBody>
            </Panel>
          </div>

          <StatusStrip
            left={
              <StateLine tone={passedThreshold && selected.recheckedByL2_2 ? "ok" : "warn"}>
                {selected.scosExported
                  ? `Передано в ГИС СЦОС (${selected.scosReceiptId})`
                  : passedThreshold && selected.recheckedByL2_2
                  ? "Условия зачета выполнены — готово к выгрузке Куратором"
                  : "Для выгрузки требуются >= 5/6 и подтверждение слепой перепроверки L2-2"}
              </StateLine>
            }
            right={<MonoMeta>Бюджет L2: {selected.mentorMinutes} / 20 мин</MonoMeta>}
          />
        </div>
      </div>
    </div>
  );
};
