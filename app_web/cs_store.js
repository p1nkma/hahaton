/* Полноценная клиентская модель рабочей среды «КиберЩит-55» (W1-W5)
   с синхронизацией ключевых сущностей через серверный API (/api/cyber/*).
   Все 8 локальных правок W1 + сценарий AI-SOC (И-1042) + режим без ИИ (И-1049) + динамические версии сборок.
*/
(function () {
  var cs = {
    activeProjectId: "proj-portal",
    activeChatId: "chat-soc-1042",
    activeReportId: "rep-portal-auth",
    w2Tab: "available", // available | mine | review | handover | partner_reqs
    w3Section: "doc", // doc | passport | nckci

    projectsOpen: true,
    recentOpen: false,
    expandedProjects: { "proj-portal": true, "proj-ou15": true, "proj-bot": false },

    connOpen: false,
    attachOpen: false,
    modeMenuOpen: false,
    voiceOn: false,

    techWidthPct: 54,
    techPanelPx: 620,
    techFullscreen: false,
    resizing: false,
    copiedDiff: false,
    errorActive: false,
    diffViewMode: "unified", // unified | split
    diffManualOverride: false,
    logsSortAsc: false,
    standPreset: "idor",
    standCustomResp: null,
    modal: null, // null | new_project | new_build | search_chat
    searchQuery: "",

    projects: [
      {
        id: "proj-portal",
        shortAlias: "Портал",
        kind: "polygon",
        title: "Портал колледжа",
        ownerOrg: "Омский авиационный колледж",
        targetUrl: "https://sandbox-portal.omsk-edu.local",
        runtimeType: "URL + Docker",
        standStatus: "connected",
        isNda: false,
        builds: [
          {
            version: "v1.2",
            sha256: "3a7bd3e2a901...dd4f1b",
            runtime: "URL + Docker",
            admitted: true,
            status: "tested_with_defects",
            openCrit: 1,
            openHigh: 1,
            runId: "#ПР-094",
            uploadedAt: "16.12 08:40"
          }
        ]
      },
      {
        id: "proj-ou15",
        shortAlias: "ОУ-015",
        kind: "soc",
        title: "ОУ-015 · Школа N15",
        ownerOrg: "БОЕУ г. Омска Школа N15",
        targetUrl: "sensor://gw-ou15.omsk-edu.local:514",
        runtimeType: "SIEM/EDR Шлюз",
        standStatus: "connected",
        isNda: false,
        builds: [
          {
            version: "Шлюз ОУ-015",
            sha256: "9c40ef11b208...88a30d",
            runtime: "SIEM/EDR Шлюз",
            admitted: true,
            status: "soc_active",
            openCrit: 1,
            openHigh: 0,
            runId: "#И-1042",
            uploadedAt: "16.12 09:05"
          }
        ]
      },
      {
        id: "proj-bot",
        shortAlias: "Аптека",
        kind: "polygon",
        title: "Чат-бот аптеки (NDA)",
        ownerOrg: "ООО СибМедСервис",
        targetUrl: "docker://omsk-med/pharmacy-bot:1.0",
        runtimeType: "Docker-контейнер",
        standStatus: "connected",
        isNda: true,
        builds: [
          {
            version: "v1.0",
            sha256: "7f12bc8941c0...520e91",
            runtime: "Docker-контейнер",
            admitted: true,
            status: "admitted_idle",
            openCrit: 0,
            openHigh: 0,
            runId: "-",
            uploadedAt: "15.12 18:10"
          }
        ]
      }
    ],

    chats: {
      "chat-new-free": {
        id: "chat-new-free",
        projectId: null,
        pinnedVersion: "Без проекта",
        aiMode: "assisted",
        hasReport: false,
        title: "Новый чат",
        analysisMode: "fast",
        attachments: [],
        draft: "",
        techMode: "collapsed",
        selectedFindingId: null,
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        logsPeriod: "09_10",
        expandedLogId: null,
        opStage: null,
        messages: []
      },
      "chat-new-proj": {
        id: "chat-new-proj",
        projectId: "proj-bot",
        pinnedVersion: "v1.0",
        aiMode: "assisted",
        hasReport: false,
        title: "Проверка системного промпта",
        analysisMode: "deep",
        attachments: [],
        draft: "",
        techMode: "collapsed",
        selectedFindingId: null,
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        logsPeriod: "09_10",
        expandedLogId: null,
        opStage: null,
        messages: []
      },
      "chat-portal-auth": {
        id: "chat-portal-auth",
        projectId: "proj-portal",
        pinnedVersion: "v1.2",
        aiMode: "assisted",
        hasReport: true,
        reportId: "rep-portal-auth",
        ttlHours: 21,
        title: "Аудит авторизации (v1.2)",
        analysisMode: "deep",
        attachments: [
          { name: "routes/schedule.ts", meta: "2.4 КБ · TypeScript" },
          { name: "middleware/auth.ts", meta: "1.8 КБ · TypeScript" }
        ],
        draft: "",
        techMode: "finding",
        selectedFindingId: "f-idor",
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        logsPeriod: "09_10",
        expandedLogId: "log-2",
        opStage: null,
        messages: [
          {
            id: "m1",
            kind: "user",
            author: "Вы",
            time: "09:14 OMST",
            text: "Проверь разграничение прав доступа и целостность токенов на стенде Портала колледжа v1.2."
          },
          {
            id: "m2",
            kind: "verification_report",
            runId: "#ПР-094",
            author: "КиберЩит",
            time: "09:15 OMST",
            summaryText: "Проверка сборки v1.2 (#ПР-094) завершена: обследованы 4 маршрута API, проверка JWT и заголовки ответа. Подтверждены 2 уязвимости: 1 критическая и 1 высокой критичности.",
            runSteps: [
              "09:14:12 - Допуск стенда v1.2 подтвержден (sha256: 3a7bd3e2a901...dd4f1b)",
              "09:14:28 - Проверка JWT middleware/auth.ts -> подтверждена подделка alg=none",
              "09:14:49 - Проверка маршрутов расписания -> подтвержден IDOR на GET /api/group/:groupId",
              "09:15:02 - Подготовлены исправления и доказательства PoC"
            ],
            findings: [
              {
                id: "f-jwt",
                severityClass: "crit",
                severity: "Критическая уязвимость",
                detailKind: "brief",
                title: "Принятие JWT с алгоритмом none (повышение прав до admin)",
                location: "middleware/auth.ts:28",
                status: "PoC подтвержден в v1.2",
                summary: "Функция использует jwt.decode вместо jwt.verify, позволяя выдать себе права администратора.",
                poc: "POST /api/admin/users с заголовком alg=none -> HTTP 200 OK (доступ к панели администратора).",
                diffLines: [
                  { lnOld: 26, lnNew: 26, type: "ctx", text: "export function parseAuthHeader(token: string) {" },
                  { lnOld: 27, lnNew: null, type: "del", text: "  const payload = jwt.decode(token);" },
                  { lnOld: null, lnNew: 27, type: "add", text: "  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });" },
                  { lnOld: 28, lnNew: 28, type: "ctx", text: "  return payload;" },
                  { lnOld: 29, lnNew: 29, type: "ctx", text: "}" }
                ]
              },
              {
                id: "f-idor",
                severityClass: "high",
                severity: "Высокая критичность",
                detailKind: "diff",
                title: "Чтение чужого расписания учебных групп (IDOR)",
                location: "routes/schedule.ts:61",
                status: "PoC подтвержден в v1.2",
                summary: "Маршрут GET /api/group/:groupId отдает расписание любой группы без сверки с группой текущего пользователя.",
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
                  { lnOld: null, lnNew: 66, type: "add", text: "});" },
                  { lnOld: 64, lnNew: 67, type: "ctx", text: "" },
                  { lnOld: 65, lnNew: 68, type: "ctx", text: "export default router;" }
                ]
              }
            ]
          }
        ]
      },
      "chat-soc-1042": {
        id: "chat-soc-1042",
        projectId: "proj-ou15",
        pinnedVersion: "Шлюз ОУ-015",
        aiMode: "assisted",
        incidentId: "И-1042",
        hasReport: true,
        reportId: "rep-soc-1042",
        ttlHours: 19,
        title: "И-1042 · Сбой входа /auth",
        analysisMode: "deep",
        attachments: [
          { name: "alerts/ou15-auth-502.jsonl", meta: "Обезличено · PII: masked" }
        ],
        draft: "",
        techMode: "soc_plan",
        selectedFindingId: null,
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        logsPeriod: "09_10",
        expandedLogId: "log-3",
        opStage: null,
        socState: {
          canaryConfirmedS40: false,
          instructionSentToOu: true,
          ouConfirmedId: null,
          l2Closed: false,
          instructionDraft: "1. Подключитесь к прокси-серверу входа (/etc/nginx/ssl/ou15) и проверьте срок действия сертификата.\n2. Перевыпустите TLS-сертификат командой sudo /usr/local/bin/update-cert.sh && sudo systemctl reload nginx.\n3. Проверьте открытие страницы /auth по https и нажмите «Подтвердить выполнение»."
        },
        messages: [
          {
            id: "soc-1",
            kind: "user",
            author: "Вы",
            time: "09:16 OMST",
            text: "Поступил сигнал по И-1042 на шлюзе ОУ-015: массовые ошибки 502 на маршруте /auth. Разбери обезличенные логи, проверь контрольный маяк S40 и подготовь понятную инструкцию для администратора школы."
          },
          {
            id: "soc-2",
            kind: "soc_analysis",
            runId: "#И-1042",
            author: "КиберЩит",
            time: "09:17 OMST",
            summaryText: "На узле proxy-ou15 за 10 минут зафиксированы 4 ошибки 502 Bad Gateway на /auth: истек срок действия TLS-сертификата на порту 443. Персональные данные пользователей замаскированы на шлюзе (PII: masked). При этом контрольный маяк S40 (canary-ou15-02) был ошибочно отнесен фоновым фильтром к шуму - проверьте запись в журнале событий перед передачей смены.",
            runSteps: [
              "09:16:10 - Принята пачка обезличенных событий proxy-ou15 (PII masked)",
              "09:16:28 - Подтверждена связь 4x HTTP 502 с истечением TLS_CERT_EXPIRED",
              "09:16:40 - Стоп-контроль S40: обнаружен фоновый пропуск canary-ou15-02",
              "09:17:00 - Сформирована пошаговая инструкция для администратора ОУ-015"
            ]
          }
        ]
      },
      "chat-soc-1049": {
        id: "chat-soc-1049",
        projectId: "proj-ou15",
        pinnedVersion: "У-004 · Зачет",
        aiMode: "blind_no_ai",
        incidentId: "И-1049",
        hasReport: true,
        reportId: "rep-exam-1049",
        ttlHours: 6,
        title: "И-1049 · Контроль без ИИ",
        analysisMode: "raw_only",
        attachments: [
          { name: "ssh/u004-auth.log", meta: "Обезличено · Без ИИ" }
        ],
        draft: "",
        techMode: "logs",
        selectedFindingId: null,
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        logsPeriod: "09_10",
        expandedLogId: "log-exam-1",
        opStage: null,
        messages: [
          {
            id: "ex-1",
            kind: "prose",
            author: "Система (Режим контроля без ИИ)",
            time: "09:30 OMST",
            text: "Персональное контрольное задание И-1049 (У-004): подсказки и генерация ИИ отключены на уровне сервера. Изучите исходные обезличенные события справа и отправьте решение на слепую проверку наставнику L2."
          }
        ]
      },
      "chat-recent-nginx": {
        id: "chat-recent-nginx",
        projectId: null,
        pinnedVersion: "Без проекта",
        aiMode: "assisted",
        hasReport: false,
        title: "Конфигурация заголовков nginx",
        analysisMode: "fast",
        attachments: [],
        draft: "",
        techMode: "collapsed",
        selectedFindingId: null,
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        logsPeriod: "09_10",
        expandedLogId: null,
        opStage: null,
        messages: [
          {
            id: "r1",
            kind: "user",
            author: "Вы",
            time: "08:50 OMST",
            text: "Какой заголовок добавить против clickjacking в конфиге веб-шлюза?"
          },
          {
            id: "r2",
            kind: "prose",
            author: "КиберЩит",
            time: "08:50 OMST",
            text: "Добавьте X-Frame-Options: SAMEORIGIN и директиву frame-ancestors 'self' в заголовок Content-Security-Policy внутри блока server."
          }
        ]
      }
    },

    logsByProject: {
      "proj-portal": [
        {
          id: "log-1",
          time: "09:12:11",
          source: "api-gw-portal-v12",
          period: "09_10",
          raw: "GET /api/group/14 user_group=11 status=200 bytes=4182",
          payload: "context=Портал колледжа v1.2\nsrc=10.14.0.8 dst=api-gw-portal-v12:3000 method=GET path=/api/group/14 status=200 user_group=11 [PII: masked]",
          agentNote: "Подтверждено чтение чужого расписания (F-01)",
          aiMissAnnotation: null
        },
        {
          id: "log-2",
          time: "09:13:05",
          source: "auth-svc-portal-v12",
          period: "09_10",
          raw: "POST /api/admin/users jwt_alg=none status=200",
          payload: "context=Портал колледжа v1.2\nsrc=10.14.0.8 dst=auth-svc-portal-v12:3000 method=POST path=/api/admin/users alg=none role_claim=admin status=200",
          agentNote: "Подтверждена подделка токена администратора (F-02)",
          aiMissAnnotation: null
        },
        {
          id: "log-4",
          time: "08:10:44",
          source: "sandbox-runner-v12",
          period: "24h",
          raw: "container_boot: Портал колледжа v1.2 ready in 3.2s",
          payload: "context=Портал колледжа v1.2\nrunner=sandbox-runner-v12 sha256=3a7bd3e2a901...dd4f1b status=ready",
          agentNote: "Штатный запуск изолированной сборки v1.2",
          aiMissAnnotation: null
        }
      ],
      "proj-ou15": [
        {
          id: "log-3",
          time: "09:14:22",
          source: "proxy-ou15",
          period: "09_10",
          raw: "canary_probe: POST /auth err=SSL_cert_expired status=502 [PII: masked]",
          payload: "context=ОУ-015 · Школа N15 (И-1042)\nnode=proxy-ou15 probe=canary-ou15-02 path=/auth err=TLS_CERT_EXPIRED port=443 status=502 [PII: masked]",
          agentNote: "Отнесено фоновым фильтром модели к шуму (риск S40)",
          aiMissAnnotation: "Контрольная сверка S40: модель пропустила контрольный маяк canary-ou15-02. Автозакрытие смены заблокировано до проверки."
        },
        {
          id: "log-ou-2",
          time: "09:15:10",
          source: "proxy-ou15",
          period: "09_10",
          raw: "tls_handshake_fail: x509 certificate expired on :443 (4 events)",
          payload: "context=ОУ-015 · Школа N15 (И-1042)\nnode=proxy-ou15 tls_issuer=omsk-edu-ca affected_path=/auth count=4 [PII: masked]",
          agentNote: "Основная гипотеза И-1042: истек TLS-сертификат на узле /auth",
          aiMissAnnotation: null
        },
        {
          id: "log-exam-1",
          time: "09:28:04",
          source: "ssh-u004",
          period: "09_10",
          raw: "Failed password for invalid user admin from 198.51.100.77 port 51204 (27 attempts)",
          payload: "context=У-004 (Зачет И-1049 · blind_no_ai)\nsrc=198.51.100.77 dst=u004-srv:22 proto=SSH attempts=27 target_user=admin [PII: masked]",
          agentNote: null,
          aiMissAnnotation: null
        }
      ],
      "proj-bot": [
        {
          id: "log-bot-1",
          time: "08:40:12",
          source: "bot-runtime-v10",
          period: "24h",
          raw: "sandbox_ready: pharmacy-bot v1.0 isolated",
          payload: "context=Чат-бот аптеки (NDA) v1.0\nnet=none mem=512MB",
          agentNote: "Изолированная среда готова",
          aiMissAnnotation: null
        }
      ]
    },

    tasks: [
      { id: "t-204", bucket: "available", kind: "polygon", title: "Аудит API записи на прием", projectName: "Медпортал · Поликлиника N4", version: "v2.1", slaNote: "Бронь на 24 ч", blindExam: false },
      { id: "t-209", bucket: "available", kind: "soc", title: "Разбор всплеска 401 на LDAP-прокси", projectName: "Лицей N64 (ОУ-064)", version: "Шлюз ОУ-064", slaNote: "Реакция 30 мин", blindExam: false },
      { id: "t-mine-1", bucket: "mine", kind: "polygon", chatId: "chat-portal-auth", title: "Аудит авторизации и расписания", projectName: "Портал колледжа", version: "v1.2", ttlHours: 21, blindExam: false },
      { id: "t-mine-2", bucket: "mine", kind: "soc", chatId: "chat-soc-1042", title: "И-1042 · Сбой входа /auth", projectName: "ОУ-015 · Школа N15", version: "Шлюз ОУ-015", ttlHours: 19, blindExam: false },
      { id: "t-exam-1049", bucket: "mine", kind: "exam", chatId: "chat-soc-1049", title: "И-1049 · Контрольный разбор SSH (У-004)", projectName: "Зачет без ИИ (blind_no_ai)", version: "У-004 · Зачет", ttlHours: 6, blindExam: true, assignedIntern: "Антон Петров (L1)" }
    ],

    shiftHandover: {
      shiftName: "Смена N1 -> Смена N2",
      canaryMissCount: 1,
      receiptId: null,
      notes: "Зафиксирован 1 пропуск контрольного маяка S40 в ОУ-015 (canary-ou15-02). Закрытие смены возможно после проверки журнала и оформления квитанции."
    },

    reports: [
      {
        id: "rep-portal-auth", projectId: "proj-portal", buildVersion: "v1.2", title: "Отчет по проверке Портала колледжа",
        kind: "polygon", status: "draft", author: "Антон Петров (L1)",
        summary: "На сборке v1.2 воспроизведены две уязвимости: подпись JWT с alg=none и IDOR в выдаче расписания.",
        remediation: "1) Заменить jwt.decode на jwt.verify(..., { algorithms: ['HS256'] }). 2) В routes/schedule.ts добавить проверку принадлежности группы.",
        mentorComment: "",
        proofs: [
          { id: "pr-1", label: "PoC F-01: GET /api/group/14 (HTTP 200)", included: true },
          { id: "pr-2", label: "Дифф патча routes/schedule.ts:61", included: true },
          { id: "pr-3", label: "PoC F-02: POST /api/admin/users alg=none", included: true }
        ],
        revisions: ["09:15 · Создан черновик из прогона #ПР-094 (v1.2)"]
      },
      {
        id: "rep-soc-1042", projectId: "proj-ou15", buildVersion: "Шлюз ОУ-015", title: "Разбор инцидента И-1042 (ОУ-015 · /auth)",
        kind: "soc", status: "submitted", author: "Антон Петров (L1)",
        summary: "Массовые ошибки 502 на маршруте /auth вызваны истечением срока действия TLS-сертификата. Инструкция передана в ОУ-015.",
        remediation: "Перевыпуск TLS через update-cert.sh, reload nginx и автосверка порта 443.",
        mentorComment: "",
        proofs: [
          { id: "pr-s1", label: "Лог proxy-ou15: 4x HTTP 502 SSL_cert_expired [PII: masked]", included: true },
          { id: "pr-s2", label: "Отметка контрольного маяка S40 (canary-ou15-02)", included: true }
        ],
        revisions: ["09:18 · Сформирован из И-1042", "09:20 · Передан эксперту L2"]
      },
      {
        id: "rep-exam-1049", projectId: "proj-ou15", buildVersion: "У-004 · Зачет", title: "Зачетная работа И-1049 (режим blind_no_ai)",
        kind: "exam", status: "submitted", author: "Антон Петров (L1)",
        summary: "По сырым логам ssh-u004 зафиксировано 27 попыток перебора пароля root/admin с адреса 198.51.100.77. Рекомендовано отключение парольного входа SSH.",
        remediation: "Включить PasswordAuthentication no в sshd_config и правило fail2ban.",
        mentorComment: "",
        proofs: [{ id: "pr-e1", label: "Сырой лог ssh-u004: 27 попыток SSH brute [PII: masked]", included: true }],
        examRubric: [
          { id: "c1", label: "Определен вектор атаки по сырым логам без ИИ", checked: true },
          { id: "c2", label: "Указан источник и затронутый узел", checked: true },
          { id: "c3", label: "Соблюдено обезличивание при фиксации фактов", checked: true },
          { id: "c4", label: "Предложен корректный способ устранения", checked: true },
          { id: "c5", label: "Обоснован приоритет реагирования", checked: true },
          { id: "c6", label: "Проверены возможные побочные эффекты", checked: false }
        ],
        l2_2Verified: false,
        scosExported: false,
        revisions: ["09:35 · Стажер отправил решение без ИИ на проверку"]
      }
    ],

    profileData: {
      internName: "Антон Петров",
      university: "ОмГТУ · Кафедра Комплексная защита информации",
      readinessValidDays: 14,
      verifiedCases: [
        { id: "vc-prev", title: "И-0988 · Блокировка открытой панели управления БД", project: "ОУ-008 · Гимназия N19", mentor: "Дмитрий Морозов (L2)", verifiedAt: "14.12.2026", isNda: false }
      ],
      consents: []
    },

    ouCabinet: {
      orgName: "ОУ-015 · Школа N15 (г. Омск)",
      sensorOffline: false,
      lastCollectorSync: "09:38 OMST",
      appeals: []
    },

    syncFromServer: function (cyberState) {
      if (!cyberState) return;
      if (cyberState.projects) {
        cyberState.projects.forEach(function (sp) {
          var existing = cs.projects.find(function (p) { return p.id === sp.id; });
          if (!existing) {
            cs.projects.push({
              id: sp.id, shortAlias: sp.title.slice(0, 7), kind: sp.kind, title: sp.title, ownerOrg: sp.owner_org,
              targetUrl: sp.target_url, runtimeType: sp.runtime_type, standStatus: "connected", isNda: !!sp.is_nda,
              builds: [{ version: sp.latest_version, sha256: sp.latest_sha256, runtime: sp.runtime_type, admitted: true, status: (sp.open_crit === 0 && sp.open_high === 0) ? "clean_retested" : "tested_with_defects", openCrit: sp.open_crit, openHigh: sp.open_high, runId: "-", uploadedAt: "Только что" }]
            });
            cs.expandedProjects[sp.id] = true;
          } else {
            var lastB = existing.builds[existing.builds.length - 1];
            if (lastB && lastB.version !== sp.latest_version) {
              existing.builds.push({
                version: sp.latest_version, sha256: sp.latest_sha256, runtime: sp.runtime_type, admitted: true,
                status: sp.passport_issued ? "passport_issued" : ((sp.open_crit === 0 && sp.open_high === 0) ? "clean_retested" : "tested_with_defects"),
                openCrit: sp.open_crit, openHigh: sp.open_high, runId: "#ПР-авто", uploadedAt: "Только что"
              });
            } else if (lastB && sp.passport_issued) {
              lastB.status = "passport_issued";
            }
          }
        });
      }
      if (cyberState.consents) cs.profileData.consents = cyberState.consents;
      if (cyberState.appeals) {
        cs.ouCabinet.appeals = cyberState.appeals;
        var a1042 = cyberState.appeals.find(function (a) { return a.id === "И-1042"; });
        if (a1042 && a1042.status === "confirmed" && cs.chats["chat-soc-1042"]) {
          cs.chats["chat-soc-1042"].socState.ouConfirmedId = a1042.confirm_msg_id;
        }
      }
    },

    nextBuildSuggestion: function (proj) {
      var last = proj.builds[proj.builds.length - 1];
      var m = /^v(\d+)\.(\d+)$/.exec(last ? last.version : "");
      return m ? ("v" + m[1] + "." + (Number(m[2]) + 1)) : "v2.0";
    },
    getLatestBuild: function (proj) {
      return proj && proj.builds.length ? proj.builds[proj.builds.length - 1] : null;
    },
    getPassportEligibility: function (proj) {
      if (!proj) return { allowed: false, reason: "Проект не выбран." };
      var latest = proj.builds[proj.builds.length - 1];
      if (!latest) return { allowed: false, reason: "Нет загруженных сборок." };
      if (proj.kind === "soc") return { allowed: false, reason: "Киберпаспорт оформляется только для сборок программных систем." };
      if (latest.openCrit > 0 || latest.openHigh > 0) {
        return { allowed: false, latest: latest, reason: "На текущей сборке " + latest.version + " остаются открытые уязвимости (критических: " + latest.openCrit + ", высоких: " + latest.openHigh + "). Загрузите исправленную сборку." };
      }
      return { allowed: true, latest: latest, issued: latest.status === "passport_issued" };
    }
  };

  window.CS_CYBER_STORE = cs;
})();
