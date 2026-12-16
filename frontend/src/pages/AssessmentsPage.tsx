import React, { useState } from "react";
import { Badge, Button, Card, CardHeader, DataTable, PageHeader, StatusStrip } from "../design-system";
import { useAppStore } from "../store/appStore";

interface StudentScore {
  id: string;
  name: string;
  score: number;
  status: string;
  artifact: string;
}

const STUDENTS: StudentScore[] = [
  { id: "С-027", name: "С-027 · Петров А.", score: 5, status: "К зачету", artifact: "И-1049 + КП-031" },
  { id: "С-019", name: "С-019 · Иванова М.", score: 6, status: "Выгружено", artifact: "И-1038 + Смена N1" },
  { id: "С-031", name: "С-031 · Орлов Д.", score: 4, status: "Пересдача", artifact: "Порог < 5" },
];

export const AssessmentsPage: React.FC = () => {
  const { role, scosExported, exportScos } = useAppStore();
  const [selected, setSelected] = useState("С-027");

  const active = STUDENTS.find((s) => s.id === selected) ?? STUDENTS[0];

  return (
    <>
      <PageHeader
        title="Аттестация стажеров без ИИ (blind_no_ai)"
        meta={
          <>
            <Badge tone="ok">Слепая перепроверка L2-2 (20%): 5 / 6</Badge>
            <Badge>Порог зачета: &gt;= 5 / 6</Badge>
            {scosExported && <Badge tone="ok">Передано в ГИС СЦОС</Badge>}
          </>
        }
        actions={
          role === "methodist" ? (
            <Button variant="primary" disabled={scosExported || active.score < 5} onClick={exportScos}>
              {scosExported ? "Выгружено в ГИС СЦОС" : "Зачесть практику и выгрузить в СЦОС"}
            </Button>
          ) : undefined
        }
      />

      <div className="cs-soc-split">
        <aside style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 12, color: "var(--ink-secondary)" }}>СТУДЕНТЫ СМЕНЫ N2</div>
          {STUDENTS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelected(st.id)}
              style={{
                textAlign: "left",
                padding: 10,
                borderRadius: "var(--radius-md)",
                border: selected === st.id ? "2px solid var(--border-strong)" : "1px solid var(--border-subtle)",
                background: selected === st.id ? "var(--bg-active-nav)" : "var(--bg-surface)",
                color: "var(--ink-primary)",
                cursor: "pointer",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{st.name}</strong>
                <Badge tone={st.score >= 5 ? "ok" : "crit"}>{st.score} / 6</Badge>
              </div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 4 }}>{st.artifact}</div>
            </button>
          ))}
        </aside>

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Card>
            <CardHeader title={`Карточка рубрики без ИИ · ${active.name}`} />
            <DataTable
              rowKey={(r) => r.k}
              rows={[
                { k: "1", c: "1. Разбор инцидента/уязвимости без подсказок ИИ", a: active.artifact, pts: active.score >= 5 ? "2 / 2" : "1 / 2", ok: active.score >= 5 },
                { k: "2", c: "2. Проверка границ ПДн и 152-ФЗ на стенде", a: "Чек-лист изоляции ОУ", pts: "2 / 2", ok: true },
                { k: "3", c: "3. Полнота отчета и описание патча Zero-to-Fix", a: "План У-004 + отзыв v1.2", pts: active.score === 6 ? "2 / 2" : "1 / 2", ok: active.score === 6 },
              ]}
              columns={[
                { key: "c", header: "Критерий оценки", render: (r) => r.c },
                { key: "a", header: "Артефакт", render: (r) => r.a },
                { key: "p", header: "Балл", render: (r) => <strong>{r.pts}</strong> },
                { key: "s", header: "Вердикт", render: (r) => <Badge tone={r.ok ? "ok" : "warn"}>{r.ok ? "Зачет" : "Замечание"}</Badge> },
              ]}
            />
          </Card>

          <StatusStrip
            left={
              <span>
                <strong>Нагрузка L2:</strong> 16 / 20 мин в неделю на стажера
              </span>
            }
            right={<Badge tone={active.score >= 5 ? "ok" : "crit"}>Итог: {active.score} / 6</Badge>}
          />
        </section>
      </div>
    </>
  );
};
