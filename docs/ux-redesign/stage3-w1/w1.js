(function () {
  var IC = window.CS_ICONS;

  var state = {
    preset: "tech_diff",
    role: "l1", // l1 | l2 | partner
    railCollapsed: false,
    projectsOpen: true,
    recentOpen: true,
    expandedProjects: { "proj-portal": true, "proj-bot": true },
    activeChatId: "chat-portal-auth",
    connOpen: false,
    attachOpen: false,
    voiceOn: false,
    techWidthPct: 52,
    techFullscreen: false,
    resizing: false,
    copiedDiff: false,
    errorActive: false,

    users: {
      l1: { initials: "АП", name: "Антон Петров", subtitle: "Стажер L1 · смена 1" },
      l2: { initials: "ДМ", name: "Дмитрий Морозов", subtitle: "Старший эксперт L2" },
      partner: { initials: "ЕС", name: "Елена Соколова", subtitle: "Заказчик · Разработчик ПО" }
    },

    projects: [
      {
        id: "proj-portal",
        code: "П-028",
        title: "Портал колледжа",
        targetUrl: "https://sandbox-portal.omsk-edu.local",
        runtimeType: "URL + Docker",
        standStatus: "connected"
      },
      {
        id: "proj-bot",
        code: "П-034",
        title: "Чат-бот аптеки (NDA закрытый заказ)",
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
        title: "Проверка системного промпта и маршрутов",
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
        title: "Аудит авторизации и разграничения прав",
        analysisMode: "deep",
        attachments: ["routes/schedule.ts", "middleware/auth.ts"],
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
            author: "КиберЩит",
            time: "09:15",
            summaryText: "Проверка авторизации и маршрутов расписания для сборки v1.2 завершена.",
            checkedScope: "Маршруты API, проверка подписи JWT, политика заголовков",
            checksTotal: 4,
            criticalCount: 2,
            confirmedPocCount: 2,
            nextStepText: "Откройте дифф для просмотра предлагаемой правки, перепроверьте маршрут на стенде и приложите доказательства к отчету.",
            findings: [
              {
                id: "f-idor",
                severity: "Крит.",
                detailKind: "diff",
                title: "Чтение чужого расписания (IDOR)",
                location: "routes/schedule.ts:61",
                status: "PoC подтвержден",
                summary: "Маршрут GET /api/group/:groupId отдает расписание любой учебной группы без сверки groupId текущего пользователя.",
                patchSummary: "Добавить middleware requireAuth и проверку равенства req.user.groupId с запрашиваемым параметром.",
                poc: "GET /api/group/14 (токен группы 11) -> HTTP 200 OK, получены 24 записи другой группы.",
                diffLines: [
                  { ln: 59, type: "ctx", text: "import { db } from '../db';" },
                  { ln: 60, type: "ctx", text: "" },
                  { ln: 61, type: "del", text: "router.get('/group/:groupId', (req, res) => {" },
                  { ln: 62, type: "del", text: "  return res.json(db.getSchedule(req.params.groupId));" },
                  { ln: 63, type: "del", text: "});" },
                  { ln: 61, type: "add", text: "router.get('/group/:groupId', requireAuth, (req, res) => {" },
                  { ln: 62, type: "add", text: "  if (req.user.role !== 'admin' && req.user.groupId !== req.params.groupId) {" },
                  { ln: 63, type: "add", text: "    return res.status(403).json({ error: 'forbidden_group' });" },
                  { ln: 64, type: "add", text: "  }" },
                  { ln: 65, type: "add", text: "  return res.json(db.getSchedule(req.params.groupId));" },
                  { ln: 66, type: "add", text: "});" },
                  { ln: 67, type: "ctx", text: "" },
                  { ln: 68, type: "ctx", text: "export default router;" }
                ]
              },
              {
                id: "f-jwt",
                severity: "Крит.",
                detailKind: "brief",
                title: "Принятие JWT с алгоритмом none",
                location: "middleware/auth.ts:28",
                status: "PoC подтвержден",
                summary: "Используется jwt.decode без верификации криптографической подписи, что позволяет подделать роль admin.",
                patchSummary: "Заменить jwt.decode на jwt.verify с жестким списком алгоритмов ['HS256'].",
                poc: "Authorization: Bearer eyJhbGciOiJub25lIn0... -> HTTP 200 OK на POST /api/admin/users.",
                diffLines: [
                  { ln: 26, type: "ctx", text: "export function parseAuthHeader(token: string) {" },
                  { ln: 27, type: "del", text: "  const payload = jwt.decode(token);" },
                  { ln: 28, type: "add", text: "  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });" },
                  { ln: 29, type: "ctx", text: "  return payload;" },
                  { ln: 30, type: "ctx", text: "}" }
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
            text: "Какой заголовок нужно добавить для защиты от clickjacking в типовом конфиге веб-шлюза?"
          },
          {
            id: "r2",
            kind: "prose",
            author: "КиберЩит",
            time: "08:50",
            text: "Добавьте X-Frame-Options: SAMEORIGIN и директиву frame-ancestors 'self' в Content-Security-Policy. Внутри блока server в nginx это задается строкой add_header X-Frame-Options \"SAMEORIGIN\" always;."
          }
        ]
      }
    },

    logs: [
      {
        id: "log-1",
        time: "09:12:11",
        source: "sandbox-portal",
        period: "09_10",
        raw: "GET /api/group/14 user_group=11 status=200 bytes=4182",
        payload: "src=10.14.0.8 dst=sandbox-portal:3000 method=GET path=/api/group/14 status=200 user_group=11 [PII: masked]",
        agentNote: "Подтверждено воспроизведение чтения чужого расписания (F-01)",
        aiMissAnnotation: null
      },
      {
        id: "log-2",
        time: "09:14:22",
        source: "proxy-edge",
        period: "09_10",
        raw: "canary_probe: POST /auth TLS_HANDSHAKE_ERR status=502",
        payload: "node=proxy-edge-015 probe=canary-04 path=/auth err=SSL_do_handshake_expired status=502",
        agentNote: "Модель отнесла запись к фону по правилу #12",
        aiMissAnnotation: "Аннотация проверки качества (отдельно от исходной записи): модель ошибочно пометила контрольный маяк Canary как фоновый шум."
      },
      {
        id: "log-3",
        time: "09:13:05",
        source: "sandbox-portal",
        period: "09_10",
        raw: "POST /api/admin/users jwt_alg=none status=200",
        payload: "src=10.14.0.8 dst=sandbox-portal:3000 method=POST path=/api/admin/users alg=none role_claim=admin status=200",
        agentNote: "Подтверждена подделка неподписанного токена (F-02)",
        aiMissAnnotation: null
      },
      {
        id: "log-4",
        time: "08:10:44",
        source: "collector-m1",
        period: "24h",
        raw: "agent_sync: heartbeat OK interval=60s",
        payload: "node=collector-ou-015 queue_depth=0 dropped=0",
        agentNote: "Штатная телеметрия коллектора",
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
    state.connOpen = false;
    state.attachOpen = false;
    state.techFullscreen = false;
    state.errorActive = false;
    state.projects[0].standStatus = "connected";
    var mainChat = state.chats["chat-portal-auth"];
    mainChat.opStage = null;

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
      state.techWidthPct = 38;
    } else if (preset === "tech_diff") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "finding";
      mainChat.selectedFindingId = "f-idor";
      state.techWidthPct = 52;
    } else if (preset === "tech_logs") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "logs";
      state.techWidthPct = 62;
    } else if (preset === "tech_stand") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "stand";
      state.techWidthPct = 58;
    } else if (preset === "error_state") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "stand";
      state.techWidthPct = 54;
      state.errorActive = true;
      state.projects[0].standStatus = "error";
    } else if (preset === "collapsed_rail") {
      state.activeChatId = "chat-portal-auth";
      mainChat.techMode = "finding";
      mainChat.selectedFindingId = "f-idor";
      state.techWidthPct = 50;
      state.railCollapsed = true;
    }
  }

  function renderRail() {
    var user = state.users[state.role];
    if (state.railCollapsed) {
      return (
        '<aside class="rail collapsed" aria-label="Свернутая навигация">' +
          '<div class="rail-head" style="justify-content:center;">' +
            '<button type="button" class="rail-icon-btn" data-act="toggle-rail" aria-label="Развернуть панель" title="Развернуть панель">' + IC.collapseRight + '</button>' +
          '</div>' +
          '<div class="rail-nav">' +
            '<button type="button" class="rail-link ' + (state.activeChatId === "chat-new-free" ? "active" : "") + '" data-act="new-free" aria-label="Новый чат" title="Новый чат">' + IC.plus + '</button>' +
            '<button type="button" class="rail-link" data-act="defer-notice" aria-label="Задачи" title="Задачи">' + IC.tasks + '</button>' +
            '<button type="button" class="rail-link" data-act="defer-notice" aria-label="Отчёты" title="Отчёты">' + IC.report + '</button>' +
          '</div>' +
          '<div style="flex:1;"></div>' +
          '<div class="rail-foot" style="justify-content:center;">' +
            '<span class="rail-avatar" title="' + esc(user.name) + '">' + esc(user.initials) + '</span>' +
          '</div>' +
        '</aside>'
      );
    }

    var allChats = Object.keys(state.chats).map(function (k) { return state.chats[k]; });
    var projHtml = state.projects.map(function (p) {
      var exp = !!state.expandedProjects[p.id];
      var pChats = allChats.filter(function (c) { return c.projectId === p.id; });
      var listHtml = exp ? (
        '<div class="rail-chat-list">' +
          pChats.map(function (c) {
            var active = state.activeChatId === c.id;
            return (
              '<button type="button" class="rail-chat-item ' + (active ? "active" : "") + '" data-act="open-chat" data-chat="' + c.id + '">' +
                '<span class="rail-chat-title" title="' + esc(c.title) + '">' + esc(c.title) + '</span>' +
                '<span class="rail-meta-ver">' + esc(c.pinnedVersion) + '</span>' +
              '</button>'
            );
          }).join("") +
        '</div>'
      ) : "";

      return (
        '<div class="rail-proj-group">' +
          '<button type="button" class="rail-proj-btn" data-act="toggle-proj" data-proj="' + p.id + '" title="' + esc(p.code + " · " + p.title) + '">' +
            (exp ? IC.folderOpen : IC.folder) +
            '<span class="rail-proj-title">' + esc(p.code + " · " + p.title) + '</span>' +
            (exp ? IC.chevronDown : IC.chevronRight) +
          '</button>' +
          listHtml +
        '</div>'
      );
    }).join("");

    var recentHtml = state.role === "partner" ? "" : (
      '<div style="margin-top:12px;">' +
        '<button type="button" class="rail-sec-btn" data-act="toggle-recent">' +
          '<span>Недавние</span>' + (state.recentOpen ? IC.chevronDown : IC.chevronRight) +
        '</button>' +
        (state.recentOpen ? (
          '<div style="margin-top:2px;">' +
            '<button type="button" class="rail-chat-item ' + (state.activeChatId === "chat-recent-nginx" ? "active" : "") + '" data-act="open-chat" data-chat="chat-recent-nginx">' +
              IC.chat +
              '<span class="rail-chat-title">Конфигурация заголовков nginx</span>' +
            '</button>' +
          '</div>'
        ) : "") +
      '</div>'
    );

    return (
      '<aside class="rail" aria-label="Навигация КиберЩит">' +
        '<div class="rail-head">' +
          '<div class="rail-brand">' + IC.brand + '<span>КиберЩит-55</span></div>' +
          '<div style="display:flex;gap:4px;">' +
            '<button type="button" class="rail-icon-btn" data-act="search-toast" aria-label="Поиск" title="Поиск">' + IC.search + '</button>' +
            '<button type="button" class="rail-icon-btn" data-act="toggle-rail" aria-label="Свернуть панель" title="Свернуть панель">' + IC.collapseLeft + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="rail-nav">' +
          '<button type="button" class="rail-link ' + (state.activeChatId === "chat-new-free" ? "active" : "") + '" data-act="new-free">' +
            '<span class="rail-link-inner">' + IC.plus + '<span>Новый чат</span></span>' +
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
            '<span>Проекты</span>' + (state.projectsOpen ? IC.chevronDown : IC.chevronRight) +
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
        '<span>' + esc(proj.standStatus === "connected" ? proj.runtimeType : "Сбой стенда") + '</span>' +
        IC.chevronDown +
      '</button>'
    ) : '';

    var popover = (state.connOpen && proj) ? (
      '<div class="conn-popover">' +
        '<div style="flex:1; min-width:220px;">' +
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
    var isDisabled = state.errorActive;

    var filesHtml = chat.attachments.length ? (
      '<div class="composer-files">' +
        chat.attachments.map(function (fn, idx) {
          return (
            '<span class="file-item-inline">' +
              IC.icon("code", 14) +
              '<span>' + esc(fn) + '</span>' +
              '<button type="button" class="file-rm-btn" data-act="rm-file" data-idx="' + idx + '" aria-label="Убрать файл ' + esc(fn) + '">' +
                IC.icon("close", 12) +
              '</button>' +
            '</span>'
          );
        }).join("") +
      '</div>'
    ) : '';

    var attachPop = state.attachOpen ? (
      '<div class="composer-attach-popover">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<strong>Прикрепить материалы' + (proj ? (' (' + esc(proj.title) + ')') : '') + '</strong>' +
          '<button type="button" class="btn-ghost" data-act="toggle-attach">Закрыть</button>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
          '<button type="button" class="btn-secondary" data-act="add-file" data-file="routes/schedule.ts">routes/schedule.ts</button>' +
          '<button type="button" class="btn-secondary" data-act="add-file" data-file="middleware/auth.ts">middleware/auth.ts</button>' +
          '<button type="button" class="btn-secondary" data-act="add-file" data-file="bot/system_prompt.yaml">bot/system_prompt.yaml</button>' +
        '</div>' +
      '</div>'
    ) : '';

    var rightControl = "";
    if (isDisabled) {
      rightControl = (
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<span class="composer-disabled-reason">Запуск агента недоступен из-за сбоя стенда</span>' +
          '<button type="button" class="btn-primary" disabled>' + IC.send + '<span>Отправить</span></button>' +
        '</div>'
      );
    } else if (running) {
      rightControl = (
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<span class="meta-text">Выполняется проба...</span>' +
          '<button type="button" class="btn-primary" data-act="stop-op">' + IC.stop + '<span>Остановить</span></button>' +
        '</div>'
      );
    } else {
      rightControl = '<button type="button" class="btn-primary" data-act="send-msg">' + IC.send + '<span>Отправить</span></button>';
    }

    return (
      '<div class="composer-card ' + (isDisabled ? "disabled" : "") + '">' +
        '<textarea class="composer-input" id="s3Prompt" rows="2" ' + (isDisabled ? "disabled" : "") + ' placeholder="' +
          (isDisabled ? "Восстановите подключение стенда в панели уведомления выше, чтобы продолжить работу с агентом..." : "Опишите задачу проверки или задайте вопрос по коду и логам...") +
        '">' + esc(chat.draft) + '</textarea>' +
        filesHtml +
        attachPop +
        '<div class="composer-footer">' +
          '<div class="composer-tools-left">' +
            '<button type="button" class="btn-ghost ' + (state.attachOpen ? "active" : "") + '" data-act="toggle-attach" ' + (isDisabled ? "disabled" : "") + '>' + IC.clip + '<span>Материалы</span></button>' +
            '<select class="composer-mode-select" id="s3ModeSelect" aria-label="Режим работы агента" ' + (isDisabled ? "disabled" : "") + '>' +
              '<option value="fast" ' + (chat.analysisMode === "fast" ? "selected" : "") + '>Быстрый ответ</option>' +
              '<option value="deep" ' + (chat.analysisMode === "deep" ? "selected" : "") + '>Глубокий анализ</option>' +
              '<option value="stand" ' + (chat.analysisMode === "stand" ? "selected" : "") + '>Проба стенда</option>' +
            '</select>' +
            '<button type="button" class="btn-ghost ' + (state.voiceOn ? "active" : "") + '" data-act="toggle-voice" aria-label="Голосовой ввод" title="' + (state.voiceOn ? "Идет запись голоса (нажмите для остановки)" : "Голосовой ввод") + '" ' + (isDisabled ? "disabled" : "") + '>' + IC.mic + (state.voiceOn ? '<span>Запись...</span>' : '') + '</button>' +
          '</div>' +
          '<div class="composer-tools-right">' + rightControl + '</div>' +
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
    var rowsHtml = finding.diffLines.map(function (dl) {
      var sign = dl.type === "add" ? "+" : (dl.type === "del" ? "-" : " ");
      return (
        '<div class="diff-line ' + dl.type + '">' +
          '<span class="diff-ln">' + dl.ln + '</span>' +
          '<span class="diff-sign">' + sign + '</span>' +
          '<span class="diff-code">' + esc(dl.text) + '</span>' +
        '</div>'
      );
    }).join("");

    return (
      '<div class="diff-card">' +
        '<div class="diff-card-head">' +
          '<span class="diff-file-meta">' + esc(finding.location) + ' · сборка ' + esc(versionLabel) + '</span>' +
          '<button type="button" class="btn-ghost" data-act="copy-diff">' +
            (state.copiedDiff ? IC.ok : IC.copy) +
            '<span>' + (state.copiedDiff ? "Скопировано" : "Копировать код") + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="diff-lines">' + rowsHtml + '</div>' +
      '</div>'
    );
  }

  function renderTechPanel(chat, proj) {
    if (chat.techMode === "collapsed") return "";

    var panelCls = "tech-panel" + (state.techFullscreen ? " fullscreen" : "");
    var widthAttr = state.techFullscreen ? "" : (' style="width:' + state.techWidthPct + '%;"');

    var headControls = (
      '<div style="display:flex;align-items:center;gap:4px;">' +
        '<button type="button" class="btn-ghost" data-act="toggle-fullscreen" aria-label="' + (state.techFullscreen ? "Выйти из полного экрана" : "На весь экран") + '" title="' + (state.techFullscreen ? "Свернуть из полного экрана" : "На весь экран") + '">' +
          (state.techFullscreen ? IC.shrink : IC.expand) +
        '</button>' +
        '<button type="button" class="btn-ghost" data-act="close-tech" aria-label="Закрыть панель" title="Закрыть панель">' + IC.close + '</button>' +
      '</div>'
    );

    if (chat.techMode === "finding") {
      var fin = findSelectedFinding(chat);
      if (!fin) return "";
      var isBrief = fin.detailKind === "brief";
      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Детали находки">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap">' +
              '<span class="sev-indicator">' + IC.icon("err", 15) + '<span>' + esc(fin.severity) + '</span></span>' +
              '<h2 class="tech-title" style="margin:0;">' + esc(fin.title) + '</h2>' +
            '</div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div style="color:var(--ink-secondary); font-size:var(--text-ui);">' + esc(fin.summary) + '</div>' +
            renderDiffViewer(fin, chat.pinnedVersion) +
            '<div>' +
              '<div class="field-label">Подтверждающее доказательство (PoC)</div>' +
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
          '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Ошибка стенда">' +
            '<div class="tech-head">' +
              '<div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title" style="margin:0;">Стенд · ' + esc(proj ? proj.targetUrl : "") + '</h2></div>' +
              headControls +
            '</div>' +
            '<div class="tech-body">' +
              '<div class="op-panel" style="border-color:var(--crit-border); background:var(--crit-bg);">' +
                '<div class="op-head"><span>Стенд приложения недоступен</span></div>' +
                '<div style="font-size:var(--text-ui); color:var(--ink-secondary);">Изолированный контейнер не отвечает по порту 3000. Диалог и прикрепленные материалы сохранены.</div>' +
                '<div><button type="button" class="btn-primary" data-act="recover-error">Повторить подключение</button></div>' +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }

      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Изолированный стенд">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title" style="margin:0;">Стенд · ' + esc(proj ? proj.targetUrl : "") + ' (' + esc(chat.pinnedVersion) + ')</h2></div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
              '<code style="font-family:var(--font-mono);font-size:var(--text-code);">GET /api/group/14 (токен группы 11)</code>' +
              '<button type="button" class="btn-primary" data-act="run-probe-toast">Выполнить пробу</button>' +
            '</div>' +
            '<div>' +
              '<div class="field-label">Ответ стенда (' + esc(chat.pinnedVersion) + ')</div>' +
              '<pre class="code-block-plain">HTTP/1.1 200 OK\nContent-Type: application/json\n\n[\n  { "group": 14, "subject": "Криптография", "records": 24 }\n]</pre>' +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    // techMode === "logs" (поиск, фильтр, диапазон, выгрузка, раскрытие события, отдельная аннотация ИИ, + В отчет)
    var filteredLogs = state.logs.filter(function (l) {
      if (chat.logsPeriod === "09_10" && l.period !== "09_10") return false;
      if (chat.logsSource !== "all" && l.source !== chat.logsSource) return false;
      if (chat.logsQuery && l.raw.toLowerCase().indexOf(chat.logsQuery.toLowerCase()) === -1) return false;
      return true;
    });

    return (
      '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Журнал событий">' +
        '<div class="tech-head">' +
          '<div class="tech-title-wrap">' + IC.logs + '<h2 class="tech-title" style="margin:0;">Журнал событий · ' + esc(proj ? proj.title : chat.pinnedVersion) + '</h2></div>' +
          headControls +
        '</div>' +
        '<div class="tech-body">' +
          '<div class="logs-toolbar">' +
            '<input type="text" class="field-input" style="flex:1;min-width:170px;" id="s3LogSearch" placeholder="Поиск по событиям..." value="' + esc(chat.logsQuery) + '" />' +
            '<select class="field-select" id="s3LogSource" aria-label="Фильтр по узлу">' +
              '<option value="all" ' + (chat.logsSource === "all" ? "selected" : "") + '>Все узлы</option>' +
              '<option value="sandbox-portal" ' + (chat.logsSource === "sandbox-portal" ? "selected" : "") + '>sandbox-portal</option>' +
              '<option value="proxy-edge" ' + (chat.logsSource === "proxy-edge" ? "selected" : "") + '>proxy-edge</option>' +
              '<option value="collector-m1" ' + (chat.logsSource === "collector-m1" ? "selected" : "") + '>collector-m1</option>' +
            '</select>' +
            '<select class="field-select" id="s3LogPeriod" aria-label="Временной диапазон">' +
              '<option value="09_10" ' + (chat.logsPeriod === "09_10" ? "selected" : "") + '>09:00-10:00 OMST</option>' +
              '<option value="24h" ' + (chat.logsPeriod === "24h" ? "selected" : "") + '>За 24 часа</option>' +
            '</select>' +
            '<button type="button" class="btn-ghost" data-act="export-logs-toast">' + IC.download + '<span>Выгрузить</span></button>' +
          '</div>' +
          '<div class="logs-tabs" role="tablist">' +
            '<button type="button" class="logs-tab-btn ' + (chat.logsTab === "raw" ? "active" : "") + '" data-act="logs-tab" data-tab="raw">Исходные обезличенные события</button>' +
            '<button type="button" class="logs-tab-btn ' + (chat.logsTab === "agent" ? "active" : "") + '" data-act="logs-tab" data-tab="agent">Выводы и группировка агента</button>' +
          '</div>' +
          '<table class="data-table">' +
            '<thead><tr><th>Время</th><th>Узел</th><th>' + (chat.logsTab === "raw" ? "Исходное событие сенсора" : "Интерпретация агента") + '</th><th>Действие</th></tr></thead>' +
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
                      ? '<div style="margin-top:8px;"><button type="button" class="btn-secondary" data-act="attach-report-toast">' + IC.report + '<span>Добавить доказательство в отчет</span></button></div>'
                      : '') +
                  '</td></tr>'
                ) : "";
                return mainRow + detailRow;
              }).join("") : '<tr><td colspan="4">Совпадений по фильтру не найдено.</td></tr>') +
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
            '<span class="sev-indicator">' + IC.icon("err", 14) + '<span>' + esc(f.severity) + '</span></span>' +
            '<div class="finding-main">' +
              '<div class="finding-title">' + esc(f.title) + '</div>' +
              '<div class="finding-desc">' + esc(f.summary) + '</div>' +
              '<div class="finding-meta-line">' +
                '<span>Файл: <code>' + esc(f.location) + '</code></span>' +
                '<span style="color:var(--ok-ink);font-weight:500;">' + esc(f.status) + '</span>' +
              '</div>' +
              '<div class="finding-patch-line">Правка: ' + esc(f.patchSummary) + '</div>' +
            '</div>' +
            '<button type="button" class="btn-link" data-act="open-finding" data-fid="' + f.id + '">' +
              (f.detailKind === "diff" ? "Дифф и PoC ->" : "Подробнее ->") +
            '</button>' +
          '</div>'
        );
      }).join("");

      return (
        '<div class="msg-agent-flow">' +
          '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span></div>' +
          '<div class="msg-prose">' + esc(m.summaryText) + '</div>' +
          '<div class="agent-summary-strip">' +
            '<span>Проверено: <strong>' + esc(m.checkedScope) + '</strong></span>' +
            '<span>Проверок: <strong>' + m.checksTotal + '</strong></span>' +
            '<span>Критичных: <strong>' + m.criticalCount + '</strong></span>' +
            '<span>Подтверждено PoC: <strong>' + m.confirmedPocCount + '</strong></span>' +
          '</div>' +
          '<div class="findings-table-box">' + rows + '</div>' +
          '<div class="agent-next-step"><strong>Дальнейшие действия:</strong> ' + esc(m.nextStepText) + '</div>' +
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

    var errorAlertHtml = state.errorActive ? (
      '<div class="system-alert" role="alert">' +
        '<span><strong>Сбой подключения стенда:</strong> контейнер П-028 не отвечает; запуск новых проверок временно приостановлен.</span>' +
        '<button type="button" class="btn-secondary" data-act="recover-error">Повторить подключение</button>' +
      '</div>'
    ) : '';

    var chatPaneHtml = "";
    if (!hideChat) {
      if (isEmpty) {
        chatPaneHtml = (
          '<section class="chat-stage" aria-label="Новый чат">' +
            '<div class="empty-stage">' +
              '<div class="empty-inner">' +
                '<div class="empty-headline">' +
                  '<h1>' + esc(proj ? (proj.title + " · " + chat.pinnedVersion) : "Новая рабочая сессия") + '</h1>' +
                  '<p>Опишите задачу анализа безопасности, прикрепите исходные файлы или выберите режим работы агента.</p>' +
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
            '<div class="op-panel">' +
              '<div class="op-head"><span>Выполняется проверка сборки ' + esc(chat.pinnedVersion) + '</span><span class="meta-text">Шаг 2 из 3</span></div>' +
              '<div class="op-steps">' +
                '<div class="op-step-row">' + IC.ok + '<span>1. Подтвержден допуск к стенду (M3)</span></div>' +
                '<div class="op-step-row">' + IC.signal + '<span>2. Выполняется проверка маршрутов авторизации и токенов...</span></div>' +
                '<div class="op-step-row"><span style="width:16px;text-align:center;">-</span><span>3. Подготовка диффа и доказательств PoC</span></div>' +
              '</div>' +
            '</div>'
          );
        } else if (chat.opStage === "completed") {
          opHtml = (
            '<div class="op-panel">' +
              '<div class="op-head"><span>Проверка сборки ' + esc(chat.pinnedVersion) + ' завершена</span><span class="meta-text" style="color:var(--ok-ink);">Готово</span></div>' +
              '<div style="font-size:var(--text-ui); color:var(--ink-secondary);">Проверены 12 маршрутов и 2 конфигурации доступа; новые критические дефекты не обнаружены.</div>' +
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
        errorAlertHtml +
        '<div class="w1-split">' +
          chatPaneHtml +
          handleHtml +
          renderTechPanel(chat, proj) +
        '</div>' +
      '</main>'
    );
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
      ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
    } else if (e.target.id === "s3LogSearch") {
      state.chats[state.activeChatId].logsQuery = e.target.value;
      render();
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id === "presetSelect") {
      applyPreset(e.target.value);
      render();
    } else if (e.target.id === "roleSelect") {
      state.role = e.target.value;
      render();
    } else if (e.target.id === "s3ModeSelect") {
      state.chats[state.activeChatId].analysisMode = e.target.value;
      render();
    } else if (e.target.id === "s3LogSource") {
      state.chats[state.activeChatId].logsSource = e.target.value;
      render();
    } else if (e.target.id === "s3LogPeriod") {
      state.chats[state.activeChatId].logsPeriod = e.target.value;
      render();
    }
  });

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");
    var chat = state.chats[state.activeChatId];

    if (act === "toggle-rail") state.railCollapsed = !state.railCollapsed;
    else if (act === "toggle-projects") state.projectsOpen = !state.projectsOpen;
    else if (act === "toggle-recent") state.recentOpen = !state.recentOpen;
    else if (act === "toggle-proj") {
      var pid = el.getAttribute("data-proj");
      state.expandedProjects[pid] = !state.expandedProjects[pid];
    } else if (act === "new-free") {
      applyPreset("new_free");
    } else if (act === "open-chat") {
      state.activeChatId = el.getAttribute("data-chat");
      state.techFullscreen = false;
      state.errorActive = false;
      var opened = state.chats[state.activeChatId];
      if (opened.id === "chat-new-proj") state.preset = "new_project";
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
      if (chat.techMode === "logs") { state.techWidthPct = 62; state.preset = "tech_logs"; }
      else state.preset = "active_dialog";
    } else if (act === "toggle-stand") {
      chat.techMode = chat.techMode === "stand" ? "collapsed" : "stand";
      state.techFullscreen = false;
      if (chat.techMode === "stand") { state.techWidthPct = 58; state.preset = "tech_stand"; }
      else state.preset = "active_dialog";
    } else if (act === "open-finding") {
      chat.selectedFindingId = el.getAttribute("data-fid");
      chat.techMode = "finding";
      state.techFullscreen = false;
      state.copiedDiff = false;
      state.techWidthPct = chat.selectedFindingId === "f-jwt" ? 38 : 52;
      state.preset = chat.selectedFindingId === "f-jwt" ? "tech_brief" : "tech_diff";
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
    } else if (act === "toggle-log-row") {
      var lid = el.getAttribute("data-lid");
      chat.expandedLogId = chat.expandedLogId === lid ? null : lid;
    } else if (act === "recover-error") {
      state.errorActive = false;
      state.projects[0].standStatus = "connected";
      state.preset = "tech_stand";
      toast("Подключение к стенду восстановлено.");
    } else if (act === "toggle-attach") {
      state.attachOpen = !state.attachOpen;
    } else if (act === "add-file") {
      var fn = el.getAttribute("data-file");
      if (chat.attachments.indexOf(fn) === -1) chat.attachments.push(fn);
      state.attachOpen = false;
    } else if (act === "rm-file") {
      chat.attachments.splice(Number(el.getAttribute("data-idx")), 1);
    } else if (act === "toggle-voice") {
      state.voiceOn = !state.voiceOn;
      if (!state.voiceOn) chat.draft = (chat.draft ? chat.draft + " " : "") + "Проверь контроль прав на маршруте расписания";
    } else if (act === "send-msg") {
      var ta = document.getElementById("s3Prompt");
      var val = (ta ? ta.value : chat.draft).trim();
      if (!val) return;
      chat.draft = "";
      state.attachOpen = false;
      chat.messages.push({ id: "u-" + Date.now(), kind: "user", author: "Вы", time: "Сейчас", text: val });
      chat.opStage = "running";
      state.preset = "op_running";
    } else if (act === "stop-op") {
      chat.opStage = null;
      state.preset = "active_dialog";
      toast("Выполнение операции остановлено.");
    } else if (act === "defer-notice") {
      toast("Раздел W2-W4 будет оформлен на следующем шаге Этапа III после приемки W1.");
    } else if (act === "search-toast") {
      toast("Поиск по проектам и сессиям.");
    } else if (act === "attach-report-toast") {
      toast("Доказательство привязано к отчету W3.");
    } else if (act === "run-probe-toast") {
      toast("Изолированная HTTP-проба выполнена.");
    } else if (act === "export-logs-toast") {
      toast("Выгружен обезличенный журнал событий (без ПДн).");
    }

    render();
  });

  applyPreset("tech_diff");
  render();
})();
