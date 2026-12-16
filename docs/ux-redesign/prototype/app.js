(function () {
  var state = window.CYBERSHIELD_PROTO_DATA.createInitialState();
  var bgTimers = {};
  var resizing = false;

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
    }
  }

  function defaultWidthForTech(chat) {
    if (chat.techMode === "logs") return 66;
    if (chat.techMode === "stand") return 60;
    if (chat.techMode === "finding") {
      var fin = findSelectedFinding(chat);
      if (fin && fin.detailKind === "brief") return 34;
      return 50;
    }
    return 45;
  }

  function findSelectedFinding(chat) {
    var found = null;
    chat.messages.forEach(function (m) {
      if (m.findings) {
        m.findings.forEach(function (f) {
          if (f.id === chat.selectedFindingId) found = f;
        });
      }
    });
    return found;
  }

  function renderHarness() {
    var roles = [
      { id: "l1", label: "Стажер (l1)" },
      { id: "l2", label: "Эксперт (l2)" },
      { id: "partner", label: "Заказчик (partner)" },
      { id: "org_admin", label: "Админ ОУ (W5)" }
    ];
    document.getElementById("roleSwitcher").innerHTML = roles.map(function (r) {
      var cls = state.role === r.id ? "wf-btn wf-btn-sm wf-btn-primary" : "wf-btn wf-btn-sm";
      return '<button type="button" class="' + cls + '" data-role="' + r.id + '">' + esc(r.label) + '</button>';
    }).join("");

    document.getElementById("lblStopRule").textContent = state.stopRuleActive ? "ВКЛ" : "ВЫКЛ";
    document.getElementById("lblAiDown").textContent = state.aiUnavailable ? "ОТКАЗ (T23)" : "OK";

    // Изоляция тест-кнопки И-1049: в интерфейсе заказчика не показываем кнопку проверки И-1049
    var isoBtn = document.getElementById("btnSimIsolationT06");
    if (isoBtn) {
      isoBtn.classList.toggle("hidden", state.role === "partner" || state.role === "org_admin");
    }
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
    var reviewed = state.stopRuleReview.reviewedByL2;
    return (
      '<div class="stop-banner" role="alert">' +
        '<span>[СТОП-КРАН ИИ (T03/T24)] ' +
          (reviewed
            ? ('Пропущенное событие log-2 проверено вручную (' + esc(state.stopRuleReview.note) + '). Теперь блокировку можно снять.')
            : '1 критический пропуск модели в выборке (Canary). Автозакрытие фона заблокировано до фактического пересмотра события в исходных логах.') +
        '</span>' +
        '<div class="row-wrap">' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="open-stop-logs">Перейти к пропуску в исходных логах</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="l2-resolve-stop" ' + (reviewed ? '' : 'title="Доступно после фактического пересмотра события в исходных логах"') + '>' +
            (reviewed ? 'Подтвердить пересмотр и снять СТОП' : 'Снять СТОП (сначала проверьте лог)') +
          '</button>' +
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
              '<strong>Активная версия:</strong>' +
              proj.versions.map(function (v) {
                var cls = v.id === activeVer.id ? "wf-btn wf-btn-sm wf-btn-primary" : "wf-btn wf-btn-sm";
                return '<button type="button" class="' + cls + '" data-act="switch-proj-ver" data-proj="' + proj.id + '" data-ver="' + v.id + '">' + esc(v.label) + '</button>';
              }).join("") +
            '</div>' +
            '<span class="wf-badge">Автопрогон: ' + esc(activeVer.autoRunId) + '</span>' +
          '</div>' +
          '<div class="wf-box-muted stack" style="gap:6px;">' +
            '<div><strong>Статус сборки ' + esc(activeVer.label) + ':</strong> ' + esc(activeVer.statusText) + ' (дефектов: ' + activeVer.openDefects + ', ре-тест: ' + (activeVer.manualRetestDone ? "пройден" : "ожидается") + ')</div>' +
            '<div><strong>КиберПаспорт:</strong> ' + (activeVer.passportId ? ('<span class="wf-badge wf-badge-solid">' + esc(activeVer.passportId) + '</span>') : 'Не выпущен') + '</div>' +
            '<div class="row-wrap">' +
              '<span><strong>SHA-256 (' + esc(activeVer.label) + '):</strong> <code>' + esc(state.showFullShaProject ? activeVer.sha256 : (activeVer.sha256.slice(0, 12) + "..." + activeVer.sha256.slice(-8))) + '</code></span>' +
              '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-proj-sha">' + (state.showFullShaProject ? "Свернуть" : "Все 64 символа") + '</button>' +
            '</div>' +
          '</div>' +
          '<p style="margin:8px 0 0; font-size:12px; color:var(--ink-muted);">Переключение версии в проекте не меняет привязку существующих чатов.</p>' +
        '</div>' +

        '<div class="wf-box">' +
          '<h3 style="margin:0 0 8px;">Чаты проекта</h3>' +
          '<table class="wf-table">' +
            '<thead><tr><th>Чат</th><th>Привязанная версия</th><th>Задача</th><th>Действие</th></tr></thead>' +
            '<tbody>' +
              chats.map(function (c) {
                var staleNote = c.pinnedVersion !== activeVer.label ? ' (закреплен за ' + c.pinnedVersion + ')' : '';
                return (
                  '<tr>' +
                    '<td><strong>' + esc(c.title) + '</strong>' + esc(staleNote) + '</td>' +
                    '<td><span class="wf-badge">' + esc(c.pinnedVersion) + '</span></td>' +
                    '<td>' + esc(c.taskId || "Свободная сессия") + '</td>' +
                    '<td><button type="button" class="wf-btn wf-btn-sm" data-act="open-chat" data-chat="' + c.id + '">Открыть</button></td>' +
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
    // Упрощенная верхняя полоса: только применимые к текущей сессии элементы
    var boundProj = proj || (chat.boundContextId ? getProject(chat.boundContextId) : null);
    var task = chat.taskId ? getTask(chat.taskId) : null;
    var hasReport = !!(chat.reportId && getReport(chat.reportId) && state.role !== "partner");

    var connControl = "";
    if (boundProj) {
      var connText = boundProj.standStatus === "connected"
        ? ("Подключен: " + boundProj.runtimeType + " [v]")
        : "Ошибка подключения стенда [!]";
      connControl = '<button type="button" class="w1-conn-btn" data-act="toggle-conn-drawer" title="Раскрыть настройки URL/Docker">' + esc(connText) + '</button>';
    }

    var ttlChip = (state.role === "l1" && task && task.statusForL1 === "my" && !chat.blindNoAi)
      ? '<span class="wf-badge wf-badge-muted">Бронь ' + task.ttlHoursLeft + 'ч</span>'
      : '';

    var drawerHtml = "";
    if (state.connDrawerOpen && boundProj) {
      drawerHtml = (
        '<div class="w1-conn-drawer">' +
          '<div style="flex:1; min-width:220px;">' +
            '<label style="font-size:12px; display:block;">URL / Docker-образ:</label>' +
            '<input type="text" class="wf-input" id="inpTargetUrl" value="' + esc(boundProj.targetUrl) + '" />' +
          '</div>' +
          '<div>' +
            '<label style="font-size:12px; display:block;">Тип:</label>' +
            '<select class="wf-select" id="selRuntimeType">' +
              '<option ' + (boundProj.runtimeType === "URL + Docker" ? "selected" : "") + '>URL + Docker</option>' +
              '<option ' + (boundProj.runtimeType === "Docker-контейнер" ? "selected" : "") + '>Docker-контейнер</option>' +
              '<option ' + (boundProj.runtimeType === "Локальный архив" ? "selected" : "") + '>Локальный архив</option>' +
            '</select>' +
          '</div>' +
          '<button type="button" class="wf-btn wf-btn-primary wf-btn-sm" data-act="save-conn-settings" data-proj="' + boundProj.id + '">Применить</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-stand-err" data-proj="' + boundProj.id + '">' +
            (boundProj.standStatus === "connected" ? "Тест сбоя (T14)" : "Повторить подключение") +
          '</button>' +
        '</div>'
      );
    }

    var rightActions = [];
    if (boundProj || chat.blindNoAi) {
      rightActions.push(
        '<button type="button" class="wf-btn wf-btn-sm ' + (chat.techMode === "logs" ? "wf-btn-primary" : "") + '" data-act="set-tech-mode" data-mode="' + (chat.techMode === "logs" ? "collapsed" : "logs") + '">' +
          (chat.techMode === "logs" ? "Скрыть логи" : "Логи") +
        '</button>'
      );
    } else if (!chat.blindNoAi) {
      // В свободном чате логи чужих узлов не доступны, пока не выбран разрешенный контекст
      rightActions.push(
        '<button type="button" class="wf-btn wf-btn-sm ' + (chat.techMode === "logs" ? "wf-btn-primary" : "") + '" data-act="set-tech-mode" data-mode="' + (chat.techMode === "logs" ? "collapsed" : "logs") + '">Логи (выбор контекста)</button>'
      );
    }

    if (boundProj && !chat.blindNoAi) {
      rightActions.push(
        '<button type="button" class="wf-btn wf-btn-sm ' + (chat.techMode === "stand" ? "wf-btn-primary" : "") + '" data-act="set-tech-mode" data-mode="' + (chat.techMode === "stand" ? "collapsed" : "stand") + '">Стенд</button>'
      );
    }

    if (hasReport) {
      rightActions.push('<button type="button" class="wf-btn wf-btn-sm" data-act="open-draft-report">Черновик отчета</button>');
    }

    return (
      '<div class="w1-topbar">' +
        '<div class="w1-topbar-row">' +
          '<div class="w1-context-group">' +
            '<strong>' + esc(boundProj ? boundProj.title : chat.title) + '</strong>' +
            '<span class="wf-badge wf-badge-solid">' + esc(chat.pinnedVersion) + '</span>' +
            connControl +
            ttlChip +
          '</div>' +
          '<div class="w1-context-group">' +
            rightActions.join("") +
          '</div>' +
        '</div>' +
        drawerHtml +
      '</div>'
    );
  }

  function renderUnifiedComposer(chat) {
    if (chat.blindNoAi) {
      return (
        '<div class="composer-dock">' +
          '<div class="composer-shell">' +
            '<div style="font-size:12px;"><strong>Серверная изоляция режима без ИИ (T06):</strong> вызовы модели отключены. Зафиксируйте причину и план мер по исходным логам.</div>' +
            '<div class="row-wrap">' +
              '<input type="text" class="wf-input" style="flex:1;" id="inpExamCause" placeholder="Причина инцидента..." value="' + esc(chat.examNotesCause || "") + '" />' +
              '<input type="text" class="wf-input" style="flex:1;" id="inpExamPlan" placeholder="План мер..." value="' + esc(chat.examNotesPlan || "") + '" />' +
              '<button type="button" class="wf-btn wf-btn-primary" data-act="submit-blind-exam">Сохранить в отчет</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    var isRunning = chat.agentOp && (chat.agentOp.stage === "running" || chat.agentOp.stage === "approval");
    var attachChips = chat.attachments.length ? (
      '<div class="composer-attachments">' +
        chat.attachments.map(function (a, idx) {
          return '<span class="wf-badge">' + esc(a) + ' <button type="button" style="border:0;background:transparent;cursor:pointer;padding:0 2px;" data-act="remove-attachment" data-idx="' + idx + '" title="Убрать">x</button></span>';
        }).join("") +
      '</div>'
    ) : "";

    var attachMenu = "";
    if (state.attachMenuOpen) {
      var allowedProjects = getVisibleProjects();
      var currentCtx = chat.projectId || chat.boundContextId;
      var filesForCtx = currentCtx === "proj-portal"
        ? ["routes/schedule.ts", "middleware/auth.ts", "package-lock.json"]
        : (currentCtx === "proj-bot" ? ["bot/system_prompt.yaml", "Dockerfile"] : ["nginx.conf"]);

      attachMenu = (
        '<div class="composer-attach-menu">' +
          '<div class="row-wrap" style="justify-content:space-between;">' +
            '<strong>Прикрепить материал из разрешенного контекста:</strong>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-attach-menu">Закрыть</button>' +
          '</div>' +
          '<div class="row-wrap">' +
            filesForCtx.map(function (fn) {
              return '<button type="button" class="wf-btn wf-btn-sm" data-act="add-attachment" data-file="' + esc(fn) + '">+ ' + esc(fn) + '</button>';
            }).join("") +
          '</div>' +
          (!chat.projectId ? (
            '<div class="row-wrap" style="margin-top:4px;">' +
              '<span>Явный контекст проекта для свободного чата:</span>' +
              '<select class="wf-select" style="width:auto;" id="selFreeChatContext">' +
                '<option value="">-- Без контекста --</option>' +
                allowedProjects.map(function (p) {
                  return '<option value="' + esc(p.id) + '" ' + (chat.boundContextId === p.id ? "selected" : "") + '>' + esc(p.code + " · " + p.title) + '</option>';
                }).join("") +
              '</select>' +
            '</div>'
          ) : '') +
        '</div>'
      );
    }

    return (
      '<div class="composer-shell">' +
        '<textarea class="composer-textarea" id="inpChatPrompt" rows="2" placeholder="Опишите задачу проверки или задайте вопрос агенту (' + esc(chat.pinnedVersion) + ')...">' + esc(chat.draftText || "") + '</textarea>' +
        attachChips +
        attachMenu +
        '<div class="composer-bar">' +
          '<div class="composer-left-tools">' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-attach-menu" title="Прикрепить файлы или выбрать контекст">+ Прикрепить</button>' +
            '<select class="wf-select" style="width:auto; padding:3px 6px; font-size:12px;" id="selAnalysisMode" aria-label="Режим анализа">' +
              '<option value="fast" ' + (chat.analysisMode === "fast" ? "selected" : "") + '>Режим: Быстрый ответ</option>' +
              '<option value="deep" ' + (chat.analysisMode === "deep" ? "selected" : "") + '>Режим: Глубокая проверка (с планом)</option>' +
              '<option value="stand" ' + (chat.analysisMode === "stand" ? "selected" : "") + '>Режим: Проба на стенде</option>' +
            '</select>' +
            '<button type="button" class="wf-btn wf-btn-sm ' + (state.voiceListening ? "wf-btn-primary" : "") + '" data-act="toggle-voice">' +
              (state.voiceListening ? "Запись голоса..." : "Голос") +
            '</button>' +
          '</div>' +
          '<div class="composer-right-tools">' +
            (isRunning
              ? '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="op-cancel">Остановить выполнение</button>'
              : '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="send-chat-prompt">Отправить</button>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderAgentOperationBox(chat) {
    if (!chat.agentOp) return "";
    var op = chat.agentOp;
    var stageLabels = {
      planning: "Планирование",
      approval: "Ожидает согласования перед активной пробой",
      running: "Выполнение (" + op.stepIndex + "/3)",
      error: "Ошибка / Отказ ИИ (ручной разбор открыт)",
      cancelled: "Операция остановлена",
      completed: "Завершено · артефакты привязаны к " + chat.pinnedVersion
    };

    var stepsHtml = op.steps.map(function (st, idx) {
      var mark = idx < op.doneCount ? "[v]" : (op.stage === "running" && idx === op.doneCount ? "[..]" : "[ ]");
      return '<div><code>' + mark + '</code> ' + esc(st) + '</div>';
    }).join("");

    var actionsHtml = "";
    if (op.stage === "planning" || op.stage === "approval") {
      actionsHtml = (
        '<div class="row-wrap" style="margin-top:8px;">' +
          '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="op-approve">Согласовать и запустить</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="op-cancel">Отменить</button>' +
        '</div>'
      );
    } else if (op.stage === "error") {
      actionsHtml = (
        '<div class="row-wrap" style="margin-top:8px;">' +
          '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="op-retry">Повторить</button>' +
          '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="logs">Открыть исходные логи</button>' +
        '</div>'
      );
    }

    return (
      '<div class="agent-op-box">' +
        '<div class="row-wrap" style="justify-content:space-between; margin-bottom:6px;">' +
          '<strong>' + esc(stageLabels[op.stage] || op.stage) + '</strong>' +
          '<span class="wf-badge">Полномочие: ' + esc(op.permissionLevel) + '</span>' +
        '</div>' +
        '<div class="stack" style="gap:3px; font-size:13px;">' + stepsHtml + '</div>' +
        actionsHtml +
      '</div>'
    );
  }

  function renderTechPane(chat, proj) {
    if (chat.techMode === "collapsed") return "";

    var boundProj = proj || (chat.boundContextId ? getProject(chat.boundContextId) : null);
    var sizeControls = (
      '<div class="row-wrap">' +
        '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-size" data-pct="34">Компактно</button>' +
        '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-size" data-pct="62">Широко</button>' +
        '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-tech-fullscreen">' + (state.techFullscreen ? "Выйти из полного экрана" : "На весь экран") + '</button>' +
        '<button type="button" class="wf-btn wf-btn-sm" data-act="set-tech-mode" data-mode="collapsed">Закрыть</button>' +
      '</div>'
    );

    var paneClass = "w1-tech-pane" + (state.techFullscreen ? " fullscreen" : "");
    var styleWidth = state.techFullscreen ? "" : (' style="width:' + state.techWidthPct + '%;"');

    if (chat.techMode === "finding") {
      var finding = findSelectedFinding(chat);
      if (!finding) {
        return (
          '<section class="' + paneClass + '"' + styleWidth + ' aria-label="Находка">' +
            '<div class="w1-tech-head"><strong>Детали находки</strong>' + sizeControls + '</div>' +
            '<div class="w1-tech-body"><p>Выберите находку в диалоге.</p></div>' +
          '</section>'
        );
      }

      var isDiff = finding.detailKind === "diff";
      return (
        '<section class="' + paneClass + '"' + styleWidth + ' aria-label="Карточка находки">' +
          '<div class="w1-tech-head">' +
            '<div><strong>[' + esc(finding.severity) + '] ' + esc(finding.title) + '</strong> <span class="wf-badge">' + esc(chat.pinnedVersion) + '</span></div>' +
            sizeControls +
          '</div>' +
          '<div class="w1-tech-body stack">' +
            '<div><strong>Файл:</strong> <code>' + esc(finding.location) + '</code></div>' +
            '<div>' + esc(finding.summary) + '</div>' +
            (isDiff ? (
              '<div>' +
                '<strong>Дифф предложенного исправления (подготовка без автоприменения):</strong>' +
                '<pre class="code-block">' + esc(finding.diff) + '</pre>' +
              '</div>'
            ) : (
              '<div class="wf-box-muted"><strong>Краткий фрагмент правки:</strong><pre class="code-block" style="margin-top:6px;">' + esc(finding.diff) + '</pre></div>'
            )) +
            '<div>' +
              '<strong>Воспроизведение (PoC):</strong>' +
              '<pre class="code-block">' + esc(finding.poc) + '</pre>' +
            '</div>' +
            '<div class="row-wrap">' +
              '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="set-tech-mode" data-mode="stand">Проверить на стенде</button>' +
              (chat.reportId && state.role !== "partner"
                ? '<button type="button" class="wf-btn wf-btn-sm" data-act="add-finding-to-report" data-fid="' + finding.id + '">+ В черновик отчета</button>'
                : (state.role === "partner" ? '<button type="button" class="wf-btn wf-btn-sm" data-act="partner-download-patch">Скачать дифф</button>' : '')) +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "stand") {
      if (!boundProj) return "";
      if (boundProj.standStatus === "error") {
        return (
          '<section class="' + paneClass + '"' + styleWidth + ' aria-label="Стенд недоступен">' +
            '<div class="w1-tech-head"><strong>Стенд · ' + esc(chat.pinnedVersion) + '</strong>' + sizeControls + '</div>' +
            '<div class="w1-tech-body">' +
              '<div class="wf-box-dashed stack">' +
                '<strong>Стенд временно недоступен (T14): таймаут ' + esc(boundProj.targetUrl) + '</strong>' +
                '<p style="margin:0;">Диалог и накопленные артефакты сохранены.</p>' +
                '<div class="row-wrap"><button type="button" class="wf-btn wf-btn-primary" data-act="toggle-stand-err" data-proj="' + boundProj.id + '">Повторить подключение</button></div>' +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }
      return (
        '<section class="' + paneClass + '"' + styleWidth + ' aria-label="Стенд приложения">' +
          '<div class="w1-tech-head"><strong>Стенд · ' + esc(boundProj.targetUrl) + ' (' + esc(chat.pinnedVersion) + ')</strong>' + sizeControls + '</div>' +
          '<div class="w1-tech-body stack">' +
            '<div class="wf-box-muted stack">' +
              '<div class="row-wrap" style="justify-content:space-between;">' +
                '<strong>Ручная проба в изолированном контуре</strong>' +
                '<span class="wf-badge">Полномочие: Проверка</span>' +
              '</div>' +
              '<code>GET /api/group/14 (авторизован как группа 11)</code>' +
              '<div class="row-wrap">' +
                '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="run-stand-probe">Выполнить запрос</button>' +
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
    // Проверка изоляции: если это свободный чат без явно выбранного разрешенного контекста, логи других проектов скрыты!
    if (!chat.projectId && !chat.taskId && !chat.boundContextId) {
      var allowedForPick = getVisibleProjects();
      return (
        '<section class="' + paneClass + '"' + styleWidth + ' aria-label="Логи без контекста">' +
          '<div class="w1-tech-head"><strong>Логи · Контекст не выбран</strong>' + sizeControls + '</div>' +
          '<div class="w1-tech-body stack">' +
            '<div class="wf-box-dashed stack">' +
              '<strong>Изоляция данных (T01/T13): в свободном чате логи проектов и организаций недоступны без явного выбора.</strong>' +
              '<p style="margin:0;">Выберите разрешенный объект для подключения его журналов или откройте задачу из W2:</p>' +
              '<div class="row-wrap">' +
                allowedForPick.map(function (p) {
                  return '<button type="button" class="wf-btn wf-btn-sm" data-act="bind-free-chat-ctx" data-proj="' + p.id + '">Подключить ' + esc(p.code + " · " + p.title) + '</button>';
                }).join("") +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    var effectiveProjId = chat.projectId || chat.boundContextId;
    var logs = state.rawLogs.filter(function (l) {
      if (chat.taskId) {
        if (l.taskId !== chat.taskId && (!effectiveProjId || l.projectId !== effectiveProjId)) return false;
      } else if (effectiveProjId) {
        if (l.projectId !== effectiveProjId) return false;
      }
      if (chat.logsSource !== "all" && l.source !== chat.logsSource) return false;
      if (chat.logsQuery && l.rawText.toLowerCase().indexOf(chat.logsQuery.toLowerCase()) === -1) return false;
      return true;
    });

    var sources = [];
    logs.forEach(function (l) {
      if (sources.indexOf(l.source) === -1) sources.push(l.source);
    });

    var tabsHtml = chat.blindNoAi
      ? '<span class="wf-badge wf-badge-solid">Только исходные обезличенные события (выводы ИИ скрыты сервером)</span>'
      : (
        '<div class="tabs-bar">' +
          '<button type="button" class="tab-btn ' + (chat.logsTab === "raw" ? "active" : "") + '" data-act="set-logs-tab" data-tab="raw">Исходные обезличенные события</button>' +
          '<button type="button" class="tab-btn ' + (chat.logsTab === "agent" ? "active" : "") + '" data-act="set-logs-tab" data-tab="agent">Выводы и группировка агента</button>' +
        '</div>'
      );

    return (
      '<section class="' + paneClass + '"' + styleWidth + ' aria-label="Развернутые логи">' +
        '<div class="w1-tech-head">' +
          '<strong>Логи · ' + esc(boundProj ? boundProj.title : chat.pinnedVersion) + '</strong>' +
          sizeControls +
        '</div>' +
        '<div class="w1-tech-body stack">' +
          '<div class="row-wrap">' +
            '<input type="text" class="wf-input" style="flex:1; min-width:160px;" id="inpLogSearch" placeholder="Поиск по событиям..." value="' + esc(chat.logsQuery) + '" />' +
            '<select class="wf-select" style="width:auto;" id="selLogSource">' +
              '<option value="all">Все узлы</option>' +
              sources.map(function (s) {
                return '<option value="' + esc(s) + '" ' + (chat.logsSource === s ? "selected" : "") + '>' + esc(s) + '</option>';
              }).join("") +
            '</select>' +
            '<button type="button" class="wf-btn wf-btn-sm" data-act="export-logs">Выгрузить</button>' +
          '</div>' +
          tabsHtml +
          '<table class="wf-table">' +
            '<thead><tr><th>Время</th><th>Узел</th><th>' + (chat.logsTab === "agent" && !chat.blindNoAi ? "Вердикт / группировка ИИ" : "Исходное событие") + '</th><th>Действие</th></tr></thead>' +
            '<tbody>' +
              (logs.length ? logs.map(function (l) {
                var cellText = (chat.logsTab === "agent" && !chat.blindNoAi)
                  ? (l.agentNote || "Не классифицировано") + (l.aiTaggedNoise ? " [ШУМ ИИ]" : "")
                  : l.rawText;

                var actionCell = "";
                if (state.stopRuleActive && state.role === "l2" && l.isCriticalMiss && chat.logsTab === "raw") {
                  if (state.stopRuleReview.reviewedByL2) {
                    actionCell = '<span class="wf-badge wf-badge-solid">Проверено L2</span>';
                  } else {
                    actionCell = (
                      '<div class="stack" style="gap:4px;">' +
                        '<input type="text" class="wf-input" id="inpStopReviewNote" placeholder="Комментарий пересмотра..." value="' + esc(state.stopRuleReview.note) + '" />' +
                        '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="l2-verify-missed-log">Подтвердить пропуск вручную (T03)</button>' +
                      '</div>'
                    );
                  }
                } else if (chat.reportId && state.role !== "partner") {
                  actionCell = '<button type="button" class="wf-btn wf-btn-sm" data-act="add-log-to-report" data-lid="' + l.id + '">+ В отчет</button>';
                } else {
                  actionCell = '<span class="wf-badge wf-badge-muted">Чтение</span>';
                }

                return (
                  '<tr>' +
                    '<td><code>' + esc(l.time) + '</code></td>' +
                    '<td><code>' + esc(l.source) + '</code></td>' +
                    '<td>' + esc(cellText) + '</td>' +
                    '<td>' + actionCell + '</td>' +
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
    var boundProj = proj || (chat.boundContextId ? getProject(chat.boundContextId) : null);

    var aiDownNote = (state.aiUnavailable && !chat.blindNoAi)
      ? '<div class="wf-box-dashed" style="margin:8px 16px 0;"><strong>Локальный ИИ временно недоступен (T23).</strong> Внешние вызовы заблокированы. Доступны ручной разбор исходных логов, стенд и передача отчета L2.</div>'
      : '';

    var isEmptyNewChat = chat.messages.length === 0 && !chat.agentOp;
    var showTech = chat.techMode !== "collapsed";
    var hideChatInFullscreen = showTech && state.techFullscreen;

    var chatColumnHtml = "";
    if (!hideChatInFullscreen) {
      if (isEmptyNewChat) {
        // Состояние 1: Новый чат -> никаких системных сообщений сверху, композер в центральной области!
        chatColumnHtml = (
          '<section class="w1-chat-pane ' + (showTech ? "split" : "") + '" aria-label="Новый чат">' +
            '<div class="chat-empty-stage">' +
              '<div class="chat-empty-inner">' +
                '<div class="chat-empty-head">' +
                  '<h2 style="margin:0 0 4px;">' + esc(boundProj ? (boundProj.title + " · " + chat.pinnedVersion) : "Новая рабочая сессия") + '</h2>' +
                  '<div style="color:var(--ink-muted);">Поставьте задачу агенту, прикрепите код/отчет или выберите режим проверки.</div>' +
                '</div>' +
                renderUnifiedComposer(chat) +
              '</div>' +
            '</div>' +
          '</section>'
        );
      } else {
        // Состояние 2: Активная работа -> ограниченная ширина ленты, композер внизу, без коробок вокруг ответов агента
        var msgsHtml = chat.messages.map(function (m) {
          var isUser = m.author === "Вы";
          var findingsHtml = "";
          if (m.findings && m.findings.length) {
            findingsHtml = '<div class="msg-findings">' + m.findings.map(function (f) {
              var sel = chat.techMode === "finding" && chat.selectedFindingId === f.id;
              return (
                '<div class="finding-row ' + (sel ? "selected" : "") + '">' +
                  '<div><strong>[' + esc(f.severity) + ']</strong> ' + esc(f.title) + ' <span style="color:var(--ink-muted)">(' + esc(f.location) + ')</span></div>' +
                  '<button type="button" class="wf-btn wf-btn-sm" data-act="inspect-finding" data-fid="' + f.id + '">' +
                    (f.detailKind === "diff" ? "Открыть дифф / PoC" : "Подробнее") +
                  '</button>' +
                '</div>'
              );
            }).join("") + '</div>';
          }
          var inlineBox = m.inlineArtifact
            ? '<div class="inline-artifact-box"><strong>Встроенный результат:</strong> ' + esc(m.inlineArtifact) + '</div>'
            : '';

          if (isUser) {
            return (
              '<div class="turn-user">' +
                '<div class="turn-meta"><strong>Вы</strong><span>' + esc(m.time) + '</span></div>' +
                '<div class="turn-body">' + esc(m.text) + '</div>' +
              '</div>'
            );
          }
          return (
            '<div class="turn-agent">' +
              '<div class="turn-meta"><strong>' + esc(m.author) + '</strong><span>' + esc(m.time) + '</span></div>' +
              '<div class="turn-body">' + esc(m.text) + '</div>' +
              inlineBox +
              findingsHtml +
            '</div>'
          );
        }).join("");

        chatColumnHtml = (
          '<section class="w1-chat-pane ' + (showTech ? "split" : "") + '" aria-label="Диалог сессии">' +
            '<div class="chat-messages">' +
              '<div class="chat-stream">' +
                msgsHtml +
                renderAgentOperationBox(chat) +
              '</div>' +
            '</div>' +
            '<div class="composer-dock">' +
              renderUnifiedComposer(chat) +
            '</div>' +
          '</section>'
        );
      }
    }

    var resizerHtml = (showTech && !state.techFullscreen)
      ? '<div class="w1-resizer" id="w1Resizer" role="separator" aria-orientation="vertical" title="Потяните для изменения ширины панели">||</div>'
      : '';

    return (
      renderW1Topbar(chat, proj) +
      aiDownNote +
      '<div class="w1-workspace">' +
        chatColumnHtml +
        resizerHtml +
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
            '<div><h2 style="margin:0;">Запросы на аудит (W2)</h2><span style="color:var(--ink-muted)">Подача сборок на ручной аудит (включая закрытые заказы NDA, T20)</span></div>' +
          '</div>' +
          '<div class="wf-box-muted">Витрина «Кандидаты» вынесена за пределы MVP; закрытые заказы работают через допуск L2 и NDA.</div>' +
          '<table class="wf-table">' +
            '<thead><tr><th>Проект и версия</th><th>Режим</th><th>Статус проверки</th><th>Действие</th></tr></thead>' +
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
            '<h3 style="margin:0 0 8px;">Подать новую заявку на аудит</h3>' +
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
          { id: "review", label: "Ожидают решения" }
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

    return (
      '<div class="page-scroll">' +
        '<div class="page-header">' +
          '<div><h2 style="margin:0;">Задачи (W2)</h2><span style="color:var(--ink-muted)">' + (role === "l1" ? "Бронь до 2 слотов на 24 часа; зачетные задачи без ИИ назначаются наставником сразу в Мои задачи" : "Очередь смены и решения эксперта L2") + '</span></div>' +
          '<div class="tabs-bar">' +
            tabs.map(function (tb) {
              return '<button type="button" class="tab-btn ' + (activeTab === tb.id ? "active" : "") + '" data-act="set-w2-tab" data-tab="' + tb.id + '">' + esc(tb.label) + '</button>';
            }).join("") +
          '</div>' +
        '</div>' +
        '<table class="wf-table">' +
          '<thead><tr><th>Задание и версия</th><th>Срок / Бронь</th><th>Действия</th></tr></thead>' +
          '<tbody>' + (rowsHtml || '<tr><td colspan="3">Задач нет.</td></tr>') + '</tbody>' +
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
      submitted: "Отправлен наставнику",
      returned: "Возвращен с замечаниями",
      verdict_sent: "Вердикт отправлен заказчику",
      passport_issued: "КиберПаспорт КП-031 выпущен"
    };

    // Узкий левый список (270px)
    var listHtml = visibleReports.map(function (r) {
      var active = rep && rep.id === r.id;
      return (
        '<button type="button" class="tree-chat-btn ' + (active ? "active" : "") + '" style="border:1px solid var(--line); padding:8px; flex-direction:column; align-items:flex-start;" data-act="select-report" data-rep="' + r.id + '">' +
          '<strong>' + esc(r.title) + '</strong>' +
          '<div style="font-size:12px; color:var(--ink-muted);">' + esc(stateLabels[r.lifecycleState]) + ' · ред. ' + r.revisions.length + '</div>' +
        '</button>'
      );
    }).join("");

    var detailHtml = "";
    if (!rep) {
      detailHtml = '<div class="wf-box"><p>Для заказчика пока нет утвержденных вердиктов (черновики стажеров скрыты до проверки экспертом L2).</p></div>';
    } else {
      var proj = rep.projectId ? getProject(rep.projectId) : null;
      var verObj = proj ? proj.versions.find(function (v) { return v.label === rep.versionLabel; }) : null;
      var activeCount = rep.artifacts.filter(function (a) { return !a.excluded; }).length;
      var findingCount = rep.artifacts.filter(function (a) { return a.kind === "finding" && !a.excluded; }).length;

      // Полноценные раскрываемые доказательства с исключением/восстановлением
      var artifactsHtml = rep.artifacts.map(function (a) {
        var isOpen = !!state.expandedArtifactIds[a.id];
        return (
          '<div class="wf-box-muted" style="padding:8px 10px; opacity:' + (a.excluded ? "0.55" : "1") + ';">' +
            '<div class="row-wrap" style="justify-content:space-between;">' +
              '<div>' +
                '<span class="wf-badge">' + esc(a.severity) + '</span> ' +
                '<strong style="' + (a.excluded ? "text-decoration:line-through;" : "") + '">' + esc(a.title) + '</strong>' +
              '</div>' +
              '<div class="row-wrap">' +
                '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-artifact-detail" data-aid="' + a.id + '">' + (isOpen ? "Свернуть" : "Открыть доказательство") + '</button>' +
                ((role === "l1" && (rep.lifecycleState === "draft" || rep.lifecycleState === "returned"))
                  ? '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-artifact-exclude" data-rep="' + rep.id + '" data-aid="' + a.id + '">' + (a.excluded ? "Восстановить" : "Исключить") + '</button>'
                  : '') +
              '</div>' +
            '</div>' +
            (isOpen ? '<pre class="code-block" style="margin-top:8px;">' + esc(a.content) + '</pre>' : '') +
          '</div>'
        );
      }).join("");

      // Интерактивная история редакций
      var selectedRevObj = rep.revisions.find(function (rv) { return rv.rev === state.selectedRevisionNum; }) || rep.revisions[rep.revisions.length - 1];
      var revisionsTable = rep.revisions.map(function (rv) {
        var isSel = selectedRevObj && selectedRevObj.rev === rv.rev;
        return (
          '<tr style="background:' + (isSel ? "var(--bg-subtle)" : "transparent") + ';">' +
            '<td><code>#' + rv.rev + '</code></td>' +
            '<td>' + esc(rv.time) + '</td>' +
            '<td><strong>' + esc(rv.status) + '</strong></td>' +
            '<td><button type="button" class="wf-btn wf-btn-sm" data-act="select-revision" data-rev="' + rv.rev + '">Просмотреть</button></td>' +
          '</tr>'
        );
      }).join("");

      var revInspectorHtml = selectedRevObj ? (
        '<div class="wf-box-dashed" style="margin-top:6px;">' +
          '<div><strong>Редакция #' + selectedRevObj.rev + ' (' + esc(selectedRevObj.status) + '):</strong></div>' +
          '<div style="margin-top:4px;"><strong>Замечание наставника:</strong> ' + esc(selectedRevObj.note) + '</div>' +
          '<div style="margin-top:4px; font-size:12px; color:var(--ink-muted);"><strong>Снимок текста редакции:</strong> ' + esc(selectedRevObj.summarySnapshot) + '</div>' +
        '</div>'
      ) : "";

      // Блок аттестации и L2-2 (T19)
      var assessmentHtml = "";
      if (rep.assessment && (role === "l2" || role === "l1")) {
        var asmt = rep.assessment;
        var hideFirstScore = role === "l2" && state.l2BlindReviewerMode && asmt.scoreL2_2 === null;
        assessmentHtml = (
          '<div class="wf-box-dashed stack">' +
            '<div class="row-wrap" style="justify-content:space-between;">' +
              '<strong>Аттестация без ИИ: рубрика 0-6 (порог >= 5/6) и перепроверка L2-2 (T19)</strong>' +
              (role === "l2" ? '<button type="button" class="wf-btn wf-btn-sm" data-act="toggle-l2-blind-mode">' + (state.l2BlindReviewerMode ? "Режим: Второй эксперт L2-2" : "Режим: Первый наставник L2-1") + '</button>' : '') +
            '</div>' +
            '<div>Оценка L2-1: ' + (hideFirstScore ? '<span class="wf-badge wf-badge-solid">СКРЫТО от L2-2 до его решения</span>' : ('<strong>' + asmt.scoreL2_1 + ' / 6</strong> (' + esc(asmt.reviewerL2_1) + ')')) + '</div>' +
            '<div>Независимая проверка L2-2: ' + (asmt.scoreL2_2 !== null ? ('<strong>' + asmt.scoreL2_2 + ' / 6</strong> (' + esc(asmt.reviewerL2_2) + ')') : '<em>Ожидает L2-2</em>') + '</div>' +
            (role === "l2" && state.l2BlindReviewerMode && asmt.scoreL2_2 === null
              ? '<div class="row-wrap">' +
                  '<input type="number" min="0" max="6" id="inpL22Score" class="wf-input" style="width:80px;" value="5" />' +
                  '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="l22-submit-score" data-rep="' + rep.id + '">Вынести оценку L2-2</button>' +
                '</div>'
              : '') +
            (role === "l2"
              ? '<div><button type="button" class="wf-btn wf-btn-sm" data-act="export-scos" data-rep="' + rep.id + '" ' + (asmt.scoreL2_2 === null ? "disabled" : "") + '>' +
                  (asmt.scosExportedAt ? ("Зачет передан в ГИС СЦОС (" + asmt.scosExportedAt + ")") : "Передать зачет в ГИС СЦОС") +
                '</button></div>'
              : '') +
          '</div>'
        );
      }

      var roleActionsHtml = "";
      if (role === "l1" && (rep.lifecycleState === "draft" || rep.lifecycleState === "returned")) {
        roleActionsHtml = (
          '<div class="stack">' +
            '<label for="txtDraftSummary"><strong>Итоговые выводы по документу (включено доказательств: ' + activeCount + ', находок: ' + findingCount + '):</strong></label>' +
            '<textarea class="wf-textarea" rows="3" id="txtDraftSummary">' + esc(rep.draftSummary) + '</textarea>' +
            '<div class="row-wrap">' +
              '<button type="button" class="wf-btn wf-btn-primary" data-act="l1-submit-report" data-rep="' + rep.id + '">Проверить полноту и отправить наставнику</button>' +
            '</div>' +
          '</div>'
        );
      } else if (role === "l2") {
        var canIssuePassport = proj && proj.versions.some(function (v) { return v.id === "v1.3" && v.openDefects === 0 && v.manualRetestDone && !v.passportId; });
        var passportIssuedVer = proj && proj.versions.find(function (v) { return !!v.passportId; });
        roleActionsHtml = (
          '<div class="stack">' +
            '<div>' +
              '<label for="txtMentorRemark" style="display:block; margin-bottom:4px;"><strong>Замечание при возврате или комментарий вердикта:</strong></label>' +
              '<input type="text" class="wf-input" id="txtMentorRemark" placeholder="Укажите конкретное замечание к доказательствам или резюме..." />' +
            '</div>' +
            '<div class="row-wrap">' +
              '<button type="button" class="wf-btn" data-act="l2-return-report" data-rep="' + rep.id + '">Вернуть с замечанием</button>' +
              '<button type="button" class="wf-btn wf-btn-primary" data-act="l2-send-verdict" data-rep="' + rep.id + '">Отправить вердикт заказчику</button>' +
              (rep.projectId === "proj-school15"
                ? '<button type="button" class="wf-btn" data-act="l2-send-nkcki" data-rep="' + rep.id + '">' + (rep.nkckiReceipt ? ("Квитанция НКЦКИ: " + rep.nkckiReceipt) : "Зафиксировать в НКЦКИ (187-ФЗ)") + '</button>'
                : '') +
            '</div>' +
            (proj && proj.id === "proj-portal"
              ? '<div class="wf-box-muted row-wrap" style="justify-content:space-between;">' +
                  '<span>' + (passportIssuedVer ? ('Выпущен паспорт: <strong>' + passportIssuedVer.passportId + '</strong> (' + passportIssuedVer.label + ')') : 'КиберПаспорт КП-031 доступен для чистой версии v1.3 после ручного ре-теста L1.') + '</span>' +
                  '<button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="l2-issue-passport" data-proj="' + proj.id + '" ' + (canIssuePassport ? "" : "disabled") + '>Выпустить КиберПаспорт КП-031</button>' +
                '</div>'
              : '') +
          '</div>'
        );
      } else if (role === "partner") {
        roleActionsHtml = (
          '<div class="wf-box-muted">' +
            '<strong>Вердикт эксперта L2:</strong> ' + esc(rep.customerVerdictText || rep.draftSummary) +
            '<div class="row-wrap" style="margin-top:8px;"><button type="button" class="wf-btn wf-btn-sm wf-btn-primary" data-act="partner-download-verdict">Скачать PDF вердикта</button></div>' +
          '</div>'
        );
      }

      detailHtml = (
        '<div class="wf-box stack">' +
          '<div class="row-wrap" style="justify-content:space-between;">' +
            '<div><h3 style="margin:0;">' + esc(rep.title) + '</h3><div style="font-size:12px; color:var(--ink-muted);">Автор: ' + esc(rep.authorL1) + ' · Наставник: ' + esc(rep.mentorL2) + '</div></div>' +
            '<span class="wf-badge wf-badge-solid">' + esc(stateLabels[rep.lifecycleState]) + '</span>' +
          '</div>' +
          (verObj ? ('<div><strong>SHA-256 (' + esc(verObj.label) + '):</strong> <code>' + esc(state.showFullShaReport ? verObj.sha256 : verObj.sha256.slice(0, 16) + "...") + '</code> <button type="button" class="wf-btn wf-btn-sm" data-act="toggle-rep-sha">' + (state.showFullShaReport ? "Свернуть" : "Все 64 hex") + '</button></div>') : '') +
          '<div class="stack">' +
            '<strong>Доказательная база документа (нажмите на позицию для просмотра или исключения):</strong>' +
            artifactsHtml +
          '</div>' +
          assessmentHtml +
          roleActionsHtml +
          '<div>' +
            '<strong>История редакций документа:</strong>' +
            '<table class="wf-table" style="margin-top:6px;">' +
              '<thead><tr><th>Ред.</th><th>Время</th><th>Статус</th><th>Просмотр</th></tr></thead>' +
              '<tbody>' + revisionsTable + '</tbody>' +
            '</table>' +
            revInspectorHtml +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="page-scroll">' +
        '<div class="page-header">' +
          '<div><h2 style="margin:0;">Отчёты и паспорта (W3)</h2><span style="color:var(--ink-muted)">Редактируемый документ, проверка полноты доказательств и история редакций</span></div>' +
          (role === "l2" ? '<button type="button" class="wf-btn wf-btn-sm" data-act="l2-export-summary">Выгрузить сводку (без ПДн)</button>' : '') +
        '</div>' +
        '<div class="reports-layout">' +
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
              '<p style="margin:0; font-size:13px; color:var(--ink-muted);">Управление доступом по конкретным организациям (T10).</p>' +
              '<table class="wf-table">' +
                '<thead><tr><th>Работодатель</th><th>Статус</th><th>Действие</th></tr></thead>' +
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
          '<div class="wf-box"><p>Персональные настройки среды и смены.</p></div>'
        )) +
      '</div>'
    );
  }

  function renderW5OuCabinet() {
    var ou = state.ouCabinet;
    var user = state.users.org_admin;

    var stateTabs = (
      '<div class="wf-box-dashed row-wrap" style="justify-content:space-between;">' +
        '<span><strong>Состояния кабинета W5 (проверка):</strong></span>' +
        '<div class="row-wrap">' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.ouViewState === "incident" ? "wf-btn-primary" : "") + '" data-act="set-ou-state" data-st="incident">Обращения ОУ (' + ou.appeals.length + ')</button>' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.ouViewState === "healthy" ? "wf-btn-primary" : "") + '" data-act="set-ou-state" data-st="healthy">Система стабильна</button>' +
          '<button type="button" class="wf-btn wf-btn-sm ' + (state.ouViewState === "unavailable" ? "wf-btn-primary" : "") + '" data-act="set-ou-state" data-st="unavailable">Мониторинг недоступен (T14)</button>' +
        '</div>' +
      '</div>'
    );

    var bodyHtml = "";
    if (state.ouViewState === "healthy") {
      bodyHtml = (
        '<div class="wf-box">' +
          '<div class="wf-badge" style="margin-bottom:8px;">Состояние мониторинга: Активен</div>' +
          '<h2 style="margin:0 0 6px;">Система работает стабильно</h2>' +
          '<p style="margin:0;">Активных инцидентов в ' + esc(ou.orgName) + ' нет. Действий от администратора не требуется.</p>' +
        '</div>'
      );
    } else if (state.ouViewState === "unavailable") {
      bodyHtml = (
        '<div class="wf-box-dashed stack">' +
          '<div class="wf-badge wf-badge-solid">Состояние мониторинга: Нет связи</div>' +
          '<h2 style="margin:0;">Мониторинг временно недоступен (T14)</h2>' +
          '<p style="margin:0;">Связь с приемником центра прервана. Локальный узел школы продолжает буферизацию: сохранено <strong>' + ou.bufferCountOffline + ' событий</strong>, данные отправятся автоматически после восстановления канала.</p>' +
          '<div><button type="button" class="wf-btn wf-btn-primary" data-act="ou-retry-sync">Обновить статус</button></div>' +
        '</div>'
      );
    } else {
      var activeAppealsCount = ou.appeals.filter(function (a) { return a.status !== "resolved"; }).length;
      var selAppeal = ou.appeals.find(function (a) { return a.id === ou.selectedAppealId; }) || ou.appeals[0];
      var appealsList = ou.appeals.map(function (a) {
        var active = a.id === selAppeal.id;
        var stText = a.status === "resolved" ? "Проверено (закрыто)" : (a.lastReplyId ? "Ожидает перепроверки центра" : "Требует действия");
        return (
          '<button type="button" class="tree-chat-btn ' + (active ? "active" : "") + '" style="border:1px solid var(--line); padding:8px; flex-direction:column; align-items:flex-start;" data-act="select-ou-appeal" data-aid="' + a.id + '">' +
            '<div><strong>' + esc(a.id) + '</strong> · <span class="wf-badge">' + esc(stText) + '</span></div>' +
            '<div style="font-size:13px;">' + esc(a.headline) + '</div>' +
          '</button>'
        );
      }).join("");

      bodyHtml = (
        '<div class="wf-box-muted row-wrap" style="justify-content:space-between;">' +
          '<span><strong>Состояние мониторинга:</strong> ' + esc(ou.monitoringNote) + '</span>' +
          '<span class="wf-badge">Открытых обращений: ' + activeAppealsCount + '</span>' +
        '</div>' +
        '<div class="stack">' +
          '<strong>Обращения организации (несколько одновременных ситуаций выводятся отдельными карточками):</strong>' +
          appealsList +
        '</div>' +
        '<div class="wf-box stack">' +
          '<div class="row-wrap" style="justify-content:space-between;">' +
            '<h2 style="margin:0;">' + esc(selAppeal.id + " · " + selAppeal.headline) + '</h2>' +
            '<span class="wf-badge wf-badge-solid">' + (selAppeal.status === "resolved" ? "Закрыто" : "В работе") + '</span>' +
          '</div>' +
          '<p style="margin:0;">' + esc(selAppeal.explain) + '</p>' +
          '<div>' +
            '<strong>Инструкция по устранению:</strong>' +
            '<ol style="margin:6px 0 0 18px; padding:0;">' +
              selAppeal.steps.map(function (st) { return '<li style="margin-bottom:4px;">' + esc(st) + '</li>'; }).join("") +
            '</ol>' +
          '</div>' +
          '<div class="wf-box-muted">' +
            '<strong>Подтверждение и результат повторной проверки:</strong> ' + esc(selAppeal.recheckResult) +
            (selAppeal.lastReplyId ? (' · ID ответа: <code>' + esc(selAppeal.lastReplyId) + '</code>') : '') +
          '</div>' +
          (selAppeal.status !== "resolved" ? (
            '<div class="stack">' +
              '<label for="inpOuComment">Комментарий (необязательно):</label>' +
              '<input type="text" id="inpOuComment" class="wf-input" placeholder="Что выполнено..." value="' + esc(selAppeal.commentDraft) + '" />' +
              '<div class="row-wrap">' +
                '<button type="button" class="wf-btn wf-btn-primary" data-act="ou-confirm-fixed" data-aid="' + selAppeal.id + '">Исправлено - проверить сейчас</button>' +
              '</div>' +
            '</div>'
          ) : '') +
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
          text: "Проверка сборки " + target.pinnedVersion + " завершена. Итоги закреплены за версией.",
          inlineArtifact: "Выполнено 3 шага проверки (" + target.pinnedVersion + "); новых блокирующих ошибок не добавлено."
        });
        showToast("Фоновая проверка в чате «" + target.title + "» завершена.");
      }
      renderMain();
    }, 1000);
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
    }).join("") : '<p style="color:var(--ink-muted)">Ничего не найдено в рамках прав роли.</p>';
  }

  // Перетаскивание ширины технической области
  document.addEventListener("mousedown", function (e) {
    if (e.target && e.target.id === "w1Resizer") {
      resizing = true;
      e.preventDefault();
    }
  });
  document.addEventListener("mousemove", function (e) {
    if (!resizing) return;
    var ws = document.querySelector(".w1-workspace");
    if (!ws) return;
    var rect = ws.getBoundingClientRect();
    var rightWidth = rect.right - e.clientX;
    var pct = Math.round((rightWidth / rect.width) * 100);
    if (pct < 26) pct = 26;
    if (pct > 78) pct = 78;
    state.techWidthPct = pct;
    var pane = document.querySelector(".w1-tech-pane");
    if (pane && !state.techFullscreen) pane.style.width = pct + "%";
  });
  document.addEventListener("mouseup", function () {
    resizing = false;
  });

  // Делегирование кликов
  document.addEventListener("click", function (e) {
    var roleBtn = e.target.closest("[data-role]");
    if (roleBtn) {
      state.role = roleBtn.getAttribute("data-role");
      state.attachMenuOpen = false;
      state.connDrawerOpen = false;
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
      state.attachMenuOpen = false;
      state.techFullscreen = false;
      var opened = getChat(state.activeChatId);
      if (opened) state.techWidthPct = defaultWidthForTech(opened);
    } else if (act === "new-chat") {
      var newId = "chat-free-" + Date.now();
      var defaultProjForPartner = state.role === "partner" ? "proj-portal" : null;
      state.chats.push({
        id: newId,
        projectId: defaultProjForPartner,
        boundContextId: defaultProjForPartner,
        pinnedVersion: defaultProjForPartner ? getProject(defaultProjForPartner).selectedVersionId : "Без проекта",
        taskId: null,
        reportId: null,
        title: defaultProjForPartner ? "Проверка сборки" : "Новый чат",
        blindNoAi: false,
        draftText: "",
        analysisMode: "fast",
        attachments: [],
        techMode: "collapsed",
        selectedFindingId: null,
        logsTab: "raw",
        logsQuery: "",
        logsSource: "all",
        agentOp: null,
        messages: [] // Состояние 1: пустой новый чат с центральным композером!
      });
      state.activeChatId = newId;
      state.activeView = "w1_chat";
      state.attachMenuOpen = false;
      state.techFullscreen = false;
    } else if (act === "new-chat-in-proj") {
      var prj = getProject(el.getAttribute("data-proj"));
      var verObj = prj.versions.find(function (v) { return v.id === prj.selectedVersionId; });
      var cid = "chat-pr-" + Date.now();
      state.chats.push({
        id: cid, projectId: prj.id, boundContextId: prj.id, pinnedVersion: verObj.label,
        taskId: null, reportId: null, title: "Сессия " + verObj.label, blindNoAi: false, draftText: "",
        analysisMode: "deep", attachments: [], techMode: "collapsed", selectedFindingId: null,
        logsTab: "raw", logsQuery: "", logsSource: "all", agentOp: null,
        messages: []
      });
      state.expandedProjects[prj.id] = true;
      state.activeChatId = cid;
      state.activeView = "w1_chat";
    } else if (act === "switch-proj-ver") {
      var targetProj = getProject(el.getAttribute("data-proj"));
      targetProj.selectedVersionId = el.getAttribute("data-ver");
      showToast("Выбрана версия " + targetProj.selectedVersionId + ". Прежние чаты сохранили исходную привязку.");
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
        statusText: "Загружена заказчиком (ожидает проверки)"
      });
      upProj.selectedVersionId = nextVer;
      showToast("Загружена новая сборка " + nextVer + ".");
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
      showToast("Настройки модуля обновлены.");
    } else if (act === "toggle-stand-err") {
      var ep = getProject(el.getAttribute("data-proj"));
      ep.standStatus = ep.standStatus === "connected" ? "error" : "connected";
    } else if (act === "set-tech-mode") {
      var cMode = getChat(state.activeChatId);
      cMode.techMode = el.getAttribute("data-mode");
      state.techFullscreen = false;
      if (cMode.techMode !== "collapsed") state.techWidthPct = defaultWidthForTech(cMode);
    } else if (act === "set-tech-size") {
      state.techFullscreen = false;
      state.techWidthPct = Number(el.getAttribute("data-pct"));
    } else if (act === "toggle-tech-fullscreen") {
      state.techFullscreen = !state.techFullscreen;
    } else if (act === "inspect-finding") {
      var cFin = getChat(state.activeChatId);
      cFin.selectedFindingId = el.getAttribute("data-fid");
      cFin.techMode = "finding";
      state.techFullscreen = false;
      state.techWidthPct = defaultWidthForTech(cFin);
    } else if (act === "set-logs-tab") {
      var cLog = getChat(state.activeChatId);
      cLog.logsTab = el.getAttribute("data-tab");
    } else if (act === "bind-free-chat-ctx") {
      var cBind = getChat(state.activeChatId);
      cBind.boundContextId = el.getAttribute("data-proj");
      var pBind = getProject(cBind.boundContextId);
      showToast("Подключен разрешенный контекст: " + pBind.title);
    } else if (act === "toggle-attach-menu") {
      state.attachMenuOpen = !state.attachMenuOpen;
    } else if (act === "add-attachment") {
      var cAtt = getChat(state.activeChatId);
      var fn = el.getAttribute("data-file");
      if (cAtt.attachments.indexOf(fn) === -1) cAtt.attachments.push(fn);
      state.attachMenuOpen = false;
    } else if (act === "remove-attachment") {
      var cRem = getChat(state.activeChatId);
      cRem.attachments.splice(Number(el.getAttribute("data-idx")), 1);
    } else if (act === "toggle-voice") {
      state.voiceListening = !state.voiceListening;
      if (!state.voiceListening) {
        var cV = getChat(state.activeChatId);
        cV.draftText = (cV.draftText ? cV.draftText + " " : "") + "Проверь контроль прав на маршруте расписания";
      }
    } else if (act === "export-logs") {
      showToast("Выгружен обезличенный срез событий.");
    } else if (act === "send-chat-prompt") {
      var cSend = getChat(state.activeChatId);
      var promptEl = document.getElementById("inpChatPrompt");
      var txt = (promptEl ? promptEl.value : cSend.draftText || "").trim();
      if (!txt) return;
      cSend.draftText = "";
      state.attachMenuOpen = false;
      cSend.messages.push({ id: "mu-" + Date.now(), author: "Вы", time: "Сейчас", text: txt });

      if (state.aiUnavailable) {
        cSend.agentOp = {
          stage: "error", permissionLevel: "Анализ", stepIndex: 0, doneCount: 0,
          steps: ["Запрос к модели отклонен (локальный ИИ недоступен, данные ОУ сохранены)"]
        };
      } else if (cSend.analysisMode === "deep" || cSend.analysisMode === "stand") {
        cSend.agentOp = {
          stage: "approval",
          permissionLevel: cSend.analysisMode === "stand" ? "Проверка на стенде" : "Анализ + проверка",
          stepIndex: 0, doneCount: 0,
          steps: [
            "Проверка действительности допуска (M3)",
            "Анализ и изолированная проба маршрутов (" + cSend.pinnedVersion + ")",
            "Подготовка диффа исправления (без автоприменения)"
          ]
        };
      } else {
        cSend.messages.push({
          id: "ma-" + Date.now(), author: "КиберЩит (Агент)", time: "Сейчас",
          text: "Быстрый анализ выполнен в контексте «" + cSend.pinnedVersion + "».",
          inlineArtifact: "Проверено по текущему контексту; для глубокого прогона переключите режим в поле ввода."
        });
      }
    } else if (act === "op-approve") {
      startBackgroundOp(state.activeChatId);
      return;
    } else if (act === "op-cancel") {
      var cCan = getChat(state.activeChatId);
      if (bgTimers[cCan.id]) clearInterval(bgTimers[cCan.id]);
      if (cCan.agentOp) cCan.agentOp.stage = "cancelled";
      showToast("Выполнение операции остановлено.");
    } else if (act === "op-retry") {
      startBackgroundOp(state.activeChatId);
      return;
    } else if (act === "run-stand-probe") {
      showToast("HTTP-проба выполнена в изолированном стенде.");
    } else if (act === "mark-manual-retest") {
      var pRet = getProject("proj-portal");
      var v13 = pRet.versions.find(function (v) { return v.id === "v1.3"; });
      v13.manualRetestDone = true;
      v13.statusText = "Ре-тест L1 пройден (дефектов 0, готов к паспорту)";
      showToast("Ручной ре-тест v1.3 подтвержден! Выпуск КиберПаспорта КП-031 разблокирован.");
    } else if (act === "add-finding-to-report" || act === "add-log-to-report") {
      var chatNow = getChat(state.activeChatId);
      if (!chatNow || !chatNow.reportId) return;
      var repTarget = getReport(chatNow.reportId);
      repTarget.artifacts.push({
        id: "art-" + Date.now(),
        kind: act === "add-finding-to-report" ? "finding" : "log",
        severity: act === "add-finding-to-report" ? "Крит" : "Факт",
        title: "Добавлено из W1 (" + new Date().toLocaleTimeString().slice(0, 5) + ")",
        content: "Синхронизированный артефакт из сессии " + chatNow.title + " (" + chatNow.pinnedVersion + ").",
        excluded: false
      });
      showToast("Артефакт привязан к документу в разделе Отчёты.");
    } else if (act === "open-draft-report") {
      var chatR = getChat(state.activeChatId);
      if (chatR && chatR.reportId) state.selectedReportId = chatR.reportId;
      state.activeView = "w3_reports";
    } else if (act === "submit-blind-exam") {
      var cEx = getChat("chat-exam-1049");
      cEx.examNotesCause = document.getElementById("inpExamCause").value;
      cEx.examNotesPlan = document.getElementById("inpExamPlan").value;
      var exRep = getReport("rep-exam-1049");
      if (cEx.examNotesCause) exRep.draftSummary = cEx.examNotesCause + " | " + cEx.examNotesPlan;
      state.selectedReportId = "rep-exam-1049";
      state.activeView = "w3_reports";
      showToast("Выводы сохранены без использования ИИ.");
    } else if (act === "set-w2-tab") {
      state.w2Tab[state.role] = el.getAttribute("data-tab");
    } else if (act === "l1-take-task") {
      if (getL1SlotCount() >= 2) {
        showToast("Отказ (T16): занято 2 из 2 слотов. Снимите бронь или сдайте задачу.");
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
      showToast("Передача смены в 14:00:00 зафиксирована (T04).");
    } else if (act === "partner-submit-order") {
      state.activeView = "w2_tasks";
      showToast("Запрос на аудит зарегистрирован в W2.");
    } else if (act === "select-report") {
      state.selectedReportId = el.getAttribute("data-rep");
      var rS = getReport(state.selectedReportId);
      if (rS && rS.revisions.length) state.selectedRevisionNum = rS.revisions[rS.revisions.length - 1].rev;
    } else if (act === "toggle-artifact-detail") {
      var aId = el.getAttribute("data-aid");
      state.expandedArtifactIds[aId] = !state.expandedArtifactIds[aId];
    } else if (act === "toggle-artifact-exclude") {
      var rExArt = getReport(el.getAttribute("data-rep"));
      var artObj = rExArt.artifacts.find(function (a) { return a.id === el.getAttribute("data-aid"); });
      artObj.excluded = !artObj.excluded;
    } else if (act === "select-revision") {
      state.selectedRevisionNum = Number(el.getAttribute("data-rev"));
    } else if (act === "l1-submit-report") {
      var rSub = getReport(el.getAttribute("data-rep"));
      var sumEl = document.getElementById("txtDraftSummary");
      if (sumEl) rSub.draftSummary = sumEl.value;
      // Проверка полноты доказательной базы перед отправкой!
      var activeFindings = rSub.artifacts.filter(function (a) { return a.kind === "finding" && !a.excluded; });
      if (rSub.draftSummary.indexOf("2") !== -1 && activeFindings.length < 2) {
        showToast("Проверка полноты: в тексте указаны 2 уязвимости, но приложено только " + activeFindings.length + " доказательство. Восстановите материал или уточните текст.");
        return;
      }
      if (rSub.artifacts.filter(function (a) { return !a.excluded; }).length === 0) {
        showToast("Нельзя отправить отчет без единого прикрепленного доказательства.");
        return;
      }
      rSub.lifecycleState = "submitted";
      rSub.revisions.push({
        rev: rSub.revisions.length + 1,
        time: "Сейчас",
        status: "Отправлено наставнику L2",
        note: "Отправлено с полной доказательной базой (" + activeFindings.length + " находок).",
        summarySnapshot: rSub.draftSummary,
        attachedTitles: rSub.artifacts.filter(function (a) { return !a.excluded; }).map(function (a) { return a.title; })
      });
      state.selectedRevisionNum = rSub.revisions[rSub.revisions.length - 1].rev;
      var linkedT = getTask(rSub.taskId);
      if (linkedT) linkedT.statusForL1 = "submitted";
      showToast("Редакция #" + rSub.revisions.length + " прошла проверку полноты и отправлена наставнику.");
    } else if (act === "l2-return-report") {
      var rRet = getReport(el.getAttribute("data-rep"));
      var remInput = document.getElementById("txtMentorRemark");
      var remarkText = remInput && remInput.value.trim() ? remInput.value.trim() : "Уточните воспроизведение исправления на стенде.";
      rRet.lifecycleState = "returned";
      rRet.revisions.push({
        rev: rRet.revisions.length + 1,
        time: "Сейчас",
        status: "Возвращено с замечаниями L2",
        note: remarkText,
        summarySnapshot: rRet.draftSummary,
        attachedTitles: rRet.artifacts.filter(function (a) { return !a.excluded; }).map(function (a) { return a.title; })
      });
      state.selectedRevisionNum = rRet.revisions[rRet.revisions.length - 1].rev;
      var lt = getTask(rRet.taskId);
      if (lt) lt.statusForL1 = "my";
      showToast("Отчет возвращен с замечанием наставника.");
    } else if (act === "l2-send-verdict") {
      var rVerd = getReport(el.getAttribute("data-rep"));
      rVerd.lifecycleState = "verdict_sent";
      rVerd.customerVerdictText = "Проверено экспертом L2: подтверждены " + rVerd.artifacts.filter(function (a) { return !a.excluded; }).length + " артефакта; ожидается сборка v1.3.";
      showToast("Официальный вердикт отправлен заказчику.");
    } else if (act === "l2-issue-passport") {
      var pPas = getProject(el.getAttribute("data-proj"));
      var vPas = pPas.versions.find(function (v) { return v.id === "v1.3"; });
      vPas.passportId = "КП-031";
      vPas.statusText = "Выпущен КиберПаспорт КП-031";
      var rPas = getReport("rep-portal-v12");
      rPas.lifecycleState = "passport_issued";
      showToast("Выпущен КиберПаспорт КП-031 для сборки v1.3 (T08/T15).");
    } else if (act === "toggle-l2-blind-mode") {
      state.l2BlindReviewerMode = !state.l2BlindReviewerMode;
    } else if (act === "l22-submit-score") {
      var sc = Number(document.getElementById("inpL22Score").value);
      if (isNaN(sc) || sc < 0 || sc > 6) {
        showToast("Допустима оценка строго от 0 до 6.");
        return;
      }
      var rEx = getReport(el.getAttribute("data-rep"));
      rEx.assessment.scoreL2_2 = sc;
      rEx.assessment.reviewerL2_2 = "L2-02 (Независимый эксперт)";
      showToast("Независимая оценка L2-2 зафиксирована (" + sc + "/6).");
    } else if (act === "export-scos") {
      var rSc = getReport(el.getAttribute("data-rep"));
      if (!rSc.assessment.scosExportedAt) {
        rSc.assessment.scosExportedAt = "16.12 15:20 (без логов ОУ)";
        showToast("Зачет 5/6 передан в ГИС СЦОС (T19).");
      } else {
        showToast("Повторная отправка не дублирует запись СЦОС.");
      }
    } else if (act === "l2-send-nkcki") {
      var rNk = getReport(el.getAttribute("data-rep"));
      if (!rNk.nkckiReceipt) {
        rNk.nkckiReceipt = "NKCKI-2026-187FZ-041";
        showToast("Карточка КИИ зафиксирована в НКЦКИ (187-ФЗ).");
      } else {
        showToast("Квитанция уже получена (идемпотентность T17).");
      }
    } else if (act === "l2-export-summary") {
      showToast("Выгружена обезличенная сводка без ПДн.");
    } else if (act === "open-stop-logs") {
      state.activeChatId = "chat-ou-1042";
      var cStop = getChat("chat-ou-1042");
      cStop.techMode = "logs";
      cStop.logsTab = "raw";
      state.techWidthPct = 66;
      state.activeView = "w1_chat";
    } else if (act === "l2-verify-missed-log") {
      var noteEl = document.getElementById("inpStopReviewNote");
      var noteVal = noteEl ? noteEl.value.trim() : "";
      if (!noteVal) {
        showToast("Введите краткий комментарий пересмотра события log-2.");
        return;
      }
      state.stopRuleReview.reviewedByL2 = true;
      state.stopRuleReview.note = noteVal;
      showToast("Фактическая проверка события log-2 зафиксирована. Теперь можно снять СТОП-кран.");
    } else if (act === "l2-resolve-stop") {
      if (!state.stopRuleReview.reviewedByL2) {
        showToast("Нельзя снять СТОП-кран формальным нажатием: сначала проверьте пропущенное событие log-2 в исходных логах (T03).");
        state.activeChatId = "chat-ou-1042";
        getChat("chat-ou-1042").techMode = "logs";
        getChat("chat-ou-1042").logsTab = "raw";
        state.techWidthPct = 66;
        state.activeView = "w1_chat";
      } else {
        state.stopRuleActive = false;
        showToast("Пересмотр подтвержден на основании проверки log-2; СТОП-кран снят.");
      }
    } else if (act === "toggle-consent") {
      var cObj = state.consents152.find(function (c) { return c.id === el.getAttribute("data-cid"); });
      cObj.active = !cObj.active;
      cObj.history = (cObj.active ? "Выдано" : "Отозвано") + " 16.12.2026";
      showToast("Согласие 152-ФЗ обновлено.");
    } else if (act === "set-ou-state") {
      state.ouViewState = el.getAttribute("data-st");
    } else if (act === "select-ou-appeal") {
      state.ouCabinet.selectedAppealId = el.getAttribute("data-aid");
    } else if (act === "ou-confirm-fixed") {
      var appealId = el.getAttribute("data-aid");
      var ap = state.ouCabinet.appeals.find(function (a) { return a.id === appealId; });
      if (!ap) return;
      var cmt = document.getElementById("inpOuComment");
      if (cmt) ap.commentDraft = cmt.value.trim();
      if (!ap.lastReplyId) {
        ap.lastReplyId = "msg-" + appealId.toLowerCase();
        ap.recheckResult = "Подтверждение получено, центр выполняет повторную проверку доступности.";
        showToast("Ответ по обращению " + appealId + " передан на перепроверку.");
      } else {
        showToast("Защита от дубля (T02): ответ " + ap.lastReplyId + " уже зарегистрирован.");
      }
    } else if (act === "ou-retry-sync") {
      showToast("Опрос приемника M1: буфер (10 событий) ожидает канала.");
    } else if (act === "partner-download-verdict" || act === "partner-download-patch") {
      showToast("Артефакт подготовлен для скачивания.");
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
    } else if (e.target.id === "inpStopReviewNote") {
      state.stopRuleReview.note = e.target.value;
    } else if (e.target.id === "searchInput") {
      renderSearchModal();
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id === "selLogSource") {
      var c = getChat(state.activeChatId);
      if (c) { c.logsSource = e.target.value; renderMain(); }
    } else if (e.target.id === "selAnalysisMode") {
      var cm = getChat(state.activeChatId);
      if (cm) { cm.analysisMode = e.target.value; renderMain(); }
    } else if (e.target.id === "selFreeChatContext") {
      var cf = getChat(state.activeChatId);
      if (cf) {
        cf.boundContextId = e.target.value || null;
        renderMain();
      }
    }
  });

  document.getElementById("btnSimStopRule").addEventListener("click", function () {
    state.stopRuleActive = !state.stopRuleActive;
    if (state.stopRuleActive) state.stopRuleReview.reviewedByL2 = false;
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
      showToast("Истекла бронь 24ч (T16): задача вернулась в Доступные.");
    } else {
      showToast("Задача v1.2 сейчас не в активных слотах стажера.");
    }
    renderMain();
  });

  document.getElementById("btnSimIsolationT06").addEventListener("click", function () {
    showToast("403 AI_ISOLATED_EXAM (T06): сервер заблокировал прикрепление контрольного инцидента И-1049 к чату с ИИ.");
  });

  document.getElementById("btnResetProto").addEventListener("click", function () {
    Object.keys(bgTimers).forEach(function (k) { clearInterval(bgTimers[k]); });
    state = window.CYBERSHIELD_PROTO_DATA.createInitialState();
    showToast("Прототип сброшен.");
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
