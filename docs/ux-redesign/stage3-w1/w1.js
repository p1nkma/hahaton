(function () {
  var IC = window.CS_ICONS;

  var state = {
    preset: "tech_diff",
    role: "l1", // l1 | l2 | partner
    railCollapsed: false,
    railFlyoutProjId: null,
    projectsOpen: true,
    recentOpen: true,
    expandedProjects: { "proj-portal": true, "proj-bot": true },
    activeChatId: "chat-portal-auth",
    connOpen: false,
    attachOpen: false,
    modeMenuOpen: false,
    voiceOn: false,
    techWidthPct: 54,
    techFullscreen: false,
    resizing: false,
    copiedDiff: false,
    errorActive: false,
    diffViewMode: "split", // unified | split
    logsSortAsc: false,
    standPreset: "idor", // idor | jwt | valid
    standCustomResp: null,

    users: {
      l1: { initials: "АП", name: "Антон Петров", subtitle: "Стажер L1 · смена 1" },
      l2: { initials: "ДМ", name: "Дмитрий Морозов", subtitle: "Старший эксперт L2" },
      partner: { initials: "ЕС", name: "Елена Соколова", subtitle: "Заказчик · Разработчик ПО" }
    },

    projects: [
      {
        id: "proj-portal",
        shortCode: "П-28",
        title: "Портал колледжа",
        targetUrl: "https://sandbox-portal.omsk-edu.local",
        runtimeType: "URL + Docker",
        standStatus: "connected"
      },
      {
        id: "proj-bot",
        shortCode: "П-34",
        title: "Чат-бот аптеки (NDA)",
        targetUrl: "docker://omsk-med/pharmacy-bot:1.0",
        runtimeType: "Docker-контейнер",
        standStatus: "connected"
      }
    ],

    chats: {
      "chat-new-free": {
        id: "chat-new-free",
        projectId: null,
        pinnedVersion: "Без проекта",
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
        hasReport: true,
        ttlHours: 21,
        title: "Аудит авторизации и прав доступа",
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
            time: "09:14",
            text: "Проверь разграничение прав доступа и целостность токенов на стенде Портала колледжа v1.2."
          },
          {
            id: "m2",
            kind: "verification_report",
            runId: "#ПР-094",
            author: "КиберЩит",
            time: "09:15",
            summaryText: "Завершен прогон #ПР-094 для сборки v1.2: проверены маршруты API, верификация JWT и заголовки ответа.",
            checksTotal: 4,
            criticalCount: 1,
            highCount: 1,
            confirmedPocCount: 2,
            patchProposalNote: "Для обеих находок подготовлены патчи. Повторная проверка исправлений станет доступна после загрузки сборки v1.3.",
            findings: [
              {
                id: "f-jwt",
                severityClass: "crit",
                severity: "Крит.",
                detailKind: "brief",
                title: "Принятие JWT с алгоритмом none (эскалация до admin)",
                location: "middleware/auth.ts:28",
                status: "PoC подтвержден (патч не проверялся)",
                summary: "Функция использует jwt.decode вместо jwt.verify, позволяя выдать себе права администратора.",
                patchSummary: "Заменить jwt.decode на jwt.verify(..., { algorithms: ['HS256'] }).",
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
                severity: "Выс.",
                detailKind: "diff",
                title: "Чтение чужого расписания учебных групп (IDOR)",
                location: "routes/schedule.ts:61",
                status: "PoC подтвержден (патч не проверялся)",
                summary: "Маршрут GET /api/group/:groupId отдает расписание любой учебной группы без сверки с группой текущего пользователя.",
                patchSummary: "Добавить requireAuth и проверку равенства req.user.groupId с параметром маршрута.",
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
      "chat-recent-nginx": {
        id: "chat-recent-nginx",
        projectId: null,
        pinnedVersion: "Без проекта",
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
            time: "08:50",
            text: "Какой заголовок добавить против clickjacking в типовом конфиге веб-шлюза?"
          },
          {
            id: "r2",
            kind: "prose",
            author: "КиберЩит",
            time: "08:50",
            text: "Добавьте X-Frame-Options: SAMEORIGIN и директиву frame-ancestors 'self' в Content-Security-Policy внутри блока server в nginx."
          }
        ]
      }
    },

    // Все события строго привязаны к контексту Портала колледжа v1.2 (П-028)
    logs: [
      {
        id: "log-1",
        time: "09:12:11",
        source: "api-gw-portal-v12",
        period: "09_10",
        raw: "GET /api/group/14 user_group=11 status=200 bytes=4182",
        payload: "context=П-028 Портал колледжа v1.2\nsrc=10.14.0.8 dst=api-gw-portal-v12:3000 method=GET path=/api/group/14 status=200 user_group=11 [PII: masked]",
        agentNote: "Подтверждено воспроизведение чтения чужого расписания (F-01)",
        aiMissAnnotation: null
      },
      {
        id: "log-2",
        time: "09:13:05",
        source: "auth-svc-portal-v12",
        period: "09_10",
        raw: "POST /api/admin/users jwt_alg=none status=200",
        payload: "context=П-028 Портал колледжа v1.2\nsrc=10.14.0.8 dst=auth-svc-portal-v12:3000 method=POST path=/api/admin/users alg=none role_claim=admin status=200",
        agentNote: "Подтверждена подделка токена администратора (F-02)",
        aiMissAnnotation: null
      },
      {
        id: "log-3",
        time: "09:14:22",
        source: "api-gw-portal-v12",
        period: "09_10",
        raw: "canary_probe: POST /api/auth/refresh TLS_CERT_EXP status=502",
        payload: "context=П-028 Портал колледжа v1.2\nnode=api-gw-portal-v12 probe=canary-portal-02 path=/api/auth/refresh err=SSL_cert_expired status=502",
        agentNote: "Отнесено фильтром модели к фоновым сбоям правила #12",
        aiMissAnnotation: "Аннотация аудита качества (отдельно от записи сенсора): модель ошибочно отнесла контрольный маяк стенда Портала к фоновому шуму."
      },
      {
        id: "log-4",
        time: "08:10:44",
        source: "sandbox-runner-v12",
        period: "24h",
        raw: "container_boot: П-028 Портал колледжа v1.2 ready in 3.2s",
        payload: "context=П-028 Портал колледжа v1.2\nrunner=sandbox-runner-v12 sha256=3a7bd3e2...dd4f1b status=ready",
        agentNote: "Штатный запуск изолированной сборки v1.2",
        aiMissAnnotation: null
      }
    ]
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    var stack = document.getElementById("toastStack");
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
  }

  function applyPreset(preset) {
    state.preset = preset;
    state.railCollapsed = false;
    state.railFlyoutProjId = null;
    state.connOpen = false;
    state.attachOpen = false;
    state.modeMenuOpen = false;
    state.techFullscreen = false;
    state.errorActive = false;
    state.projects[0].standStatus = "connected";
    var mainChat = state.chats["chat-portal-auth"];
    mainChat.opStage = null;
    if (mainChat.analysisMode === "stand") mainChat.analysisMode = "deep";

    if (preset === "new_free") {
      state.activeChatId = "chat-new-free";
      state.chats["chat-new-free"].techMode = "collapsed";
    } else if (preset === "new_project") {
      state.activeChatId = "chat-new-proj";
      state.chats["chat-new-proj"].techMode = "collapsed";
    } else if (preset === "active_dialog") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "collapsed";
    } else if (preset === "op_running") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "collapsed";
      mainChat.opStage = "running";
    } else if (preset === "op_done") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "collapsed";
      mainChat.opStage = "completed";
    } else if (preset === "tech_brief") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "finding";
      mainChat.selectedFindingId = "f-jwt";
      state.techWidthPct = 34;
    } else if (preset === "tech_diff") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "finding";
      mainChat.selectedFindingId = "f-idor";
      state.diffViewMode = "split";
      state.techWidthPct = 56;
    } else if (preset === "tech_logs") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "logs";
      state.techWidthPct = 60;
    } else if (preset === "tech_stand") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "stand";
      state.techWidthPct = 56;
    } else if (preset === "error_state") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "stand";
      state.techWidthPct = 52;
      state.errorActive = true;
      state.projects[0].standStatus = "error";
      mainChat.analysisMode = "deep"; // доступ к анализу логов и кода сохранен!
    } else if (preset === "collapsed_rail") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "finding";
      mainChat.selectedFindingId = "f-idor";
      state.techWidthPct = 56;
      state.railCollapsed = true;
    }
  }

  function renderRail() {
    var user = state.users[state.role];
    var allChats = Object.keys(state.chats).map(function (k) { return state.chats[k]; });

    if (state.railCollapsed) {
      var flyoutHtml = "";
      if (state.railFlyoutProjId) {
        var fp = state.projects.find(function (pr) { return pr.id === state.railFlyoutProjId; });
        var fpChats = allChats.filter(function (c) { return c.projectId === state.railFlyoutProjId; });
        flyoutHtml = (
          '<div class="rail-flyout" role="dialog" aria-label="Быстрое переключение чатов проекта">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px;">' +
              '<strong style="font-size:13px;">' + esc(fp.title) + '</strong>' +
              '<button type="button" class="file-rm-btn" data-act="close-flyout" aria-label="Закрыть">' + IC.icon("close", 14) + '</button>' +
            '</div>' +
            fpChats.map(function (c) {
              return (
                '<button type="button" class="mode-option-btn ' + (state.activeChatId === c.id ? "active" : "") + '" data-act="open-chat" data-chat="' + c.id + '">' +
                  '<span>' + esc(c.title) + '</span>' +
                  '<span class="meta-text">' + esc(c.pinnedVersion) + '</span>' +
                '</button>'
              );
            }).join("") +
          '</div>'
        );
      }

      return (
        '<aside class="rail collapsed" aria-label="Свернутая навигация">' +
          '<div class="rail-head" style="justify-content:center; padding:0;">' +
            '<button type="button" class="rail-icon-btn" data-act="toggle-rail" aria-label="Развернуть панель" title="Развернуть панель">' + IC.icon("collapseRight", 22) + '</button>' +
          '</div>' +
          '<div class="rail-nav" style="padding:10px 8px;">' +
            '<button type="button" class="rail-link ' + (state.activeChatId === "chat-new-free" ? "active" : "") + '" data-act="new-free" aria-label="Новый чат" title="Новый чат">' + IC.icon("newChat", 22) + '</button>' +
            '<button type="button" class="rail-link" data-act="defer-notice" aria-label="Задачи" title="Задачи">' + IC.icon("tasks", 22) + '</button>' +
            '<button type="button" class="rail-link" data-act="defer-notice" aria-label="Отчёты" title="Отчёты">' + IC.icon("report", 22) + '</button>' +
          '</div>' +
          '<div class="rail-collapsed-projects">' +
            state.projects.map(function (p) {
              var isActiveProj = state.chats[state.activeChatId].projectId === p.id;
              return (
                '<button type="button" class="rail-proj-pill-btn ' + (isActiveProj ? "active" : "") + '" data-act="toggle-flyout" data-proj="' + p.id + '" title="Быстрый выбор: ' + esc(p.title) + '">' +
                  IC.icon("folder", 20) +
                  '<span>' + esc(p.shortCode) + '</span>' +
                '</button>'
              );
            }).join("") +
            flyoutHtml +
          '</div>' +
          '<div style="flex:1;"></div>' +
          '<div class="rail-foot" style="justify-content:center;">' +
            '<span class="rail-avatar" title="' + esc(user.name) + '">' + esc(user.initials) + '</span>' +
          '</div>' +
        '</aside>'
      );
    }

    var projHtml = state.projects.map(function (p) {
      var exp = !!state.expandedProjects[p.id];
      var pChats = allChats.filter(function (c) { return c.projectId === p.id; });
      var listHtml = exp ? (
        '<div class="rail-chat-list">' +
          pChats.map(function (c) {
            var active = state.activeChatId === c.id;
            return (
              '<button type="button" class="rail-chat-item ' + (active ? "active" : "") + '" data-act="open-chat" data-chat="' + c.id + '" title="' + esc(c.title) + '">' +
                '<span class="rail-chat-title">' + esc(c.title) + '</span>' +
                '<span class="rail-meta-ver">' + esc(c.pinnedVersion) + '</span>' +
              '</button>'
            );
          }).join("") +
        '</div>'
      ) : "";

      return (
        '<div class="rail-proj-group">' +
          '<button type="button" class="rail-proj-btn" data-act="toggle-proj" data-proj="' + p.id + '" title="' + esc(p.title) + '">' +
            (exp ? IC.folderOpen : IC.folder) +
            '<span class="rail-proj-title">' + esc(p.title) + '</span>' +
            (exp ? IC.icon("chevronDown", 16) : IC.icon("chevronRight", 16)) +
          '</button>' +
          listHtml +
        '</div>'
      );
    }).join("");

    var recentHtml = state.role === "partner" ? "" : (
      '<div style="margin-top:14px;">' +
        '<button type="button" class="rail-sec-btn" data-act="toggle-recent">' +
          '<span>Недавние</span>' + (state.recentOpen ? IC.icon("chevronDown", 15) : IC.icon("chevronRight", 15)) +
        '</button>' +
        (state.recentOpen ? (
          '<div style="margin-top:3px;">' +
            '<button type="button" class="rail-chat-item ' + (state.activeChatId === "chat-recent-nginx" ? "active" : "") + '" data-act="open-chat" data-chat="chat-recent-nginx">' +
              IC.chat +
              '<span class="rail-chat-title">Конфигурация nginx</span>' +
            '</button>' +
          '</div>'
        ) : "") +
      '</div>'
    );

    return (
      '<aside class="rail" aria-label="Навигация КиберЩит">' +
        '<div class="rail-head">' +
          '<div class="rail-brand"><span class="rail-brand-mark">' + IC.brand + '</span><span>КиберЩит-55</span></div>' +
          '<div style="display:flex;gap:4px;">' +
            '<button type="button" class="rail-icon-btn" data-act="search-toast" aria-label="Поиск" title="Поиск">' + IC.search + '</button>' +
            '<button type="button" class="rail-icon-btn" data-act="toggle-rail" aria-label="Свернуть панель" title="Свернуть панель">' + IC.collapseLeft + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="rail-nav">' +
          '<button type="button" class="rail-link ' + (state.activeChatId === "chat-new-free" ? "active" : "") + '" data-act="new-free">' +
            '<span class="rail-link-inner">' + IC.newChat + '<span>Новый чат</span></span>' +
          '</button>' +
          '<button type="button" class="rail-link" data-act="defer-notice">' +
            '<span class="rail-link-inner">' + IC.tasks + '<span>' + (state.role === "partner" ? "Запросы на аудит" : "Задачи") + '</span></span>' +
            (state.role === "l1" ? '<span class="rail-count">1 из 2</span>' : '') +
          '</button>' +
          '<button type="button" class="rail-link" data-act="defer-notice">' +
            '<span class="rail-link-inner">' + IC.report + '<span>Отчёты</span></span>' +
            '<span class="rail-count">1</span>' +
          '</button>' +
        '</div>' +
        '<div class="rail-tree">' +
          '<button type="button" class="rail-sec-btn" data-act="toggle-projects">' +
            '<span>Проекты</span>' + (state.projectsOpen ? IC.icon("chevronDown", 15) : IC.icon("chevronRight", 15)) +
          '</button>' +
          (state.projectsOpen ? projHtml : "") +
          recentHtml +
        '</div>' +
        '<div class="rail-foot">' +
          '<span class="rail-avatar">' + esc(user.initials) + '</span>' +
          '<div class="rail-user-meta">' +
            '<div class="rail-user-name">' + esc(user.name) + '</div>' +
            '<div class="rail-user-role">' + esc(user.subtitle) + '</div>' +
          '</div>' +
          '<button type="button" class="rail-icon-btn" data-act="defer-notice" aria-label="Настройки профиля" title="Профиль и настройки">' + IC.settings + '</button>' +
        '</div>' +
      '</aside>'
    );
  }

  function renderContextBar(chat, proj) {
    var connBtn = proj ? (
      '<button type="button" class="btn-ghost ' + (state.connOpen ? "active" : "") + '" data-act="toggle-conn" title="Параметры подключения модуля">' +
        '<span class="status-dot ' + (proj.standStatus === "connected" ? "ok" : "err") + '"></span>' +
        '<span>' + esc(proj.standStatus === "connected" ? proj.runtimeType : "Стенд недоступен") + '</span>' +
        IC.icon("chevronDown", 15) +
      '</button>'
    ) : '';

    var popover = (state.connOpen && proj) ? (
      '<div class="conn-popover">' +
        '<div style="flex:1; min-width:240px;">' +
          '<label class="field-label" for="s3TargetUrl">Целевой URL или Docker-образ</label>' +
          '<input id="s3TargetUrl" type="text" class="field-input" style="width:100%;" value="' + esc(proj.targetUrl) + '" />' +
        '</div>' +
        '<div>' +
          '<label class="field-label" for="s3Runtime">Контур запуска</label>' +
          '<select id="s3Runtime" class="field-select">' +
            '<option ' + (proj.runtimeType === "URL + Docker" ? "selected" : "") + '>URL + Docker</option>' +
            '<option ' + (proj.runtimeType === "Docker-контейнер" ? "selected" : "") + '>Docker-контейнер</option>' +
          '</select>' +
        '</div>' +
        '<button type="button" class="btn-primary" data-act="save-conn">Применить</button>' +
      '</div>'
    ) : '';

    return (
      '<header class="context-bar">' +
        '<div class="context-row">' +
          '<div class="context-meta-strip">' +
            '<span class="context-title">' + esc(proj ? proj.title : chat.title) + '</span>' +
            '<span class="meta-sep">·</span>' +
            '<span class="meta-text">' + esc(chat.pinnedVersion) + '</span>' +
            (state.role === "l1" && chat.ttlHours ? '<span class="meta-sep">·</span><span class="meta-text">Бронь ' + chat.ttlHours + ' ч</span>' : '') +
            connBtn +
          '</div>' +
          '<div class="context-actions">' +
            (proj ? (
              '<button type="button" class="btn-ghost ' + (chat.techMode === "logs" ? "active" : "") + '" data-act="toggle-logs">' +
                IC.logs + '<span>Логи</span>' +
              '</button>' +
              '<button type="button" class="btn-ghost ' + (chat.techMode === "stand" ? "active" : "") + '" data-act="toggle-stand">' +
                IC.stand + '<span>Стенд</span>' +
              '</button>'
            ) : '') +
            (chat.hasReport && state.role !== "partner"
              ? '<button type="button" class="btn-ghost" data-act="defer-notice">' + IC.report + '<span>Черновик отчета</span></button>'
              : '') +
          '</div>' +
        '</div>' +
        popover +
      '</header>'
    );
  }

  function renderComposer(chat, proj) {
    var running = chat.opStage === "running";
    var standBroken = state.errorActive || (proj && proj.standStatus === "error");

    var modeLabels = {
      fast: "Быстрый",
      deep: "Глубокий анализ",
      stand: "Стенд"
    };

    var filesHtml = chat.attachments.length ? (
      '<div class="composer-files">' +
        chat.attachments.map(function (fObj, idx) {
          return (
            '<div class="file-attachment-card">' +
              IC.icon("code", 16) +
              '<div class="file-attachment-meta">' +
                '<span class="file-attachment-name">' + esc(fObj.name) + '</span>' +
                '<span class="file-attachment-size">' + esc(fObj.meta) + '</span>' +
              '</div>' +
              '<button type="button" class="file-rm-btn" data-act="rm-file" data-idx="' + idx + '" aria-label="Убрать файл ' + esc(fObj.name) + '">' +
                IC.icon("close", 14) +
              '</button>' +
            '</div>'
          );
        }).join("") +
      '</div>'
    ) : '';

    var attachPop = state.attachOpen ? (
      '<div class="composer-popover-panel">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<strong>Прикрепить материалы' + (proj ? (' (' + esc(proj.title) + ')') : '') + '</strong>' +
          '<button type="button" class="btn-ghost" data-act="toggle-attach">Закрыть</button>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          '<button type="button" class="btn-secondary" data-act="add-file" data-file="routes/schedule.ts" data-meta="2.4 КБ · TypeScript">routes/schedule.ts</button>' +
          '<button type="button" class="btn-secondary" data-act="add-file" data-file="middleware/auth.ts" data-meta="1.8 КБ · TypeScript">middleware/auth.ts</button>' +
          '<button type="button" class="btn-secondary" data-act="add-file" data-file="bot/system_prompt.yaml" data-meta="1.1 КБ · YAML">bot/system_prompt.yaml</button>' +
        '</div>' +
      '</div>'
    ) : '';

    var modeMenuPop = state.modeMenuOpen ? (
      '<div class="composer-popover-panel">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<strong>Выберите режим работы агента</strong>' +
          '<button type="button" class="btn-ghost" data-act="toggle-mode-menu">Закрыть</button>' +
        '</div>' +
        '<button type="button" class="mode-option-btn ' + (chat.analysisMode === "fast" ? "active" : "") + '" data-act="set-mode" data-mode="fast">' +
          '<span>Быстрый ответ (по текущим файлам и логам)</span><span class="meta-text">Анализ</span>' +
        '</button>' +
        '<button type="button" class="mode-option-btn ' + (chat.analysisMode === "deep" ? "active" : "") + '" data-act="set-mode" data-mode="deep">' +
          '<span>Глубокий анализ кода и логов</span><span class="meta-text">Анализ + патч</span>' +
        '</button>' +
        '<button type="button" class="mode-option-btn ' + (chat.analysisMode === "stand" ? "active" : "") + '" data-act="set-mode" data-mode="stand" ' + (standBroken ? "disabled" : "") + '>' +
          '<span>Активная проба стенда</span>' +
          '<span class="meta-text">' + (standBroken ? "Недоступно при сбое стенда" : "Стенд (M3)") + '</span>' +
        '</button>' +
      '</div>'
    ) : '';

    var rightControl = running ? (
      '<button type="button" class="btn-primary" data-act="stop-op">' + IC.stop + '<span>Остановить</span></button>'
    ) : (
      '<button type="button" class="btn-primary" data-act="send-msg">' + IC.send + '<span>Отправить</span></button>'
    );

    return (
      '<div class="composer-card">' +
        '<textarea class="composer-input" id="s3Prompt" rows="2" placeholder="' +
          (standBroken
            ? "Стенд недоступен для активных проб - вы можете обсуждать код, логи и готовить отчет..."
            : "Поставьте задачу агенту: проверьте уязвимость, сравните логи или запросите патч...") +
        '">' + esc(chat.draft) + '</textarea>' +
        filesHtml +
        attachPop +
        modeMenuPop +
        '<div class="composer-footer">' +
          '<div class="composer-tools-left">' +
            '<button type="button" class="btn-ghost ' + (state.attachOpen ? "active" : "") + '" data-act="toggle-attach">' + IC.clip + '<span>Материалы</span></button>' +
            '<button type="button" class="btn-ghost ' + (state.modeMenuOpen ? "active" : "") + '" data-act="toggle-mode-menu">' +
              '<span>' + esc(modeLabels[chat.analysisMode]) + '</span>' +
              IC.icon("chevronDown", 15) +
            '</button>' +
            (standBroken ? '<span class="composer-stand-warn">Пробы стенда заблокированы</span>' : '') +
          '</div>' +
          '<div class="composer-tools-right">' +
            '<button type="button" class="btn-ghost ' + (state.voiceOn ? "active" : "") + '" data-act="toggle-voice" aria-label="Голосовой ввод" title="Голосовой ввод">' +
              IC.mic + (state.voiceOn ? '<span>Запись...</span>' : '') +
            '</button>' +
            rightControl +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function findSelectedFinding(chat) {
    var out = null;
    chat.messages.forEach(function (m) {
      if (m.findings) {
        m.findings.forEach(function (f) {
          if (f.id === chat.selectedFindingId) out = f;
        });
      }
    });
    return out;
  }

  function renderDiffViewer(finding, versionLabel) {
    var bodyHtml = "";
    if (state.diffViewMode === "split") {
      var leftLines = finding.diffLines.filter(function (dl) { return dl.type !== "add"; });
      var rightLines = finding.diffLines.filter(function (dl) { return dl.type !== "del"; });
      bodyHtml = (
        '<div class="diff-side-grid">' +
          '<div class="diff-side-col">' +
            '<div class="diff-side-banner">Исходный код (' + esc(versionLabel) + ')</div>' +
            '<div class="diff-lines">' +
              leftLines.map(function (dl) {
                return (
                  '<div class="diff-line ' + dl.type + '">' +
                    '<span class="diff-ln">' + (dl.lnOld || "") + '</span>' +
                    '<span class="diff-sign">' + (dl.type === "del" ? "-" : " ") + '</span>' +
                    '<span class="diff-code">' + esc(dl.text) + '</span>' +
                  '</div>'
                );
              }).join("") +
            '</div>' +
          '</div>' +
          '<div class="diff-side-col">' +
            '<div class="diff-side-banner">Предложено (не применено)</div>' +
            '<div class="diff-lines">' +
              rightLines.map(function (dl) {
                return (
                  '<div class="diff-line ' + dl.type + '">' +
                    '<span class="diff-ln">' + (dl.lnNew || "") + '</span>' +
                    '<span class="diff-sign">' + (dl.type === "add" ? "+" : " ") + '</span>' +
                    '<span class="diff-code">' + esc(dl.text) + '</span>' +
                  '</div>'
                );
              }).join("") +
            '</div>' +
          '</div>' +
        '</div>'
      );
    } else {
      bodyHtml = (
        '<div class="diff-lines">' +
          finding.diffLines.map(function (dl) {
            var sign = dl.type === "add" ? "+" : (dl.type === "del" ? "-" : " ");
            return (
              '<div class="diff-line ' + dl.type + '">' +
                '<span class="diff-ln">' + (dl.lnNew || dl.lnOld || "") + '</span>' +
                '<span class="diff-sign">' + sign + '</span>' +
                '<span class="diff-code">' + esc(dl.text) + '</span>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      );
    }

    return (
      '<div class="diff-editor-card">' +
        '<div class="diff-editor-head">' +
          '<span class="diff-file-meta">' + esc(finding.location) + ' · ' + esc(versionLabel) + '</span>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<div class="segmented-control" role="tablist">' +
              '<button type="button" class="seg-opt ' + (state.diffViewMode === "unified" ? "active" : "") + '" data-act="diff-mode" data-dmode="unified">Единый дифф</button>' +
              '<button type="button" class="seg-opt ' + (state.diffViewMode === "split" ? "active" : "") + '" data-act="diff-mode" data-dmode="split">Было / Стало</button>' +
            '</div>' +
            '<button type="button" class="btn-ghost" data-act="copy-diff">' +
              (state.copiedDiff ? IC.ok : IC.copy) +
              '<span>' + (state.copiedDiff ? "Скопировано" : "Копировать") + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>'
    );
  }

  function renderTechPanel(chat, proj) {
    if (chat.techMode === "collapsed") return "";

    var panelCls = "tech-panel" + (state.techFullscreen ? " fullscreen" : "");
    var widthAttr = state.techFullscreen ? "" : (' style="width:' + state.techWidthPct + '%;"');

    var headControls = (
      '<div style="display:flex;align-items:center;gap:4px;">' +
        '<button type="button" class="btn-ghost" data-act="toggle-fullscreen" aria-label="На весь экран" title="' + (state.techFullscreen ? "Выйти из полного экрана" : "На весь экран") + '">' +
          (state.techFullscreen ? IC.shrink : IC.expand) +
        '</button>' +
        '<button type="button" class="btn-ghost" data-act="close-tech" aria-label="Закрыть панель" title="Закрыть панель">' + IC.close + '</button>' +
      '</div>'
    );

    if (chat.techMode === "finding") {
      var fin = findSelectedFinding(chat);
      if (!fin) return "";
      if (fin.detailKind === "brief") {
        // Пропорциональная компактная панель для краткой находки (без раздувания)
        return (
          '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Краткая карточка находки">' +
            '<div class="tech-head">' +
              '<div class="tech-title-wrap">' +
                '<span class="sev-indicator ' + fin.severityClass + '">' + IC.icon(fin.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(fin.severity) + '</span></span>' +
                '<h2 class="tech-title">' + esc(fin.title) + '</h2>' +
              '</div>' +
              headControls +
            '</div>' +
            '<div class="tech-body">' +
              '<div class="meta-text">Файл: <code>' + esc(fin.location) + '</code> · ' + esc(fin.status) + '</div>' +
              '<div style="color:var(--ink-secondary); font-size:var(--text-body);">' + esc(fin.summary) + '</div>' +
              '<div>' +
                '<div class="field-label">Предлагаемая замена (кратко)</div>' +
                '<pre class="code-block-plain">' + esc(fin.diffLines.filter(function (l) { return l.type !== "ctx"; }).map(function (l) { return (l.type === "del" ? "- " : "+ ") + l.text.trim(); }).join("\n")) + '</pre>' +
              '</div>' +
              '<div>' +
                '<div class="field-label">Воспроизведение в v1.2 (PoC)</div>' +
                '<pre class="code-block-plain">' + esc(fin.poc) + '</pre>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;">' +
                '<button type="button" class="btn-primary" data-act="open-in-diff-editor">Открыть в редакторе диффа</button>' +
                (chat.hasReport && state.role !== "partner"
                  ? '<button type="button" class="btn-secondary" data-act="attach-report-toast">' + IC.report + '<span>Добавить в отчет</span></button>'
                  : '') +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }

      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Редактор диффа и доказательство">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap">' +
              '<span class="sev-indicator ' + fin.severityClass + '">' + IC.icon(fin.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(fin.severity) + '</span></span>' +
              '<h2 class="tech-title">' + esc(fin.title) + '</h2>' +
            '</div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div style="color:var(--ink-secondary); font-size:var(--text-ui);">' + esc(fin.summary) + '</div>' +
            renderDiffViewer(fin, chat.pinnedVersion) +
            '<div>' +
              '<div class="field-label">Подтверждение уязвимости (PoC на ' + esc(chat.pinnedVersion) + ')</div>' +
              '<pre class="code-block-plain">' + esc(fin.poc) + '</pre>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:10px;">' +
              '<button type="button" class="btn-primary" data-act="toggle-stand">' + IC.stand + '<span>Проверить на стенде</span></button>' +
              (chat.hasReport && state.role !== "partner"
                ? '<button type="button" class="btn-secondary" data-act="attach-report-toast">' + IC.report + '<span>Добавить в отчет</span></button>'
                : '') +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "stand") {
      if (state.errorActive || (proj && proj.standStatus === "error")) {
        return (
          '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Состояние стенда">' +
            '<div class="tech-head">' +
              '<div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title">Стенд · ' + esc(proj ? proj.title : "") + '</h2></div>' +
              headControls +
            '</div>' +
            '<div class="tech-body">' +
              '<div class="run-status-block" style="border-color:var(--crit-border); background:var(--crit-bg);">' +
                '<div class="run-header"><strong>Не удалось подключиться к стенду ' + esc(proj ? proj.targetUrl : "") + '</strong></div>' +
                '<div style="color:var(--ink-secondary);">Изолированный контейнер недоступен по порту 3000. Вы можете продолжать анализ ранее собранных логов, просмотр кода и подготовку отчета слева.</div>' +
                '<div><button type="button" class="btn-primary" data-act="recover-error">Повторить подключение</button></div>' +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }

      var standMap = {
        idor: {
          method: "GET", path: "/api/group/14", auth: "Токен студента (группа 11)",
          status: "200 OK · 38 мс",
          headers: "Content-Type: application/json\nX-Sandbox-Version: v1.2",
          body: '{\n  "warning": "Утечка расписания чужой группы (IDOR подтвержден)",\n  "group": 14,\n  "records": 24\n}'
        },
        jwt: {
          method: "POST", path: "/api/admin/users", auth: "Поддельный JWT (alg=none)",
          status: "200 OK · 41 мс",
          headers: "Content-Type: application/json\nX-Auth-Mode: unverified_decode",
          body: '{\n  "warning": "Принят неподписанный токен (критичная эскалация прав)",\n  "role": "admin",\n  "usersReturned": 118\n}'
        },
        valid: {
          method: "GET", path: "/api/group/11", auth: "Токен студента (группа 11)",
          status: "200 OK · 29 мс",
          headers: "Content-Type: application/json\nX-Sandbox-Version: v1.2",
          body: '{\n  "group": 11,\n  "status": "Штатный доступ к собственному расписанию"\n}'
        }
      };
      var curReq = standMap[state.standPreset] || standMap.idor;
      var shownResp = state.standCustomResp || curReq;

      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Интерактивный стенд">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title">Интерактивный стенд · ' + esc(proj ? proj.title : "") + ' (' + esc(chat.pinnedVersion) + ')</h2></div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div class="stand-builder">' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
                '<label class="field-label" style="margin:0;" for="s3StandPreset">Сценарий пробы:</label>' +
                '<select class="field-select" id="s3StandPreset" style="flex:1; min-width:220px;">' +
                  '<option value="idor" ' + (state.standPreset === "idor" ? "selected" : "") + '>Проба F-01: Чужое расписание (GET /api/group/14)</option>' +
                  '<option value="jwt" ' + (state.standPreset === "jwt" ? "selected" : "") + '>Проба F-02: Подделка JWT alg=none (POST /api/admin/users)</option>' +
                  '<option value="valid" ' + (state.standPreset === "valid" ? "selected" : "") + '>Контроль: Свое расписание (GET /api/group/11)</option>' +
                '</select>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
                '<input type="text" class="field-input" style="flex:1;min-width:200px;font-family:var(--font-mono);" value="' + esc(curReq.method + " " + curReq.path) + '" readonly />' +
                '<span class="meta-text">' + esc(curReq.auth) + '</span>' +
                '<button type="button" class="btn-primary" data-act="execute-stand-req">Отправить запрос</button>' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
                '<span class="field-label" style="margin:0;">Ответ стенда: <strong>' + esc(shownResp.status) + '</strong></span>' +
                '<button type="button" class="btn-link" data-act="attach-report-toast">Зафиксировать в отчете</button>' +
              '</div>' +
              '<pre class="code-block-plain">' + esc(shownResp.headers + "\n\n" + shownResp.body) + '</pre>' +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    // techMode === "logs" (явная принадлежность всех логов к Порталу колледжа v1.2 + сортировка)
    var filteredLogs = state.logs.filter(function (l) {
      if (chat.logsPeriod === "09_10" && l.period !== "09_10") return false;
      if (chat.logsSource !== "all" && l.source !== chat.logsSource) return false;
      if (chat.logsQuery && l.raw.toLowerCase().indexOf(chat.logsQuery.toLowerCase()) === -1) return false;
      return true;
    }).slice().sort(function (a, b) {
      return state.logsSortAsc ? a.time.localeCompare(b.time) : b.time.localeCompare(a.time);
    });

    return (
      '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Журнал событий">' +
        '<div class="tech-head">' +
          '<div class="tech-title-wrap">' + IC.logs + '<h2 class="tech-title">Журнал событий · ' + esc(proj ? proj.title : chat.pinnedVersion) + ' (' + esc(chat.pinnedVersion) + ')</h2></div>' +
          headControls +
        '</div>' +
        '<div class="tech-body">' +
          '<div class="logs-toolbar">' +
            '<input type="text" class="field-input" style="flex:1;min-width:170px;" id="s3LogSearch" placeholder="Поиск по событиям..." value="' + esc(chat.logsQuery) + '" />' +
            '<select class="field-select" id="s3LogSource" aria-label="Фильтр по узлу">' +
              '<option value="all" ' + (chat.logsSource === "all" ? "selected" : "") + '>Все узлы Портала v1.2</option>' +
              '<option value="api-gw-portal-v12" ' + (chat.logsSource === "api-gw-portal-v12" ? "selected" : "") + '>api-gw-portal-v12</option>' +
              '<option value="auth-svc-portal-v12" ' + (chat.logsSource === "auth-svc-portal-v12" ? "selected" : "") + '>auth-svc-portal-v12</option>' +
              '<option value="sandbox-runner-v12" ' + (chat.logsSource === "sandbox-runner-v12" ? "selected" : "") + '>sandbox-runner-v12</option>' +
            '</select>' +
            '<select class="field-select" id="s3LogPeriod" aria-label="Временной диапазон">' +
              '<option value="09_10" ' + (chat.logsPeriod === "09_10" ? "selected" : "") + '>09:00-10:00 OMST</option>' +
              '<option value="24h" ' + (chat.logsPeriod === "24h" ? "selected" : "") + '>За 24 часа</option>' +
            '</select>' +
            '<button type="button" class="btn-ghost" data-act="export-logs-toast">' + IC.download + '<span>Выгрузить</span></button>' +
          '</div>' +
          '<div class="segmented-control" role="tablist" style="align-self:flex-start;">' +
            '<button type="button" class="seg-opt ' + (chat.logsTab === "raw" ? "active" : "") + '" data-act="logs-tab" data-tab="raw">Исходные обезличенные события</button>' +
            '<button type="button" class="seg-opt ' + (chat.logsTab === "agent" ? "active" : "") + '" data-act="logs-tab" data-tab="agent">Выводы и группировка агента</button>' +
          '</div>' +
          '<table class="data-table">' +
            '<thead><tr>' +
              '<th><button type="button" class="btn-ghost" style="height:26px;padding:0 4px;" data-act="toggle-log-sort">Время ' + (state.logsSortAsc ? "^" : "v") + '</button></th>' +
              '<th>Узел (' + esc(chat.pinnedVersion) + ')</th>' +
              '<th>' + (chat.logsTab === "raw" ? "Исходное событие сенсора" : "Интерпретация агента") + '</th>' +
              '<th>Действие</th>' +
            '</tr></thead>' +
            '<tbody>' +
              (filteredLogs.length ? filteredLogs.map(function (l) {
                var isExp = chat.expandedLogId === l.id;
                var mainRow = (
                  '<tr>' +
                    '<td><code>' + esc(l.time) + '</code></td>' +
                    '<td><code>' + esc(l.source) + '</code></td>' +
                    '<td><code>' + esc(chat.logsTab === "raw" ? l.raw : l.agentNote) + '</code></td>' +
                    '<td><button type="button" class="btn-link" data-act="toggle-log-row" data-lid="' + l.id + '">' + (isExp ? "Свернуть" : "Раскрыть") + '</button></td>' +
                  '</tr>'
                );
                var detailRow = isExp ? (
                  '<tr class="log-expanded-row"><td colspan="4">' +
                    '<div><strong style="font-size:var(--text-meta);">Исходные поля события (неизмененные):</strong><pre class="code-block-plain" style="margin-top:6px;">' + esc(l.payload) + '</pre></div>' +
                    (l.aiMissAnnotation ? '<div class="log-ai-annotation">' + esc(l.aiMissAnnotation) + '</div>' : '') +
                    (chat.hasReport && state.role !== "partner"
                      ? '<div style="margin-top:10px;"><button type="button" class="btn-secondary" data-act="attach-report-toast">' + IC.report + '<span>Добавить доказательство в отчет</span></button></div>'
                      : '') +
                  '</td></tr>'
                ) : "";
                return mainRow + detailRow;
              }).join("") : '<tr><td colspan="4">Совпадений не найдено.</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  function renderAgentTurn(m, chat, showTech) {
    if (m.kind === "verification_report") {
      var rows = m.findings.map(function (f) {
        var sel = showTech && chat.techMode === "finding" && chat.selectedFindingId === f.id;
        return (
          '<div class="finding-row-item ' + (sel ? "selected" : "") + '">' +
            '<span class="sev-indicator ' + f.severityClass + '">' + IC.icon(f.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(f.severity) + '</span></span>' +
            '<div class="finding-main">' +
              '<div class="finding-title">' + esc(f.title) + '</div>' +
              '<div class="finding-desc">' + esc(f.summary) + '</div>' +
              '<div class="finding-meta-line">' +
                '<span>Файл: <code>' + esc(f.location) + '</code></span>' +
                '<span style="color:var(--ok-ink);font-weight:500;">' + esc(f.status) + '</span>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn-link" data-act="open-finding" data-fid="' + f.id + '">' +
              (f.detailKind === "diff" ? "Редактор диффа" : "Подробнее") +
            '</button>' +
          '</div>'
        );
      }).join("");

      return (
        '<div class="msg-agent-flow">' +
          '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span><span class="run-id">' + esc(m.runId) + '</span></div>' +
          '<div class="msg-prose">' + esc(m.summaryText) + '</div>' +
          '<div class="agent-audit-summary">' +
            '<div><span class="audit-stat-label">Проверено маршрутов и политик</span><span class="audit-stat-value">' + m.checksTotal + '</span></div>' +
            '<div><span class="audit-stat-label">Критичных находок</span><span class="audit-stat-value" style="color:var(--crit-ink);">' + m.criticalCount + '</span></div>' +
            '<div><span class="audit-stat-label">Высоких находок</span><span class="audit-stat-value" style="color:var(--high-ink);">' + m.highCount + '</span></div>' +
            '<div><span class="audit-stat-label">Подтверждено в v1.2 (PoC)</span><span class="audit-stat-value">' + m.confirmedPocCount + '</span></div>' +
          '</div>' +
          '<div class="findings-section-title">Подтвержденные находки</div>' +
          '<div class="findings-list">' + rows + '</div>' +
          '<div class="patch-proposal-block"><strong>Предложенные исправления:</strong> ' + esc(m.patchProposalNote) + '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="msg-agent-flow">' +
        '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span></div>' +
        '<div class="msg-prose">' + esc(m.text) + '</div>' +
      '</div>'
    );
  }

  function render() {
    document.getElementById("presetSelect").value = state.preset;
    document.getElementById("roleSelect").value = state.role;

    var chat = state.chats[state.activeChatId];
    var proj = chat.projectId ? state.projects.find(function (p) { return p.id === chat.projectId; }) : null;
    var showTech = chat.techMode !== "collapsed";
    var hideChat = showTech && state.techFullscreen;
    var isEmpty = chat.messages.length === 0 && !chat.opStage;

    var chatPaneHtml = "";
    if (!hideChat) {
      if (isEmpty) {
        // Не дублируем название проекта и версию, которые уже есть в верхней полосе!
        chatPaneHtml = (
          '<section class="chat-stage" aria-label="Новый чат">' +
            '<div class="empty-stage">' +
              '<div class="empty-inner">' +
                '<div class="empty-headline">' +
                  '<h1>' + (proj ? "Что проверить в этой сборке?" : "Новая рабочая сессия") + '</h1>' +
                  '<p>' + (proj ? "Опишите сценарий проверки безопасности, прикрепите фрагменты кода или запустите пробу изолированного модуля." : "Задайте вопрос по безопасности, приложите конфигурацию или выберите режим анализа.") + '</p>' +
                '</div>' +
                renderComposer(chat, proj) +
              '</div>' +
            '</div>' +
          '</section>'
        );
      } else {
        var streamHtml = chat.messages.map(function (m) {
          if (m.kind === "user") {
            return (
              '<div class="msg-user-wrap">' +
                '<div class="msg-user-bubble">' +
                  '<div class="msg-meta-row"><span class="msg-author">Вы</span><span>' + esc(m.time) + '</span></div>' +
                  '<div class="msg-prose">' + esc(m.text) + '</div>' +
                '</div>' +
              '</div>'
            );
          }
          return renderAgentTurn(m, chat, showTech);
        }).join("");

        var opHtml = "";
        if (chat.opStage === "running") {
          opHtml = (
            '<div class="run-status-block">' +
              '<div class="run-header">' +
                '<span><span class="run-id">#ПР-096</span> · Дополнительная проверка политики CORS и заголовков</span>' +
                '<span class="meta-text">Шаг 2 из 3 (новая отдельная проба)</span>' +
              '</div>' +
              '<div class="run-steps">' +
                '<div class="run-step-row">' + IC.ok + '<span>1. Допуск стенда v1.2 подтвержден</span></div>' +
                '<div class="run-step-row">' + IC.signal + '<span>2. Проверка CORS Origin и политик Cookie...</span></div>' +
                '<div class="run-step-row"><span style="width:18px;text-align:center;">-</span><span>3. Формирование отчета по #ПР-096</span></div>' +
              '</div>' +
            '</div>'
          );
        } else if (chat.opStage === "completed") {
          opHtml = (
            '<div class="run-status-block">' +
              '<div class="run-header">' +
                '<span><span class="run-id">#ПР-096</span> · Дополнительная проверка CORS и заголовков завершена</span>' +
                '<span class="meta-text" style="color:var(--ok-ink); font-weight:600;">Новых проблем в CORS не найдено</span>' +
              '</div>' +
              '<div class="previous-defects-status">' +
                '<strong>Состояние ранее найденных дефектов (#ПР-094, сборка v1.2):</strong>' +
                '<span>• F-02 (Крит.): JWT с alg=none - не исправлен (ожидает патч в v1.3, ре-тест не проводился)</span>' +
                '<span>• F-01 (Выс.): IDOR расписания - не исправлен (ожидает патч в v1.3, ре-тест не проводился)</span>' +
              '</div>' +
            '</div>'
          );
        }

        chatPaneHtml = (
          '<section class="chat-stage" aria-label="Диалог">' +
            '<div class="dialog-scroll">' +
              '<div class="dialog-column">' +
                streamHtml +
                opHtml +
              '</div>' +
            '</div>' +
            '<div class="composer-dock">' +
              renderComposer(chat, proj) +
            '</div>' +
          '</section>'
        );
      }
    }

    var handleHtml = (showTech && !state.techFullscreen)
      ? '<div class="split-handle" id="s3SplitHandle" role="separator" aria-orientation="vertical" title="Потяните для изменения ширины"></div>'
      : '';

    document.getElementById("stage3Root").innerHTML = (
      renderRail() +
      '<main class="stage-main">' +
        renderContextBar(chat, proj) +
        '<div class="w1-split">' +
          chatPaneHtml +
          handleHtml +
          renderTechPanel(chat, proj) +
        '</div>' +
      '</main>'
    );

    if (chat.opStage) {
      var ds = document.querySelector(".dialog-scroll");
      if (ds) ds.scrollTop = ds.scrollHeight;
    }
  }

  document.addEventListener("mousedown", function (e) {
    if (e.target && e.target.id === "s3SplitHandle") {
      state.resizing = true;
      e.preventDefault();
    }
  });
  document.addEventListener("mousemove", function (e) {
    if (!state.resizing) return;
    var split = document.querySelector(".w1-split");
    if (!split) return;
    var rect = split.getBoundingClientRect();
    var pct = Math.round(((rect.right - e.clientX) / rect.width) * 100);
    if (pct < 28) pct = 28;
    if (pct > 75) pct = 75;
    state.techWidthPct = pct;
    var panel = document.querySelector(".tech-panel");
    if (panel) panel.style.width = pct + "%";
  });
  document.addEventListener("mouseup", function () {
    state.resizing = false;
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "s3Prompt") {
      var ta = e.target;
      state.chats[state.activeChatId].draft = ta.value;
      ta.style.height = "auto";
      ta.style.height = Math.min(ta.scrollHeight, 190) + "px";
    } else if (e.target.id === "s3LogSearch") {
      state.chats[state.activeChatId].logsQuery = e.target.value;
      render();
      var elSearch = document.getElementById("s3LogSearch");
      if (elSearch) {
        elSearch.focus();
        elSearch.setSelectionRange(elSearch.value.length, elSearch.value.length);
      }
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id === "presetSelect") {
      applyPreset(e.target.value);
      render();
    } else if (e.target.id === "roleSelect") {
      state.role = e.target.value;
      render();
    } else if (e.target.id === "s3LogSource") {
      state.chats[state.activeChatId].logsSource = e.target.value;
      render();
    } else if (e.target.id === "s3LogPeriod") {
      state.chats[state.activeChatId].logsPeriod = e.target.value;
      render();
    } else if (e.target.id === "s3StandPreset") {
      state.standPreset = e.target.value;
      state.standCustomResp = null;
      render();
    }
  });

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");
    var chat = state.chats[state.activeChatId];

    if (act === "toggle-rail") {
      state.railCollapsed = !state.railCollapsed;
      state.railFlyoutProjId = null;
    } else if (act === "toggle-flyout") {
      var fpId = el.getAttribute("data-proj");
      state.railFlyoutProjId = state.railFlyoutProjId === fpId ? null : fpId;
    } else if (act === "close-flyout") {
      state.railFlyoutProjId = null;
    } else if (act === "toggle-projects") state.projectsOpen = !state.projectsOpen;
    else if (act === "toggle-recent") state.recentOpen = !state.recentOpen;
    else if (act === "toggle-proj") {
      var pid = el.getAttribute("data-proj");
      state.expandedProjects[pid] = !state.expandedProjects[pid];
    } else if (act === "new-free") {
      applyPreset("new_free");
    } else if (act === "open-chat") {
      state.activeChatId = el.getAttribute("data-chat");
      state.railFlyoutProjId = null;
      state.techFullscreen = false;
      state.errorActive = false;
      var opened = state.chats[state.activeChatId];
      if (opened.id === "chat-new-proj") state.preset = "new_project";
      else if (opened.id === "chat-new-free") state.preset = "new_free";
      else if (opened.techMode === "collapsed") state.preset = "active_dialog";
      else state.preset = "tech_diff";
    } else if (act === "toggle-conn") {
      state.connOpen = !state.connOpen;
    } else if (act === "save-conn") {
      var p = state.projects.find(function (pr) { return pr.id === chat.projectId; });
      p.targetUrl = document.getElementById("s3TargetUrl").value;
      p.runtimeType = document.getElementById("s3Runtime").value;
      state.connOpen = false;
      toast("Настройки подключения обновлены.");
    } else if (act === "toggle-logs") {
      chat.techMode = chat.techMode === "logs" ? "collapsed" : "logs";
      state.techFullscreen = false;
      if (chat.techMode === "logs") { state.techWidthPct = 60; state.preset = "tech_logs"; }
      else state.preset = "active_dialog";
    } else if (act === "toggle-stand") {
      chat.techMode = chat.techMode === "stand" ? "collapsed" : "stand";
      state.techFullscreen = false;
      if (chat.techMode === "stand") { state.techWidthPct = 56; state.preset = "tech_stand"; }
      else state.preset = "active_dialog";
    } else if (act === "open-finding") {
      chat.selectedFindingId = el.getAttribute("data-fid");
      chat.techMode = "finding";
      state.techFullscreen = false;
      state.copiedDiff = false;
      state.techWidthPct = chat.selectedFindingId === "f-jwt" ? 34 : 56;
      state.preset = chat.selectedFindingId === "f-jwt" ? "tech_brief" : "tech_diff";
    } else if (act === "open-in-diff-editor") {
      state.techWidthPct = 56;
      state.diffViewMode = "split";
      state.techFullscreen = false;
      var fObjCur = findSelectedFinding(chat);
      if (fObjCur) fObjCur.detailKind = "diff";
    } else if (act === "diff-mode") {
      state.diffViewMode = el.getAttribute("data-dmode");
    } else if (act === "toggle-fullscreen") {
      state.techFullscreen = !state.techFullscreen;
    } else if (act === "close-tech") {
      chat.techMode = "collapsed";
      state.techFullscreen = false;
      state.preset = "active_dialog";
    } else if (act === "copy-diff") {
      state.copiedDiff = true;
      toast("Код диффа скопирован.");
    } else if (act === "logs-tab") {
      chat.logsTab = el.getAttribute("data-tab");
    } else if (act === "toggle-log-sort") {
      state.logsSortAsc = !state.logsSortAsc;
    } else if (act === "toggle-log-row") {
      var lid = el.getAttribute("data-lid");
      chat.expandedLogId = chat.expandedLogId === lid ? null : lid;
    } else if (act === "execute-stand-req") {
      toast("Запрос отправлен в изолированный стенд (" + state.standPreset.toUpperCase() + ").");
    } else if (act === "recover-error") {
      state.errorActive = false;
      state.projects[0].standStatus = "connected";
      state.preset = "tech_stand";
      toast("Подключение к стенду восстановлено.");
    } else if (act === "toggle-attach") {
      state.attachOpen = !state.attachOpen;
      state.modeMenuOpen = false;
    } else if (act === "toggle-mode-menu") {
      state.modeMenuOpen = !state.modeMenuOpen;
      state.attachOpen = false;
    } else if (act === "set-mode") {
      chat.analysisMode = el.getAttribute("data-mode");
      state.modeMenuOpen = false;
    } else if (act === "add-file") {
      var fn = el.getAttribute("data-file");
      var fmeta = el.getAttribute("data-meta");
      if (!chat.attachments.some(function (a) { return a.name === fn; })) {
        chat.attachments.push({ name: fn, meta: fmeta });
      }
      state.attachOpen = false;
    } else if (act === "rm-file") {
      chat.attachments.splice(Number(el.getAttribute("data-idx")), 1);
    } else if (act === "toggle-voice") {
      state.voiceOn = !state.voiceOn;
      if (!state.voiceOn) chat.draft = (chat.draft ? chat.draft + " " : "") + "Проверь политику CORS для сборки v1.2";
    } else if (act === "send-msg") {
      var ta = document.getElementById("s3Prompt");
      var val = (ta ? ta.value : chat.draft).trim();
      if (!val) return;
      chat.draft = "";
      state.attachOpen = false;
      state.modeMenuOpen = false;
      chat.messages.push({ id: "u-" + Date.now(), kind: "user", author: "Вы", time: "Сейчас", text: val });
      chat.opStage = "running";
      state.preset = "op_running";
    } else if (act === "stop-op") {
      chat.opStage = null;
      state.preset = "active_dialog";
      toast("Выполнение проверки остановлено.");
    } else if (act === "defer-notice") {
      toast("Разделы W2-W4 будут оформлены после приемки W1.");
    } else if (act === "search-toast") {
      toast("Поиск по проектам и сессиям.");
    } else if (act === "attach-report-toast") {
      toast("Доказательство привязано к отчету W3.");
    } else if (act === "export-logs-toast") {
      toast("Выгружен обезличенный журнал Портала v1.2.");
    }

    render();
  });

  applyPreset("tech_diff");
  render();
})();
