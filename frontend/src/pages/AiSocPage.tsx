import React, { useState } from "react";
import { Lock, Send } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CodeBlock,
  PageHeader,
  SlideOverDrawer,
} from "../design-system";
import { useAppStore } from "../store/appStore";

export const AiSocPage: React.FC = () => {
  const {
    role,
    selectedIncidentId,
    setSelectedIncidentId,
    autoCloseBlocked,
    incidentClosed,
    closeIncident,
    nckciReceipt,
    setNckciReceipt,
    orgReplyText,
    setOrgReplyText,
  } = useAppStore();

  const [nckciDrawerOpen, setNckciDrawerOpen] = useState(false);
  const [draftReceipt, setDraftReceipt] = useState(nckciReceipt);
  const [verdictDraft, setVerdictDraft] = useState("");
  const [replySubmitted, setReplySubmitted] = useState(false);

  const visibleIncidents =
    role === "org_admin"
      ? [{ id: "И-1042" as const, org: "ОУ-015", tag: "AI 92%", sub: "502 /auth · MTTR 3ч 30м" }]
      : [
          { id: "И-1042" as const, org: "ОУ-015", tag: "AI 92%", sub: "502 /auth · MTTR 3ч 30м" },
          { id: "И-1049" as const, org: "У-004", tag: "Контроль", sub: "SSH brute · blind_no_ai" },
        ];

  const activeId = role === "org_admin" ? "И-1042" : selectedIncidentId;
  const isBlindNoAi = activeId === "И-1049";

  return (
    <>
      {autoCloseBlocked && role !== "org_admin" && (
        <AlertBanner>
          Стоп-кран ИИ активен: 1 критический пропуск в выборке event_review (Э7) - автозакрытие фона заблокировано.
        </AlertBanner>
      )}

      <div className="cs-soc-split">
        <aside style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 12, color: "var(--ink-secondary)" }}>ОЧЕРЕДЬ СМЕНЫ N2</div>
          {visibleIncidents.map((inc) => (
            <button
              key={inc.id}
              type="button"
              onClick={() => setSelectedIncidentId(inc.id)}
              style={{
                textAlign: "left",
                padding: 10,
                borderRadius: "var(--radius-md)",
                border: activeId === inc.id ? "2px solid var(--border-strong)" : "1px solid var(--border-subtle)",
                background: activeId === inc.id ? "var(--bg-active-nav)" : "var(--bg-surface)",
                color: "var(--ink-primary)",
                cursor: "pointer",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <strong>
                  {inc.id} · {inc.org}
                </strong>
                <Badge tone={inc.id === "И-1049" ? "warn" : "ok"}>{inc.tag}</Badge>
              </div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 4 }}>{inc.sub}</div>
            </button>
          ))}
        </aside>

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <PageHeader
            title={isBlindNoAi ? "И-1049 · Попытка подбора SSH (У-004)" : "И-1042 · Сбой входа (ОУ-015)"}
            meta={
              <>
                <Badge>PII: masked</Badge>
                {!isBlindNoAi && <Badge tone="mono">msg-89f2a · verified</Badge>}
                {!isBlindNoAi && <Badge tone="ok">L2: 12 / 15 мин</Badge>}
                {isBlindNoAi && (
                  <Badge tone="warn">
                    <Lock size={12} /> Режим: Контроль без ИИ (серверный флаг)
                  </Badge>
                )}
                {incidentClosed && activeId === "И-1042" && <Badge tone="ok">Закрыто L2</Badge>}
              </>
            }
            actions={
              role === "l2" ? (
                <>
                  <Button variant="secondary" onClick={() => setNckciDrawerOpen(true)}>
                    <Send size={14} />
                    <span>НКЦКИ (187-ФЗ)</span>
                  </Button>
                  <Button variant="primary" disabled={incidentClosed} onClick={closeIncident}>
                    {incidentClosed ? "Инцидент закрыт" : "Подтвердить и закрыть"}
                  </Button>
                </>
              ) : role === "l1" ? (
                <Button variant="primary" onClick={() => setVerdictDraft((v) => v || "Подтвержден перебор SSH / требуется 2FA")}>
                  Передать вердикт наставнику L2
                </Button>
              ) : (
                <Button variant="primary" onClick={() => setReplySubmitted(true)}>
                  {replySubmitted ? "Отчет по плану N2 отправлен" : "Отправить отчет по плану N2"}
                </Button>
              )
            }
          />

          {!isBlindNoAi ? (
            <>
              <Card>
                <CardHeader
                  title="Гипотеза ИИ-агента (ai_mode = assisted)"
                  right={<Badge tone="ok">Уверенность 92%</Badge>}
                />
                <CardBody>
                  4 ошибки <code>502 Bad Gateway</code> на узле прокси <code>ОУ-015 /auth</code> - истек TLS-сертификат.
                  Стажер С-027 подтвердил гипотезу и передал карточку L2.
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Таймлайн плана N2 и ответа ОУ-015" />
                <CardBody style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>09:20 · План N2 подписан наставником L2 (обновить TLS + проверка 443)</div>
                  <div>09:24 · Ответ ОУ-015 (<code>msg-89f2a</code>): {orgReplyText}</div>
                  <div>
                    <strong>09:28 · Авто-сверка L2: порт 443 TLS 1.3 OK</strong>
                  </div>
                  {role === "org_admin" && (
                    <input
                      id="org-reply-input"
                      name="orgReplyText"
                      aria-label="Отчет о выполнении плана ОУ"
                      className="cs-input"
                      value={orgReplyText}
                      onChange={(e) => setOrgReplyText(e.target.value)}
                    />
                  )}
                </CardBody>
              </Card>
            </>
          ) : (
            <>
              <Card>
                <CardHeader title="Обезличенный журнал KUMA (подсказки ИИ отключены сервером)" />
                <CardBody>
                  <CodeBlock>
                    {`16.12 03:14:22 OMST node-u004 sshd[4102]: Failed password for user_mask_12 from 10.14.8.xx\n16.12 03:14:25 OMST node-u004 sshd[4102]: Accepted publickey for svc_mask_03 from 10.14.8.xx\n16.12 03:15:01 OMST node-u004 auditd: READ /etc/ssh/sshd_config status=0 (2FA выкл.)`}
                  </CodeBlock>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Самостоятельный вердикт стажера L1 (входит в зачет 0-6)" />
                <CardBody>
                  <textarea
                    id="blind-verdict-draft"
                    name="verdictDraft"
                    rows={3}
                    aria-label="Самостоятельный вердикт без ИИ"
                    className="cs-input"
                    placeholder="Опишите причину события и шаги плана для ОУ без подсказок ИИ..."
                    value={verdictDraft}
                    onChange={(e) => setVerdictDraft(e.target.value)}
                  />
                </CardBody>
              </Card>
            </>
          )}
        </section>
      </div>

      <SlideOverDrawer
        open={nckciDrawerOpen}
        onOpenChange={setNckciDrawerOpen}
        title="Уведомление НКЦКИ / ГосСОПКА (187-ФЗ)"
        description="Отправляется наставником L2 независимо от закрытия восстановления ОУ."
      >
        <div>
          <strong>Объект КИИ:</strong> БОНУ ОУ-015
        </div>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Квитанция приема (receipt_ref)
          <input
            id="nckci-receipt-input"
            name="draftReceipt"
            className="cs-input"
            style={{ marginTop: 4 }}
            value={draftReceipt}
            onChange={(e) => setDraftReceipt(e.target.value)}
          />
        </label>
        <Button
          variant="primary"
          onClick={() => {
            setNckciReceipt(draftReceipt);
            setNckciDrawerOpen(false);
          }}
        >
          Зафиксировать квитанцию
        </Button>
      </SlideOverDrawer>
    </>
  );
};
