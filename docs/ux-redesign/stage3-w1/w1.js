(function () {
  var IC = window.CS_ICONS;

  var state = {
    preset: "tech_diff", // new_chat | active_chat | tech_diff | tech_compact | tech_logs
    role: "l1", // l1 | l2 | partner
    railCollapsed: false,
    projectsOpen: true,
    recentOpen: true,
    expandedProjects: { "proj-portal": true, "proj-bot": false },
    activeChatId: "chat-portal-auth",
    connOpen: false,
    attachOpen: false,
    voiceOn: false,
    techWidthPct: 50,
    techFullscreen: false,
    resizing: false,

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
        ownerId: "P-09",
        targetUrl: "https://sandbox-portal.omsk-edu.local",
        runtimeType: "URL + Docker",
        standStatus: "connected"
      },
      {
        id: "proj-bot",
        code: "П-034",
        title: "Чат-бот аптеки",
        ownerId: "P-09",
        targetUrl: "docker://omsk-med/pharmacy-bot:1.0",
        runtimeType: "Docker-контейнер",
        standStatus: "connected"
      }
    ],

    chats: {
      "chat-new": {
        id: "chat-new",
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
        opStage: null,
        messages: []
      },
      "chat-portal-auth": {
        id: "chat-portal-auth",
        projectId: "proj-portal",
        pinnedVersion: "v1.2",
        hasReport: true,
        ttlHours: 21,
        title: "Аудит авторизации",
        analysisMode: "deep",
        attachments: ["routes/schedule.ts", "middleware/auth.ts"],
        draft: "",
        techMode: "finding",
        selectedFindingId: "f-idor",
        logsTab: "raw",
        opStage: null,
        messages: [
          {
            id: "m1",
            author: "Вы",
            time: "09:14",
            text: "Проверь разграничение прав доступа и целостность токенов на стенде Портала колледжа v1.2."
          },
          {
            id: "m2",
            author: "КиберЩит",
            time: "09:15",
            text: "Первичный анализ и проверка стенда завершены. Найдены 2 критичные проблемы в сборке v1.2.",
            inlineResult: "Проверка заголовков безопасности (CSP / HSTS): 2 из 2 базовых политик присутствуют.",
            findings: [
              {
                id: "f-idor",
                severity: "Крит",
                detailKind: "diff",
                title: "IDOR: чтение чужого расписания",
                location: "routes/schedule.ts:61",
                summary: "Маршрут GET /api/group/:groupId отдает расписание любой учебной группы без проверки принадлежности текущего пользователя.",
                diff: "- router.get('/group/:groupId', (req, res) => {\n-   return res.json(db.getSchedule(req.params.groupId));\n- });\n+ router.get('/group/:groupId', requireAuth, (req, res) => {\n+   if (req.user.role !== 'admin' && req.user.groupId !== req.params.groupId) {\n+     return res.status(403).json({ error: 'forbidden_group' });\n+   }\n+   return res.json(db.getSchedule(req.params.groupId));\n+ });",
                poc: "GET /api/group/14 -> HTTP 200 OK (получены 24 записи другой группы)"
              },
              {
                id: "f-jwt",
                severity: "Крит",
                detailKind: "brief",
                title: "Принятие JWT без проверки подписи (alg=none)",
                location: "middleware/auth.ts:28",
                summary: "Функция использует jwt.decode вместо jwt.verify, что позволяет подделать токен администратора.",
                diff: "- const payload = jwt.decode(token);\n+ const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });",
                poc: "Authorization: Bearer eyJhbGciOiJub25lIn0... -> HTTP 200 OK (роль admin)"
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
        opStage: null,
        messages: [
          {
            id: "r1",
            author: "Вы",
            time: "08:50",
            text: "Какой заголовок добавить против clickjacking в типовом конфиге веб-шлюза?"
          },
          {
            id: "r2",
            author: "КиберЩит",
            time: "08:50",
            text: "Добавьте X-Frame-Options: SAMEORIGIN и директиву frame-ancestors 'self' в Content-Security-Policy.",
            inlineResult: "add_header X-Frame-Options \"SAMEORIGIN\" always;"
          }
        ]
      }
    },

    logs: [
      {
        time: "09:12:11",
        source: "sandbox-portal",
        raw: "GET /api/group/14 by user_group=11 -> HTTP 200 (24 records returned)",
        agent: "Воспроизведен несанкционированный доступ (F-01)"
      },
      {
        time: "09:13:05",
        source: "sandbox-portal",
        raw: "POST /api/admin/users with JWT alg=none -> HTTP 200",
        agent: "Подтверждена подделка подписи токена (F-02)"
      },
      {
        time: "09:14:22",
        source: "proxy-edge",
        raw: "synthetic canary probe -> HTTP 502 on /auth (missed by noise rule #12)",
        agent: "Помечено моделью как фоновый шум (требует ручной проверки в исходниках)"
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
    var node = document.createElement("div");
    node.className = "toast";
    node.textContent = msg;
    stack.appendChild(node);
    setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 3600);
  }

  function applyPreset(preset) {
    state.preset = preset;
    state.connOpen = false;
    state.attachOpen = false;
    state.techFullscreen = false;

    if (preset === "new_chat") {
      state.activeChatId = "chat-new";
      state.chats["chat-new"].messages = [];
      state.chats["chat-new"].techMode = "collapsed";
      state.expandedProjects["proj-bot"] = true;
    } else if (preset === "active_chat") {
      state.activeChatId = "chat-portal-auth";
      state.chats["chat-portal-auth"].techMode = "collapsed";
    } else if (preset === "tech_diff") {
      state.activeChatId = "chat-portal-auth";
      state.chats["chat-portal-auth"].techMode = "finding";
      state.chats["chat-portal-auth"].selectedFindingId = "f-idor";
      state.techWidthPct = 50;
    } else if (preset === "tech_compact") {
      state.activeChatId = "chat-portal-auth";
      state.chats["chat-portal-auth"].techMode = "finding";
      state.chats["chat-portal-auth"].selectedFindingId = "f-jwt";
      state.techWidthPct = 34;
    } else if (preset === "tech_logs") {
      state.activeChatId = "chat-portal-auth";
      state.chats["chat-portal-auth"].techMode = "logs";
      state.techWidthPct = 66;
    }
  }

  function renderStageBar() {
    document.querySelectorAll("[data-w1-preset]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-w1-preset") === state.preset);
    });
    document.querySelectorAll("[data-role]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-role") === state.role);
    });
  }

  function renderRail() {
    var user = state.users[state.role];
    if (state.railCollapsed) {
      return (
        '<aside class="rail collapsed" aria-label="Свернутая навигация">' +
          '<div class="rail-head" style="justify-content:center;">' +
            '<button type="button" class="rail-icon-btn" data-act="toggle-rail" title="Развернуть панель">' + IC.collapseRight + '</button>' +
          '</div>' +
          '<div class="rail-nav" style="align-items:center;">' +
            '<button type="button" class="rail-icon-btn" data-act="preset-new" title="Новый чат">' + IC.plus + '</button>' +
            '<button type="button" class="rail-icon-btn" data-act="defer-notice" title="Задачи (следующий шаг Этапа III)">' + IC.tasks + '</button>' +
            '<button type="button" class="rail-icon-btn" data-act="defer-notice" title="Отчёты (следующий шаг Этапа III)">' + IC.report + '</button>' +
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
      var chats = Object.keys(state.chats).map(function (k) { return state.chats[k]; }).filter(function (c) {
        return c.projectId === p.id;
      });
      var chatsHtml = exp ? (
        '<div class="rail-chat-list">' +
          chats.map(function (c) {
            var active = state.activeChatId === c.id;
            return (
              '<button type="button" class="rail-chat-item ' + (active ? "active" : "") + '" data-act="open-chat" data-chat="' + c.id + '">' +
                '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(c.title) + '</span>' +
                '<span class="rail-ver-tag">' + esc(c.pinnedVersion) + '</span>' +
              '</button>'
            );
          }).join("") +
        '</div>'
      ) : "";

      return (
        '<div class="rail-proj-group">' +
          '<button type="button" class="rail-proj-btn" data-act="toggle-proj" data-proj="' + p.id + '">' +
            (exp ? IC.chevronDown : IC.chevronRight) +
            IC.folder +
            '<span>' + esc(p.code + " · " + p.title) + '</span>' +
          '</button>' +
          chatsHtml +
        '</div>'
      );
    }).join("");

    var recentHtml = state.role === "partner" ? "" : (
      '<div style="margin-top:10px;">' +
        '<button type="button" class="rail-sec-btn" data-act="toggle-recent">' +
          '<span>Недавние</span>' + (state.recentOpen ? IC.chevronDown : IC.chevronRight) +
        '</button>' +
        (state.recentOpen ? (
          '<div style="margin-top:4px;">' +
            '<button type="button" class="rail-chat-item ' + (state.activeChatId === "chat-recent-nginx" ? "active" : "") + '" data-act="open-chat" data-chat="chat-recent-nginx">' +
              '<span class="rail-link-inner">' + IC.chat + '<span>Конфигурация nginx</span></span>' +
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
            '<button type="button" class="rail-icon-btn" data-act="search-toast" title="Поиск">' + IC.search + '</button>' +
            '<button type="button" class="rail-icon-btn" data-act="toggle-rail" title="Свернуть панель">' + IC.collapseLeft + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="rail-nav">' +
          '<button type="button" class="rail-link ' + (state.activeChatId === "chat-new" && !state.chats["chat-new"].projectId ? "active" : "") + '" data-act="preset-new">' +
            '<span class="rail-link-inner">' + IC.plus + '<span>Новый чат</span></span>' +
          '</button>' +
          '<button type="button" class="rail-link" data-act="defer-notice">' +
            '<span class="rail-link-inner">' + IC.tasks + '<span>' + (state.role === "partner" ? "Запросы на аудит" : "Задачи") + '</span></span>' +
            (state.role === "l1" ? '<span class="rail-badge">1/2</span>' : '') +
          '</button>' +
          '<button type="button" class="rail-link" data-act="defer-notice">' +
            '<span class="rail-link-inner">' + IC.report + '<span>Отчёты</span></span>' +
            '<span class="rail-badge">1</span>' +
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
        '</div>' +
      '</aside>'
    );
  }

  function renderContextBar(chat, proj) {
    var connBtn = proj ? (
      '<button type="button" class="btn btn-sm ' + (state.connOpen ? "btn-steel-active" : "") + '" data-act="toggle-conn">' +
        IC.plug +
        '<span>Стенд: ' + esc(proj.runtimeType) + '</span>' +
        IC.chevronDown +
      '</button>'
    ) : '';

    var ttlBadge = (state.role === "l1" && chat.ttlHours)
      ? '<span class="chip">Бронь ' + chat.ttlHours + 'ч</span>'
      : '';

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
        '<button type="button" class="btn btn-primary" data-act="save-conn">Применить</button>' +
      '</div>'
    ) : '';

    return (
      '<header class="context-bar">' +
        '<div class="context-bar-row">' +
          '<div class="context-left">' +
            '<span class="context-title">' + esc(proj ? proj.title : chat.title) + '</span>' +
            '<span class="chip chip-steel">' + esc(chat.pinnedVersion) + '</span>' +
            connBtn +
            ttlBadge +
          '</div>' +
          '<div class="context-right">' +
            (proj ? (
              '<button type="button" class="btn btn-sm ' + (chat.techMode === "logs" ? "btn-steel-active" : "") + '" data-act="toggle-logs">' +
                IC.logs + '<span>Логи</span>' +
              '</button>' +
              '<button type="button" class="btn btn-sm ' + (chat.techMode === "stand" ? "btn-steel-active" : "") + '" data-act="toggle-stand">' +
                IC.stand + '<span>Стенд</span>' +
              '</button>'
            ) : '') +
            (chat.hasReport && state.role !== "partner"
              ? '<button type="button" class="btn btn-sm" data-act="defer-notice">' + IC.report + '<span>Черновик отчета</span></button>'
              : '') +
          '</div>' +
        '</div>' +
        popover +
      '</header>'
    );
  }

  function renderComposer(chat, proj) {
    var filesHtml = chat.attachments.length ? (
      '<div class="composer-files">' +
        chat.attachments.map(function (fn, idx) {
          return '<span class="chip">' + esc(fn) + ' <button type="button" style="border:0;background:transparent;cursor:pointer;padding:0;" data-act="rm-file" data-idx="' + idx + '">x</button></span>';
        }).join("") +
      '</div>'
    ) : '';

    var attachPop = state.attachOpen ? (
      '<div class="composer-attach-popover">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<strong>Прикрепить материалы из контекста ' + esc(proj ? proj.title : "сессии") + '</strong>' +
          '<button type="button" class="btn btn-sm" data-act="toggle-attach">Закрыть</button>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
          '<button type="button" class="btn btn-sm" data-act="add-file" data-file="routes/schedule.ts">+ routes/schedule.ts</button>' +
          '<button type="button" class="btn btn-sm" data-act="add-file" data-file="middleware/auth.ts">+ middleware/auth.ts</button>' +
          '<button type="button" class="btn btn-sm" data-act="add-file" data-file="bot/system_prompt.yaml">+ bot/system_prompt.yaml</button>' +
        '</div>' +
      '</div>'
    ) : '';

    var running = chat.opStage === "running";

    return (
      '<div class="composer-card">' +
        '<textarea class="composer-input" id="s3Prompt" rows="2" placeholder="Поставьте задачу анализа, приложите фрагмент кода или опишите сценарий проверки...">' + esc(chat.draft) + '</textarea>' +
        filesHtml +
        attachPop +
        '<div class="composer-footer">' +
          '<div class="composer-tools-left">' +
            '<button type="button" class="btn btn-sm ' + (state.attachOpen ? "btn-steel-active" : "") + '" data-act="toggle-attach">' + IC.clip + '<span>Материалы</span></button>' +
            '<select class="mode-select" id="s3ModeSelect" aria-label="Режим анализа">' +
              '<option value="fast" ' + (chat.analysisMode === "fast" ? "selected" : "") + '>Быстрый</option>' +
              '<option value="deep" ' + (chat.analysisMode === "deep" ? "selected" : "") + '>Глубокий · план</option>' +
              '<option value="stand" ' + (chat.analysisMode === "stand" ? "selected" : "") + '>Проба стенда</option>' +
            '</select>' +
            '<button type="button" class="btn btn-sm ' + (state.voiceOn ? "btn-steel-active" : "") + '" data-act="toggle-voice">' + IC.mic + '<span>' + (state.voiceOn ? "Запись..." : "Голос") + '</span></button>' +
          '</div>' +
          '<div class="composer-tools-right">' +
            (running
              ? '<button type="button" class="btn btn-sm btn-primary" data-act="stop-op">' + IC.stop + '<span>Остановить</span></button>'
              : '<button type="button" class="btn btn-sm btn-primary" data-act="send-msg">' + IC.send + '<span>Отправить</span></button>') +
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

  function renderTechPanel(chat, proj) {
    if (chat.techMode === "collapsed") return "";

    var panelCls = "tech-panel" + (state.techFullscreen ? " fullscreen" : "");
    var widthAttr = state.techFullscreen ? "" : (' style="width:' + state.techWidthPct + '%;"');

    var headControls = (
      '<div style="display:flex;align-items:center;gap:6px;">' +
        '<div class="segmented-track">' +
          '<button type="button" class="seg-btn ' + (!state.techFullscreen && state.techWidthPct <= 38 ? "active" : "") + '" data-act="tech-size" data-pct="34">Узко</button>' +
          '<button type="button" class="seg-btn ' + (!state.techFullscreen && state.techWidthPct > 38 && state.techWidthPct < 60 ? "active" : "") + '" data-act="tech-size" data-pct="50">Средне</button>' +
          '<button type="button" class="seg-btn ' + (!state.techFullscreen && state.techWidthPct >= 60 ? "active" : "") + '" data-act="tech-size" data-pct="66">Широко</button>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" data-act="toggle-fullscreen" title="На весь экран">' + IC.expand + '</button>' +
        '<button type="button" class="btn btn-sm" data-act="close-tech" title="Закрыть панель">' + IC.close + '</button>' +
      '</div>'
    );

    if (chat.techMode === "finding") {
      var fin = findSelectedFinding(chat);
      if (!fin) return "";
      var isBrief = fin.detailKind === "brief";
      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Детали находки">' +
          '<div class="tech-head">' +
            '<div class="tech-title">' +
              '<span class="chip chip-crit">' + esc(fin.severity) + '</span>' +
              '<span>' + esc(fin.title) + '</span>' +
            '</div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div><span class="chip">' + esc(fin.location) + '</span> <span class="chip chip-steel">' + esc(chat.pinnedVersion) + '</span></div>' +
            '<div style="color:var(--ink-secondary);">' + esc(fin.summary) + '</div>' +
            '<div>' +
              '<div class="field-label">' + (isBrief ? "Рекомендуемое исправление" : "Дифф исправления (подготовка без автоприменения)") + '</div>' +
              '<pre class="code-sheet">' + esc(fin.diff) + '</pre>' +
            '</div>' +
            '<div>' +
              '<div class="field-label">Подтверждение воспроизведения (PoC)</div>' +
              '<pre class="code-sheet">' + esc(fin.poc) + '</pre>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              '<button type="button" class="btn btn-primary" data-act="toggle-stand">' + IC.stand + '<span>Проверить на стенде</span></button>' +
              (chat.hasReport && state.role !== "partner"
                ? '<button type="button" class="btn" data-act="attach-report-toast">' + IC.report + '<span>Добавить в отчет</span></button>'
                : '') +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "stand") {
      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Изолированный стенд">' +
          '<div class="tech-head">' +
            '<div class="tech-title">' + IC.stand + '<span>Изолированный стенд · ' + esc(proj ? proj.targetUrl : "") + '</span></div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
              '<code>GET /api/group/14 (токен группы 11)</code>' +
              '<button type="button" class="btn btn-primary" data-act="run-probe-toast">Выполнить пробу</button>' +
            '</div>' +
            '<div>' +
              '<div class="field-label">Ответ стенда (' + esc(chat.pinnedVersion) + ')</div>' +
              '<pre class="code-sheet">HTTP/1.1 200 OK\nContent-Type: application/json\n\n[\n  { "group": 14, "subject": "Криптография", "records": 24 }\n]</pre>' +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    // logs
    return (
      '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Развернутые логи">' +
        '<div class="tech-head">' +
          '<div class="tech-title">' + IC.logs + '<span>Журнал событий · ' + esc(proj ? proj.title : chat.pinnedVersion) + '</span></div>' +
          headControls +
        '</div>' +
        '<div class="tech-body">' +
          '<div class="segmented-track">' +
            '<button type="button" class="seg-btn ' + (chat.logsTab === "raw" ? "active" : "") + '" data-act="logs-tab" data-tab="raw">Исходные обезличенные события</button>' +
            '<button type="button" class="seg-btn ' + (chat.logsTab === "agent" ? "active" : "") + '" data-act="logs-tab" data-tab="agent">Выводы и группировка агента</button>' +
          '</div>' +
          '<table class="data-table">' +
            '<thead><tr><th>Время</th><th>Узел</th><th>' + (chat.logsTab === "raw" ? "Сырое событие (до фильтра ИИ)" : "Группировка модели") + '</th></tr></thead>' +
            '<tbody>' +
              state.logs.map(function (l) {
                return (
                  '<tr>' +
                    '<td><code>' + esc(l.time) + '</code></td>' +
                    '<td><code>' + esc(l.source) + '</code></td>' +
                    '<td>' + esc(chat.logsTab === "raw" ? l.raw : l.agent) + '</td>' +
                  '</tr>'
                );
              }).join("") +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  function render() {
    renderStageBar();
    var chat = state.chats[state.activeChatId];
    var proj = chat.projectId ? state.projects.find(function (p) { return p.id === chat.projectId; }) : null;
    var showTech = chat.techMode !== "collapsed";
    var hideChat = showTech && state.techFullscreen;
    var isEmpty = chat.messages.length === 0 && !chat.opStage;

    var chatPaneHtml = "";
    if (!hideChat) {
      if (isEmpty) {
        chatPaneHtml = (
          '<section class="chat-stage" aria-label="Новый чат">' +
            '<div class="empty-stage">' +
              '<div class="empty-inner">' +
                '<div class="empty-headline">' +
                  '<h1>' + esc(proj ? (proj.title + " · " + chat.pinnedVersion) : "Новая рабочая сессия") + '</h1>' +
                  '<p>Опишите задачу проверки безопасности, прикрепите исходные файлы или выберите режим анализа.</p>' +
                '</div>' +
                renderComposer(chat, proj) +
              '</div>' +
            '</div>' +
          '</section>'
        );
      } else {
        var streamHtml = chat.messages.map(function (m) {
          if (m.author === "Вы") {
            return (
              '<div class="msg-user-wrap">' +
                '<div class="msg-user-bubble">' +
                  '<div class="msg-meta-row"><span class="msg-author">Вы</span><span class="msg-time">' + esc(m.time) + '</span></div>' +
                  '<div class="msg-prose">' + esc(m.text) + '</div>' +
                '</div>' +
              '</div>'
            );
          }

          var inlineHtml = m.inlineResult
            ? '<div class="inline-result"><strong>Краткий результат:</strong> ' + esc(m.inlineResult) + '</div>'
            : '';

          var finHtml = (m.findings && m.findings.length) ? (
            '<div class="findings-list">' +
              m.findings.map(function (f) {
                var sel = showTech && chat.techMode === "finding" && chat.selectedFindingId === f.id;
                return (
                  '<div class="finding-item ' + (sel ? "selected" : "") + '">' +
                    '<div style="min-width:0;">' +
                      '<div style="display:flex;align-items:center;gap:8px;">' +
                        '<span class="chip chip-crit">' + esc(f.severity) + '</span>' +
                        '<span class="finding-title">' + esc(f.title) + '</span>' +
                      '</div>' +
                      '<div class="finding-loc" style="margin-top:2px;">' + esc(f.location) + '</div>' +
                    '</div>' +
                    '<button type="button" class="btn btn-sm" data-act="open-finding" data-fid="' + f.id + '">' +
                      (f.detailKind === "diff" ? "Дифф и PoC" : "Подробнее") +
                    '</button>' +
                  '</div>'
                );
              }).join("") +
            '</div>'
          ) : '';

          return (
            '<div class="msg-agent-flow">' +
              '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span class="msg-time">' + esc(m.time) + '</span></div>' +
              '<div class="msg-prose">' + esc(m.text) + '</div>' +
              inlineHtml +
              finHtml +
            '</div>'
          );
        }).join("");

        var opHtml = "";
        if (chat.opStage) {
          opHtml = (
            '<div class="op-card">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;">' +
                '<strong>' + (chat.opStage === "approval" ? "Ожидает согласования перед запуском пробы" : "Выполняется глубокий анализ (" + chat.pinnedVersion + ")") + '</strong>' +
                '<span class="chip chip-warn">M3 Допуск</span>' +
              '</div>' +
              '<div class="op-step"><code>[v]</code> Подтверждение активного допуска сборки</div>' +
              '<div class="op-step"><code>[' + (chat.opStage === "running" ? ".." : " ") + ']</code> Изолированная проба сценариев и подготовка диффа</div>' +
              (chat.opStage === "approval"
                ? '<div style="display:flex;gap:8px;margin-top:4px;"><button type="button" class="btn btn-sm btn-primary" data-act="run-op">Согласовать и запустить</button><button type="button" class="btn btn-sm" data-act="stop-op">Отменить</button></div>'
                : '') +
            '</div>'
          );
        }

        chatPaneHtml = (
          '<section class="chat-stage" aria-label="Активный диалог">' +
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
    if (pct < 26) pct = 26;
    if (pct > 76) pct = 76;
    state.techWidthPct = pct;
    var panel = document.querySelector(".tech-panel");
    if (panel) panel.style.width = pct + "%";
  });
  document.addEventListener("mouseup", function () {
    state.resizing = false;
  });

  document.addEventListener("click", function (e) {
    var presetBtn = e.target.closest("[data-w1-preset]");
    if (presetBtn) {
      applyPreset(presetBtn.getAttribute("data-w1-preset"));
      render();
      return;
    }
    var roleBtn = e.target.closest("[data-role]");
    if (roleBtn) {
      state.role = roleBtn.getAttribute("data-role");
      render();
      return;
    }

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
    } else if (act === "preset-new") {
      applyPreset("new_chat");
    } else if (act === "open-chat") {
      state.activeChatId = el.getAttribute("data-chat");
      state.techFullscreen = false;
      var opened = state.chats[state.activeChatId];
      if (opened.messages.length === 0) state.preset = "new_chat";
      else if (opened.techMode === "collapsed") state.preset = "active_chat";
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
      if (chat.techMode === "logs") { state.techWidthPct = 66; state.preset = "tech_logs"; }
      else state.preset = "active_chat";
    } else if (act === "toggle-stand") {
      chat.techMode = chat.techMode === "stand" ? "collapsed" : "stand";
      state.techFullscreen = false;
      if (chat.techMode === "stand") state.techWidthPct = 60;
      else state.preset = "active_chat";
    } else if (act === "open-finding") {
      chat.selectedFindingId = el.getAttribute("data-fid");
      chat.techMode = "finding";
      state.techFullscreen = false;
      state.techWidthPct = chat.selectedFindingId === "f-jwt" ? 34 : 50;
      state.preset = chat.selectedFindingId === "f-jwt" ? "tech_compact" : "tech_diff";
    } else if (act === "tech-size") {
      state.techFullscreen = false;
      state.techWidthPct = Number(el.getAttribute("data-pct"));
    } else if (act === "toggle-fullscreen") {
      state.techFullscreen = !state.techFullscreen;
    } else if (act === "close-tech") {
      chat.techMode = "collapsed";
      state.techFullscreen = false;
      state.preset = "active_chat";
    } else if (act === "logs-tab") {
      chat.logsTab = el.getAttribute("data-tab");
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
      if (!state.voiceOn) chat.draft = (chat.draft ? chat.draft + " " : "") + "Проверь системный промпт бота на инъекции";
    } else if (act === "send-msg") {
      var ta = document.getElementById("s3Prompt");
      var val = (ta ? ta.value : chat.draft).trim();
      if (!val) return;
      chat.draft = "";
      state.attachOpen = false;
      chat.messages.push({ id: "u-" + Date.now(), author: "Вы", time: "Сейчас", text: val });
      state.preset = "active_chat";
      if (chat.analysisMode === "deep" || chat.analysisMode === "stand") {
        chat.opStage = "approval";
      } else {
        chat.messages.push({
          id: "a-" + Date.now(), author: "КиберЩит", time: "Сейчас",
          text: "Быстрая проверка выполнена в контексте " + chat.pinnedVersion + ".",
          inlineResult: "Выявлена 1 рекомендация по фильтрации входных параметров."
        });
      }
    } else if (act === "run-op") {
      chat.opStage = "running";
      render();
      setTimeout(function () {
        chat.opStage = null;
        chat.messages.push({
          id: "a-done-" + Date.now(),
          author: "КиберЩит",
          time: "Сейчас",
          text: "Проверка завершена. Вы можете раскрыть детали находки или перейти к стенду.",
          inlineResult: "Прогон " + chat.pinnedVersion + " завершен, артефакты закреплены за сессией."
        });
        render();
      }, 900);
      return;
    } else if (act === "stop-op") {
      chat.opStage = null;
      toast("Операция остановлена пользователем.");
    } else if (act === "defer-notice") {
      toast("В текущем шаге Этапа III оформлены только 3 состояния W1. W2-W4 будут перенесены после проверки.");
    } else if (act === "search-toast") {
      toast("Поиск работает через Cmd/Ctrl+K.");
    } else if (act === "attach-report-toast") {
      toast("Находка добавлена в связанный черновик отчета.");
    } else if (act === "run-probe-toast") {
      toast("Изолированная проба выполнена.");
    }

    render();
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "s3Prompt") {
      state.chats[state.activeChatId].draft = e.target.value;
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id === "s3ModeSelect") {
      state.chats[state.activeChatId].analysisMode = e.target.value;
      render();
    }
  });

  applyPreset("tech_diff");
  render();
})();
