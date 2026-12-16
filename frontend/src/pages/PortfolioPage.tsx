import React from "react";
import { Badge, Button, Card, CardBody, CardHeader, DataTable, PageHeader } from "../design-system";
import { useAppStore } from "../store/appStore";

export const PortfolioPage: React.FC = () => {
  const { consentR04Active, toggleConsentR04 } = useAppStore();

  return (
    <>
      <PageHeader
        title="Цифровое портфолио стажера С-027"
        meta={
          <>
            <Badge tone="ok">Экзамен без ИИ: 5 / 6 (подтвержден L2-2)</Badge>
            <Badge tone="mono">Паспорт: КП-031 (П-028 v1.3)</Badge>
          </>
        }
        actions={
          <Button variant="primary" onClick={toggleConsentR04}>
            {consentR04Active ? "Отозвать согласие у Р-04 (152-ФЗ)" : "Выдать согласие Р-04 (152-ФЗ)"}
          </Button>
        }
      />

      <div className="cs-grid-2">
        <Card>
          <CardHeader title="Верифицированные записи practice (ограничение {xor})" />
          <DataTable
            rowKey={(r) => r.id}
            rows={[
              { id: "N1", type: "AI-SOC", xorRef: "И-1042 (Смена N2) · run_id = NULL", l2: "Подписано" },
              { id: "N2", type: "Полигон", xorRef: "П-028 v1.3 + IDOR · incident_id = NULL", l2: "КП-031" },
            ]}
            columns={[
              { key: "id", header: "Запись", render: (r) => <strong>{r.id}</strong> },
              { key: "type", header: "Тип", render: (r) => r.type },
              { key: "xor", header: "Основание (CHECK XOR)", render: (r) => <code>{r.xorRef}</code> },
              { key: "l2", header: "Подпись L2", render: (r) => <Badge tone="ok">{r.l2}</Badge> },
            ]}
          />
        </Card>

        <Card>
          <CardHeader title="Согласия 152-ФЗ (таблица consent)" />
          <DataTable
            rowKey={(r) => r.id}
            rows={[
              { id: "Р-04", org: "Партнер Р-04 (МСП)", scope: "Навыки и паспорта (без логов ОУ)", active: consentR04Active },
              { id: "Р-02", org: "Партнер Р-02", scope: "Зачет и стек Python/SQL", active: false },
            ]}
            columns={[
              { key: "org", header: "Работодатель", render: (r) => <strong>{r.org}</strong> },
              { key: "scope", header: "Объем данных", render: (r) => r.scope },
              {
                key: "st",
                header: "Статус",
                render: (r) => <Badge tone={r.active ? "ok" : "crit"}>{r.active ? "Активно" : "Отозвано"}</Badge>,
              },
              {
                key: "act",
                header: "Доступ",
                render: (r) =>
                  r.id === "Р-04" ? (
                    <Button size="sm" variant="secondary" onClick={toggleConsentR04}>
                      {r.active ? "Отозвать" : "Возобновить"}
                    </Button>
                  ) : (
                    <span style={{ color: "var(--ink-muted)", fontSize: 12 }}>14.12 18:10</span>
                  ),
              },
            ]}
          />
          <CardBody>
            Отзыв доступа для Партнера Р-04 мгновенно выставляет <code>revoked_at</code> и убирает профиль С-027 с
            витрины МСП при переключении роли.
          </CardBody>
        </Card>
      </div>
    </>
  );
};
