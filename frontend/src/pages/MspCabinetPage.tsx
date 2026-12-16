import React, { useState } from "react";
import {
  Button,
  DataTable,
  LedgerBar,
  ModalDialog,
  MonoMeta,
  OperationalStrip,
  PageHeader,
  Panel,
  PanelHeader,
  StateLine,
  Tabs,
} from "../design-system";
import { useAppStore } from "../store/appStore";

interface TalentProfile {
  id: string;
  name: string;
  group: string;
  focus: string;
  summary: string;
}

const ANTON_PROFILE: TalentProfile = {
  id: "С-027",
  name: "Петров Антон Сергеевич",
  group: "ОмГТУ · ИБ-31",
  focus: "IDOR /api/group/:id · JWT RS256 · TLS 1.3",
  summary: "Подтвердил критическую утечку данных в расписании колледжа и подготовил воспроизводимый PoC.",
};

const OTHER_TALENTS: TalentProfile[] = [
  {
    id: "С-019",
    name: "Иванова Мария Викторовна",
    group: "ОмГУ · КБ-42",
    focus: "Анализ трафика SOC · WAF / ACL · 2FA",
    summary: "Опыт локализации атак перебора и отделения сбоев доступности от инцидентов ИБ.",
  },
  {
    id: "С-024",
    name: "Кузнецов Борис Андреевич",
    group: "ОмГТУ · АСОИУ",
    focus: "Пентест REST API · Изоляция Docker",
    summary: "Ручная проверка ограничений прав доступа и регрессионный аудит микросервисов.",
  },
];

export const MspCabinetPage: React.FC = () => {
  const {
    role,
    consentGranted,
    ndaOrders,
    createNdaOrder,
    projects,
    setActiveProjectId,
    setSandboxTab,
    setRoute,
    notify,
  } = useAppStore();

  const [tab, setTab] = useState("orders");
  const [modalOpen, setModalOpen] = useState(false);
  const [orderTitle, setOrderTitle] = useState("");
  const [orderUrl, setOrderUrl] = useState("");
  const [invitedMap, setInvitedMap] = useState<Record<string, string>>({});
  const [orderChoice, setOrderChoice] = useState<Record<string, string>>({});

  if (role !== "partner") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Кабинет МСП и заказы под NDA доступны только роли Партнер / Заказчик.
      </OperationalStrip>
    );
  }

  const talents = [...(consentGranted ? [ANTON_PROFILE] : []), ...OTHER_TALENTS];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTitle.trim()) return;
    createNdaOrder(orderTitle, orderUrl);
    setOrderTitle("");
    setOrderUrl("");
    setModalOpen(false);
    setTab("orders");
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title="Кабинет заказчика МСП · Заказы NDA и витрина стажеров"
        meta={
          <>
            <MonoMeta>Контур: Внешний партнер (Р-04)</MonoMeta>
            <MonoMeta>Телеметрия и ПДн школ недоступны</MonoMeta>
          </>
        }
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            Создать закрытый заказ (NDA)
          </Button>
        }
      />

      <LedgerBar
        items={[
          { label: "Активные заказы NDA", value: String(ndaOrders.length), sub: "в контуре Полигона" },
          {
            label: "Открыто профилей (152-ФЗ)",
            value: String(talents.length),
            sub: consentGranted ? "включая С-027" : "С-027 скрыт по 152-ФЗ",
          },
          { label: "Доступ к телеметрии ОУ", value: "Запрещен", sub: "строгая изоляция" },
        ]}
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: "orders",
            label: `Закрытые заказы NDA (${ndaOrders.length})`,
            content: (
              <Panel>
                <PanelHeader title="Реестр проверок собственных сервисов компании" />
                <DataTable
                  rows={ndaOrders}
                  rowKey={(o) => o.id}
                  columns={[
                    { key: "id", header: "Заказ", render: (o) => <MonoMeta>{o.id}</MonoMeta> },
                    { key: "title", header: "Наименование сервиса", render: (o) => <strong>{o.title}</strong> },
                    {
                      key: "proj",
                      header: "Сборка",
                      render: (o) => {
                        const proj = projects.find((p) => p.id === o.projectId);
                        return <MonoMeta>{proj ? `${proj.id} · ${proj.activeVer}` : o.projectId}</MonoMeta>;
                      },
                    },
                    { key: "st", header: "Состояние", render: (o) => <StateLine tone="ok">{o.status}</StateLine> },
                    {
                      key: "act",
                      header: "Отчет",
                      render: (o) => (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setActiveProjectId(o.projectId);
                            setSandboxTab("report");
                            setRoute("sandbox");
                          }}
                        >
                          Открыть досье в Полигоне
                        </Button>
                      ),
                    },
                  ]}
                />
              </Panel>
            ),
          },
          {
            value: "talents",
            label: `Витрина кандидатов (${talents.length})`,
            content: (
              <div style={{ display: "grid", gap: 12 }}>
                {!consentGranted && (
                  <OperationalStrip tag="152-ФЗ" tone="warn">
                    Стажер С-027 отозвал согласие на публикацию профиля и автоматически скрыт из витрины работодателей.
                  </OperationalStrip>
                )}

                <Panel>
                  <PanelHeader title="Подтвержденные практиканты с действующим согласием 152-ФЗ" />
                  <DataTable
                    rows={talents}
                    rowKey={(c) => c.id}
                    columns={[
                      {
                        key: "name",
                        header: "Кандидат",
                        render: (c) => (
                          <div style={{ display: "grid", gap: 2 }}>
                            <strong>{c.name}</strong>
                            <MonoMeta>
                              {c.id} · {c.group}
                            </MonoMeta>
                          </div>
                        ),
                      },
                      { key: "focus", header: "Профиль навыков", render: (c) => <MonoMeta>{c.focus}</MonoMeta> },
                      { key: "sum", header: "Подтвержденный опыт", render: (c) => c.summary },
                      {
                        key: "invite",
                        header: "Приглашение в заказ",
                        render: (c) => {
                          const targetOrder = orderChoice[c.id] || ndaOrders[0]?.id;
                          const sent = invitedMap[c.id];
                          return sent ? (
                            <StateLine tone="ok">Приглашен в {sent}</StateLine>
                          ) : (
                            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                              <select
                                aria-label={`Выбор заказа для ${c.name}`}
                                className="cs-select"
                                style={{ width: 110, minHeight: 28, padding: "2px 6px", fontSize: 12 }}
                                value={targetOrder}
                                onChange={(e) => setOrderChoice((prev) => ({ ...prev, [c.id]: e.target.value }))}
                              >
                                {ndaOrders.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.id}
                                  </option>
                                ))}
                              </select>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  if (!targetOrder) return;
                                  setInvitedMap((prev) => ({ ...prev, [c.id]: targetOrder }));
                                  notify(`Приглашение отправлено: ${c.name} -> заказ ${targetOrder}`);
                                }}
                              >
                                Пригласить
                              </Button>
                            </div>
                          );
                        },
                      },
                    ]}
                  />
                </Panel>
              </div>
            ),
          },
        ]}
      />

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Новый закрытый заказ под NDA"
        description="Стенд будет подключен в изолированном контуре Полигона без передачи данных в учебные организации"
      >
        <form style={{ display: "grid", gap: 12 }} onSubmit={handleCreate}>
          <label htmlFor="nda-order-title" className="cs-field-label">
            Название проверяемого сервиса
            <input
              id="nda-order-title"
              className="cs-input"
              required
              value={orderTitle}
              onChange={(e) => setOrderTitle(e.target.value)}
              placeholder="API личного кабинета аптечной сети"
            />
          </label>
          <label htmlFor="nda-order-url" className="cs-field-label">
            URL тестового стенда (опционально)
            <input
              id="nda-order-url"
              className="cs-input mono"
              value={orderUrl}
              onChange={(e) => setOrderUrl(e.target.value)}
              placeholder="https://api-staging.company.local"
            />
          </label>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" variant="primary" disabled={!orderTitle.trim()}>
              Создать и отправить в Полигон
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
