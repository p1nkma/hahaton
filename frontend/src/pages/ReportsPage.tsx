import React, { useState } from "react";
import { Download } from "lucide-react";
import { AlertBanner, Badge, Button, Card, CardHeader, DataTable, KpiTile, PageHeader, Tabs } from "../design-system";
import { useAppStore } from "../store/appStore";

export const ReportsPage: React.FC = () => {
  const { role, autoCloseBlocked, toggleAutoCloseStop, nckciReceipt } = useAppStore();
  const isOrgAdmin = role === "org_admin";
  const [tab, setTab] = useState(isOrgAdmin ? "cohorts" : "overview");

  const tabs = isOrgAdmin
    ? [
        {
          value: "cohorts",
          label: "Срез ОУ-015 и 2FA",
          content: (
            <Card>
              <CardHeader title="Сопоставимые когорты 2FA и фишинга (ОУ-015, без ФИО)" />
              <DataTable
                rowKey={(r) => r.cohort}
                rows={[
                  { cohort: "Май 2027 (база T0)", delivered: 200, clicks: "40 (20,0%)", mfa: "26%" },
                  { cohort: "Ноябрь 2027 (Волна 2)", delivered: 200, clicks: "14 (7,0% · -65%)", mfa: "91%" },
                ]}
                columns={[
                  { key: "c", header: "Когорта", render: (r) => <strong>{r.cohort}</strong> },
                  { key: "d", header: "Доставлено", render: (r) => r.delivered },
                  { key: "k", header: "Клики (%)", render: (r) => r.clicks },
                  { key: "m", header: "Охват 2FA", render: (r) => <Badge tone="ok">{r.mfa}</Badge> },
                ]}
              />
            </Card>
          ),
        },
      ]
    : [
        {
          value: "overview",
          label: "1. Обзор региона",
          content: (
            <div className="cs-grid-4">
              <KpiTile value="15 / 15" label="ОУ на связи (Волна 2)" />
              <KpiTile value="18ч 20м" label="Средний MTTR (цель <= 24ч)" />
              <KpiTile value="91% / -65%" label="Охват 2FA / Клики ОУ-015" />
              <KpiTile value="87% / 0%" label="Отсев ИИ / Маяки Canary" />
            </div>
          ),
        },
        {
          value: "cohorts",
          label: "2. Срез ОУ и 2FA (ОУ-015)",
          content: (
            <Card>
              <CardHeader title="Сопоставимые когорты ОУ-015 (без ПДн сотрудников)" />
              <DataTable
                rowKey={(r) => r.cohort}
                rows={[
                  { cohort: "Май 2027 (база T0)", delivered: 200, clicks: "40 (20,0%)", mfa: "26%" },
                  { cohort: "Ноябрь 2027 (после обучения)", delivered: 200, clicks: "14 (7,0% · -65%)", mfa: "91%" },
                ]}
                columns={[
                  { key: "c", header: "Когорта", render: (r) => <strong>{r.cohort}</strong> },
                  { key: "d", header: "Письма", render: (r) => r.delivered },
                  { key: "k", header: "Клики", render: (r) => r.clicks },
                  { key: "m", header: "Охват 2FA", render: (r) => <Badge tone="ok">{r.mfa}</Badge> },
                ]}
              />
            </Card>
          ),
        },
        {
          value: "audit",
          label: "3. Аудит ИИ (event_review n=150)",
          content: (
            <Card>
              <CardHeader
                title="Контрольная выборка ИИ (n = 150)"
                right={
                  <Button size="sm" variant="secondary" onClick={toggleAutoCloseStop}>
                    {autoCloseBlocked ? "Снять стоп после перепроверки L2" : "Имитировать пропуск (СТОП)"}
                  </Button>
                }
              />
              <DataTable
                rowKey={(r) => r.stream}
                rows={[
                  { stream: "Фоновые события", total: 100, detail: "87 отсеяно (87,0% >= 85%) / 13 в SOC", ok: true },
                  {
                    stream: "Боевые инциденты",
                    total: 50,
                    detail: autoCloseBlocked ? "49 в SOC / 1 критический пропуск" : "50 в SOC / 0 пропусков (перепроверено L2)",
                    ok: !autoCloseBlocked,
                  },
                ]}
                columns={[
                  { key: "s", header: "Поток", render: (r) => <strong>{r.stream}</strong> },
                  { key: "t", header: "Всего", render: (r) => r.total },
                  { key: "d", header: "Разбор L2", render: (r) => r.detail },
                  {
                    key: "st",
                    header: "Статус",
                    render: (r) => <Badge tone={r.ok ? "ok" : "crit"}>{r.ok ? "OK" : "СТОП"}</Badge>,
                  },
                ]}
              />
            </Card>
          ),
        },
        {
          value: "nckci",
          label: "4. Реестр НКЦКИ",
          content: (
            <Card>
              <CardHeader title="Уведомления по 187-ФЗ (таблица notification)" />
              <DataTable
                rowKey={(r) => r.id}
                rows={[{ id: "И-1042", org: "БОНУ ОУ-015", signer: "Н-02 · Морозов Д.", receipt: nckciReceipt, status: "Принято" }]}
                columns={[
                  { key: "id", header: "Инцидент", render: (r) => <strong>{r.id}</strong> },
                  { key: "org", header: "ОУ", render: (r) => r.org },
                  { key: "s", header: "Подписал L2", render: (r) => r.signer },
                  { key: "r", header: "Квитанция", render: (r) => <code>{r.receipt}</code> },
                  { key: "st", header: "Статус", render: (r) => <Badge tone="ok">{r.status}</Badge> },
                ]}
              />
            </Card>
          ),
        },
      ];

  const safeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0].value;

  const downloadSummary = () => {
    const payload = JSON.stringify(
      { generated_at_omst: "16.12.2026 09:42 OMST", autoCloseBlocked, nckciReceipt, cohorts_ou015: { t0: 26, w2: 91 } },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cybershield55_summary_no_pii.json";
    a.click();
  };

  return (
    <>
      <PageHeader
        title={isOrgAdmin ? "Отчет 2FA по ОУ-015" : "Сводный центр аналитики региона (без ПДн)"}
        actions={
          <Button variant="primary" onClick={downloadSummary}>
            <Download size={15} />
            <span>Экспорт сводки (JSON без ПДн)</span>
          </Button>
        }
      />

      {autoCloseBlocked && !isOrgAdmin && (
        <AlertBanner
          action={
            <Button size="sm" variant="secondary" onClick={() => setTab("audit")}>
              Перейти к аудиту ИИ
            </Button>
          }
        >
          АВТОЗАКРЫТИЕ СТОП: зафиксирован 1 критический пропуск в выборке event_review (синхронизировано с AI-SOC).
        </AlertBanner>
      )}

      <Tabs value={safeTab} onValueChange={setTab} items={tabs} />
    </>
  );
};
