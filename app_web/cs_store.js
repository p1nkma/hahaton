/* Клиентское состояние рабочей среды «КиберЩит-55» (W1-W5),
   синхронизируемое с серверным SQLite API (/api/cyber/*).
*/
(function () {
  var cs = {
    activeProjectId: "proj-portal",
    activeChatId: "chat-soc-1042",
    activeReportId: "rep-portal-auth",
    w2Tab: "available",
    w3Section: "doc",

    projectsOpen: true,
    expandedProjects: { "proj-portal": true, "proj-ou15": true, "proj-bot": false },

    attachOpen: false,
    modeMenuOpen: false,
    techWidthPct: 54,
    techPanelPx: 620,
    techFullscreen: false,
    resizing: false,
    copiedDiff: false,
    errorActive: false,
    diffViewMode: "unified",
    diffManualOverride: false,
    logsSortAsc: false,
    standPreset: "idor",
    standLastResp: null,
    modal: null, // null | new_project | new_build

    projects: [],
    tasks: [],
    shiftHandover: { shiftName: "Смена N1 -> Смена N2", canaryMissCount: 1, receipt_id: null, notes: "" },
    reports: [],

    chats: {
      "chat-new-free": {
        id: "chat-new-free", projectId: null, pinnedVersion: "Без проекта", aiMode: "assisted",
        hasReport: false, title: "Новый чат", analysisMode: "fast", attachments: [], draft: "",
        techMode: "collapsed", selectedFindingId: null, logsTab: "raw", logsQuery: "", expandedLogId: null, opStage: null,
        messages: []
      },
      "chat-new-proj": {
        id: "chat-new-proj", projectId: "proj-bot", pinnedVersion: "v1.0", aiMode: "assisted",
        hasReport: false, title: "Проверка системного промпта", analysisMode: "deep", attachments: [], draft: "",
        techMode: "collapsed", selectedFindingId: null, logsTab: "raw", logsQuery: "", expandedLogId: null, opStage: null,
        messages: []
      },
      "chat-portal-auth": {
        id: "chat-portal-auth", projectId: "proj-portal", pinnedVersion: "v1.2", aiMode: "assisted",
        hasReport: true, reportId: "rep-portal-auth", ttlHours: 21, title: "Аудит авторизации (v1.2)",
        analysisMode: "deep", attachments: [{ name: "routes/schedule.ts", meta: "2.4 КБ · TS" }, { name: "middleware/auth.ts", meta: "1.8 КБ · TS" }],
        draft: "", techMode: "finding", selectedFindingId: "f-idor", logsTab: "raw", logsQuery: "", expandedLogId: "log-2", opStage: null,
        messages: [
          { id: "m1", kind: "user", author: "Вы", time: "09:14 OMST", text: "Проверь разграничение прав доступа и целостность токенов на стенде Портала колледжа v1.2." },
          {
            id: "m2", kind: "verification_report", runId: "#ПР-094", author: "КиберЩит (локальный ассистент)", time: "09:15 OMST",
            summaryText: "Проверка сборки v1.2 (#ПР-094) завершена: обследованы 4 маршрута API, проверка JWT и заголовки ответа. Подтверждены 2 уязвимости: 1 критическая и 1 высокой критичности.",
            runSteps: [
              "09:14:12 - Допуск стенда v1.2 подтвержден",
              "09:14:28 - Проверка JWT middleware/auth.ts -> подтверждена подделка alg=none",
              "09:14:49 - Проверка маршрутов расписания -> подтвержден IDOR на GET /api/group/:groupId",
              "09:15:02 - Подготовлены исправления и доказательства PoC"
            ],
            findings: [
              {
                id: "f-jwt", severityClass: "crit", severity: "Критическая уязвимость", detailKind: "brief",
                title: "Принятие JWT с алгоритмом none (повышение прав до admin)", location: "middleware/auth.ts:28",
                status: "PoC подтвержден в v1.2", summary: "Функция использует jwt.decode вместо jwt.verify, позволяя выдать себе права администратора.",
                poc: "POST /api/admin/users с заголовком alg=none -> HTTP 200 OK.",
                diffLines: [
                  { lnOld: 26, lnNew: 26, type: "ctx", text: "export function parseAuthHeader(token: string) {" },
                  { lnOld: 27, lnNew: null, type: "del", text: "  const payload = jwt.decode(token);" },
                  { lnOld: null, lnNew: 27, type: "add", text: "  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });" },
                  { lnOld: 28, lnNew: 28, type: "ctx", text: "  return payload;" },
                  { lnOld: 29, lnNew: 29, type: "ctx", text: "}" }
                ]
              },
              {
                id: "f-idor", severityClass: "high", severity: "Высокая критичность", detailKind: "diff",
                title: "Чтение чужого расписания учебных групп (IDOR)", location: "routes/schedule.ts:61",
                status: "PoC подтвержден в v1.2", summary: "Маршрут GET /api/group/:groupId отдает расписание любой группы без сверки с группой текущего пользователя.",
                poc: "GET /api/group/14 (токен студента группы 11) -> HTTP 200 OK, возвращены 24 чужие записи.",
                diffLines: [
                  { lnOld: 59, lnNew: 59, type: "ctx", text: "import { db } from '../db';" },
                  { lnOld: 60, lnNew: 60, type: "ctx", text: "" },
                  { lnOld: 61, lnNew: null, type: "del", text: "router.get('/group/:groupId', (req, res) => {" },
                  { lnOld: 62, lnNew: null, type: "del", text: "  return res.json(db.getSchedule(req.params.groupId));" },
                  { lnOld: 63, lnNew: null, type: "del", text: "});" },
                  { lnOld: null, lnNew: 61, type: "add", text: "router.get('/group/:groupId', requireAuth, (req, res) => {" },
                  { lnOld: null, lnNew: 62, type: "add", text: "  if (req.user.role !== 'admin' && req.user.groupId !== req.params.groupId) {" },
                  { lnOld: null, lnNew: 63, type: "add", text: "    return res.status(403).json({ error: 'forbidden_group' });" },
                  { lnOld: null, lnNew: 64, type: "add", text: "  }" },
                  { lnOld: null, lnNew: 65, type: "add", text: "  return res.json(db.getSchedule(req.params.groupId));" },
                  { lnOld: null, lnNew: 66, type: "add", text: "});" }
                ]
              }
            ]
          }
        ]
      },
      "chat-soc-1042": {
        id: "chat-soc-1042", projectId: "proj-ou15", pinnedVersion: "Шлюз ОУ-015", aiMode: "assisted",
        incidentId: "И-1042", hasReport: true, reportId: "rep-soc-1042", ttlHours: 19,
        title: "И-1042 · Сбой входа /auth", analysisMode: "deep",
        attachments: [{ name: "alerts/ou15-auth-502.jsonl", meta: "Обезличено · PII: masked" }],
        draft: "", techMode: "soc_plan", selectedFindingId: null, logsTab: "raw", logsQuery: "", expandedLogId: "log-3", opStage: null,
        socState: {
          canaryConfirmedS40: false, instructionSentToOu: true, ouConfirmedId: null,
          instructionDraft: "1. Подключитесь к прокси-серверу входа (/etc/nginx/ssl/ou15) и проверьте срок действия сертификата.\n2. Перевыпустите TLS-сертификат командой sudo /usr/local/bin/update-cert.sh && sudo systemctl reload nginx.\n3. Проверьте открытие страницы /auth по https и нажмите «Подтвердить выполнение»."
        },
        messages: [
          { id: "soc-1", kind: "user", author: "Вы", time: "09:16 OMST", text: "Поступил сигнал по И-1042 на шлюзе ОУ-015: массовые ошибки 502 на маршруте /auth. Разбери обезличенные логи и подготовь инструкцию для администратора школы." },
          {
            id: "soc-2", kind: "soc_analysis", runId: "#И-1042", author: "КиберЩит (локальный ассистент)", time: "09:17 OMST",
            summaryText: "На узле proxy-ou15 зафиксированы 4 ошибки 502 Bad Gateway на /auth: истек срок действия TLS-сертификата на порту 443 (PII: masked). Контрольный маяк S40 (canary-ou15-02) был отнесен фильтром к шуму - проверьте запись в журнале событий.",
            runSteps: ["09:16:10 - Принята пачка обезличенных событий proxy-ou15", "09:16:28 - Подтвержден TLS_CERT_EXPIRED", "09:16:40 - Стоп-контроль S40: пропуск canary-ou15-02", "09:17:00 - Сформирована инструкция для ОУ-015"]
          }
        ]
      },
      "chat-soc-1049": {
        id: "chat-soc-1049", projectId: "proj-ou15", pinnedVersion: "У-004 · Зачет", aiMode: "blind_no_ai",
        incidentId: "И-1049", hasReport: true, reportId: "rep-exam-1049", ttlHours: 6,
        title: "И-1049 · Контроль без ИИ", analysisMode: "raw_only",
        attachments: [{ name: "ssh/u004-auth.log", meta: "Обезличено · Без ИИ" }],
        draft: "", techMode: "logs", selectedFindingId: null, logsTab: "raw", logsQuery: "", expandedLogId: "log-exam-1", opStage: null,
        messages: [
          { id: "ex-1", kind: "prose", author: "Система (Режим контроля без ИИ)", time: "09:30 OMST", text: "Персональное контрольное задание И-1049 (У-004): подсказки и генерация ИИ отключены. Изучите исходные обезличенные события справа и отправьте решение на проверку наставнику L2." }
        ]
      }
    },

    logsByProject: {
      "proj-portal": [
        { id: "log-1", time: "09:12:11", source: "api-gw-portal-v12", raw: "GET /api/group/14 user_group=11 status=200", payload: "context=Портал колледжа v1.2\npath=/api/group/14 status=200 [PII: masked]", agentNote: "Чтение чужого расписания (F-01)", aiMissAnnotation: null },
        { id: "log-2", time: "09:13:05", source: "auth-svc-portal-v12", raw: "POST /api/admin/users jwt_alg=none status=200", payload: "context=Портал колледжа v1.2\npath=/api/admin/users alg=none status=200", agentNote: "Подделка JWT (F-02)", aiMissAnnotation: null }
      ],
      "proj-ou15": [
        { id: "log-3", time: "09:14:22", source: "proxy-ou15", raw: "canary_probe: POST /auth err=SSL_cert_expired status=502 [PII: masked]", payload: "node=proxy-ou15 probe=canary-ou15-02 err=TLS_CERT_EXPIRED status=502", agentNote: "Отнесено к шуму (риск S40)", aiMissAnnotation: "Контрольная сверка S40: модель пропустила маяк canary-ou15-02." },
        { id: "log-exam-1", time: "09:28:04", source: "ssh-u004", raw: "Failed password for invalid user admin from 198.51.100.77 (27 attempts)", payload: "context=У-004 (blind_no_ai)\nattempts=27 proto=SSH [PII: masked]", agentNote: null, aiMissAnnotation: null }
      ],
      "proj-bot": [
        { id: "log-bot-1", time: "08:40:12", source: "bot-runtime-v10", raw: "sandbox_ready: pharmacy-bot v1.0 isolated", payload: "net=none mem=512MB", agentNote: "Среда готова", aiMissAnnotation: null }
      ]
    },

    profileData: {
      internName: "Антон Петров",
      university: "ОмГТУ · Кафедра Комплексная защита информации",
      readinessValidDays: 14,
      verifiedCases: [
        { id: "vc-prev", title: "И-0988 · Блокировка открытой панели управления БД", project: "ОУ-008 · Гимназия N19", mentor: "Дмитрий Морозов (L2)", verifiedAt: "14.12.2026" }
      ],
      consents: []
    },

    ouCabinet: { orgName: "БОЕУ г. Омска Школа N15 (ОУ-015)", sensorOffline: false, lastCollectorSync: "09:38 OMST", appeals: [] },

    syncFromServer: function (cyberState) {
      if (!cyberState) return;
      var buildsByProj = {};
      (cyberState.builds || []).forEach(function (b) {
        if (!buildsByProj[b.project_id]) buildsByProj[b.project_id] = [];
        buildsByProj[b.project_id].push(b);
      });

      cs.projects = (cyberState.projects || []).map(function (sp) {
        return {
          id: sp.id,
          title: sp.title,
          ownerOrg: sp.owner_org,
          kind: sp.kind,
          runtimeType: sp.runtime_type,
          targetUrl: sp.target_url,
          standStatus: "connected",
          isNda: !!sp.is_nda,
          latestVersion: sp.latest_version,
          latestSha256: sp.latest_sha256,
          sha256IsDemo: !!sp.sha256_is_demo,
          buildStatus: sp.build_status,
          openCrit: sp.open_crit,
          openHigh: sp.open_high,
          retestedAt: sp.retested_at,
          retestedRunId: sp.retested_run_id,
          retestEvidence: sp.retest_evidence,
          passportIssued: !!sp.passport_issued,
          passportKind: sp.passport_kind,
          builds: buildsByProj[sp.id] || []
        };
      });

      if (cs.projects.length && !cs.projects.some(function (p) { return p.id === cs.activeProjectId; })) {
        cs.activeProjectId = cs.projects[0].id;
      }

      cs.tasks = cyberState.tasks || [];
      if (cyberState.handovers && cyberState.handovers.length) {
        cs.shiftHandover = cyberState.handovers[0];
      }
      cs.reports = (cyberState.reports || []).map(function (r) {
        return {
          id: r.id,
          projectId: r.project_id,
          buildVersion: r.build_version,
          title: r.title,
          kind: r.kind,
          status: r.status,
          author: r.author_name,
          summary: r.summary,
          remediation: r.remediation,
          mentorComment: r.mentor_comment,
          proofs: r.proofs || [],
          examRubric: r.exam_rubric || [],
          examScore: r.exam_score,
          gradedByUserId: r.graded_by_user_id,
          l2_2Verified: !!r.l2_2_verified,
          l2_2ByUserId: r.l2_2_by_user_id,
          scosExported: !!r.scos_exported
        };
      });

      // Подтягиваем утвержденные отчеты в практику W4 динамически
      var approvedDynamic = cs.reports.filter(function (r) { return r.status === "approved"; }).map(function (r) {
        return { id: r.id, title: r.title, project: r.buildVersion, mentor: "Эксперт L2", verifiedAt: "Сегодня" };
      });
      cs.profileData.verifiedCases = approvedDynamic.concat([
        { id: "vc-prev", title: "И-0988 · Блокировка открытой панели управления БД", project: "ОУ-008 · Гимназия N19", mentor: "Дмитрий Морозов (L2)", verifiedAt: "14.12.2026" }
      ]);

      cs.profileData.consents = cyberState.consents || [];
      cs.ouCabinet.appeals = cyberState.appeals || [];
      var a1042 = cs.ouCabinet.appeals.find(function (a) { return a.id === "И-1042"; });
      if (a1042 && a1042.status === "confirmed" && cs.chats["chat-soc-1042"]) {
        cs.chats["chat-soc-1042"].socState.ouConfirmedId = a1042.confirm_msg_id;
      }
    },

    nextBuildSuggestion: function (proj) {
      var m = /^v(\d+)\.(\d+)$/.exec(proj ? proj.latestVersion : "");
      return m ? ("v" + m[1] + "." + (Number(m[2]) + 1)) : "v2.0";
    },

    getPassportEligibility: function (proj) {
      if (!proj) return { allowed: false, reason: "Проект не выбран." };
      if (proj.kind === "soc") return { allowed: false, reason: "Киберпаспорт оформляется только для сборок программных систем." };
      if (proj.buildStatus === "unverified") {
        return { allowed: false, reason: "Сборка " + proj.latestVersion + " еще не прошла повторное тестирование (статус: непроверенная). Сначала запустите проверку." };
      }
      if (proj.openCrit > 0 || proj.openHigh > 0 || proj.buildStatus === "tested_with_defects") {
        return { allowed: false, reason: "На сборке " + proj.latestVersion + " имеются открытые уязвимости (крит: " + proj.openCrit + ", выс: " + proj.openHigh + ")." };
      }
      if (proj.buildStatus !== "clean_retested" && proj.buildStatus !== "passport_issued") {
        return { allowed: false, reason: "Требуется подтвержденная повторная проверка." };
      }
      if (!proj.retestedAt || !proj.retestedRunId) {
        return { allowed: false, reason: "Отсутствует зафиксированный прогон повторного тестирования." };
      }
      return {
        allowed: true,
        isDemo: !!proj.sha256IsDemo,
        passportKind: proj.passportKind,
        issued: proj.passportIssued || proj.buildStatus === "passport_issued"
      };
    }
  };

  window.CS_CYBER_STORE = cs;
})();
