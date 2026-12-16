import React, { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, PageHeader } from "../design-system";
import { useAppStore } from "../store/appStore";

const CASES = [
  { id: "N1", title: "Токены API", description: "Проверка срока действия учебного токена." },
  { id: "N2", title: "Права доступа", description: "Проверка доступа с учебной ролью." },
  { id: "N3", title: "Заголовки запроса", description: "Проверка заголовков учебного API." },
  { id: "N4", title: "SQLi и API", description: "Проверь ответ учебной формы входа с синтетическим именем пользователя." },
  { id: "N5", title: "Фишинг и 2FA", description: "Распознавание фишинга и настройка второго фактора." },
];

export const JuniorLabPage: React.FC = () => {
  const { role, juniorProbeResult, runJuniorProbe } = useAppStore();
  const [selected, setSelected] = useState(CASES[3]);
  const [username, setUsername] = useState("guest");
  const [lastRun, setLastRun] = useState<string | null>(null);
  const sampleName = username.trim();
  const validName = /^[\p{L}\p{N}_-]{1,40}$/u.test(sampleName);

  if (role !== "junior") return null;

  const submitProbe = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selected.id !== "N4" || !validName) return;
    runJuniorProbe(sampleName);
    setLastRun(new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Asia/Omsk",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date()));
  };

  return (
    <>
      <PageHeader title="Тренажер OmCTF Junior" meta={<Badge>Изолированный учебный стенд</Badge>} />
      <div className="cs-split-master">
        <nav aria-label="Кейсы Junior" style={{ display: "grid", gap: 8 }}>
          {CASES.map((item) => (
            <Button
              key={item.id}
              aria-pressed={selected.id === item.id}
              onClick={() => setSelected(item)}
              style={{
                justifyContent: "flex-start",
                background: selected.id === item.id ? "var(--bg-active-nav)" : undefined,
              }}
            >
              <strong>{item.id}</strong> {item.title}
            </Button>
          ))}
        </nav>
        <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
          <Card>
            <CardHeader title={`Кейс ${selected.id}: ${selected.title}`} />
            <CardBody>
              <p style={{ marginTop: 0 }}>{selected.description}</p>
              {selected.id === "N4" ? (
                <form onSubmit={submitProbe} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
                  <label htmlFor="junior-lab-username">Учебное имя пользователя</label>
                  <input
                    id="junior-lab-username"
                    name="juniorLabUsername"
                    className="cs-input"
                    autoComplete="off"
                    aria-describedby="junior-lab-username-format"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    maxLength={40}
                    required
                  />
                  <span id="junior-lab-username-format">До 40 символов: буквы, цифры, дефис и подчеркивание.</span>
                  <Button type="submit" variant="primary" disabled={!validName}>Выполнить запрос к стенду</Button>
                </form>
              ) : (
                <div>{selected.id === "N5" ? "Откроется после сдачи N4." : "Кейс пройден."}</div>
              )}
            </CardBody>
          </Card>
          {selected.id === "N4" && (
            <Card>
              <CardHeader title="Журнал изоляции запроса" right={<Badge>Локальная симуляция</Badge>} />
              <CardBody>
                <div>Контур Ю-004. Запрос обрабатывается локально, без сетевого доступа к ОУ.</div>
                <div role="log" aria-label="Результат учебного запроса">
                  {lastRun ? (
                    <p><strong>{lastRun} OMST</strong> - {juniorProbeResult.split(" Подсказка:")[0]}</p>
                  ) : <p>Ожидание запроса к стенду.</p>}
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
};
