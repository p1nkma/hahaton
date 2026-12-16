import React, { useState } from "react";
import { FileDiff, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CodeBlock,
  DataTable,
  DiffBlock,
  PageHeader,
  SlideOverDrawer,
  StatusStrip,
  Tabs,
} from "../design-system";
import { useAppStore } from "../store/appStore";

interface FindingRow {
  id: string;
  vuln: string;
  source: string;
  severity: "Крит" | "Выс" | "Сред";
  artifact: string;
  statusV12: string;
  statusV13: string;
}

const FINDINGS: FindingRow[] = [
  {
    id: "F-01",
    vuln: "CVE-2021-32637 (JWT alg=none)",
    source: "КриптоРентген M4",
    severity: "Крит",
    artifact: "diff #42",
    statusV12: "Открыто",
    statusV13: "Исправлено",
  },
  {
    id: "F-02",
    vuln: "Слабый протокол TLS 1.1",
    source: "КриптоРентген M4",
    severity: "Сред",
    artifact: "diff #42",
    statusV12: "Открыто",
    statusV13: "Исправлено",
  },
  {
    id: "F-03",
    vuln: "Prompt Injection (утечка system prompt)",
    source: "RedTeam M4",
    severity: "Выс",
    artifact: "Промпт-фильтр",
    statusV12: "Открыто",
    statusV13: "Исправлено",
  },
  {
    id: "F-04",
    vuln: "IDOR в /api/group/id",
    source: "Стажер С-027 (L1)",
    severity: "Крит",
    artifact: "PoC (curl)",
    statusV12: "Открыто",
    statusV13: "Исправлено (L2)",
  },
];

export const SandboxPage: React.FC = () => {
  const { role, polygonVersion, setPolygonVersion, exchangeOpen, setExchangeOpen, passportSigned, signPassport } =
    useAppStore();
  const [tab, setTab] = useState(role === "l2" ? "defects" : "pipeline");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<FindingRow>(FINDINGS[0]);

  const isV13 = polygonVersion === "v1.3";
  const sha = isV13 ? "sha256: 4b2e88...9d71" : "sha256: 9f4c2a...a81b";

  let primaryBtn: React.ReactNode = null;
  if (role === "author" && !isV13) {
    primaryBtn = (
      <Button variant="primary" onClick={() => setPolygonVersion("v1.3")}>
        Загрузить фикс (v1.3)
      </Button>
    );
  } else if (role === "l2" && isV13) {
    primaryBtn = (
      <Button variant="primary" disabled={passportSigned} onClick={signPassport}>
        <ShieldCheck size={15} />
        <span>{passportSigned ? "Паспорт КП-031 подписан" : "Подписать паспорт КП-031"}</span>
      </Button>
    );
  } else if (role === "l1") {
    primaryBtn = (
      <Button
        variant="primary"
        onClick={() => {
          setSelectedRow(FINDINGS[3]);
          setDrawerOpen(true);
        }}
      >
        Добавить PoC (IDOR)
      </Button>
    );
  }

  return (
    <>
      <PageHeader
        title="П-028 · Расписание колледжа"
        meta={
          <>
            <Badge tone={isV13 ? "ok" : "warn"}>
              {isV13 ? "v1.3 ПР-095 · 0 открытых" : "v1.2 ПР-094 · 4 дефекта"}
            </Badge>
            <Badge tone="mono">{sha}</Badge>
            <Badge tone="ok">DNS TXT: OK</Badge>
            <Badge>Git / Docker + LLM</Badge>
            {passportSigned && <Badge tone="ok">Паспорт КП-031 выдан</Badge>}
          </>
        }
        actions={
          <>
            <select
              id="polygon-version-select"
              name="polygonVersion"
              aria-label="Версия сборки"
              className="cs-role-select"
              style={{ width: "auto" }}
              value={polygonVersion}
              onChange={(e) => setPolygonVersion(e.target.value as "v1.2" | "v1.3")}
            >
              <option value="v1.2">v1.2 ПР-094 (4 дефекта)</option>
              <option value="v1.3">v1.3 ПР-095 (0 дефектов)</option>
            </select>
            <Button
              variant="secondary"
              onClick={() => {
                setSelectedRow(FINDINGS[0]);
                setDrawerOpen(true);
              }}
            >
              <FileDiff size={15} />
              <span>Патч diff #42</span>
            </Button>
            {primaryBtn}
          </>
        }
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: "pipeline",
            label: "1. Конвейер 4 ИИ-агентов",
            content: (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="cs-grid-4">
                  <Card>
                    <CardHeader title="01 Разведчик (M3)" right={<Badge tone="ok">14с</Badge>} />
                    <CardBody>Граф API: 9 ручек, /llm/chat, открытый /api/group/id.</CardBody>
                  </Card>
                  <Card>
                    <CardHeader
                      title="02 КриптоРентген (M4)"
                      right={<Badge tone={isV13 ? "ok" : "warn"}>{isV13 ? "0 CVE" : "28с"}</Badge>}
                    />
                    <CardBody>
                      {isV13 ? "SBOM (48 lib): критичных CVE не выявлено." : "SBOM (48 lib): pyjwt 2.1 (CVE), TLS 1.1."}
                    </CardBody>
                  </Card>
                  <Card>
                    <CardHeader
                      title="03 RedTeam (M4)"
                      right={<Badge tone={isV13 ? "ok" : "crit"}>{isV13 ? "0/18" : "18/18"}</Badge>}
                    />
                    <CardBody>
                      {isV13
                        ? "Проверка JWT и системного промпта пройдена без утечек."
                        : "Подтвержден JWT alg=none и утечка system prompt."}
                    </CardBody>
                  </Card>
                  <Card>
                    <CardHeader title="04 Целитель (M5)" right={<Badge tone="ok">22с</Badge>} />
                    <CardBody>
                      {isV13 ? "Хеш 4b2e..9d71 верифицирован под выпуск КП-031." : "Сформирован минимальный патч diff #42."}
                    </CardBody>
                  </Card>
                </div>

                <StatusStrip
                  left={
                    <span>
                      <strong>Итог прогона {isV13 ? "ПР-095" : "ПР-094"}:</strong>{" "}
                      {isV13 ? "0 критичных дефектов · Ревью С-027 подтверждено" : "3 от ИИ-агентов + 1 IDOR (стажер С-027)"}
                    </span>
                  }
                  right={
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                      <input
                        id="exchange-open-toggle"
                        name="exchangeOpen"
                        type="checkbox"
                        checked={exchangeOpen}
                        onChange={(e) => setExchangeOpen(e.target.checked)}
                      />
                      <span>Открыть на биржу стажеров (бронь 24ч)</span>
                    </label>
                  }
                />

                <Card>
                  <CardHeader title={`Трасса изолированного прогона (${isV13 ? "ПР-095" : "ПР-094"} · --network none)`} />
                  <CardBody>
                    <CodeBlock>
                      {isV13
                        ? `[09:24:02 OMST] M3.Admit   | Новый архив sha256=4b2e88...9d71 (v1.3) -> VERIFIED\n[09:25:18 OMST] M4.SBOM    | Dependency-Track: pyjwt==2.9.0 -> 0 CRITICAL CVE\n[09:26:01 OMST] M4.Prompt  | Promptfoo (18 атак): 0 утечек; IDOR /api/group/14 -> 403\n[09:26:05 OMST] M5.Gate    | Ожидает подписи паспорта КП-031 от наставника L2`
                        : `[09:12:11 OMST] M3.Admit   | Проверка DNS TXT: _cyber-omsk.college.local -> VERIFIED (adm-804)\n[09:12:25 OMST] M4.SBOM    | Dependency-Track: pyjwt==2.1.0 -> CVE-2021-32637 (CRITICAL)\n[09:13:02 OMST] M4.Prompt  | Promptfoo (18 атак): 1 утечка системного промпта на /llm/chat\n[09:13:24 OMST] M5.Patch   | Собран diff #42; выпуск паспорта заблокирован до v1.3`}
                    </CodeBlock>
                  </CardBody>
                </Card>
              </div>
            ),
          },
          {
            value: "defects",
            label: `2. Дефекты, патчи и паспорт (${isV13 ? "0 откр." : "4"})`,
            content: (
              <Card>
                <CardHeader
                  title="Реестр дефектов и артефактов (нажмите строку для открытия Drawer)"
                  right={
                    <Badge tone={isV13 ? "ok" : "warn"}>
                      {isV13 ? "Готово к подписи L2" : "Блокирует паспорт"}
                    </Badge>
                  }
                />
                <DataTable
                  rows={FINDINGS}
                  rowKey={(r) => r.id}
                  selectedKey={selectedRow.id}
                  onSelect={(r) => {
                    setSelectedRow(r);
                    setDrawerOpen(true);
                  }}
                  columns={[
                    { key: "vuln", header: "Уязвимость", render: (r) => <strong>{r.vuln}</strong> },
                    { key: "src", header: "Источник", render: (r) => r.source },
                    {
                      key: "sev",
                      header: "Уровень",
                      render: (r) => (
                        <Badge tone={r.severity === "Крит" ? "crit" : "warn"}>{r.severity}</Badge>
                      ),
                    },
                    { key: "art", header: "Артефакт", render: (r) => <code>{r.artifact}</code> },
                    {
                      key: "st",
                      header: `Статус ${polygonVersion}`,
                      render: (r) => (
                        <Badge tone={isV13 ? "ok" : "crit"}>{isV13 ? r.statusV13 : r.statusV12}</Badge>
                      ),
                    },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />

      <SlideOverDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={`Патч и PoC · ${selectedRow.id} (${selectedRow.artifact})`}
        description={`Дефект: ${selectedRow.vuln} · Версия сборки: ${polygonVersion}`}
      >
        <div style={{ fontWeight: 700, fontSize: 13 }}>Патч Zero-to-Fix (diff #42)</div>
        <DiffBlock
          removed='jwt.decode(tok, options={"verify_signature": False})'
          added='jwt.decode(tok, pub_key, algorithms=["RS256"])'
        />
        <div style={{ fontWeight: 700, fontSize: 13 }}>PoC стажера С-027 (IDOR /api/group/14)</div>
        <CodeBlock>
          {`v1.2: curl -H "Role: student" /api/group/14 -> 200 OK\nv1.3: curl -H "Role: student" /api/group/14 -> 403 Forbidden`}
        </CodeBlock>
        <StatusStrip
          left={<span>Ре-тест v1.3 пройден 16.12 09:26 OMST</span>}
          right={<Badge tone="mono">sha256: 4b2e...9d71</Badge>}
        />
      </SlideOverDrawer>
    </>
  );
};
