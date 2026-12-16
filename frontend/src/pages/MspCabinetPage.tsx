import React, { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  ModalDialog,
  OperationalStrip,
  PageHeader,
  Tabs,
} from "../design-system";
import { useAppStore } from "../store/appStore";

interface ShowcaseCandidate {
  id: string;
  profile: string;
  grade: string;
  skills: string;
}

const BASE_CANDIDATES: ShowcaseCandidate[] = [
  {
    id: "А-014",
    profile: "Linux / SIEM / 2FA",
    grade: "6 / 6 · Выгружен в СЦОС",
    skills: "Триаж KUMA, проверка 2FA, аудит сетевых правил",
  },
  {
    id: "Б-009",
    profile: "AppSec / Docker / API",
    grade: "5 / 6 · Подтвержден L2-2",
    skills: "Ручной пентест REST API, проверка ACL, Docker",
  },
];

let persistedInvitedMap: Record<string, string> = {};

export const MspCabinetPage: React.FC = () => {
  const {
    role,
    consentGranted,
    ndaOrders,
    createNdaOrder,
    setActiveProjectId,
    setRoute,
    notify,
  } = useAppStore();

  const [tab, setTab] = useState("showcase");
  const [ndaModalOpen, setNdaModalOpen] = useState(false);
  const [orderTitle, setOrderTitle] = useState("");
  const [orderUrl, setOrderUrl] = useState("");
  const [invitedMap, setInvitedMap] = useState<Record<string, string>>(() => ({
    ...persistedInvitedMap,
  }));
  const [pickerCandidateId, setPickerCandidateId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string>("");

  if (role !== "partner") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Кабинет МСП и заказы NDA доступны только роли Партнер (Автор / МСП).
      </OperationalStrip>
    );
  }

  const candidates: ShowcaseCandidate[] = [
    ...(consentGranted
      ? [
          {
            id: "С-027",
            profile: "Web / LLM / SOC",
            grade: "5 / 6 · Паспорт КП-031",
            skills: "Поиск IDOR, аудит TLS/JWT, дежурство L1",
          },
        ]
      : []),
    ...BASE_CANDIDATES,
  ];

  const openOrderPicker = (candidateId: string) => {
    if (invitedMap[candidateId]) return;
    setPickerCandidateId(candidateId);
    setSelectedOrderId(ndaOrders[0]?.id ?? "");
  };

  const confirmInvite = (candidateId: string) => {
    const chosenId = selectedOrderId || ndaOrders[0]?.id;
    if (!chosenId) return;
    const order = ndaOrders.find((o) => o.id === chosenId);
    setInvitedMap((prev) => {
      const next = { ...prev, [candidateId]: chosenId };
      persistedInvitedMap = next;
      return next;
    });
    setPickerCandidateId(null);
    notify(
      `Приглашение кандидату ${candidateId} в заказ ${chosenId}${order ? ` (${order.title})` : ""} отправлено на согласование L2`
    );
  };

  const handleCreateOrder = () => {
    createNdaOrder(orderTitle, orderUrl);
    setOrderTitle("");
    setOrderUrl("");
    setNdaModalOpen(false);
    setTab("orders");
  };

  const openOrderInSandbox = (projectId: string) => {
    setActiveProjectId(projectId);
    setRoute("sandbox");
  };

  return (
    <>
      <PageHeader
        title="Кабинет партнера МСП (Р-04)"
        meta={
          <>
            <Badge tone="ok">Тариф МСП: Активен</Badge>
            <Badge>ПДн школ и логи ОУ скрыты</Badge>
          </>
        }
        actions={
          <Button variant="primary" onClick={() => setNdaModalOpen(true)}>
            Создать закрытый заказ (NDA)
          </Button>
        }
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: "showcase",
            label: `Витрина кандидатов 152-ФЗ (${candidates.length})`,
            content: (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {!consentGranted && (
                  <OperationalStrip tag="152-ФЗ" tone="warn">
                    Один из кандидатов отозвал доступ к профилю (152-ФЗ).
                  </OperationalStrip>
                )}

                <div className="cs-grid-2">
                  {candidates.map((c) => {
                    const invitedOrderId = invitedMap[c.id];
                    const invitedOrder = invitedOrderId
                      ? ndaOrders.find((o) => o.id === invitedOrderId)
                      : undefined;
                    const isPicking = pickerCandidateId === c.id;
                    const selectId = `msp-invite-order-${c.id}`;
                    return (
                      <Card key={c.id}>
                        <CardHeader
                          title={`Кандидат ${c.id} · ${c.profile}`}
                          right={<Badge tone="ok">Согласие 152-ФЗ</Badge>}
                        />
                        <CardBody style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          <div>
                            <strong>Зачет без ИИ:</strong> {c.grade}
                          </div>
                          <div style={{ color: "var(--ink-secondary)" }}>{c.skills}</div>
                          {invitedOrderId ? (
                            <div style={{ marginTop: 2, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <Badge tone="ok">
                                Приглашен в {invitedOrderId}
                                {invitedOrder ? ` - ${invitedOrder.title}` : ""}
                              </Badge>
                            </div>
                          ) : isPicking ? (
                            <div
                              style={{
                                marginTop: 4,
                                padding: 10,
                                borderRadius: 8,
                                border: "1px solid var(--border-subtle)",
                                background: "var(--bg-code)",
                                display: "flex",
                                flexDirection: "column",
                                gap: 8,
                              }}
                            >
                              <label htmlFor={selectId} style={{ fontSize: 12, fontWeight: 600 }}>
                                Выберите заказ NDA
                              </label>
                              {ndaOrders.length === 0 ? (
                                <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                                  Нет доступных заказов NDA. Сначала создайте заказ.
                                </div>
                              ) : (
                                <select
                                  id={selectId}
                                  name={`inviteOrder_${c.id}`}
                                  className="cs-input"
                                  value={selectedOrderId || ndaOrders[0]?.id || ""}
                                  onChange={(e) => setSelectedOrderId(e.target.value)}
                                >
                                  {ndaOrders.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.id} - {o.title}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={ndaOrders.length === 0}
                                  onClick={() => confirmInvite(c.id)}
                                >
                                  Отправить
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setPickerCandidateId(null)}
                                >
                                  Отмена
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ marginTop: 2 }}>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => openOrderPicker(c.id)}
                              >
                                Пригласить
                              </Button>
                            </div>
                          )}
                        </CardBody>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ),
          },
          {
            value: "orders",
            label: `Закрытые заказы NDA (${ndaOrders.length})`,
            content: (
              <Card>
                <CardHeader
                  title="Закрытые заказы NDA (partner_task)"
                  right={<Badge tone="mono">Всего: {ndaOrders.length}</Badge>}
                />
                <DataTable
                  rows={ndaOrders}
                  rowKey={(o) => o.id}
                  columns={[
                    {
                      key: "id",
                      header: "Код",
                      render: (o) => <code>{o.id}</code>,
                    },
                    {
                      key: "title",
                      header: "Название заказа",
                      render: (o) => <strong>{o.title}</strong>,
                    },
                    {
                      key: "status",
                      header: "Статус",
                      render: (o) => <Badge tone="ok">{o.status}</Badge>,
                    },
                    {
                      key: "action",
                      header: "Полигон",
                      render: (o) => (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openOrderInSandbox(o.id)}
                        >
                          Открыть в Полигоне
                        </Button>
                      ),
                    },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />

      <ModalDialog
        open={ndaModalOpen}
        onOpenChange={setNdaModalOpen}
        title="Создать закрытый заказ (NDA)"
        description="Новый заказ автоматически добавляется в Полигон и открывается для проверки ИИ-агентами."
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label htmlFor="msp-nda-title" style={{ fontSize: 12, fontWeight: 600 }}>
              Название сервиса или заказа
            </label>
            <input
              id="msp-nda-title"
              name="ndaOrderTitle"
              type="text"
              className="cs-input"
              placeholder="Например: API логистики (Docker + LLM)"
              value={orderTitle}
              onChange={(e) => setOrderTitle(e.target.value)}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label htmlFor="msp-nda-url" style={{ fontSize: 12, fontWeight: 600 }}>
              Целевой URL стенда
            </label>
            <input
              id="msp-nda-url"
              name="ndaOrderUrl"
              type="url"
              className="cs-input"
              placeholder="https://staging.partner-msp.local"
              value={orderUrl}
              onChange={(e) => setOrderUrl(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
          <Button variant="secondary" onClick={() => setNdaModalOpen(false)}>
            Отмена
          </Button>
          <Button variant="primary" disabled={!orderTitle.trim()} onClick={handleCreateOrder}>
            Создать заказ NDA
          </Button>
        </div>
      </ModalDialog>
    </>
  );
};
