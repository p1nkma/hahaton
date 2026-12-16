import React, { useState } from "react";
import {
  Button,
  CodeBlock,
  Icons,
  MonoMeta,
  OperationalStrip,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  StateLine,
} from "../design-system";
import { useAppStore } from "../store/appStore";

interface JuniorTask {
  id: string;
  title: string;
  level: string;
  description: string;
  hints: string[];
  unlocked: boolean;
}

const TASKS: JuniorTask[] = [
  {
    id: "N1",
    title: "Срок жизни JWT-токена",
    level: "Базовый",
    description: "Изучите поле exp в учебном токене авторизации и объясните риск бессрочной сессии.",
    hints: ["Декодируйте payload JWT (Base64Url)."],
    unlocked: true,
  },
  {
    id: "N2",
    title: "Матрица ролей API",
    level: "Базовый",
    description: "Проверка доступа к закрытому учебному разделу с гостевым токеном.",
    hints: ["Сравните HTTP 401 и 403 при смене роли."],
    unlocked: true,
  },
  {
    id: "N3",
    title: "Заголовки безопасности",
    level: "Средний",
    description: "Оценка присутствия X-Content-Type-Options и CSP на тестовом узле.",
    hints: ["Проверьте заголовки ответа стенда."],
    unlocked: true,
  },
  {
    id: "N4",
    title: "SQLi в учебной форме входа",
    level: "Практика",
    description:
      "Проверьте, как уязвимая конкатенация строки ломает SQL-запрос к изолированной базе SQLite при подстановке спецсимвола.",
    hints: [
      "Попробуйте символ одинарной кавычки ', чтобы увидеть разрыв строкового литерала в SQL-трассе.",
      "Классический логический обход использует оператор OR 1=1 с закрытием кавычки.",
    ],
    unlocked: true,
  },
  {
    id: "N5",
    title: "Фишинг и настройка 2FA",
    level: "Контроль",
    description: "Распознавание поддельного домена омской школы и включение TOTP.",
    hints: ["Откроется после прохождения стенда N4."],
    unlocked: false,
  },
];

export const JuniorLabPage: React.FC = () => {
  const { role, juniorProbeResult, juniorQuerySql, runJuniorProbe } = useAppStore();
  const [selectedId, setSelectedId] = useState("N4");
  const [usernameInput, setUsernameInput] = useState("guest");
  const [hintStep, setHintStep] = useState(0);

  if (role !== "junior") {
    return (
      <OperationalStrip tag="RBAC 403" tone="crit">
        Тренажер OmCTF Junior изолирован для учетной записи школьника.
      </OperationalStrip>
    );
  }

  const selected = TASKS.find((t) => t.id === selectedId) ?? TASKS[3];
  const hasFlag = juniorProbeResult.includes("FLAG{");

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <PageHeader
        title="Тренажер OmCTF Junior · Изолированный учебный полигон"
        meta={
          <>
            <MonoMeta>контур: Ю-012 (SQLite in-memory)</MonoMeta>
            <StateLine tone="ok">Сетевой доступ к ОУ и SOC отсутствует</StateLine>
          </>
        }
      />

      <div className="cs-split-master">
        {/* Left Track List */}
        <Panel>
          <PanelHeader title="Учебные задания" />
          <div>
            {TASKS.map((t) => {
              const active = t.id === selected.id;
              const isUnlocked = t.unlocked || (t.id === "N5" && hasFlag);
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`cs-queue-item ${active ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedId(t.id);
                    setHintStep(0);
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <MonoMeta>{t.id}</MonoMeta>
                    <span style={{ fontSize: 11, color: "var(--ink-secondary)" }}>{t.level}</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{t.title}</div>
                  <StateLine tone={t.id === "N4" && hasFlag ? "ok" : isUnlocked ? "neutral" : "warn"}>
                    {t.id === "N4" && hasFlag ? "Флаг получен" : isUnlocked ? "Доступно" : "Заблокировано"}
                  </StateLine>
                </button>
              );
            })}
          </div>
        </Panel>

        {/* Right Focused TryHackMe-style Lab */}
        <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
          <Panel>
            <PanelHeader
              title={`${selected.id} · ${selected.title}`}
              right={<MonoMeta>Задание стенда</MonoMeta>}
            />
            <PanelBody style={{ display: "grid", gap: 14 }}>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>{selected.description}</p>

              {/* Socratic AI-free/safe Hint Stepper (never leaks flag) */}
              <div
                style={{
                  padding: "10px 12px",
                  background: "var(--bg-panel-alt)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-4)",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 12.5 }}>Подсказка наставника (без выдачи ответа)</strong>
                  {hintStep < selected.hints.length && (
                    <Button size="sm" variant="ghost" onClick={() => setHintStep((s) => s + 1)}>
                      Открыть шаг {hintStep + 1} / {selected.hints.length}
                    </Button>
                  )}
                </div>
                {hintStep > 0 ? (
                  <ul style={{ margin: 0, paddingInlineStart: 18, display: "grid", gap: 4, fontSize: 12.5 }}>
                    {selected.hints.slice(0, hintStep).map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                    Сначала проверьте обычное имя вроде <code className="mono">guest</code>, а затем откройте подсказку при необходимости.
                  </div>
                )}
              </div>

              {selected.id === "N4" ? (
                <form
                  style={{ display: "grid", gap: 10, paddingTop: 6, borderTop: "1px solid var(--border-subtle)" }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    runJuniorProbe(usernameInput);
                  }}
                >
                  <label htmlFor="junior-sqli-input" className="cs-field-label">
                    Поле login учебной формы (/api/junior/login)
                    <input
                      id="junior-sqli-input"
                      name="juniorSqliInput"
                      className="cs-input mono"
                      autoComplete="off"
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="guest или ' OR 1=1 --"
                    />
                  </label>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Button type="submit" variant="primary">
                      <Icons.Play size={14} aria-hidden />
                      Выполнить запрос к SQLite-стенду
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setUsernameInput("admin' OR 1=1 --");
                        runJuniorProbe("admin' OR 1=1 --");
                      }}
                    >
                      Подставить пример SQLi
                    </Button>
                  </div>
                </form>
              ) : (
                <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  {selected.unlocked
                    ? "Теоретический разбор этого модуля засчитан в рамках вводной недели."
                    : "Завершите N4 (SQLi-стенд) для разблокировки контрольного задания N5."}
                </div>
              )}
            </PanelBody>
          </Panel>

          {selected.id === "N4" && (
            <Panel>
              <PanelHeader
                title="Трасса изолированного SQL-запроса"
                right={
                  <StateLine tone={hasFlag ? "ok" : "neutral"}>
                    {hasFlag ? "Уязвимость воспроизведена" : "Ожидание пробы"}
                  </StateLine>
                }
              />
              <PanelBody style={{ display: "grid", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 4 }}>
                    Сформированный SQL в изолированной базе SQLite:
                  </div>
                  <CodeBlock>{juniorQuerySql}</CodeBlock>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--ink-secondary)", marginBottom: 4 }}>
                    Ответ среды исполнения (Ю-012):
                  </div>
                  <div role="log" className="cs-code">
                    {juniorProbeResult}
                  </div>
                </div>
              </PanelBody>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
};
