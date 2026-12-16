import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CodeBlock, PageHeader, SlideOverDrawer } from "../design-system";

export const JuniorLabPage: React.FC = () => {
  const [tutorOpen, setTutorOpen] = useState(false);
  const [payload, setPayload] = useState("ИБ-1' OR 1=1--");
  const [output, setOutput] = useState("SQLite error near SELECT * FROM labs WHERE grp='ИБ-1' OR 1=1--'");

  const runProbe = () => {
    if (payload.includes("?") || payload.includes("%s")) {
      setOutput("FLAG{SAFE_PARAM_SQLI_FIXED} · Запрос параметризован, утечка устранена.");
    } else {
      setOutput(`SQLite error near SELECT * FROM labs WHERE grp='${payload}'`);
    }
  };

  return (
    <>
      <PageHeader
        title="Учебный трек OmCTF Junior · Решено 3 из 5 кейсов"
        meta={
          <>
            <Badge tone="ok">Синтетический стенд · Без реальных ОУ</Badge>
            <Badge>Балл трека: 68 / 100</Badge>
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setTutorOpen(true)}>
              <Sparkles size={15} />
              <span>ИИ-тьютор</span>
            </Button>
            <Button variant="primary" onClick={runProbe}>
              Запустить запрос на стенде
            </Button>
          </>
        }
      />

      <div className="cs-grid-3">
        <Card>
          <CardHeader title="Кейс N1-3 · База API" right={<Badge tone="ok">Решено</Badge>} />
          <CardBody>Токены, права доступа и заголовки.</CardBody>
        </Card>
        <Card style={{ border: "2px solid var(--border-strong)" }}>
          <CardHeader title="Кейс N4 · ИИ-бот и SQLi" right={<Badge tone="warn">Активен</Badge>} />
          <CardBody>Поиск и закрытие инъекции в учебном боте.</CardBody>
        </Card>
        <Card>
          <CardHeader title="Кейс N5 · Фишинг и 2FA" />
          <CardBody>Откроется после сдачи кейса N4.</CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Интерактивный эндпоинт /junior-api/v1/ask" right={<Badge tone="mono">контейнер #jr-44</Badge>} />
        <CardBody style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <CodeBlock>{output}</CodeBlock>
          <input
            id="junior-sqli-payload"
            name="payload"
            aria-label="Тестовый ввод для стенда Junior"
            className="cs-input"
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder="Введите строку проверки или параметризованный шаблон..."
          />
        </CardBody>
      </Card>

      <SlideOverDrawer
        open={tutorOpen}
        onOpenChange={setTutorOpen}
        title="ИИ-тьютор OmCTF Junior"
        description="Сократические подсказки без выдачи готового флага."
      >
        <Card>
          <CardHeader title="Подсказка 1" />
          <CardBody>
            Посмотри, почему кавычка сломала запрос: строка пользователя попала напрямую в текст SQL вместо параметра.
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Вопрос к проверке" />
          <CardBody>
            Какой плейсхолдер (<code>?</code> или <code>%s</code>) отделяет шаблон запроса от данных в драйвере БД?
          </CardBody>
        </Card>
      </SlideOverDrawer>
    </>
  );
};
