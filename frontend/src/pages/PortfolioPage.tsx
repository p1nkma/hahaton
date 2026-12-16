import React from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  OperationalStrip,
  PageHeader,
} from "../design-system";
import { useAppStore } from "../store/appStore";

interface RubricCriterion {
  id: string;
  criterion: string;
  evidence: string;
  score: string;
  status: string;
  tone: "ok" | "warn";
}

const RUBRIC_S027: RubricCriterion[] = [
  {
    id: "R-01",
    criterion: "Самостоятельный триаж в AI-SOC без ИИ (blind_no_ai)",
    evidence: "Инцидент И-1049 · вердикт по SSH brute-force",
    score: "2 / 2",
    status: "Зачтено L2-2",
    tone: "ok",
  },
  {
    id: "R-02",
    criterion: "Ручной пентест и воспроизводимый PoC на Полигоне",
    evidence: "Проект П-028 v1.3 · IDOR /api/group/:id",
    score: "2 / 2",
    status: "Зачтено L2-2",
    tone: "ok",
  },
  {
    id: "R-03",
    criterion: "Оформление мер реагирования и передача смены (T04)",
    evidence: "План ОУ и сводка передачи смены N2",
    score: "1 / 2",
    status: "Уточнить SLA",
    tone: "warn",
  },
];

interface PracticeRecord {
  id: string;
  source: string;
  target: string;
  evidenceLabel: string;
  schemaHint: string;
  signature: string;
}

const PRACTICE_RECORDS: PracticeRecord[] = [
  {
    id: "N1",
    source: "SOC",
    target: "И-1042",
    evidenceLabel: "Только AI-SOC (без стенда Полигона)",
    schemaHint: "Схема БД: CHECK {xor} - incident_id = И-1042, run_id = NULL",
    signature: "Подписано L2",
  },
  {
    id: "N2",
    source: "Полигон",
    target: "П-028 v1.3",
    evidenceLabel: "Только Полигон (без инцидента SOC)",
    schemaHint: "Схема БД: CHECK {xor} - run_id = ПР-095, incident_id = NULL",
    signature: "Паспорт КП-031",
  },
];

export const PortfolioPage: React.FC = () => {
  const { role, consentGranted, toggleConsent } = useAppStore();

  if (role !== "l1") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Личное портфолио и управление согласиями 152-ФЗ доступны только Стажеру L1.
      </OperationalStrip>
    );
  }

  return (
    <>
      <PageHeader
        title="Цифровое портфолио стажера С-027"
        meta={
          <>
            <Badge tone="ok">5 / 6 · Зачет без ИИ</Badge>
            <Badge tone="mono">Паспорт: КП-031 (П-028 v1.3)</Badge>
          </>
        }
      />

      <Card>
        <CardHeader title="Личный итог аттестации С-027 (рубрика без ИИ)" />
        <DataTable
          rowKey={(r) => r.id}
          rows={RUBRIC_S027}
          columns={[
            {
              key: "criterion",
              header: "Критерий оценки (С-027)",
              render: (r) => (
                <div>
                  <div>
                    <strong>{r.criterion}</strong>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>{r.evidence}</div>
                </div>
              ),
            },
            {
              key: "score",
              header: "Балл",
              render: (r) => <code>{r.score}</code>,
            },
            {
              key: "status",
              header: "Вердикт",
              render: (r) => <Badge tone={r.tone}>{r.status}</Badge>,
            },
          ]}
        />
      </Card>

      <div className="cs-grid-2">
        <Card>
          <CardHeader
            title="Подтвержден один источник: AI-SOC или Полигон"
            right={
              <Badge tone="ok" title="Ограничение целостности БД: CHECK {xor} (incident_id или run_id)">
                Один источник
              </Badge>
            }
          />
          <DataTable
            rowKey={(r) => r.id}
            rows={PRACTICE_RECORDS}
            columns={[
              {
                key: "id",
                header: "Запись",
                render: (r) => <strong>{r.id}</strong>,
              },
              {
                key: "source",
                header: "Контур",
                render: (r) => (
                  <span>
                    {r.source} · {r.target}
                  </span>
                ),
              },
              {
                key: "evidence",
                header: "Подтверждение источника",
                render: (r) => (
                  <span title={r.schemaHint} style={{ color: "var(--ink-secondary)" }}>
                    {r.evidenceLabel}
                  </span>
                ),
              },
              {
                key: "signature",
                header: "Подпись L2",
                render: (r) => <Badge tone="ok">{r.signature}</Badge>,
              },
            ]}
          />
        </Card>

        <Card>
          <CardHeader
            title="Согласие на передачу профиля партнерам 152-ФЗ"
            right={
              <Badge tone={consentGranted ? "ok" : "crit"}>
                {consentGranted ? "Активно" : "Отозвано"}
              </Badge>
            }
          />
          <CardBody style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div>
                <div>
                  <strong>Партнер Р-04 (МСП)</strong>
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 2 }}>
                  Объем передачи: зачет 5 / 6, навыки и паспорт КП-031 (без логов ОУ и ПДн).
                </div>
              </div>
              <Button variant={consentGranted ? "secondary" : "primary"} onClick={toggleConsent}>
                {consentGranted ? "Отозвать согласие (152-ФЗ)" : "Выдать согласие (152-ФЗ)"}
              </Button>
            </div>
            <div
              style={{ fontSize: 12, color: "var(--ink-secondary)" }}
              title="Техническое поле БД: revoked_at (сценарий T10)"
            >
              При нажатии кнопки статус согласия обновляется мгновенно: отзыв скрывает профиль стажера с витрины партнеров МСП.
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
};
