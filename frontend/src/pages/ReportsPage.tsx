import React, { useState } from "react";
import { Download } from "lucide-react";
import {
  Badge, Button, Card, CardBody, CardHeader, DataTable, KpiTile, OperationalStrip, PageHeader, Tabs,
} from "../design-system";
import { useAppStore } from "../store/appStore";

const COHORTS = [
  { cohort: "Май 2027 (база T0)", delivered: 200, clicks: 40, clickRate: 20, mfa: 26 },
  { cohort: "Ноябрь 2027 (после обучения)", delivered: 200, clicks: 14, clickRate: 7, mfa: 91 },
];

const OVERVIEW = {
  connectedOrganizations: 15,
  totalOrganizations: 15,
  meanMttrMinutes: 1100,
  targetMttrMinutes: 1440,
  backgroundFilteredPercent: 87,
  canaryPercent: 0,
};

export const ReportsPage: React.FC = () => {
  const { role, autoCloseStopped, recheckStopRule, incidents } = useAppStore();
  const [tab, setTab] = useState("overview");

  if (role !== "org_admin" && role !== "curator" && role !== "l2") return null;

  const isOrgAdmin = role === "org_admin";
  const cohortReport = { orgId: "OU-015", cohorts: COHORTS };
  const notifications = incidents
    .filter((incident) => incident.nckciReceipt)
    .map(({ id, orgId, nckciReceipt }) => ({ id, orgId, receipt: nckciReceipt }));
  const review = [
    { stream: "Фоновые события", inSoc: 13, filtered: 87, missed: 0, total: 100 },
    { stream: "Боевые инциденты", inSoc: autoCloseStopped ? 49 : 50, filtered: 0, missed: autoCloseStopped ? 1 : 0, total: 50 },
  ];

  const downloadReport = () => {
    const snapshot = isOrgAdmin ? cohortReport : {
      ...cohortReport,
      overview: OVERVIEW,
      eventReview: { sampleSize: 150, autoCloseStopped, matrix: review },
      notifications,
    };
    const blob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), ...snapshot }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = isOrgAdmin ? "ou-015-cyber-hygiene.json" : "cybershield55-summary.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const header = (
    <PageHeader
      title={isOrgAdmin ? "Кибергигиена и 2FA ОУ-015" : "Центр отчетов и MLOps"}
      actions={
        <Button variant="primary" onClick={downloadReport}>
          <Download size={15} aria-hidden /> Экспорт JSON
        </Button>
      }
    />
  );
  const cohortTable = (
    <Card>
      <CardHeader title="Сопоставимые когорты ОУ-015" />
      <DataTable
        rows={COHORTS}
        rowKey={(row) => row.cohort}
        columns={[
          { key: "cohort", header: "Когорта", render: (row) => row.cohort },
          { key: "delivered", header: "Писем доставлено", render: (row) => row.delivered },
          { key: "clicks", header: "Переходы по ссылке", render: (row) => `${row.clicks} (${row.clickRate}%)` },
          { key: "mfa", header: "Охват 2FA", render: (row) => `${row.mfa}%` },
        ]}
      />
    </Card>
  );

  if (isOrgAdmin) return <>{header}{cohortTable}</>;

  return (
    <>
      {header}
      <Tabs value={tab} onValueChange={setTab} items={[
        {
          value: "overview",
          label: "Обзор",
          content: (
            <div style={{ display: "grid", gap: 12 }}>
              {autoCloseStopped && (
                <OperationalStrip
                  tag="STOP-RULE"
                  action={<Button size="sm" variant="ghost" onClick={() => setTab("mlops")}>К выборке</Button>}
                >
                  Автозакрытие остановлено: в event_review обнаружен критический пропуск.
                </OperationalStrip>
              )}
              <div className="cs-grid-4">
                <KpiTile value="15/15" label="ОУ на связи, волна 2" />
                <KpiTile value="18 ч 20 мин" label="Средний MTTR" />
                <KpiTile value="91% / -65%" label="ОУ-015: охват 2FA / изменение числа переходов" />
                <KpiTile value="87% / 0%" label="Отсев фоновых событий / Canary" />
              </div>
              <Card>
                <CardHeader title="Сводка MTTR" />
                <CardBody>Среднее время устранения - 18 ч 20 мин при цели до 24 ч. До порога - 5 ч 40 мин.</CardBody>
              </Card>
            </div>
          ),
        },
        { value: "ou", label: "ОУ-015", content: cohortTable },
        {
          value: "mlops",
          label: "Аудит ИИ",
          content: (
            <Card>
              <CardHeader
                title="Матрица event_review (n=150)"
                right={role === "l2" ? (
                  <Button size="sm" disabled={!autoCloseStopped} onClick={recheckStopRule}>
                    {autoCloseStopped ? "Снять стоп после перепроверки" : "Стоп-кран снят"}
                  </Button>
                ) : <Badge>Только чтение</Badge>}
              />
              <DataTable
                rows={review}
                rowKey={(row) => row.stream}
                columns={[
                  { key: "stream", header: "Поток", render: (row) => row.stream },
                  { key: "total", header: "Всего", render: (row) => row.total },
                  { key: "soc", header: "Передано в SOC", render: (row) => row.inSoc },
                  { key: "filtered", header: "Отсеяно", render: (row) => row.filtered },
                  { key: "missed", header: "Пропущено", render: (row) => (
                    row.missed ? <Badge tone="crit">{row.missed} критический</Badge> : row.missed
                  ) },
                ]}
              />
            </Card>
          ),
        },
        {
          value: "nckci",
          label: "НКЦКИ",
          content: (
            <Card>
              <CardHeader title="Уведомления по 187-ФЗ" />
              <DataTable
                rows={notifications}
                rowKey={(row) => row.id}
                columns={[
                  { key: "id", header: "Инцидент", render: (row) => row.id },
                  { key: "org", header: "ОУ", render: (row) => row.orgId },
                  { key: "receipt", header: "Квитанция", render: (row) => <code>{row.receipt}</code> },
                ]}
              />
              {notifications.length === 0 && <CardBody>Зарегистрированных квитанций пока нет.</CardBody>}
            </Card>
          ),
        },
      ]} />
    </>
  );
};
