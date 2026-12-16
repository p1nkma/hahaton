import React, { useState } from "react";
import { AlertBanner, Badge, Button, Card, CardBody, CardHeader, ModalDialog, PageHeader, Tabs } from "../design-system";
import { useAppStore } from "../store/appStore";

export const MspCabinetPage: React.FC = () => {
  const { consentR04Active } = useAppStore();
  const [tab, setTab] = useState("showcase");
  const [ndaModalOpen, setNdaModalOpen] = useState(false);
  const [orders, setOrders] = useState(["К-014 · Чат-бот аптеки (МСП) · 4 агента + 2 стажера · на проверке"]);
  const [newOrderTitle, setNewOrderTitle] = useState("");
  const [invited, setInvited] = useState<string[]>([]);

  const candidates = [
    ...(consentR04Active
      ? [
          {
            id: "С-027",
            profile: "Web / LLM / SOC",
            grade: "5 / 6 (подтвержден L2-2) · Паспорт КП-031",
            skills: "Поиск IDOR, аудит TLS/JWT, дежурство L1",
          },
        ]
      : []),
    {
      id: "С-019",
      profile: "Linux / SIEM / 2FA",
      grade: "6 / 6 (выгружен в СЦОС) · 2 смены L1",
      skills: "Триаж KUMA, проверка 2FA, составление отчетов",
    },
  ];

  return (
    <>
      <PageHeader
        title="Кабинет партнера МСП (Р-04)"
        meta={
          <>
            <Badge tone="ok">Подписка МСП: Активна (msp_plan = pilot)</Badge>
            <Badge>ПДн школ и логи ОУ скрыты</Badge>
          </>
        }
        actions={
          <Button variant="primary" onClick={() => setNdaModalOpen(true)}>
            Создать закрытый заказ (NDA)
          </Button>
        }
      />

      {!consentR04Active && (
        <AlertBanner tone="info">
          Кандидат С-027 отозвал согласие 152-ФЗ (revoked_at выставлен) и скрыт с витрины в реальном времени.
        </AlertBanner>
      )}

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: "showcase",
            label: `Витрина кандидатов (активный consent = ${candidates.length})`,
            content: (
              <div className="cs-grid-2">
                {candidates.map((c) => (
                  <Card key={c.id}>
                    <CardHeader
                      title={`Кандидат ${c.id} · ${c.profile}`}
                      right={<Badge tone="ok">Согласие 152-ФЗ</Badge>}
                    />
                    <CardBody style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <div>
                        <strong>Экзамен без ИИ:</strong> {c.grade}
                      </div>
                      <div style={{ color: "var(--ink-secondary)" }}>{c.skills}</div>
                      <div>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={invited.includes(c.id)}
                          onClick={() => setInvited((prev) => [...prev, c.id])}
                        >
                          {invited.includes(c.id) ? "Приглашение отправлено" : "Пригласить в заказ К-014"}
                        </Button>
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </div>
            ),
          },
          {
            value: "orders",
            label: `Мои заказы NDA (${orders.length})`,
            content: (
              <Card>
                <CardHeader title="Закрытые заказы проверки (partner_task)" />
                <CardBody style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {orders.map((ord) => (
                    <div
                      key={ord}
                      style={{
                        padding: 10,
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-subtle)",
                        background: "var(--bg-code)",
                      }}
                    >
                      {ord}
                    </div>
                  ))}
                </CardBody>
              </Card>
            ),
          },
        ]}
      />

      <ModalDialog
        open={ndaModalOpen}
        onOpenChange={setNdaModalOpen}
        title="Новый закрытый заказ NDA (partner_task)"
        description="Доступ предоставляется только стажерам смены по приглашению L2 без утечки кода."
      >
        <input
          id="nda-order-title"
          name="newOrderTitle"
          className="cs-input"
          placeholder="Например: К-015 · API логистики (Docker + LLM)"
          value={newOrderTitle}
          onChange={(e) => setNewOrderTitle(e.target.value)}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button variant="secondary" onClick={() => setNdaModalOpen(false)}>
            Отмена
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (newOrderTitle.trim()) {
                setOrders((o) => [...o, `${newOrderTitle.trim()} · 4 агента + допуск L2`]);
                setNewOrderTitle("");
                setTab("orders");
              }
              setNdaModalOpen(false);
            }}
          >
            Создать заказ NDA
          </Button>
        </div>
      </ModalDialog>
    </>
  );
};
