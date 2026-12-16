(function () {
  var state = window.CYBERSHIELD_PROTO_DATA.createInitialState();
  var bgTimers = {};

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    var area = document.getElementById("toastArea");
    var el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    area.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 4200);
  }

  function getProject(projectId) {
    return state.projects.find(function (p) { return p.id === projectId; }) || null;
  }

  function getChat(chatId) {
    return state.chats.find(function (c) { return c.id === chatId; }) || null;
  }

  function getTask(taskId) {
    return state.tasks.find(function (t) { return t.id === taskId; }) || null;
  }

  function getReport(reportId) {
    return state.reports.find(function (r) { return r.id === reportId; }) || null;
  }

  function getVisibleProjects() {
    if (state.role === "partner") {
      return state.projects.filter(function (p) { return p.ownerId === "P-09"; });
    }
    return state.projects;
  }

  function getVisibleChatsForProject(projectId) {
    return state.chats.filter(function (c) { return c.projectId === projectId; });
  }

  function getVisibleRecentChats() {
    return state.chats.filter(function (c) {
      if (c.projectId !== null) return false;
      if (c.hiddenInRecent) return false;
      if (state.role === "partner") return false;
      return true;
    });
  }

  function getL1SlotCount() {
    return state.tasks.filter(function (t) {
      return t.statusForL1 === "my" && t.kind !== "blind_exam";
    }).length;
  }

  function getOpenReportCountForRole() {
    if (state.role === "l1") {
      return state.reports.filter(function (r) { return r.lifecycleState === "draft" || r.lifecycleState === "returned"; }).length;
    }
    if (state.role === "l2") {
      return state.reports.filter(function (r) { return r.lifecycleState === "submitted"; }).length;
    }
    return state.reports.filter(function (r) {
      return (r.projectId === "proj-portal" || r.projectId === "proj-bot") &&
        (r.lifecycleState === "verdict_sent" || r.lifecycleState === "passport_issued");
    }).length;
  }

  function ensureValidContextForRole() {
    if (state.role === "org_admin") return;
    if (state.role === "partner") {
      var proj = getProject(state.selectedProjectOverviewId);
      if (!proj || proj.ownerId !== "P-09") {
        state.selectedProjectOverviewId = "proj-portal";
      }
      var chat = getChat(state.activeChatId);
      var chatProj = chat && chat.projectId ? getProject(chat.projectId) : null;
      if (!chat || !chatProj || chatProj.ownerId !== "P-09") {
        state.activeChatId = "chat-portal-auth";
      }
      if (state.activeView === "w4_profile") return;
    }
  }

  function renderHarness() {
    var roles = [
      { id: "l1", label: "Стажер (l1)" },
      { id: "l2", label: "Эксперт (l2)" },
      { id: "partner", label: "Заказчик (partner)" },
      { id: "org_admin", label: "Админ ОУ (W5)" }
    ];
    var holder = document.getElementById("roleSwitcher");
    holder.innerHTML = roles.map(function (r) {
      var cls = state.role === r.id ? "wf-btn wf-btn-sm wf-btn-primary" : "wf-btn wf-btn-sm";
      return '<button type="button" class="' + cls + '" data-role="' + r.id + '">' + esc(r.label) + '</button>';
    }).join("");

    document.getElementById("lblStopRule").textContent = state.stopRuleActive ? "ВКЛ" : "ВЫКЛ";
    document.getElementById("lblAiDown").textContent = state.aiUnavailable ? "ОТКАЗ (T23)" : "OK";
  }

  function renderSidebar() {
    var collapsed = state.sidebarCollapsed;
    var role = state.role;
    var user = state.users[role];
    var taskBadge = role === "l1" ? (getL1SlotCount() + "/2") : (role === "l2" ? state.tasks.filter(function (t) { return t.statusForL1 !== "my"; }).length : "");
    var repBadge = getOpenReportCountForRole();
    var tasksLabel = role === "partner" ? "Запросы на аудит" : "Задачи";

    if (collapsed) {
      return (
        '<aside class="sidebar collapsed" aria-label="Свернутая навигация">' +
          '<div class="sidebar-head" style="justify-content:center">' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-sidebar" title="Развернуть панель">&gt;</button>' +
          '</div>' +
          '<div class="sidebar-nav" style="align-items:center">' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="open-search" title="Поиск (Ctrl+K)">П</button>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="new-chat" title="Новый чат">+</button>' +
            '<button type="button" class="wf-btn wf-btn-sm ' + (state.activeView === "w2_tasks" ? "wf-btn-primary" : "") + '" data-act="nav-w2" title="' + esc(tasksLabel) + '">З</button>' +
            '<button type="button" class="wf-btn wf-btn-sm ' + (state.activeView === "w3_reports" ? "wf-btn-primary" : "") + '" data-act="nav-w3" title="Отчёты">О</button>' +
          '</div>' +
          '<div style="flex:1"></div>' +
          '<div class="sidebar-foot" style="justify-content:center">' +
            '<button type="button" class="wf-btn wf-btn-sm ' + (state.activeView === "w4_profile" ? "wf-btn-primary" : "") + '" data-act="nav-w4" title="Профиль и настройки">У</button>' +
          '</div>' +
        '</aside>'
      );
    }

    var projectsHtml = getVisibleProjects().map(function (proj) {
      var isExp = !!state.expandedProjects[proj.id];
      var isProjView = state.activeView === "w1_project" && state.selectedProjectOverviewId === proj.id;
      var chats = getVisibleChatsForProject(proj.id);
      var chatsHtml = isExp ? (
        '<div class="tree-chats">' +
          chats.map(function (c) {
            var active = state.activeView === "w1_chat" && state.activeChatId === c.id;
            var opBadge = "";
            if (c.agentOp && c.agentOp.stage === "running") opBadge = " [прогон " + c.agentOp.stepIndex + "/3]";
            else if (c.agentOp && c.agentOp.stage === "approval") opBadge = " [ждет]";
            else if (c.agentOp && c.agentOp.stage === "completed") opBadge = " [готово]";
            return (
              '<button type="button" class="tree-chat-btn ' + (active ? "active" : "") + '" data-act="open-chat" data-chat="' + c.id + '">' +
                '<span>' + esc(c.title) + ' <span class="wf-badge wf-badge-muted">' + esc(c.pinnedVersion) + '</span></span>' +
                (opBadge ? '<span class="wf-badge">' + esc(opBadge.trim()) + '</span>' : '') +
              '</button>'
            );
          }).join("") +
        '</div>'
      ) : "";

      return (
        '<div class="tree-project-wrap">' +
          '<div class="tree-project-row">' +
            '<button type="button" class="tree-toggle" data-act="toggle-project" data-proj="' + proj.id + '" aria-label="Раскрыть или свернуть проект">' + (isExp ? "v" : ">") + '</button>' +
            '<button type="button" class="tree-project-btn ' + (isProjView ? "active" : "") + '" data-act="open-project" data-proj="' + proj.id + '">' +
              esc(proj.code + " · " + proj.title) +
            '</button>' +
          '</div>' +
          chatsHtml +
        '</div>'
      );
    }).join("");

    var recentChats = getVisibleRecentChats();
    var recentHtml = "";
    if (role !== "partner") {
      recentHtml = (
        '<hr class="wf-divider" />' +
        '<button type="button" class="tree-section-btn" data-act="toggle-sec-recent">' +
          '<span>Недавние (' + recentChats.length + ')</span><span>' + (state.sectionRecentOpen ? "v" : ">") + '</span>' +
        '</button>' +
        (state.sectionRecentOpen ? (
          '<div class="stack" style="gap:2px; margin-top:4px;">' +
            recentChats.map(function (c) {
              var active = state.activeView === "w1_chat" && state.activeChatId === c.id;
              return (
                '<button type="button" class="tree-chat-btn ' + (active ? "active" : "") + '" data-act="open-chat" data-chat="' + c.id + '">' +
                  '<span>' + esc(c.title) + '</span>' +
                '</button>'
              );
            }).join("") +
          '</div>'
        ) : "")
      );
    }

    return (
      '<aside class="sidebar" aria-label="Навигация">' +
        '<div class="sidebar-head">' +
          '<span class="brand-title">КиберЩит</span>' +
          '<div class="row-wrap" style="gap:4px">' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="open-search" title="Поиск (Ctrl+K)">Поиск</button>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-sidebar" title="Свернуть панель">&lt;</button>' +
          '</div>' +
        '</div>' +
        '<div class="sidebar-nav">' +
          '<button type="button" class="nav-item" data-act="new-chat"><span>+ Новый чат</span></button>' +
          '<button type="button" class="nav-item ' + (state.activeView === "w2_tasks" ? "active" : "") + '" data-act="nav-w2">' +
            '<span>' + esc(tasksLabel) + '</span>' +
            (taskBadge !== "" ? '<span class="wf-badge">' + esc(taskBadge) + '</span>' : '') +
          '</button>' +
          '<button type="button" class="nav-item ' + (state.activeView === "w3_reports" ? "active" : "") + '" data-act="nav-w3">' +
            '<span>Отчёты</span>' +
            (repBadge > 0 ? '<span class="wf-badge">' + repBadge + '</span>' : '') +
          '</button>' +
        '</div>' +
        '<div class="sidebar-tree">' +
          '<button type="button" class="tree-section-btn" data-act="toggle-sec-projects">' +
            '<span>Проекты (' + getVisibleProjects().length + ')</span><span>' + (state.sectionProjectsOpen ? "v" : ">") + '</span>' +
          '</button>' +
          (state.sectionProjectsOpen ? projectsHtml : "") +
          recentHtml +
        '</div>' +
        '<div class="sidebar-foot">' +
          '<div class="user-meta">' +
            '<div class="user-meta-name">' + esc(user.name) + '</div>' +
            '<div class="user-meta-role">' + esc(user.title) + '</div>' +
          '</div>' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.activeView === "w4_profile" ? "wf-btn-primary" : "") + '" data-act="nav-w4" title="Профиль и настройки">Проф.</button>' +
        '</div>' +
      '</aside>'
    );
  }

  function renderStopRuleBanner() {
    if (!state.stopRuleActive || state.role !== "l2") return "";
    return (
      '<div class="stop-banner" role="alert">' +
        '<span>[СТОП-КРАН ИИ (T03/T24)] Обнаружен 1 критический пропуск в выборке контроля (Canary). Автозакрытие фоновых событий заблокировано до пересмотра исходных логов независимым L2.</span>' +
        '<div class="row-wrap">' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="open-stop-logs">Открыть исходные логи</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="l2-resolve-stop">Подтвердить пересмотр L2</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderProjectOverview() {
    var proj = getProject(state.selectedProjectOverviewId);
    if (!proj) return '<div class="page-scroll"><p>Проект не выбран.</p></div>';
    var activeVer = proj.versions.find(function (v) { return v.id === proj.selectedVersionId; }) || proj.versions[0];
    var chats = state.chats.filter(function (c) { return c.projectId === proj.id; });

    return (
      '<div class="page-scroll">' +
        '<div class="page-header">' +
          '<div>' +
            '<div class="wf-badge">Представление проекта (W1 · без KPI-дашборда)</div>' +
            '<h2 style="margin:6px 0 2px;">' + esc(proj.code + " · " + proj.title) + '</h2>' +
            '<div style="color:var(--ink-muted); font-size:13px;">Допуск: ' + esc(proj.admission) + ' · Модуль: ' + esc(proj.targetUrl) + '</div>' +
          '</div>' +
          '<div class="row-wrap">' +
            (state.role === "partner"
              ? '<button type="button" class="wf-btn wf-btn-primary" data-act="partner-upload-next" data-proj="' + proj.id + '">+ Загрузить новую сборку</button>'
              : '') +
            '<button type="button" class="wf-btn" data-act="new-chat-in-proj" data-proj="' + proj.id + '">+ Новый чат для ' + esc(activeVer.label) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="wf-box">' +
          '<div class="row-wrap" style="justify-content:space-between; margin-bottom:10px;">' +
            '<div class="row-wrap">' +
              '<strong>Активная версия в контексте:</strong>' +
              proj.versions.map(function (v) {
                var cls = v.id === activeVer.id ? "wf-btn wf-btn-sm wf-btn-primary" : "wf-btn wf-btn-sm";
                return '<button type="button" class="' + cls + '" data-act="switch-proj-ver" data-proj="' + proj.id + '" data-ver="' + v.id + '">' + esc(v.label) + '</button>';
              }).join("") +
            '</div>' +
            '<span class="wf-badge">Автопрогон: ' + esc(activeVer.autoRunId) + '</span>' +
          '</div>' +
          '<div class="wf-box-muted stack" style="gap:6px;">' +
            '<div><strong>Статус сборки ' + esc(activeVer.label) + ':</strong> ' + esc(activeVer.statusText) + ' (открытых дефектов: ' + activeVer.openDefects + ', ручной ре-тест: ' + (activeVer.manualRetestDone ? "пройден" : "ожидается") + ')</div>' +
            '<div><strong>КиберПаспорт:</strong> ' + (activeVer.passportId ? ('<span class="wf-badge wf-badge-solid">' + esc(activeVer.passportId) + '</span>') : 'Не выпущен') + '</div>' +
            '<div class="row-wrap">' +
              '<span><strong>SHA-256 (' + esc(activeVer.label) + '):</strong> <code>' + esc(state.showFullShaProject ? activeVer.sha256 : (activeVer.sha256.slice(0, 12) + "..." + activeVer.sha256.slice(-8))) + '</code></span>' +
              '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-proj-sha">' + (state.showFullShaProject ? "Свернуть хеш" : "Показать все 64 символа (T08)") + '</button>' +
            '</div>' +
          '</div>' +
          '<p style="margin:8px 0 0; font-size:12px; color:var(--ink-muted);">Правило неизменяемости: переключение версии здесь не меняет привязку уже созданных чатов к их исходным сборкам.</p>' +
        '</div>' +

        '<div class="wf-box">' +
          '<h3 style="margin:0 0 8px;">Чаты проекта (жестко привязаны к своей версии)</h3>' +
          '<table class="wf-table">' +
            '<thead><tr><th>Чат</th><th>Привязанная версия</th><th>Задача</th><th>Открыть</th></tr></thead>' +
            '<tbody>' +
              chats.map(function (c) {
                var staleNote = c.pinnedVersion !== activeVer.label ? ' (заморожен по ' + c.pinnedVersion + ')' : '';
                return (
                  '<tr>' +
                    '<td><strong>' + esc(c.title) + '</strong>' + esc(staleNote) + '</td>' +
                    '<td><span class="wf-badge">' + esc(c.pinnedVersion) + '</span></td>' +
                    '<td>' + esc(c.taskId || "Свободная сессия") + '</td>' +
                    '<td><button type="button" class="wf-btn wf-btn-sm" data-act="open-chat" data-chat="' + c.id + '">Открыть чат</button></td>' +
                  '</tr>'
                );
              }).join("") +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>'
    );
  }

  function renderW1Topbar(chat, proj) {
    var statusLabel = proj
      ? (proj.standStatus === "connected" ? ("Стенд подключен: " + proj.runtimeType) : "ОШИБКА СТЕНДА (T14)")
      : (chat.blindNoAi ? "Контрольная среда без ИИ (серверная изоляция)" : "Свободный чат без проекта");

    var logsCount = state.rawLogs.filter(function (l) {
      if (chat.taskId) return l.taskId === chat.taskId;
      if (chat.projectId) return l.projectId === chat.projectId;
      return true;
    }).length;

    var drawerHtml = "";
    if (state.connDrawerOpen && proj) {
      drawerHtml = (
        '<div class="w1-conn-drawer">' +
          '<div style="flex:1; min-width:220px;">' +
            '<label style="font-size:12px; display:block;">Целевой URL или Docker-образ (раскрывается по клику):</label>' +
            '<input type="text" class="wf-input" id="inpTargetUrl" value="' + esc(proj.targetUrl) + '" />' +
          '</div>' +
          '<div>' +
            '<label style="font-size:12px; display:block;">Режим контура:</label>' +
            '<select class="wf-select" id="selRuntimeType">' +
              '<option ' + (proj.runtimeType === "URL + Docker" ? "selected" : "") + '>URL + Docker</option>' +
              '<option ' + (proj.runtimeType === "Docker-контейнер" ? "selected" : "") + '>Docker-контейнер</option>' +
              '<option ' + (proj.runtimeType === "Локальный архив" ? "selected" : "") + '>Локальный архив</option>' +
            '</select>' +
          '</div>' +
          '<button type="button" class="wf-btn wf-btn-primary wf-btn-sm" data-act="save-conn-settings" data-proj="' + proj.id + '">Применить и проверить допуск (T11)</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-stand-err" data-proj="' + proj.id + '">' +
            (proj.standStatus === "connected" ? "Смоделировать сбой стенда" : "Восстановить стенд") +
          '</button>' +
        '</div>'
      );
    }

    var task = chat.taskId ? getTask(chat.taskId) : null;
    var ttlChip = (state.role === "l1" && task && task.statusForL1 === "my" && !chat.blindNoAi)
      ? '<span class="wf-badge">Бронь: ' + task.ttlHoursLeft + ' ч из 24 ч</span>'
      : '';

    return (
      '<div class="w1-topbar">' +
        '<div class="w1-topbar-row">' +
          '<div class="w1-context-group">' +
            '<strong>' + esc(proj ? proj.title : chat.title) + '</strong>' +
            '<span class="wf-badge wf-badge-solid">' + esc(chat.pinnedVersion) + '</span>' +
            ttlChip +
            '<span class="wf-badge">' + esc(statusLabel) + '</span>' +
            (proj ? '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-conn-drawer">Настройки URL/Docker</button>' : '') +
            (proj && proj.standStatus === "error" ? '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="toggle-stand-err" data-proj="' + proj.id + '">Повторить подключение</button>' : '') +
          '</div>' +
          '<div class="w1-context-group">' +
            '<span>Логи: <strong>' + logsCount + ' событий</strong></span>' +
            '<button type="button" class="wf-btn wf-btn-sm ' + (chat.techMode === "logs" ? "wf-btn-primary" : "") + '" data-act="set-tech-mode" data-mode="' + (chat.techMode === "logs" ? "collapsed" : "logs") + '">' +
              (chat.techMode === "logs" ? "Свернуть логи" : "Развернуть все логи") +
            '</button>' +
            (proj ? '<button type="button" class="wf-btn wf-btn-sm ' + (chat.techMode === "stand" ? "wf-btn-primary" : "") + '" data-act="set-tech-mode" data-mode="' + (chat.techMode === "stand" ? "collapsed" : "stand") + '">Стенд</button>' : '') +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="open-draft-report">Черновик отчета (W3)</button>' +
          '</div>' +
        '</div>' +
        drawerHtml +
      '</div>'
    );
  }

  function renderAgentOperationBox(chat) {
    if (!chat.agentOp) return "";
    var op = chat.agentOp;
    var stageLabels = {
      planning: "1. Планирование (до запуска)",
      approval: "2. Ожидает согласования пользователя (M3 допуск)",
      running: "3. Выполнение (" + op.stepIndex + "/3)",
      error: "4. Ошибка / Отказ модели (ручной разбор открыт)",
      cancelled: "5. Операция отменена пользователем",
      completed: "6. Завершено · артефакты зафиксированы за " + chat.pinnedVersion
    };

    var stepsHtml = op.steps.map(function (st, idx) {
      var mark = idx < op.doneCount ? "[v]" : (op.stage === "running" && idx === op.doneCount ? "[..]" : "[ ]");
      return '<div><code>' + mark + '</code> ' + esc(st) + '</div>';
    }).join("");

    var actionsHtml = "";
    if (op.stage === "planning" || op.stage === "approval") {
      actionsHtml = (
        '<div class="row-wrap" style="margin-top:8px;">' +
          '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="op-approve">Согласовать активную пробу и запустить</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="op-cancel">Отменить</button>' +
        '</div>'
      );
    } else if (op.stage === "running") {
      actionsHtml = (
        '<div class="row-wrap" style="margin-top:8px;">' +
          '<span style="font-size:12px; color:var(--ink-muted);">Прогон продолжится в фоне при переключении на другой чат.</span>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="op-cancel">Отменить операцию</button>' +
        '</div>'
      );
    } else if (op.stage === "error") {
      actionsHtml = (
        '<div class="row-wrap" style="margin-top:8px;">' +
          '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="op-retry">Повторить запрос</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="logs">Перейти к ручному разбору логов</button>' +
        '</div>'
      );
    }

    return (
      '<div class="agent-op-box">' +
        '<div class="row-wrap" style="justify-content:space-between; margin-bottom:6px;">' +
          '<strong>Операция агента: ' + esc(stageLabels[op.stage] || op.stage) + '</strong>' +
          '<span class="wf-badge">Полномочие: ' + esc(op.permissionLevel) + '</span>' +
        '</div>' +
        '<div class="stack" style="gap:3px; font-size:13px;">' + stepsHtml + '</div>' +
        actionsHtml +
      '</div>'
    );
  }

  function renderTechPane(chat, proj) {
    if (chat.techMode === "collapsed") return "";

    if (chat.techMode === "finding") {
      var finding = null;
      chat.messages.forEach(function (m) {
        if (m.findings) {
          m.findings.forEach(function (f) {
            if (f.id === chat.selectedFindingId) finding = f;
          });
        }
      });
      if (!finding) {
        return (
          '<section class="w1-tech-pane" aria-label="Находка">' +
            '<div class="w1-tech-head"><strong>Детали находки</strong><button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="collapsed">Закрыть</button></div>' +
            '<div class="w1-tech-body"><p>Выберите находку в чате слева.</p></div>' +
          '</section>'
        );
      }

      return (
        '<section class="w1-tech-pane" aria-label="Карточка находки и дифф">' +
          '<div class="w1-tech-head">' +
            '<div><strong>[' + esc(finding.severity) + '] ' + esc(finding.title) + '</strong> <span class="wf-badge">' + esc(chat.pinnedVersion) + '</span></div>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="collapsed">Свернуть</button>' +
          '</div>' +
          '<div class="w1-tech-body stack">' +
            '<div><strong>Расположение:</strong> <code>' + esc(finding.location) + '</code></div>' +
            '<div>' +
              '<strong>Предложенная правка агента (только подготовка, не автоприменение в прод):</strong>' +
              '<pre class="code-block">' + esc(finding.diff) + '</pre>' +
            '</div>' +
            '<div>' +
              '<strong>Воспроизведение (PoC):</strong>' +
              '<pre class="code-block">' + esc(finding.poc) + '</pre>' +
            '</div>' +
            '<div class="row-wrap">' +
              '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="set-tech-mode" data-mode="stand">Проверить пробу на стенде</button>' +
              (state.role !== "partner"
                ? '<button type="button" class="wf-btn wf-btn-sm" data-act="add-finding-to-report" data-fid="' + finding.id + '">+ Добавить в черновик отчета</button>'
                : '<button type="button" class="wf-btn wf-btn-sm" data-act="partner-download-patch">Скачать дифф для разработчика</button>') +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "stand") {
      if (proj && proj.standStatus === "error") {
        return (
          '<section class="w1-tech-pane" aria-label="Стенд недоступен">' +
            '<div class="w1-tech-head"><strong>Стенд приложения · ' + esc(chat.pinnedVersion) + '</strong><button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="collapsed">Свернуть</button></div>' +
            '<div class="w1-tech-body">' +
              '<div class="wf-box-dashed stack">' +
                '<strong>Стенд временно недоступен (T14): таймаут изолированного контейнера ' + esc(proj.targetUrl) + '</strong>' +
                '<p style="margin:0;">Данные диалога и черновика отчета сохранены.</p>' +
                '<div class="row-wrap"><button type="button" class="wf-btn wf-btn-primary" data-act="toggle-stand-err" data-proj="' + proj.id + '">Повторить подключение</button></div>' +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }
      return (
        '<section class="w1-tech-pane" aria-label="Стенд приложения">' +
          '<div class="w1-tech-head">' +
            '<strong>Ручной стенд · ' + esc(proj ? proj.targetUrl : "") + ' (' + esc(chat.pinnedVersion) + ')</strong>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="collapsed">Свернуть</button>' +
          '</div>' +
          '<div class="w1-tech-body stack">' +
            '<div class="wf-box-muted stack">' +
              '<div class="row-wrap" style="justify-content:space-between;">' +
                '<strong>HTTP-проба на изолированном стенде</strong>' +
                '<span class="wf-badge">Полномочие: Проверка</span>' +
              '</div>' +
              '<code>GET /api/group/14 (авторизован как группа 11)</code>' +
              '<div class="row-wrap">' +
                '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="run-stand-probe">Выполнить запрос на ' + esc(chat.pinnedVersion) + '</button>' +
                (chat.pinnedVersion === "v1.3" && state.role === "l1"
                  ? '<button type="button" class="wf-btn wf-btn-sm" data-act="mark-manual-retest">Подтвердить ручной ре-тест v1.3 (T15)</button>'
                  : '') +
              '</div>' +
            '</div>' +
            '<div class="wf-box">' +
              '<strong>Ответ стенда (' + esc(chat.pinnedVersion) + '):</strong>' +
              '<pre class="code-block">' + (chat.pinnedVersion === "v1.3"
                ? "HTTP/1.1 403 Forbidden\n{\"error\": \"access_denied_for_foreign_group\", \"retest\": \"PASS\"}"
                : "HTTP/1.1 200 OK\n[{\"group\": 14, \"subject\": \"Криптография\", \"records\": 24}]") + '</pre>' +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    // techMode === "logs"
    var logs = state.rawLogs.filter(function (l) {
      if (chat.taskId && l.taskId !== chat.taskId && l.projectId !== chat.projectId) return false;
      if (chat.projectId && !chat.taskId && l.projectId !== chat.projectId) return false;
      if (chat.logsSource !== "all" && l.source !== chat.logsSource) return false;
      if (chat.logsQuery && l.rawText.toLowerCase().indexOf(chat.logsQuery.toLowerCase()) === -1) return false;
      return true;
    });

    var sources = [];
    state.rawLogs.forEach(function (l) {
      if (sources.indexOf(l.source) === -1) sources.push(l.source);
    });

    var tabsHtml = chat.blindNoAi
      ? '<span class="wf-badge wf-badge-solid">Только исходные обезличенные события (выводы ИИ скрыты сервером)</span>'
      : (
        '<div class="tabs-bar">' +
          '<button type="button" class="tab-btn ' + (chat.logsTab === "raw" ? "active" : "") + '" data-act="set-logs-tab" data-tab="raw">Исходные обезличенные события (до фильтра ИИ)</button>' +
          '<button type="button" class="tab-btn ' + (chat.logsTab === "agent" ? "active" : "") + '" data-act="set-logs-tab" data-tab="agent">Выводы и группировка агента</button>' +
        '</div>'
      );

    return (
      '<section class="w1-tech-pane" aria-label="Развернутые логи">' +
        '<div class="w1-tech-head">' +
          '<strong>Развернутые логи · ' + esc(chat.pinnedVersion) + '</strong>' +
          '<div class="row-wrap">' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="export-logs">Выгрузить (без ПДн)</button>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="collapsed">Свернуть</button>' +
          '</div>' +
        '</div>' +
        '<div class="w1-tech-body stack">' +
          '<div class="row-wrap">' +
            '<input type="text" class="wf-input" style="flex:1; min-width:180px;" id="inpLogSearch" placeholder="Поиск по тексту событий..." value="' + esc(chat.logsQuery) + '" />' +
            '<select class="wf-select" style="width:auto;" id="selLogSource">' +
              '<option value="all">Все узлы</option>' +
              sources.map(function (s) {
                return '<option value="' + esc(s) + '" ' + (chat.logsSource === s ? "selected" : "") + '>' + esc(s) + '</option>';
              }).join("") +
            '</select>' +
            '<select class="wf-select" style="width:auto;" id="selLogPeriod">' +
              '<option value="today_09">Сегодня 09:00 - 10:00</option>' +
              '<option value="shift_24h">За 24 часа</option>' +
            '</select>' +
          '</div>' +
          tabsHtml +
          '<table class="wf-table">' +
            '<thead><tr><th>Время</th><th>Узел</th><th>' + (chat.logsTab === "agent" && !chat.blindNoAi ? "Группировка / вердикт ИИ" : "Сырое обезличенное событие") + '</th><th>Действие</th></tr></thead>' +
            '<tbody>' +
              (logs.length ? logs.map(function (l) {
                var cellText = (chat.logsTab === "agent" && !chat.blindNoAi)
                  ? (l.agentNote || "Не классифицировано") + (l.aiTaggedNoise ? " [ПОМЕЧЕНО КАК ШУМ ИИ]" : "")
                  : l.rawText;
                return (
                  '<tr>' +
                    '<td><code>' + esc(l.time) + '</code></td>' +
                    '<td><code>' + esc(l.source) + '</code></td>' +
                    '<td>' + esc(cellText) + '</td>' +
                    '<td><button type="button" class="wf-btn wf-btn-sm" data-act="add-log-to-report" data-lid="' + l.id + '">+ В отчет</button></td>' +
                  '</tr>'
                );
              }).join("") : '<tr><td colspan="4">Совпадений не найдено.</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  function renderW1Chat() {
    var chat = getChat(state.activeChatId) || state.chats[0];
    var proj = chat.projectId ? getProject(chat.projectId) : null;
    var narrowClass = chat.techMode !== "collapsed" ? "narrow" : "";

    var msgsHtml = chat.messages.map(function (m) {
      var isUser = m.author === "Вы";
      var findingsHtml = "";
      if (m.findings && m.findings.length) {
        findingsHtml = '<div class="msg-findings">' + m.findings.map(function (f) {
          var sel = chat.techMode === "finding" && chat.selectedFindingId === f.id;
          return (
            '<div class="finding-row ' + (sel ? "selected" : "") + '">' +
              '<div><strong>[' + esc(f.severity) + ']</strong> ' + esc(f.title) + ' <span style="color:var(--ink-muted)">(' + esc(f.location) + ')</span></div>' +
              '<button type="button" class="wf-btn wf-btn-sm" data-act="inspect-finding" data-fid="' + f.id + '">Открыть дифф / PoC</button>' +
            '</div>'
          );
        }).join("") + '</div>';
      }
      return (
        '<div class="msg-card ' + (isUser ? "user" : "agent") + '">' +
          '<div class="msg-meta"><strong>' + esc(m.author) + '</strong><span>' + esc(m.time) + '</span></div>' +
          '<div>' + esc(m.text) + '</div>' +
          findingsHtml +
        '</div>'
      );
    }).join("");

    var aiDownNote = (state.aiUnavailable && !chat.blindNoAi)
      ? '<div class="wf-box-dashed" style="margin:8px 14px 0;"><strong>Локальный ИИ временно недоступен (T23).</strong> Внешние вызовы заблокированы, данные ОУ остаются в контуре. Доступны ручной разбор исходных логов, стенд и передача отчета L2.</div>'
      : '';

    var composerHtml = "";
    if (chat.blindNoAi) {
      composerHtml = (
        '<div class="chat-composer">' +
          '<div class="wf-box-dashed" style="margin-bottom:4px;">' +
            '<strong>СЕРВЕРНАЯ ИЗОЛЯЦИЯ ЗАЧЕТА БЕЗ ИИ (T06):</strong> Подсказки ИИ отключены на сервере, перенос И-1049 в другие чаты заблокирован. Зафиксируйте собственный вывод по исходным логам справа.' +
          '</div>' +
          '<div class="row-wrap">' +
            '<input type="text" class="wf-input" style="flex:1;" id="inpExamCause" placeholder="Ваша причина инцидента (напр.: подбор пароля SSH, открыт порт 22)..." value="' + esc(chat.examNotesCause || "") + '" />' +
            '<input type="text" class="wf-input" style="flex:1;" id="inpExamPlan" placeholder="План мер..." value="' + esc(chat.examNotesPlan || "") + '" />' +
            '<button type="button" class="wf-btn wf-btn-primary" data-act="submit-blind-exam">Сохранить в отчет и сдать L2</button>' +
          '</div>' +
        '</div>'
      );
    } else {
      composerHtml = (
        '<div class="chat-composer">' +
          '<div class="chat-composer-row">' +
            '<input type="text" class="wf-input" id="inpChatPrompt" placeholder="Спросить КиберЩит или поставить задачу агенту (для ' + esc(chat.pinnedVersion) + ')..." value="' + esc(chat.draftText || "") + '" />' +
            '<button type="button" class="wf-btn wf-btn-primary" data-act="send-chat-prompt">Отправить</button>' +
          '</div>' +
          '<div class="chat-composer-tools">' +
            '<div class="row-wrap">' +
              '<button type="button" class="wf-btn wf-btn-sm wf-btn-dashed" data-act="test-cross-chat-isolation" title="Проверка серверной изоляции И-1049 (T06)">+ Прикрепить И-1049 (проверка T06)</button>' +
              '<button type="button" class="wf-btn wf-btn-sm" data-act="start-agent-op">Запустить глубокую проверку (план -> согласование -> фон)</button>' +
              (state.role === "partner" && proj ? '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="partner-request-audit" data-proj="' + proj.id + '">Запросить аудит у эксперта</button>' : '') +
            '</div>' +
            '<span style="color:var(--ink-muted)">Уровень рассуждения: Средний | Голос</span>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      renderW1Topbar(chat, proj) +
      aiDownNote +
      '<div class="w1-workspace">' +
        '<section class="w1-chat-pane ' + narrowClass + '" aria-label="Диалог сессии">' +
          '<div class="chat-messages">' +
            msgsHtml +
            renderAgentOperationBox(chat) +
          '</div>' +
          composerHtml +
        '</section>' +
        renderTechPane(chat, proj) +
      '</div>'
    );
  }

  function renderW2Tasks() {
    var role = state.role;
    var activeTab = state.w2Tab[role];

    if (role === "partner") {
      var myProjects = state.projects.filter(function (p) { return p.ownerId === "P-09"; });
      var myOrders = state.tasks.filter(function (t) { return t.projectId === "proj-portal" || t.projectId === "proj-bot"; });
      return (
        '<div class="page-scroll">' +
          '<div class="page-header">' +
            '<div><h2 style="margin:0;">Запросы на аудит (W2)</h2><span style="color:var(--ink-muted)">Подача сборок на ручной аудит и контроль статуса (с учетом закрытых заказов NDA, T20)</span></div>' +
            '<button type="button" class="wf-btn wf-btn-primary" data-act="partner-create-order">+ Создать запрос на аудит</button>' +
          '</div>' +
          '<div class="wf-box-muted row-wrap" style="justify-content:space-between;">' +
            '<span><strong>Примечание MVP:</strong> витрина «Кандидаты» исключена из текущего релиза; закрытые заказы работают через допуск наставника L2 и NDA.</span>' +
          '</div>' +
          '<table class="wf-table">' +
            '<thead><tr><th>Проект и версия</th><th>Режим доступа</th><th>Статус проверки</th><th>Действие</th></tr></thead>' +
            '<tbody>' +
              myOrders.map(function (t) {
                var p = getProject(t.projectId);
                return (
                  '<tr>' +
                    '<td><strong>' + esc(p ? p.title : t.title) + '</strong> · <span class="wf-badge">' + esc(t.versionLabel) + '</span></td>' +
                    '<td>' + (t.ndaInviteOnly ? "Закрытый заказ (NDA до 18.12)" : "Стандартный аудит") + '</td>' +
                    '<td>' + esc(t.partnerStatus || t.slaText) + '</td>' +
                    '<td><button type="button" class="wf-btn wf-btn-sm" data-act="open-chat" data-chat="' + t.chatId + '">Открыть среду (W1)</button></td>' +
                  '</tr>'
                );
              }).join("") +
            '</tbody>' +
          '</table>' +
          '<div class="wf-box">' +
            '<h3 style="margin:0 0 8px;">Быстрая подача новой заявки</h3>' +
            '<div class="row-wrap">' +
              '<select class="wf-select" style="width:auto;" id="selPartnerProj">' +
                myProjects.map(function (p) { return '<option value="' + p.id + '">' + esc(p.title) + ' (' + esc(p.selectedVersionId) + ')</option>'; }).join("") +
              '</select>' +
              '<label><input type="checkbox" id="chkPartnerNda" /> Закрытый заказ по NDA (T20)</label>' +
              '<button type="button" class="wf-btn wf-btn-primary" data-act="partner-submit-order">Отправить в работу</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    var tabs = role === "l1"
      ? [
          { id: "available", label: "Доступные задачи (" + state.tasks.filter(function (t) { return t.statusForL1 === "available" && t.kind !== "blind_exam"; }).length + ")" },
          { id: "my", label: "Мои задачи (" + state.tasks.filter(function (t) { return t.statusForL1 === "my"; }).length + ", слоты " + getL1SlotCount() + "/2)" },
          { id: "submitted", label: "Переданные на проверку (" + state.tasks.filter(function (t) { return t.statusForL1 === "submitted"; }).length + ")" }
        ]
      : [
          { id: "available", label: "Доступные задачи / Инциденты" },
          { id: "my", label: "Собственная работа" },
          { id: "review", label: "Ожидают решения (отчеты + СТОП ИИ)" }
        ];

    var filteredTasks = state.tasks.filter(function (t) {
      if (role === "l1") {
        if (activeTab === "available") return t.statusForL1 === "available" && t.kind !== "blind_exam";
        if (activeTab === "my") return t.statusForL1 === "my";
        return t.statusForL1 === "submitted";
      } else {
        if (activeTab === "available") return t.statusForL1 === "available";
        if (activeTab === "my") return t.statusForL1 === "my";
        return t.statusForL1 === "submitted" || t.kind === "blind_exam";
      }
    });

    var rowsHtml = filteredTasks.map(function (t) {
      var histText = t.assignmentHistory.map(function (h) {
        return h.member + " (" + h.started + (h.ended ? " - " + h.ended : " - активен") + ")";
      }).join("; ");
      var actionBtns = [];
      if (role === "l1" && activeTab === "available") {
        actionBtns.push('<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="l1-take-task" data-task="' + t.id + '">Взять в работу (24ч)</button>');
      } else {
        actionBtns.push('<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="open-chat" data-chat="' + t.chatId + '">Открыть в рабочей среде</button>');
      }
      if (role === "l1" && activeTab === "my" && t.kind !== "blind_exam") {
        actionBtns.push('<button type="button" class="wf-btn wf-btn-sm" data-act="l1-handover-shift" data-task="' + t.id + '">Передать по смене (T04)</button>');
        actionBtns.push('<button type="button" class="wf-btn wf-btn-sm" data-act="l1-release-slot" data-task="' + t.id + '">Снять бронь</button>');
      }
      return (
        '<tr>' +
          '<td>' +
            '<strong>' + esc(t.title) + '</strong> ' +
            '<span class="wf-badge">' + esc(t.versionLabel) + '</span> ' +
            (t.blindNoAi ? '<span class="wf-badge wf-badge-solid">Контрольная без ИИ (назначена наставником)</span>' : '') +
            (histText ? '<div style="font-size:12px; color:var(--ink-muted); margin-top:4px;">История смен: ' + esc(histText) + '</div>' : '') +
          '</td>' +
          '<td>' + esc(t.slaText) + (t.statusForL1 === "my" && !t.blindNoAi ? (" · осталось " + t.ttlHoursLeft + "ч") : "") + '</td>' +
          '<td><div class="row-wrap">' + actionBtns.join("") + '</div></td>' +
        '</tr>'
      );
    }).join("");

    var expertExtra = "";
    if (role === "l2" && activeTab === "review") {
      expertExtra = (
        '<div class="wf-box-dashed row-wrap" style="justify-content:space-between;">' +
          '<span><strong>Входящие на решение эксперта:</strong> отчеты стажеров, независимая аттестация (0-6), стоп-сигнал качества ИИ.</span>' +
          '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="nav-w3">Перейти к проверке отчетов (W3)</button>' +
        '</div>'
      );
    }

    return (
      '<div class="page-scroll">' +
        '<div class="page-header">' +
          '<div><h2 style="margin:0;">Задачи (W2)</h2><span style="color:var(--ink-muted)">' + (role === "l1" ? "Бронь до 2 слотов на 24 часа; контрольные без ИИ назначаются наставником в Мои задачи" : "Очередь смены и решения эксперта L2") + '</span></div>' +
          '<div class="tabs-bar">' +
            tabs.map(function (tb) {
              return '<button type="button" class="tab-btn ' + (activeTab === tb.id ? "active" : "") + '" data-act="set-w2-tab" data-tab="' + tb.id + '">' + esc(tb.label) + '</button>';
            }).join("") +
          '</div>' +
        '</div>' +
        expertExtra +
        '<table class="wf-table">' +
          '<thead><tr><th>Задание и привязка к версии</th><th>Срок / Статус брони</th><th>Действия</th></tr></thead>' +
          '<tbody>' + (rowsHtml || '<tr><td colspan="3">В этой вкладке сейчас нет задач.</td></tr>') + '</tbody>' +
        '</table>' +
      '</div>'
    );
  }

  function renderW3Reports() {
    var role = state.role;
    var visibleReports = state.reports.filter(function (r) {
      if (role === "partner") {
        return (r.projectId === "proj-portal" || r.projectId === "proj-bot") &&
          (r.lifecycleState === "verdict_sent" || r.lifecycleState === "passport_issued");
      }
      return true;
    });

    var rep = getReport(state.selectedReportId);
    if (!rep || visibleReports.indexOf(rep) === -1) {
      rep = visibleReports[0] || null;
      if (rep) state.selectedReportId = rep.id;
    }

    var stateLabels = {
      draft: "Черновик стажера",
      submitted: "Отправлен наставнику (ожидает ревью)",
      returned: "Возвращен с замечаниями",
      verdict_sent: "Вердикт отправлен заказчику",
      passport_issued: "КиберПаспорт КП-031 выпущен"
    };

    var listHtml = visibleReports.map(function (r) {
      var active = rep && rep.id === r.id;
      return (
        '<button type="button" class="tree-chat-btn ' + (active ? "active" : "") + '" style="border:1px solid var(--line); padding:8px;" data-act="select-report" data-rep="' + r.id + '">' +
          '<div><strong>' + esc(r.title) + '</strong><div style="font-size:12px; color:var(--ink-muted);">' + esc(stateLabels[r.lifecycleState]) + ' · редакций: ' + r.revisions.length + '</div></div>' +
          '<span class="wf-badge">' + esc(r.versionLabel) + '</span>' +
        '</button>'
      );
    }).join("");

    var detailHtml = "";
    if (!rep) {
      detailHtml = '<div class="wf-box"><p>Для роли Заказчик пока нет утвержденных вердиктов (черновики стажеров скрыты до проверки L2).</p></div>';
    } else {
      var proj = rep.projectId ? getProject(rep.projectId) : null;
      var verObj = proj ? proj.versions.find(function (v) { return v.label === rep.versionLabel; }) : null;
      var revisionsHtml = rep.revisions.map(function (rv) {
        return (
          '<tr>' +
            '<td><code>#' + rv.rev + '</code></td>' +
            '<td>' + esc(rv.time) + '</td>' +
            '<td><strong>' + esc(rv.status) + '</strong></td>' +
            '<td>' + esc(rv.note) + '</td>' +
          '</tr>'
        );
      }).join("");

      // Блок аттестации и перепроверки L2-2 (T19)
      var assessmentHtml = "";
      if (rep.assessment && (role === "l2" || role === "l1")) {
        var asmt = rep.assessment;
        var hideFirstScore = role === "l2" && state.l2BlindReviewerMode && asmt.scoreL2_2 === null;
        assessmentHtml = (
          '<div class="wf-box-dashed stack">' +
            '<div class="row-wrap" style="justify-content:space-between;">' +
              '<strong>Аттестация без ИИ: рубрика 0-6 (порог >= 5/6) и независимая перепроверка L2-2 (T19)</strong>' +
              (role === "l2" ? '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-l2-blind-mode">' + (state.l2BlindReviewerMode ? "Режим: Второй эксперт L2-2" : "Режим: Первый наставник L2-1") + '</button>' : '') +
            '</div>' +
            '<div>Первичная оценка L2-1: ' + (hideFirstScore ? '<span class="wf-badge wf-badge-solid">СКРЫТО от L2-2 до вынесения независимой оценки!</span>' : ('<strong>' + asmt.scoreL2_1 + ' / 6</strong> (' + esc(asmt.reviewerL2_1) + ')')) + '</div>' +
            '<div>Независимая перепроверка (L2-2 != L2-1): ' + (asmt.scoreL2_2 !== null ? ('<strong>' + asmt.scoreL2_2 + ' / 6</strong> (' + esc(asmt.reviewerL2_2) + ')') : '<em>Ожидает независимого решения L2-2</em>') + '</div>' +
            (role === "l2" && state.l2BlindReviewerMode && asmt.scoreL2_2 === null
              ? '<div class="row-wrap">' +
                  '<input type="number" min="0" max="6" id="inpL22Score" class="wf-input" style="width:90px;" value="5" />' +
                  '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="l22-submit-score" data-rep="' + rep.id + '">Вынести независимую оценку L2-2</button>' +
                '</div>'
              : '') +
            (role === "l2"
              ? '<div class="row-wrap">' +
                  '<button type="button" class="wf-btn wf-btn-sm" data-act="export-scos" data-rep="' + rep.id + '" ' + (asmt.scoreL2_2 === null ? "disabled" : "") + '>' +
                    (asmt.scosExportedAt ? ("Зачет передан в ГИС СЦОС (" + asmt.scosExportedAt + ")") : "Передать зачет 5/6 в ГИС СЦОС") +
                  '</button>' +
                '</div>'
              : '') +
          '</div>'
        );
      }

      // Блок действий по ролям
      var roleActionsHtml = "";
      if (role === "l1" && (rep.lifecycleState === "draft" || rep.lifecycleState === "returned")) {
        roleActionsHtml = (
          '<div class="stack">' +
            '<label><strong>Резюме стажера (добавьте выводы к автособранным артефактам):</strong></label>' +
            '<textarea class="wf-textarea" rows="3" id="txtDraftSummary">' + esc(rep.draftSummary) + '</textarea>' +
            '<div class="row-wrap"><button type="button" class="wf-btn wf-btn-primary" data-act="l1-submit-report" data-rep="' + rep.id + '">Отправить автоматически привязанному наставнику</button></div>' +
          '</div>'
        );
      } else if (role === "l2") {
        var canIssuePassport = proj && proj.versions.some(function (v) { return v.id === "v1.3" && v.openDefects === 0 && v.manualRetestDone && !v.passportId; });
        var passportIssuedVer = proj && proj.versions.find(function (v) { return !!v.passportId; });
        roleActionsHtml = (
          '<div class="stack">' +
            '<div class="row-wrap">' +
              '<button type="button" class="wf-btn" data-act="l2-return-report" data-rep="' + rep.id + '">Вернуть стажеру с замечаниями (новая редакция)</button>' +
              '<button type="button" class="wf-btn wf-btn-primary" data-act="l2-send-verdict" data-rep="' + rep.id + '">Утвердить и отправить вердикт заказчику</button>' +
              (rep.projectId === "proj-school15"
                ? '<button type="button" class="wf-btn" data-act="l2-send-nkcki" data-rep="' + rep.id + '">' + (rep.nkckiReceipt ? ("Квитанция НКЦКИ: " + rep.nkckiReceipt) : "Зафиксировать карточку НКЦКИ (187-ФЗ)") + '</button>'
                : '') +
            '</div>' +
            (proj && proj.id === "proj-portal"
              ? '<div class="wf-box-muted row-wrap" style="justify-content:space-between;">' +
                  '<span>' + (passportIssuedVer ? ('Выпущен паспорт: <strong>' + passportIssuedVer.passportId + '</strong> для сборки <strong>' + passportIssuedVer.label + '</strong>') : 'Выпуск КиберПаспорта КП-031 доступен для чистой сборки v1.3 после ручного ре-теста L1 (T08/T15).') + '</span>' +
                  '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="l2-issue-passport" data-proj="' + proj.id + '" ' + (canIssuePassport ? "" : "disabled") + '>Выпустить КиберПаспорт на v1.3</button>' +
                '</div>'
              : '') +
          '</div>'
        );
      } else if (role === "partner") {
        roleActionsHtml = (
          '<div class="wf-box-muted">' +
            '<strong>Результат проверки для заказчика:</strong> ' + esc(rep.customerVerdictText || rep.draftSummary) +
            '<div class="row-wrap" style="margin-top:8px;">' +
              '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="partner-download-verdict">Скачать PDF вердикта</button>' +
            '</div>' +
          '</div>'
        );
      }

      detailHtml = (
        '<div class="wf-box stack">' +
          '<div class="row-wrap" style="justify-content:space-between;">' +
            '<div><h3 style="margin:0;">' + esc(rep.title) + '</h3><div style="font-size:12px; color:var(--ink-muted);">Наставник: ' + esc(rep.mentorL2) + '</div></div>' +
            '<span class="wf-badge wf-badge-solid">' + esc(stateLabels[rep.lifecycleState]) + '</span>' +
          '</div>' +
          (verObj ? ('<div><strong>SHA-256 (' + esc(verObj.label) + '):</strong> <code>' + esc(state.showFullShaReport ? verObj.sha256 : verObj.sha256.slice(0, 16) + "...") + '</code> <button type="button" class="wf-btn wf-btn-sm" data-act="toggle-rep-sha">' + (state.showFullShaReport ? "Свернуть" : "Все 64 hex") + '</button></div>') : '') +
          '<div><strong>Прикрепленные артефакты (автосборка из W1):</strong><ul>' +
            rep.artifacts.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join("") +
          '</ul></div>' +
          assessmentHtml +
          roleActionsHtml +
          '<div>' +
            '<strong>История редакций отчета:</strong>' +
            '<table class="wf-table" style="margin-top:6px;">' +
              '<thead><tr><th>Ред.</th><th>Время</th><th>Статус</th><th>Комментарий</th></tr></thead>' +
              '<tbody>' + revisionsHtml + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="page-scroll">' +
        '<div class="page-header">' +
          '<div><h2 style="margin:0;">Отчёты и паспорта (W3)</h2><span style="color:var(--ink-muted)">Раздельные жизненные циклы: черновик -> редакции отчета -> ревью L2 -> вердикт -> КиберПаспорт</span></div>' +
          (role === "l2" ? '<button type="button" class="wf-btn wf-btn-sm" data-act="l2-export-summary">Выгрузить обезличенную сводку (без ПДн, T18/T13)</button>' : '') +
        '</div>' +
        '<div class="split-two">' +
          '<div class="stack">' + listHtml + '</div>' +
          detailHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderW4Profile() {
    var user = state.users[state.role];
    var isIntern = state.role === "l1";
    return (
      '<div class="page-scroll">' +
        '<div class="page-header">' +
          '<div><h2 style="margin:0;">Профиль и настройки (W4)</h2><span style="color:var(--ink-muted)">' + esc(user.name + " · " + user.group) + '</span></div>' +
        '</div>' +
        (isIntern ? (
          '<div class="split-two">' +
            '<div class="wf-box stack">' +
              '<h3 style="margin:0;">Подтвержденный практический опыт</h3>' +
              '<table class="wf-table">' +
                '<thead><tr><th>Работа</th><th>Основание</th><th>Дата</th><th>Итог</th></tr></thead>' +
                '<tbody>' +
                  state.practiceEntries.map(function (pe) {
                    return '<tr><td>' + esc(pe.title) + '</td><td>' + esc(pe.source) + '</td><td>' + esc(pe.date) + '</td><td><strong>' + esc(pe.score) + '</strong></td></tr>';
                  }).join("") +
                '</tbody>' +
              '</table>' +
            '</div>' +
            '<div class="wf-box stack">' +
              '<div class="row-wrap" style="justify-content:space-between;">' +
                '<h3 style="margin:0;">Гранулярные согласия 152-ФЗ</h3>' +
                '<span class="wf-badge">Задел (витрина вне MVP)</span>' +
              '</div>' +
              '<p style="margin:0; font-size:13px; color:var(--ink-muted);">Управление доступом по конкретным организациям (T10). Отзыв доступа не влияет на зачет в вузе.</p>' +
              '<table class="wf-table">' +
                '<thead><tr><th>Работодатель</th><th>Статус</th><th>Переключить</th></tr></thead>' +
                '<tbody>' +
                  state.consents152.map(function (c) {
                    return (
                      '<tr>' +
                        '<td><strong>' + esc(c.employer) + '</strong><div style="font-size:12px; color:var(--ink-muted);">' + esc(c.history) + '</div></td>' +
                        '<td><span class="wf-badge ' + (c.active ? "wf-badge-solid" : "") + '">' + (c.active ? "Активно" : "Отозвано") + '</span></td>' +
                        '<td><button type="button" class="wf-btn wf-btn-sm" data-act="toggle-consent" data-cid="' + c.id + '">' + (c.active ? "Отозвать" : "Выдать") + '</button></td>' +
                      '</tr>'
                    );
                  }).join("") +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>'
        ) : (
          '<div class="wf-box"><p>Персональные настройки среды (уведомления смены, горячие клавиши, параметры ввода). Внешний переключатель тем и визуальных стилей перенесен в Этап III.</p></div>'
        )) +
      '</div>'
    );
  }

  function renderW5OuCabinet() {
    var ou = state.ouCabinet;
    var user = state.users.org_admin;

    var stateTabs = (
      '<div class="wf-box-dashed row-wrap" style="justify-content:space-between;">' +
        '<span><strong>Состояния кабинета W5 (проверка прототипа):</strong></span>' +
        '<div class="row-wrap">' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.ouViewState === "incident" ? "wf-btn-primary" : "") + '" data-act="set-ou-state" data-st="incident">Активный инцидент (И-1042)</button>' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.ouViewState === "healthy" ? "wf-btn-primary" : "") + '" data-act="set-ou-state" data-st="healthy">Система стабильна</button>' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.ouViewState === "unavailable" ? "wf-btn-primary" : "") + '" data-act="set-ou-state" data-st="unavailable">Мониторинг недоступен (T14)</button>' +
        '</div>' +
      '</div>'
    );

    var bodyHtml = "";
    if (state.ouViewState === "healthy") {
      bodyHtml = (
        '<div class="wf-box">' +
          '<h2 style="margin:0 0 6px;">Система работает стабильно</h2>' +
          '<p style="margin:0;">Активных угроз и сбоев в ' + esc(ou.orgName) + ' не выявлено. Действий от администратора не требуется.</p>' +
        '</div>'
      );
    } else if (state.ouViewState === "unavailable") {
      bodyHtml = (
        '<div class="wf-box-dashed stack">' +
          '<h2 style="margin:0;">Мониторинг временно недоступен (T14)</h2>' +
          '<p style="margin:0;">Связь с приемником центра мониторинга прервана. Локальный коллектор школы продолжает сбор: в буфере сохранено <strong>' + ou.bufferCountOffline + ' событий</strong>, данные не потеряны и передадутся автоматически после восстановления связи.</p>' +
          '<div class="row-wrap"><button type="button" class="wf-btn wf-btn-primary" data-act="ou-retry-sync">Обновить статус соединения</button></div>' +
        '</div>'
      );
    } else {
      bodyHtml = (
        '<div class="wf-box stack">' +
          '<div class="row-wrap" style="justify-content:space-between;">' +
            '<h2 style="margin:0;">Требуется внимание: ' + esc(ou.issueHeadline) + '</h2>' +
            '<span class="wf-badge">' + esc(ou.incidentId) + '</span>' +
          '</div>' +
          '<p style="margin:0;">' + esc(ou.issueExplain) + '</p>' +
          '<div>' +
            '<strong>Что нужно сделать у себя (3 шага):</strong>' +
            '<ol style="margin:6px 0 0 18px; padding:0;">' +
              ou.steps.map(function (st) { return '<li style="margin-bottom:4px;">' + esc(st) + '</li>'; }).join("") +
            '</ol>' +
          '</div>' +
          '<div><strong>Текущий статус:</strong> ' + esc(ou.verificationStatus) + (ou.lastReplyId ? (' · <code>' + esc(ou.lastReplyId) + '</code>') : '') + '</div>' +
          '<div>' +
            '<label for="inpOuComment" style="display:block; margin-bottom:4px;">Короткий комментарий (необязательно):</label>' +
            '<input type="text" id="inpOuComment" class="wf-input" placeholder="Например: сертификат обновлен и nginx перезагружен" value="' + esc(ou.commentDraft) + '" />' +
          '</div>' +
          '<div class="row-wrap">' +
            '<button type="button" class="wf-btn wf-btn-primary" data-act="ou-confirm-fixed">Исправлено - проверить сейчас</button>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="w5-shell">' +
        '<div class="w5-container">' +
          '<div class="row-wrap" style="justify-content:space-between; border-bottom:1px solid var(--line-strong); padding-bottom:10px;">' +
            '<div><strong>КиберЩит · Кабинет организации (W5)</strong><div style="font-size:12px; color:var(--ink-muted);">' + esc(ou.orgName) + '</div></div>' +
            '<span class="wf-badge">' + esc(user.name) + '</span>' +
          '</div>' +
          stateTabs +
          bodyHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderMain() {
    ensureValidContextForRole();
    renderHarness();

    var root = document.getElementById("appRoot");
    if (state.role === "org_admin") {
      root.innerHTML = renderW5OuCabinet();
      return;
    }

    var content = "";
    if (state.activeView === "w1_project") content = renderProjectOverview();
    else if (state.activeView === "w2_tasks") content = renderW2Tasks();
    else if (state.activeView === "w3_reports") content = renderW3Reports();
    else if (state.activeView === "w4_profile") content = renderW4Profile();
    else content = renderW1Chat();

    root.innerHTML = (
      renderSidebar() +
      '<main class="main-area">' +
        renderStopRuleBanner() +
        content +
      '</main>'
    );
  }

  function startBackgroundOp(chatId) {
    var chat = getChat(chatId);
    if (!chat) return;
    if (bgTimers[chatId]) clearInterval(bgTimers[chatId]);

    if (state.aiUnavailable) {
      chat.agentOp.stage = "error";
      renderMain();
      return;
    }

    chat.agentOp.stage = "running";
    chat.agentOp.stepIndex = 1;
    chat.agentOp.doneCount = 1;
    renderMain();

    bgTimers[chatId] = setInterval(function () {
      var target = getChat(chatId);
      if (!target || !target.agentOp || target.agentOp.stage !== "running") {
        clearInterval(bgTimers[chatId]);
        return;
      }
      target.agentOp.stepIndex += 1;
      target.agentOp.doneCount += 1;
      if (target.agentOp.doneCount >= target.agentOp.steps.length) {
        clearInterval(bgTimers[chatId]);
        target.agentOp.stage = "completed";
        target.messages.push({
          id: "m-op-" + Date.now(),
          author: "КиберЩит (Агент)",
          time: "Только что",
          text: "Фоновая проверка сборки " + target.pinnedVersion + " успешно завершена. Новые артефакты закреплены за этой версией."
        });
        showToast("Фоновая проверка в чате «" + target.title + "» завершена.");
      }
      renderMain();
    }, 1100);
  }

  function renderSearchModal() {
    var q = (document.getElementById("searchInput").value || "").trim().toLowerCase();
    var out = document.getElementById("searchResults");
    var items = [];
    getVisibleProjects().forEach(function (p) {
      if (!q || (p.title + " " + p.code).toLowerCase().indexOf(q) !== -1) {
        items.push({ kind: "Проект", label: p.code + " · " + p.title, act: "open-project", id: p.id });
      }
    });
    state.chats.forEach(function (c) {
      if (state.role === "partner" && (!c.projectId || getProject(c.projectId).ownerId !== "P-09")) return;
      if (c.hiddenInRecent && state.role !== "l1" && state.role !== "l2") return;
      if (!q || (c.title + " " + c.pinnedVersion).toLowerCase().indexOf(q) !== -1) {
        items.push({ kind: "Чат", label: c.title + " (" + c.pinnedVersion + ")", act: "open-chat", id: c.id });
      }
    });
    out.innerHTML = items.length ? items.map(function (it) {
      var attr = it.act === "open-project" ? 'data-proj="' + it.id + '"' : 'data-chat="' + it.id + '"';
      return '<button type="button" class="wf-btn" style="text-align:left;" data-search-act="' + it.act + '" ' + attr + '>[' + esc(it.kind) + '] ' + esc(it.label) + '</button>';
    }).join("") : '<p style="color:var(--ink-muted)">Ничего не найдено в рамках прав текущей роли.</p>';
  }

  // Делегирование событий
  document.addEventListener("click", function (e) {
    var roleBtn = e.target.closest("[data-role]");
    if (roleBtn) {
      state.role = roleBtn.getAttribute("data-role");
      if (state.role === "l2" && state.activeView === "w1_chat" && state.activeChatId === "chat-exam-1049") {
        state.activeChatId = "chat-portal-auth";
      }
      renderMain();
      return;
    }

    var srchBtn = e.target.closest("[data-search-act]");
    if (srchBtn) {
      var sact = srchBtn.getAttribute("data-search-act");
      document.getElementById("searchModal").classList.add("hidden");
      if (sact === "open-project") {
        state.selectedProjectOverviewId = srchBtn.getAttribute("data-proj");
        state.activeView = "w1_project";
      } else {
        state.activeChatId = srchBtn.getAttribute("data-chat");
        state.activeView = "w1_chat";
      }
      renderMain();
      return;
    }

    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");

    if (act === "toggle-sidebar") {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    } else if (act === "open-search") {
      document.getElementById("searchModal").classList.remove("hidden");
      renderSearchModal();
      document.getElementById("searchInput").focus();
      return;
    } else if (act === "toggle-sec-projects") {
      state.sectionProjectsOpen = !state.sectionProjectsOpen;
    } else if (act === "toggle-sec-recent") {
      state.sectionRecentOpen = !state.sectionRecentOpen;
    } else if (act === "toggle-project") {
      var pId = el.getAttribute("data-proj");
      state.expandedProjects[pId] = !state.expandedProjects[pId];
    } else if (act === "open-project") {
      state.selectedProjectOverviewId = el.getAttribute("data-proj");
      state.activeView = "w1_project";
    } else if (act === "open-chat") {
      state.activeChatId = el.getAttribute("data-chat");
      state.activeView = "w1_chat";
      state.connDrawerOpen = false;
    } else if (act === "new-chat") {
      if (state.role === "partner") {
        var newIdP = "chat-new-" + Date.now();
        state.chats.push({
          id: newIdP, projectId: "proj-portal", pinnedVersion: getProject("proj-portal").selectedVersionId,
          taskId: null, title: "Проверка сборки", blindNoAi: false, draftText: "", techMode: "collapsed",
          selectedFindingId: null, logsTab: "raw", logsQuery: "", logsSource: "all", logsPeriod: "today_09", agentOp: null,
          messages: [{ id: "m-new", author: "Система", time: "Сейчас", text: "Создан новый чат в контексте Портала колледжа." }]
        });
        state.activeChatId = newIdP;
      } else {
        var newId = "chat-free-" + Date.now();
        state.chats.push({
          id: newId, projectId: null, pinnedVersion: "Вне проекта", taskId: null,
          title: "Новый свободный чат", blindNoAi: false, draftText: "", techMode: "collapsed",
          selectedFindingId: null, logsTab: "raw", logsQuery: "", logsSource: "all", logsPeriod: "today_09", agentOp: null,
          messages: [{ id: "m-new", author: "КиберЩит (Агент)", time: "Сейчас", text: "Опишите задачу или прикрепите артефакты. Контрольные зачеты без ИИ сюда не прикрепляются." }]
        });
        state.activeChatId = newId;
      }
      state.activeView = "w1_chat";
    } else if (act === "new-chat-in-proj") {
      var prj = getProject(el.getAttribute("data-proj"));
      var verObj = prj.versions.find(function (v) { return v.id === prj.selectedVersionId; });
      var cid = "chat-pr-" + Date.now();
      state.chats.push({
        id: cid, projectId: prj.id, pinnedVersion: verObj.label, taskId: null,
        title: "Сессия " + verObj.label, blindNoAi: false, draftText: "", techMode: "collapsed",
        selectedFindingId: null, logsTab: "raw", logsQuery: "", logsSource: "all", logsPeriod: "today_09", agentOp: null,
        messages: [{ id: "m-p", author: "Система", time: "Сейчас", text: "Чат жестко привязан к версии " + verObj.label + " (SHA-256: " + verObj.sha256.slice(0, 12) + "...)." }]
      });
      state.expandedProjects[prj.id] = true;
      state.activeChatId = cid;
      state.activeView = "w1_chat";
    } else if (act === "switch-proj-ver") {
      var targetProj = getProject(el.getAttribute("data-proj"));
      targetProj.selectedVersionId = el.getAttribute("data-ver");
      showToast("Выбрана версия " + targetProj.selectedVersionId + ". Старые чаты сохранили исходную привязку.");
    } else if (act === "toggle-proj-sha") {
      state.showFullShaProject = !state.showFullShaProject;
    } else if (act === "toggle-rep-sha") {
      state.showFullShaReport = !state.showFullShaReport;
    } else if (act === "partner-upload-next") {
      var upProj = getProject(el.getAttribute("data-proj"));
      var nextNum = upProj.versions.length + 2;
      var nextVer = "v1." + nextNum;
      var fakeSha = (Date.now().toString(16) + "a1b2c3d4e5f678901234567890abcdef1234567890abcdef12345678").slice(0, 64);
      upProj.versions.unshift({
        id: nextVer, label: nextVer, sha256: fakeSha, autoRunId: "ПР-09" + nextNum,
        openDefects: 0, manualRetestDone: false, passportId: null,
        statusText: "Загружена заказчиком (требует проверки и ре-теста)"
      });
      upProj.selectedVersionId = nextVer;
      showToast("Загружена новая сборка " + nextVer + " с новым SHA-256.");
    } else if (act === "nav-w2") {
      state.activeView = "w2_tasks";
    } else if (act === "nav-w3") {
      state.activeView = "w3_reports";
    } else if (act === "nav-w4") {
      state.activeView = "w4_profile";
    } else if (act === "toggle-conn-drawer") {
      state.connDrawerOpen = !state.connDrawerOpen;
    } else if (act === "save-conn-settings") {
      var cp = getProject(el.getAttribute("data-proj"));
      cp.targetUrl = document.getElementById("inpTargetUrl").value;
      cp.runtimeType = document.getElementById("selRuntimeType").value;
      state.connDrawerOpen = false;
      showToast("Настройки модуля обновлены, допуск перепроверен.");
    } else if (act === "toggle-stand-err") {
      var ep = getProject(el.getAttribute("data-proj"));
      ep.standStatus = ep.standStatus === "connected" ? "error" : "connected";
    } else if (act === "set-tech-mode") {
      var chat = getChat(state.activeChatId);
      chat.techMode = el.getAttribute("data-mode");
    } else if (act === "inspect-finding") {
      var cFin = getChat(state.activeChatId);
      cFin.selectedFindingId = el.getAttribute("data-fid");
      cFin.techMode = "finding";
    } else if (act === "set-logs-tab") {
      var cLog = getChat(state.activeChatId);
      cLog.logsTab = el.getAttribute("data-tab");
    } else if (act === "export-logs") {
      showToast("Выгружен обезличенный срез событий (без ПДн ОУ).");
    } else if (act === "send-chat-prompt") {
      var cSend = getChat(state.activeChatId);
      var txt = (document.getElementById("inpChatPrompt").value || "").trim();
      if (!txt) return;
      cSend.draftText = "";
      cSend.messages.push({ id: "mu-" + Date.now(), author: "Вы", time: "Сейчас", text: txt });
      if (state.aiUnavailable) {
        cSend.agentOp = {
          stage: "error", permissionLevel: "Анализ", stepIndex: 0, doneCount: 0,
          steps: ["Запрос к модели отклонен (локальный ИИ недоступен, данные ОУ сохранены локально)"]
        };
      } else {
        cSend.messages.push({
          id: "ma-" + Date.now(), author: "КиберЩит (Агент)", time: "Сейчас",
          text: "Ответ сформирован строго по сборке " + cSend.pinnedVersion + ". Для запуска активной пробы на стенде используйте согласование операции."
        });
      }
    } else if (act === "start-agent-op") {
      var cOp = getChat(state.activeChatId);
      cOp.agentOp = {
        stage: "approval",
        permissionLevel: "Проверка на стенде",
        stepIndex: 0,
        doneCount: 0,
        steps: [
          "Проверка действительности допуска (M3 admission)",
          "Изолированная HTTP-проба контрольных маршрутов",
          "Сверка ответа и подготовка диффа (без автоприменения)"
        ]
      };
    } else if (act === "op-approve") {
      startBackgroundOp(state.activeChatId);
      return;
    } else if (act === "op-cancel") {
      var cCan = getChat(state.activeChatId);
      if (bgTimers[cCan.id]) clearInterval(bgTimers[cCan.id]);
      if (cCan.agentOp) cCan.agentOp.stage = "cancelled";
      showToast("Операция отменена пользователем.");
    } else if (act === "op-retry") {
      startBackgroundOp(state.activeChatId);
      return;
    } else if (act === "test-cross-chat-isolation") {
      showToast("403 AI_ISOLATED_EXAM (T06): контрольный инцидент И-1049 заблокирован сервером для переноса в чаты с ИИ.");
    } else if (act === "run-stand-probe") {
      showToast("HTTP-проба выполнена в изолированном стенде.");
    } else if (act === "mark-manual-retest") {
      var pRet = getProject("proj-portal");
      var v13 = pRet.versions.find(function (v) { return v.id === "v1.3"; });
      v13.manualRetestDone = true;
      v13.statusText = "Ре-тест L1 пройден (дефектов 0, готов к паспорту)";
      showToast("Ручной ре-тест v1.3 подтвержден! Теперь L2 может выпустить КиберПаспорт КП-031.");
    } else if (act === "add-finding-to-report" || act === "add-log-to-report") {
      var repDraft = state.reports.find(function (r) { return r.id === "rep-portal-v12"; });
      repDraft.artifacts.push("Артефакт из W1 (" + new Date().toLocaleTimeString().slice(0, 5) + ")");
      showToast("Артефакт привязан к черновику отчета в W3.");
    } else if (act === "open-draft-report") {
      state.activeView = "w3_reports";
    } else if (act === "submit-blind-exam") {
      var cEx = getChat("chat-exam-1049");
      cEx.examNotesCause = document.getElementById("inpExamCause").value;
      cEx.examNotesPlan = document.getElementById("inpExamPlan").value;
      var exRep = getReport("rep-exam-1049");
      if (cEx.examNotesCause) exRep.draftSummary = cEx.examNotesCause + " | " + cEx.examNotesPlan;
      state.selectedReportId = "rep-exam-1049";
      state.activeView = "w3_reports";
      showToast("Выводы сохранены без использования ИИ и переданы в отчет наставнику.");
    } else if (act === "set-w2-tab") {
      state.w2Tab[state.role] = el.getAttribute("data-tab");
    } else if (act === "l1-take-task") {
      if (getL1SlotCount() >= 2) {
        showToast("Отказ (T16): занято 2 из 2 слотов. Снимите бронь или сдайте одну задачу.");
        return;
      }
      var tTake = getTask(el.getAttribute("data-task"));
      tTake.statusForL1 = "my";
      tTake.assigneeL1 = "C-027";
      tTake.ttlHoursLeft = 24;
      tTake.assignmentHistory.push({ member: "C-027 (Петров А.)", started: "Сейчас", ended: null });
      showToast("Задание «" + tTake.title + "» забронировано на 24 часа.");
    } else if (act === "l1-release-slot") {
      var tRel = getTask(el.getAttribute("data-task"));
      tRel.statusForL1 = "available";
      tRel.assigneeL1 = null;
      if (tRel.assignmentHistory.length) tRel.assignmentHistory[tRel.assignmentHistory.length - 1].ended = "Снято досрочно";
      showToast("Бронь снята, слот освобожден.");
    } else if (act === "l1-handover-shift") {
      var tHo = getTask(el.getAttribute("data-task"));
      if (tHo.assignmentHistory.length) tHo.assignmentHistory[tHo.assignmentHistory.length - 1].ended = "14:00:00";
      tHo.assignmentHistory.push({ member: "C-031 (Смена 2)", started: "14:00:00", ended: null });
      tHo.statusForL1 = "submitted";
      tHo.assigneeL1 = "C-031";
      showToast("Передача смены в 14:00:00 зафиксирована (T04): старые вкладки смены 1 заблокированы для записи.");
    } else if (act === "partner-request-audit" || act === "partner-submit-order" || act === "partner-create-order") {
      state.activeView = "w2_tasks";
      showToast("Запрос на аудит зарегистрирован в очереди смены W2.");
    } else if (act === "select-report") {
      state.selectedReportId = el.getAttribute("data-rep");
    } else if (act === "l1-submit-report") {
      var rSub = getReport(el.getAttribute("data-rep"));
      var sumEl = document.getElementById("txtDraftSummary");
      if (sumEl) rSub.draftSummary = sumEl.value;
      rSub.lifecycleState = "submitted";
      rSub.revisions.push({
        rev: rSub.revisions.length + 1,
        time: "Сейчас",
        status: "Отправлено наставнику L2",
        note: "Отправлено автоматически привязанному эксперту Морозову Д.А.",
        summarySnapshot: rSub.draftSummary
      });
      var linkedT = getTask(rSub.taskId);
      if (linkedT) linkedT.statusForL1 = "submitted";
      showToast("Редакция #" + rSub.revisions.length + " отправлена наставнику.");
    } else if (act === "l2-return-report") {
      var rRet = getReport(el.getAttribute("data-rep"));
      rRet.lifecycleState = "returned";
      rRet.revisions.push({
        rev: rRet.revisions.length + 1,
        time: "Сейчас",
        status: "Возвращено с замечаниями L2",
        note: "Уточните воспроизведение исправления на стенде.",
        summarySnapshot: rRet.draftSummary
      });
      var lt = getTask(rRet.taskId);
      if (lt) lt.statusForL1 = "my";
      showToast("Отчет возвращен стажеру с сохранением прошлой редакции в истории.");
    } else if (act === "l2-send-verdict") {
      var rVerd = getReport(el.getAttribute("data-rep"));
      rVerd.lifecycleState = "verdict_sent";
      rVerd.customerVerdictText = "Проверено экспертом L2: дефекты подтверждены, ожидается исправленная сборка v1.3.";
      showToast("Официальный вердикт отправлен заказчику в W3.");
    } else if (act === "l2-issue-passport") {
      var pPas = getProject(el.getAttribute("data-proj"));
      var vPas = pPas.versions.find(function (v) { return v.id === "v1.3"; });
      vPas.passportId = "КП-031";
      vPas.statusText = "Выпущен КиберПаспорт КП-031";
      var rPas = getReport("rep-portal-v12");
      rPas.lifecycleState = "passport_issued";
      showToast("Выпущен КиберПаспорт КП-031 для проверенной сборки v1.3 (T08/T15).");
    } else if (act === "toggle-l2-blind-mode") {
      state.l2BlindReviewerMode = !state.l2BlindReviewerMode;
    } else if (act === "l22-submit-score") {
      var sc = Number(document.getElementById("inpL22Score").value);
      if (isNaN(sc) || sc < 0 || sc > 6) {
        showToast("Ошибка рубрики: допустима оценка строго от 0 до 6.");
        return;
      }
      var rEx = getReport(el.getAttribute("data-rep"));
      rEx.assessment.scoreL2_2 = sc;
      rEx.assessment.reviewerL2_2 = "L2-02 (Независимый эксперт)";
      showToast("Независимая оценка L2-2 зафиксирована (" + sc + "/6).");
    } else if (act === "export-scos") {
      var rSc = getReport(el.getAttribute("data-rep"));
      if (!rSc.assessment.scosExportedAt) {
        rSc.assessment.scosExportedAt = "16.12 15:10 (без логов ОУ)";
        showToast("Зачет 5/6 идемпотентно передан в ГИС СЦОС (T19).");
      } else {
        showToast("Повторная отправка не дублирует запись СЦОС.");
      }
    } else if (act === "l2-send-nkcki") {
      var rNk = getReport(el.getAttribute("data-rep"));
      if (!rNk.nkckiReceipt) {
        rNk.nkckiReceipt = "NKCKI-2026-187FZ-041";
        showToast("Карточка инцидента КИИ зафиксирована в НКЦКИ (187-ФЗ).");
      } else {
        showToast("Квитанция НКЦКИ уже получена ранее (идемпотентность T17).");
      }
    } else if (act === "l2-export-summary") {
      showToast("Выгружена обезличенная сводка без ПДн и сырых журналов ОУ для руководства/методиста.");
    } else if (act === "open-stop-logs") {
      state.activeChatId = "chat-ou-1042";
      getChat("chat-ou-1042").techMode = "logs";
      getChat("chat-ou-1042").logsTab = "raw";
      state.activeView = "w1_chat";
    } else if (act === "l2-resolve-stop") {
      state.stopRuleActive = false;
      showToast("Пересмотр пропуска подтвержден независимым L2; СТОП-кран снят с сохранением журнала.");
    } else if (act === "toggle-consent") {
      var cObj = state.consents152.find(function (c) { return c.id === el.getAttribute("data-cid"); });
      cObj.active = !cObj.active;
      cObj.history = (cObj.active ? "Выдано" : "Отозвано") + " 16.12.2026";
      showToast("Согласие 152-ФЗ для «" + cObj.employer + "» обновлено.");
    } else if (act === "set-ou-state") {
      state.ouViewState = el.getAttribute("data-st");
    } else if (act === "ou-confirm-fixed") {
      var ou = state.ouCabinet;
      var comment = (document.getElementById("inpOuComment").value || "").trim();
      ou.commentDraft = comment;
      if (!ou.lastReplyId) {
        ou.lastReplyId = "msg-89f2a";
        ou.lastReplyTime = "Сейчас";
        ou.verificationStatus = "Подтверждение получено, центр выполняет перепроверку (повторный клик не создаст дубль)";
        showToast("Ответ ОУ передан центру мониторинга.");
      } else {
        showToast("Защита от дубля (T02): исходное подтверждение msg-89f2a уже зафиксировано.");
      }
    } else if (act === "ou-retry-sync") {
      showToast("Выполнен опрос приемника M1: буфер (10 событий) ожидает восстановления шлюза.");
    } else if (act === "partner-download-verdict" || act === "partner-download-patch") {
      showToast("Артефакт подготовлен для выгрузки.");
    }

    renderMain();
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "inpLogSearch") {
      var c = getChat(state.activeChatId);
      if (c) { c.logsQuery = e.target.value; renderMain(); }
    } else if (e.target.id === "inpChatPrompt") {
      var c2 = getChat(state.activeChatId);
      if (c2) c2.draftText = e.target.value;
    } else if (e.target.id === "searchInput") {
      renderSearchModal();
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id === "selLogSource") {
      var c = getChat(state.activeChatId);
      if (c) { c.logsSource = e.target.value; renderMain(); }
    }
  });

  // Стендовые кнопки в верхней служебной панели
  document.getElementById("btnSimStopRule").addEventListener("click", function () {
    state.stopRuleActive = !state.stopRuleActive;
    renderMain();
  });

  document.getElementById("btnSimAiDown").addEventListener("click", function () {
    state.aiUnavailable = !state.aiUnavailable;
    renderMain();
  });

  document.getElementById("btnSimExpire24h").addEventListener("click", function () {
    var t = getTask("task-portal-v12");
    if (t && t.statusForL1 === "my") {
      t.statusForL1 = "available";
      t.assigneeL1 = null;
      t.ttlHoursLeft = 24;
      if (t.assignmentHistory.length) t.assignmentHistory[t.assignmentHistory.length - 1].ended = "Истекло 24ч";
      showToast("Смоделировано истечение 24 ч брони (T16/T05): задача вернулась в Доступные, слот освобожден.");
    } else {
      showToast("Задача v1.2 сейчас не в бронях стажера.");
    }
    renderMain();
  });

  document.getElementById("btnResetProto").addEventListener("click", function () {
    Object.keys(bgTimers).forEach(function (k) { clearInterval(bgTimers[k]); });
    state = window.CYBERSHIELD_PROTO_DATA.createInitialState();
    showToast("Прототип сброшен к исходному состоянию.");
    renderMain();
  });

  document.getElementById("btnCloseSearch").addEventListener("click", function () {
    document.getElementById("searchModal").classList.add("hidden");
  });

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (state.role !== "org_admin") {
        document.getElementById("searchModal").classList.remove("hidden");
        renderSearchModal();
        document.getElementById("searchInput").focus();
      }
    } else if (e.key === "Escape") {
      document.getElementById("searchModal").classList.add("hidden");
    }
  });

  renderMain();
})();
