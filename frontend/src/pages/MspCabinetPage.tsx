import React, { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ModalDialog,
  OperationalStrip,
  PageHeader,
  Tabs,
} from "../design-system";
import { useAppStore } from "../store/appStore";

interface PracticeCandidate {
  id: string;
  slug: string;
  name: string;
  group: string;
  summary: string;
  caseTags: string[];
}

const ANTON_CANDIDATE: PracticeCandidate = {
  id: "cand-anton",
  slug: "anton",
  name: "Антон Петров",
  group: "ОмГТУ · ИБ-31",
  summary:
    "Проверил эндпоинт /api/group/:id на IDOR, оформил PoC-отчет для заказчика и участвовал в разборе инцидентов SOC.",
  caseTags: ["IDOR /api/group/:id", "Аудит JWT и TLS 1.3", "Разбор кейсов SOC"],
};

const OTHER_CANDIDATES: PracticeCandidate[] = [
  {
    id: "cand-alina",
    slug: "alina",
    name: "Алина Соколова",
    group: "ОмГУ · КБ-42",
    summary:
      "Специализируется на разборе инцидентов входного прокси, настройке правил фильтрации и проверке 2FA в организациях.",
    caseTags: ["Аудит прокси и 2FA", "Фильтрация алертов SOC", "Проверка сетевых правил"],
  },
  {
    id: "cand-boris",
    slug: "boris",
    name: "Борис Кузнецов",
    group: "ОмГТУ · АСОИУ",
    summary:
      "Проводит ручную проверку прав доступа в REST API, тестирует контейнеры Docker и готовит рекомендации по патчам.",
    caseTags: ["Пентест REST API", "Изоляция Docker / ACL", "Верификация патчей"],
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
    setSandboxTab,
    setRoute,
    notify,
  } = useAppStore();

  const [tab, setTab] = useState("orders");
  const [ndaModalOpen, setNdaModalOpen] = useState(false);
  const [orderTitle, setOrderTitle] = useState("");
  const [orderUrl, setOrderUrl] = useState("");
  const [invitedMap, setInvitedMap] = useState<Record<string, string>>(() => ({
    ...persistedInvitedMap,
  }));
  const [selectedOrderByCandidate, setSelectedOrderByCandidate] = useState<Record<string, string>>(
    {}
  );

  if (role !== "partner") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Раздел «Команды и заказы» доступен только роли Заказчик / Компания.
      </OperationalStrip>
    );
  }

  const candidates: PracticeCandidate[] = [
    ...(consentGranted ? [ANTON_CANDIDATE] : []),
    ...OTHER_CANDIDATES,
  ];

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTitle.trim()) return;
    createNdaOrder(orderTitle, orderUrl);
    setOrderTitle("");
    setOrderUrl("");
    setNdaModalOpen(false);
    setTab("orders");
  };

  const handleOpenReport = (projectId: string) => {
    setActiveProjectId(projectId);
    setSandboxTab("report");
    setRoute("sandbox");
  };

  const handleInvite = (candidate: PracticeCandidate) => {
    const orderId = selectedOrderByCandidate[candidate.id] || ndaOrders[0]?.id;
    if (!orderId) return;
    const order = ndaOrders.find((o) => o.id === orderId);
    setInvitedMap((prev) => {
      const next = { ...prev, [candidate.id]: orderId };
      persistedInvitedMap = next;
      return next;
    });
    notify(
      `Приглашение отправлено: ${candidate.name} в заказ ${order ? order.title : orderId}`
    );
  };

  return (
    <>
      <PageHeader
        title="Команды и заказы компании"
        meta={
          <>
            <Badge tone="ok">Закрытый контур NDA</Badge>
            <Badge tone="mono">Заказов: {ndaOrders.length}</Badge>
          </>
        }
        actions={
          <Button
            variant="primary"
            style={{ minHeight: 44 }}
            onClick={() => setNdaModalOpen(true)}
          >
            Создать заказ на проверку (NDA)
          </Button>
        }
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: "orders",
            label: `Закрытые заказы (NDA) (${ndaOrders.length})`,
            content: (
              <Card>
                <CardHeader
                  title="Закрытые заказы (NDA)"
                  right={<Badge tone="mono">Всего: {ndaOrders.length}</Badge>}
                />
                <CardBody style={{ display: "grid", gap: 10 }}>
                  {ndaOrders.map((order) => (
                    <div
                      key={order.id}
                      style={{
                        border: "1px solid var(--border-subtle)",
                        borderRadius: "var(--radius-md)",
                        padding: 12,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "grid", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <Badge tone="mono">{order.id}</Badge>
                          <strong>{order.title}</strong>
                        </div>
                        <div>
                          <Badge tone="ok">{order.status}</Badge>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        style={{ minHeight: 44 }}
                        onClick={() => handleOpenReport(order.projectId)}
                      >
                        Открыть отчёт
                      </Button>
                    </div>
                  ))}
                </CardBody>
              </Card>
            ),
          },
          {
            value: "candidates",
            label: `Кандидаты с практики (${candidates.length})`,
            content: (
              <div style={{ display: "grid", gap: 12 }}>
                {!consentGranted && (
                  <OperationalStrip tag="152-ФЗ" tone="info">
                    Один из практикантов скрыл свой профиль по 152-ФЗ
                  </OperationalStrip>
                )}

                <div className="cs-grid-2">
                  {candidates.map((c) => {
                    const invitedOrderId = invitedMap[c.id];
                    const invitedOrder = invitedOrderId
                      ? ndaOrders.find((o) => o.id === invitedOrderId)
                      : undefined;
                    const selectId = `msp-invite-${c.slug}`;
                    const selectName = `mspInvite${c.slug.charAt(0).toUpperCase()}${c.slug.slice(1)}`;
                    const chosenOrderId = selectedOrderByCandidate[c.id] || ndaOrders[0]?.id || "";

                    return (
                      <Card key={c.id}>
                        <CardHeader
                          title={
                            <span>
                              {c.name} ·{" "}
                              <span style={{ color: "var(--ink-secondary)", fontWeight: 500 }}>
                                {c.group}
                              </span>
                            </span>
                          }
                          right={<Badge tone="ok">Согласие 152-ФЗ</Badge>}
                        />
                        <CardBody style={{ display: "grid", gap: 10 }}>
                          <div style={{ fontSize: 13 }}>{c.summary}</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {c.caseTags.map((tag) => (
                              <Badge key={tag} tone="mono">
                                {tag}
                              </Badge>
                            ))}
                          </div>

                          {invitedOrderId ? (
                            <div style={{ paddingTop: 4 }}>
                              <Badge tone="ok">
                                Приглашен в заказ {invitedOrderId}
                                {invitedOrder ? ` - ${invitedOrder.title}` : ""}
                              </Badge>
                            </div>
                          ) : (
                            <div
                              style={{
                                display: "grid",
                                gap: 8,
                                paddingTop: 6,
                                borderTop: "1px solid var(--border-subtle)",
                              }}
                            >
                              <label htmlFor={selectId} style={{ fontSize: 12, fontWeight: 600 }}>
                                Заказ NDA для приглашения
                              </label>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <select
                                  id={selectId}
                                  name={selectName}
                                  className="cs-input"
                                  style={{ flex: "1 1 180px", minHeight: 44 }}
                                  value={chosenOrderId}
                                  onChange={(e) =>
                                    setSelectedOrderByCandidate((prev) => ({
                                      ...prev,
                                      [c.id]: e.target.value,
                                    }))
                                  }
                                >
                                  {ndaOrders.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.id} - {o.title}
                                    </option>
                                  ))}
                                </select>
                                <Button
                                  variant="secondary"
                                  style={{ minHeight: 44 }}
                                  disabled={ndaOrders.length === 0}
                                  onClick={() => handleInvite(c)}
                                >
                                  Пригласить
                                </Button>
                              </div>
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
        ]}
      />

      <ModalDialog
        open={ndaModalOpen}
        onOpenChange={setNdaModalOpen}
        title="Создать заказ на проверку (NDA)"
        description="Сервис добавляется в закрытый Полигон для первичного аудита ИИ-агентами и проверки экспертом."
      >
        <form onSubmit={handleCreateOrder} style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 4 }}>
            <label htmlFor="msp-order-title" style={{ fontSize: 12, fontWeight: 600 }}>
              Название сервиса или заказа
            </label>
            <input
              id="msp-order-title"
              name="mspOrderTitle"
              type="text"
              className="cs-input"
              style={{ minHeight: 44 }}
              placeholder="Например: API логистики (Docker + LLM)"
              value={orderTitle}
              onChange={(e) => setOrderTitle(e.target.value)}
            />
          </div>

          <div style={{ display: "grid", gap: 4 }}>
            <label htmlFor="msp-order-url" style={{ fontSize: 12, fontWeight: 600 }}>
              Целевой URL стенда
            </label>
            <input
              id="msp-order-url"
              name="mspOrderUrl"
              type="url"
              className="cs-input"
              style={{ minHeight: 44 }}
              placeholder="https://staging.company.local"
              value={orderUrl}
              onChange={(e) => setOrderUrl(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
            <Button
              variant="secondary"
              style={{ minHeight: 44 }}
              onClick={() => setNdaModalOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              variant="primary"
              style={{ minHeight: 44 }}
              disabled={!orderTitle.trim()}
            >
              Создать заказ
            </Button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
};
