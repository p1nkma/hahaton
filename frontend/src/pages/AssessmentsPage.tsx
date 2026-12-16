import React, { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, DataTable, OperationalStrip, PageHeader, StatusStrip } from "../design-system";
import { useAppStore } from "../store/appStore";

const TRAINEES = [
  { id: "С-027", score: 5, points: [2, 2, 1], rechecked: true },
  { id: "С-019", score: 6, points: [2, 2, 2], rechecked: false },
  { id: "С-031", score: 4, points: [1, 2, 1], rechecked: false },
];

const CRITERIA = [
  "Разбор инцидента без подсказок ИИ",
  "Проверка изоляции данных и требований 152-ФЗ",
  "Полнота отчета и обоснование исправления",
];

export const AssessmentsPage: React.FC = () => {
  const { role, scosExported, exportScos } = useAppStore();
  const [selected, setSelected] = useState(TRAINEES[0]);

  if (role !== "curator" && role !== "l2") return null;

  const isExported = (id: string) => id === "С-019" || (id === "С-027" && scosExported);
  const canExport = role === "curator" && selected.score >= 5 && selected.rechecked && !isExported(selected.id);
  const rubric = CRITERIA.map((criterion, index) => ({ criterion, points: selected.points[index] }));

  return (
    <>
      <PageHeader
        title="Аттестация и ГИС СЦОС"
        actions={
          <Button variant="primary" disabled={!canExport} onClick={canExport ? exportScos : undefined}>
            Зачесть и выгрузить в ГИС СЦОС
          </Button>
        }
      />
      <OperationalStrip tag="BLIND-NO-AI" tone="info">
        ИИ-чат отключен для объективной проверки.
      </OperationalStrip>
      <div className="cs-split-master">
        <aside aria-label="Стажеры смены N2" style={{ display: "grid", gap: 8 }}>
          <strong>Стажеры смены N2</strong>
          {TRAINEES.map((trainee) => (
            <Button
              key={trainee.id}
              aria-pressed={selected.id === trainee.id}
              onClick={() => setSelected(trainee)}
              style={{
                justifyContent: "space-between",
                background: selected.id === trainee.id ? "var(--bg-active-nav)" : undefined,
              }}
            >
              <strong>{trainee.id}</strong>
              <span>{trainee.score}/6</span>
              {isExported(trainee.id) && <Badge>Выгружено</Badge>}
              {trainee.score < 5 && <Badge tone="warn">Пересдача</Badge>}
            </Button>
          ))}
        </aside>
        <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
          <Card>
            <CardHeader title={`Рубрика стажера ${selected.id}`} right={<strong>{selected.score}/6</strong>} />
            <DataTable
              rows={rubric}
              rowKey={(row) => row.criterion}
              columns={[
                { key: "criterion", header: "Критерий", render: (row) => row.criterion },
                { key: "score", header: "Балл", render: (row) => `${row.points}/2` },
                {
                  key: "verdict",
                  header: "Вердикт",
                  render: (row) => row.points === 2 ? "Выполнен" : <Badge tone="warn">Замечание</Badge>,
                },
              ]}
            />
          </Card>
          <Card>
            <CardHeader title="Слепая перепроверка L2-2 (выборка 20%)" />
            <CardBody>
              {selected.rechecked ? "L2-2 подтвердил оценку С-027: 5/6." : "Для выбранной работы результат L2-2 не указан."}
              {" "}Порог зачета - 5/6.
            </CardBody>
          </Card>
          <StatusStrip left={<span><strong>Бюджет L2:</strong> 16 из 20 мин в неделю на стажера</span>} />
        </div>
      </div>
    </>
  );
};
