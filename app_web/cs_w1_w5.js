/* Полноценный рендерер рабочей среды «КиберЩит-55» (W1-W5):
   - W1: Агентная среда + AI-SOC (И-1042) + Зачет без ИИ (И-1049) + Дифф + Логи + Стенд + Обзор проекта
   - W2: Очередь задач (бронь 24ч), на проверке L2, передача смены N1->N2, заявки Партнера
   - W3: Редактор отчетов с доказательствами W1, рубрика 0-6/L2-2/СЦОС, Киберпаспорт, НКЦКИ 187-ФЗ
   - W4: Подтвержденная практика и гранулярные согласия 152-ФЗ
   - W5: Кабинет администратора ОУ-015
*/
(function () {
  var IC = window.CS_ICONS;

  function findFinding(chat) {
    var out = null;
    (chat.messages || []).forEach(function (m) {
      if (m.findings) {
        m.findings.forEach(function (f) {
          if (f.id === chat.selectedFindingId) out = f;
        });
      }
    });
    return out;
  }

  function renderDiffViewer(cs, finding, versionLabel, esc) {
    var effectiveMode = cs.diffManualOverride
      ? cs.diffViewMode
      : (cs.techPanelPx < 560 ? "unified" : cs.diffViewMode);

    var bodyHtml = "";
    if (effectiveMode === "split") {
      var leftLines = finding.diffLines.filter(function (dl) { return dl.type !== "add"; });
      var rightLines = finding.diffLines.filter(function (dl) { return dl.type !== "del"; });
      bodyHtml = (
        '<div class="diff-side-grid">' +
          '<div class="diff-side-col">' +
            '<div class="diff-side-banner">Исходный код (' + esc(versionLabel) + ')</div>' +
            '<div class="diff-lines">' +
              leftLines.map(function (dl) {
                return '<div class="diff-line ' + dl.type + '"><span class="diff-ln">' + (dl.lnOld || "") + '</span><span class="diff-sign">' + (dl.type === "del" ? "-" : " ") + '</span><span class="diff-code">' + esc(dl.text) + '</span></div>';
              }).join("") +
            '</div>' +
          '</div>' +
          '<div class="diff-side-col">' +
            '<div class="diff-side-banner">Предложено (не применено)</div>' +
            '<div class="diff-lines">' +
              rightLines.map(function (dl) {
                return '<div class="diff-line ' + dl.type + '"><span class="diff-ln">' + (dl.lnNew || "") + '</span><span class="diff-sign">' + (dl.type === "add" ? "+" : " ") + '</span><span class="diff-code">' + esc(dl.text) + '</span></div>';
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
            return '<div class="diff-line ' + dl.type + '"><span class="diff-ln">' + (dl.lnNew || dl.lnOld || "") + '</span><span class="diff-sign">' + sign + '</span><span class="diff-code">' + esc(dl.text) + '</span></div>';
          }).join("") +
        '</div>'
      );
    }

    return (
      '<div class="diff-editor-card">' +
        '<div class="diff-editor-head">' +
          '<span class="diff-file-meta">' + esc(finding.location) + ' · ' + esc(versionLabel) + '</span>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<div class="segmented-control" role="tablist">' +
              '<button type="button" class="seg-opt ' + (effectiveMode === "unified" ? "active" : "") + '" data-csact="diff-mode" data-dmode="unified">Единый дифф</button>' +
              '<button type="button" class="seg-opt ' + (effectiveMode === "split" ? "active" : "") + '" data-csact="diff-mode" data-dmode="split">Было / Стало</button>' +
            '</div>' +
            '<button type="button" class="btn-ghost" data-csact="copy-diff">' + (cs.copiedDiff ? IC.ok : IC.copy) + '<span>' + (cs.copiedDiff ? "Скопировано" : "Копировать") + '</span></button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>'
    );
  }

  function renderTechPanel(cs, chat, proj, role, esc) {
    if (chat.techMode === "collapsed") return "";
    var panelCls = "tech-panel" + (cs.techFullscreen ? " fullscreen" : "");
    var widthAttr = cs.techFullscreen ? "" : (' style="width:' + cs.techWidthPct + '%;"');

    var headControls = (
      '<div style="display:flex;align-items:center;gap:4px;">' +
        '<button type="button" class="btn-ghost" data-csact="toggle-fullscreen" aria-label="На весь экран">' + (cs.techFullscreen ? IC.shrink : IC.expand) + '</button>' +
        '<button type="button" class="btn-ghost" data-csact="close-tech" aria-label="Закрыть панель">' + IC.close + '</button>' +
      '</div>'
    );

    if (chat.techMode === "finding") {
      var fin = findFinding(chat);
      if (!fin) return "";
      if (fin.detailKind === "brief") {
        return (
          '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Карточка находки">' +
            '<div class="tech-head">' +
              '<div class="tech-title-wrap"><span class="sev-label ' + fin.severityClass + '">' + IC.icon(fin.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(fin.severity) + '</span></span><h2 class="tech-title">' + esc(fin.title) + '</h2></div>' +
              headControls +
            '</div>' +
            '<div class="tech-body">' +
              '<div class="meta-text">Файл: <code>' + esc(fin.location) + '</code> · ' + esc(fin.status) + '</div>' +
              '<div style="color:var(--ink-secondary);font-size:var(--text-body);">' + esc(fin.summary) + '</div>' +
              '<div><div class="field-label">Предлагаемая замена</div><pre class="code-block-plain">' + esc(fin.diffLines.filter(function (l) { return l.type !== "ctx"; }).map(function (l) { return (l.type === "del" ? "- " : "+ ") + l.text.trim(); }).join("\n")) + '</pre></div>' +
              '<div><div class="field-label">Воспроизведение в ' + esc(chat.pinnedVersion) + ' (PoC)</div><pre class="code-block-plain">' + esc(fin.poc) + '</pre></div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;">' +
                '<button type="button" class="btn-primary" data-csact="open-in-diff-editor">Открыть в редакторе диффа</button>' +
                (chat.hasReport && role !== "partner" ? '<button type="button" class="btn-secondary" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">' + IC.report + '<span>Открыть в отчетах</span></button>' : '') +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }

      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Редактор диффа и доказательство">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap"><span class="sev-label ' + fin.severityClass + '">' + IC.icon(fin.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(fin.severity) + '</span></span><h2 class="tech-title">' + esc(fin.title) + '</h2></div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div style="color:var(--ink-secondary);font-size:var(--text-ui);">' + esc(fin.summary) + '</div>' +
            renderDiffViewer(cs, fin, chat.pinnedVersion, esc) +
            '<div><div class="field-label">Подтверждение уязвимости (PoC на ' + esc(chat.pinnedVersion) + ')</div><pre class="code-block-plain">' + esc(fin.poc) + '</pre></div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:10px;">' +
              '<button type="button" class="btn-primary" data-csact="toggle-stand">' + IC.stand + '<span>Проверить на стенде</span></button>' +
              (chat.hasReport && role !== "partner" ? '<button type="button" class="btn-secondary" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">' + IC.report + '<span>Открыть в отчетах</span></button>' : '') +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "soc_plan" && chat.socState) {
      var ss = chat.socState;
      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Инструкция ОУ и передача">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap">' + IC.signal + '<h2 class="tech-title">Реагирование · ' + esc(chat.incidentId) + ' (' + esc(proj ? proj.title : "") + ')</h2></div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div class="status-note ' + (ss.canaryConfirmedS40 ? "ok" : "warn") + '">' +
              '<strong>Контроль пропуска ИИ (S40):</strong> ' +
              (ss.canaryConfirmedS40
                ? 'Маяк canary-ou15-02 проверен в сыром журнале и зафиксирован для передачи смены.'
                : 'Модель проигнорировала маяк canary-ou15-02. Откройте журнал событий или подтвердите ручную проверку.') +
              (!ss.canaryConfirmedS40
                ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-csact="toggle-logs">Открыть журнал</button><button type="button" class="btn-primary" data-csact="confirm-canary-s40">Подтвердить проверку маяка S40</button></div>'
                : '') +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="socPlanTxt">Инструкция для администратора школы (без жаргона)</label>' +
              '<textarea id="socPlanTxt" class="doc-textarea" style="min-height:110px;">' + esc(ss.instructionDraft) + '</textarea>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              '<button type="button" class="btn-secondary" data-csact="send-ou-plan">' + (ss.instructionSentToOu ? "Обновить инструкцию в ОУ-015" : "Отправить в ОУ-015") + '</button>' +
              '<button type="button" class="btn-primary" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">Передать в отчет L2</button>' +
            '</div>' +
            '<div class="status-note ' + (ss.ouConfirmedId ? "ok" : "") + '">' +
              (ss.ouConfirmedId
                ? '<strong>Ответ ОУ-015 (' + esc(ss.ouConfirmedId) + '):</strong> Сертификат прокси /auth обновлен, авто-сверка порта 443 TLS 1.3 пройдена.'
                : '<strong>Ожидание ОУ-015:</strong> Перейдите в раздел «Кабинет ОУ-015», чтобы подтвердить выполнение шагов со стороны школы.') +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "stand") {
      if (cs.errorActive || (proj && proj.standStatus === "error")) {
        return (
          '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Состояние стенда">' +
            '<div class="tech-head">' +
              '<div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title">Стенд · ' + esc(proj ? proj.title : "") + '</h2></div>' +
              headControls +
            '</div>' +
            '<div class="tech-body">' +
              '<div class="compact-err-bar">' +
                '<div><strong>Стенд недоступен:</strong> <span>контейнер не отвечает на порту 3000. Анализ логов, кода и отчетов продолжает работать.</span></div>' +
                '<button type="button" class="btn-secondary" style="height:32px;" data-csact="recover-error">Повторить</button>' +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }

      var standMap = {
        idor: { method: "GET", path: "/api/group/14", auth: "Токен студента (группа 11)", status: "200 OK · 38 мс", headers: "Content-Type: application/json\nX-Sandbox-Version: " + chat.pinnedVersion, body: '{\n  "warning": "Утечка расписания чужой группы (IDOR подтвержден)",\n  "group": 14,\n  "records": 24\n}' },
        jwt: { method: "POST", path: "/api/admin/users", auth: "Поддельный JWT (alg=none)", status: "200 OK · 41 мс", headers: "Content-Type: application/json\nX-Auth-Mode: unverified_decode", body: '{\n  "warning": "Принят неподписанный токен (повышение прав)",\n  "role": "admin",\n  "usersReturned": 118\n}' },
        valid: { method: "GET", path: "/api/group/11", auth: "Токен студента (группа 11)", status: "200 OK · 29 мс", headers: "Content-Type: application/json\nX-Sandbox-Version: " + chat.pinnedVersion, body: '{\n  "group": 11,\n  "status": "Штатный доступ к собственному расписанию"\n}' }
      };
      var curReq = standMap[cs.standPreset] || standMap.idor;
      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Интерактивный стенд">' +
          '<div class="tech-head">' +
            '<div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title">Интерактивный стенд · ' + esc(proj ? proj.title : "") + ' (' + esc(chat.pinnedVersion) + ')</h2></div>' +
            headControls +
          '</div>' +
          '<div class="tech-body">' +
            '<div class="stand-builder">' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
                '<label class="field-label" style="margin:0;" for="csStandPreset">Проба:</label>' +
                '<select class="field-select" id="csStandPreset" style="flex:1;min-width:210px;">' +
                  '<option value="idor" ' + (cs.standPreset === "idor" ? "selected" : "") + '>F-01: Чужое расписание (GET /api/group/14)</option>' +
                  '<option value="jwt" ' + (cs.standPreset === "jwt" ? "selected" : "") + '>F-02: Подделка JWT alg=none (POST /api/admin/users)</option>' +
                  '<option value="valid" ' + (cs.standPreset === "valid" ? "selected" : "") + '>Контроль: Свое расписание (GET /api/group/11)</option>' +
                '</select>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
                '<input type="text" class="field-input" style="flex:1;min-width:190px;font-family:var(--font-mono);" value="' + esc(curReq.method + " " + curReq.path) + '" readonly />' +
                '<button type="button" class="btn-primary" data-csact="execute-stand-req">Отправить запрос</button>' +
                '<button type="button" class="btn-ghost" data-csact="simulate-stand-err">Проверить сбой</button>' +
              '</div>' +
            '</div>' +
            '<div><div class="field-label">Ответ стенда: <strong>' + esc(curReq.status) + '</strong></div><pre class="code-block-plain">' + esc(curReq.headers + "\n\n" + curReq.body) + '</pre></div>' +
          '</div>' +
        '</section>'
      );
    }

    // Журнал событий (строго по proj.id!)
    var projLogs = (proj && cs.logsByProject[proj.id]) ? cs.logsByProject[proj.id] : [];
    var filteredLogs = projLogs.filter(function (l) {
      if (chat.logsQuery && l.raw.toLowerCase().indexOf(chat.logsQuery.toLowerCase()) === -1) return false;
      return true;
    }).slice().sort(function (a, b) {
      return cs.logsSortAsc ? a.time.localeCompare(b.time) : b.time.localeCompare(a.time);
    });
    var blindLocked = chat.aiMode === "blind_no_ai";

    return (
      '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Журнал событий">' +
        '<div class="tech-head">' +
          '<div class="tech-title-wrap">' + IC.logs + '<h2 class="tech-title">Журнал событий · ' + esc(proj ? proj.title : chat.pinnedVersion) + '</h2></div>' +
          headControls +
        '</div>' +
        '<div class="tech-body">' +
          '<div class="logs-toolbar">' +
            '<input type="text" class="field-input" style="flex:1;min-width:170px;" id="csLogSearch" placeholder="Поиск по событиям..." value="' + esc(chat.logsQuery) + '" />' +
            '<button type="button" class="btn-ghost" data-csact="toggle-log-sort">Время ' + (cs.logsSortAsc ? "^" : "v") + '</button>' +
          '</div>' +
          (blindLocked ? '<div class="status-note"><strong>Режим без ИИ:</strong> выводы агента отключены на сервере, показаны только обезличенные события.</div>' : (
            '<div class="segmented-control" role="tablist" style="align-self:flex-start;">' +
              '<button type="button" class="seg-opt ' + (chat.logsTab === "raw" ? "active" : "") + '" data-csact="logs-tab" data-tab="raw">Исходные обезличенные события</button>' +
              '<button type="button" class="seg-opt ' + (chat.logsTab === "agent" ? "active" : "") + '" data-csact="logs-tab" data-tab="agent">Выводы и группировка агента</button>' +
            '</div>'
          )) +
          '<table class="data-table">' +
            '<thead><tr><th>Время</th><th>Узел</th><th>' + ((blindLocked || chat.logsTab === "raw") ? "Событие" : "Вывод агента") + '</th><th></th></tr></thead>' +
            '<tbody>' +
              filteredLogs.map(function (l) {
                var isExp = chat.expandedLogId === l.id;
                var txt = (blindLocked || chat.logsTab === "raw") ? l.raw : (l.agentNote || l.raw);
                return (
                  '<tr>' +
                    '<td><code>' + esc(l.time) + '</code></td>' +
                    '<td><code>' + esc(l.source) + '</code></td>' +
                    '<td><code>' + esc(txt) + '</code></td>' +
                    '<td><button type="button" class="btn-link" data-csact="toggle-log-row" data-lid="' + l.id + '">' + (isExp ? "Свернуть" : "Раскрыть") + '</button></td>' +
                  '</tr>' +
                  (isExp ? '<tr class="log-expanded-row"><td colspan="4"><pre class="code-block-plain">' + esc(l.payload) + '</pre>' + (l.aiMissAnnotation && !blindLocked ? '<div class="log-ai-annotation">' + esc(l.aiMissAnnotation) + '</div>' : '') + '</td></tr>' : '')
                );
              }).join("") +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  function renderComposer(cs, chat, proj, esc) {
    var running = chat.opStage === "running";
    var blindLocked = chat.aiMode === "blind_no_ai";
    var standBroken = cs.errorActive || (proj && proj.standStatus === "error");
    var modeLabels = { fast: "Быстрый", deep: "Глубокий", stand: "Стенд" };

    var filesHtml = chat.attachments.length ? (
      '<div class="composer-files">' +
        chat.attachments.map(function (fObj, idx) {
          return (
            '<div class="file-attachment-card">' + IC.code +
              '<div class="file-attachment-meta"><span class="file-attachment-name">' + esc(fObj.name) + '</span><span class="file-attachment-size">' + esc(fObj.meta) + '</span></div>' +
              '<button type="button" class="file-rm-btn" data-csact="rm-file" data-idx="' + idx + '" aria-label="Убрать">' + IC.close + '</button>' +
            '</div>'
          );
        }).join("") +
      '</div>'
    ) : '';

    var attachPop = cs.attachOpen ? (
      '<div class="composer-popover-panel">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;"><strong>Прикрепить материалы</strong><button type="button" class="btn-ghost" data-csact="toggle-attach">Закрыть</button></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          '<button type="button" class="btn-secondary" data-csact="add-file" data-file="routes/schedule.ts" data-meta="2.4 КБ · TS">routes/schedule.ts</button>' +
          '<button type="button" class="btn-secondary" data-csact="add-file" data-file="middleware/auth.ts" data-meta="1.8 КБ · TS">middleware/auth.ts</button>' +
          '<button type="button" class="btn-secondary" data-csact="add-file" data-file="nginx/ou15.conf" data-meta="1.1 КБ · Conf">nginx/ou15.conf</button>' +
        '</div>' +
      '</div>'
    ) : '';

    var modePop = (!blindLocked && cs.modeMenuOpen) ? (
      '<div class="composer-popover-panel">' +
        '<button type="button" class="mode-option-btn ' + (chat.analysisMode === "fast" ? "active" : "") + '" data-csact="set-mode" data-mode="fast"><span>Быстрый ответ</span><span class="meta-text">Диалог</span></button>' +
        '<button type="button" class="mode-option-btn ' + (chat.analysisMode === "deep" ? "active" : "") + '" data-csact="set-mode" data-mode="deep"><span>Глубокий анализ кода и логов</span><span class="meta-text">Патч</span></button>' +
        '<button type="button" class="mode-option-btn ' + (chat.analysisMode === "stand" ? "active" : "") + '" data-csact="set-mode" data-mode="stand" ' + (standBroken ? "disabled" : "") + '><span>Активная проба стенда</span><span class="meta-text">' + (standBroken ? "Стенд недоступен" : "Стенд") + '</span></button>' +
      '</div>'
    ) : '';

    var rightCtrl = blindLocked
      ? '<button type="button" class="btn-primary" data-csact="send-msg">' + IC.send + '<span>Отправить в зачет</span></button>'
      : (running
          ? '<button type="button" class="btn-primary" data-csact="stop-op">' + IC.stop + '<span class="lbl-full">Остановить</span><span class="lbl-short">Стоп</span></button>'
          : '<button type="button" class="btn-primary" data-csact="send-msg">' + IC.send + '<span class="lbl-full">Отправить</span><span class="lbl-short">Отпр.</span></button>');

    return (
      '<div class="composer-card">' +
        '<textarea class="composer-input" id="csPrompt" rows="2" placeholder="' +
          (blindLocked ? "Опишите вывод по сырым логам (ИИ отключен)" : (standBroken ? "Стенд недоступен - обсуждайте код и логи" : "Поставьте задачу агенту")) +
        '">' + esc(chat.draft) + '</textarea>' +
        filesHtml + attachPop + modePop +
        '<div class="composer-footer">' +
          '<div class="composer-tools-left">' +
            '<button type="button" class="btn-ghost ' + (cs.attachOpen ? "active" : "") + '" data-csact="toggle-attach">' + IC.clip + '<span class="lbl-full">Материалы</span><span class="lbl-short">Файлы</span></button>' +
            (!blindLocked ? '<button type="button" class="btn-ghost ' + (cs.modeMenuOpen ? "active" : "") + '" data-csact="toggle-mode-menu"><span>' + esc(modeLabels[chat.analysisMode] || "Глубокий") + '</span>' + IC.icon("chevronDown", 15) + '</button>' : '<span class="meta-text">blind_no_ai</span>') +
          '</div>' +
          '<div class="composer-tools-right">' + rightCtrl + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderW1(cs, role, esc) {
    var chat = cs.chats[cs.activeChatId] || cs.chats["chat-soc-1042"];
    var proj = chat.projectId ? cs.projects.find(function (p) { return p.id === chat.projectId; }) : null;
    var showTech = chat.techMode !== "collapsed";
    var hideChat = showTech && cs.techFullscreen;
    var isEmpty = chat.messages.length === 0 && !chat.opStage;

    var nextBuildHint = "";
    if (proj && proj.kind === "polygon") {
      var lastB = cs.getLatestBuild(proj);
      nextBuildHint = (lastB && lastB.version !== chat.pinnedVersion)
        ? (' Доступна новая сборка ' + esc(lastB.version) + ' - повторная проверка готова к запуску.')
        : ' Повторная проверка исправлений станет доступна после загрузки новой исправленной сборки проекта.';
    }

    var chatHtml = "";
    if (!hideChat) {
      if (isEmpty) {
        chatHtml = (
          '<section class="chat-stage" aria-label="Новый чат"><div class="empty-stage"><div class="empty-inner">' +
            '<div class="empty-headline"><h1>' + (proj ? "Что проверить в этой сборке?" : "Новая рабочая сессия") + '</h1><p>' + (proj ? "Опишите сценарий проверки, приложите файлы кода или запустите разбор логов." : "Задайте вопрос по безопасности или прикрепите конфигурацию.") + '</p></div>' +
            renderComposer(cs, chat, proj, esc) +
          '</div></div></section>'
        );
      } else {
        var streamHtml = chat.messages.map(function (m) {
          if (m.kind === "user") {
            return '<div class="msg-user-wrap"><div class="msg-user-bubble"><div class="msg-meta-row"><span class="msg-author">Вы</span><span>' + esc(m.time) + '</span></div><div class="msg-prose">' + esc(m.text) + '</div></div></div>';
          }
          if (m.kind === "verification_report") {
            var rows = m.findings.map(function (f) {
              var sel = showTech && chat.techMode === "finding" && chat.selectedFindingId === f.id;
              return (
                '<div class="finding-row-item ' + (sel ? "selected" : "") + '">' +
                  '<div class="finding-main">' +
                    '<span class="sev-label ' + f.severityClass + '">' + IC.icon(f.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(f.severity) + '</span></span>' +
                    '<div class="finding-title">' + esc(f.title) + '</div>' +
                    '<div class="finding-desc">' + esc(f.summary) + '</div>' +
                    '<div class="finding-meta-line"><span>Файл: <code>' + esc(f.location) + '</code></span><span style="color:var(--ok-ink);font-weight:500;">' + esc(f.status) + '</span></div>' +
                  '</div>' +
                  '<button type="button" class="btn-link" data-csact="open-finding" data-fid="' + f.id + '">Открыть находку</button>' +
                '</div>'
              );
            }).join("");

            return (
              '<div class="msg-agent-flow">' +
                '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span><span class="run-id">' + esc(m.runId) + '</span></div>' +
                '<div class="msg-prose">' + esc(m.summaryText) + '</div>' +
                '<div class="findings-list">' + rows + '</div>' +
                '<div class="msg-prose" style="color:var(--ink-secondary);font-size:var(--text-ui);">Для обеих находок подготовлены патчи.' + nextBuildHint + '</div>' +
                '<details class="run-details"><summary>' + IC.logs + '<span>Ход выполнения прогона ' + esc(m.runId) + '</span></summary>' +
                  '<div class="run-details-body">' + m.runSteps.map(function (st) { return '<span>' + esc(st) + '</span>'; }).join("") + '</div>' +
                '</details>' +
              '</div>'
            );
          }
          if (m.kind === "soc_analysis") {
            return (
              '<div class="msg-agent-flow">' +
                '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span><span class="run-id">' + esc(m.runId) + '</span></div>' +
                '<div class="msg-prose">' + esc(m.summaryText) + '</div>' +
                '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
                  '<button type="button" class="btn-secondary" data-csact="toggle-logs">' + IC.logs + '<span>Журнал и маяк S40</span></button>' +
                  '<button type="button" class="btn-primary" data-csact="open-soc-plan">' + IC.signal + '<span>Инструкция для ОУ-015</span></button>' +
                '</div>' +
                '<details class="run-details"><summary>' + IC.logs + '<span>Ход разбора инцидента ' + esc(m.runId) + '</span></summary>' +
                  '<div class="run-details-body">' + m.runSteps.map(function (st) { return '<span>' + esc(st) + '</span>'; }).join("") + '</div>' +
                '</details>' +
              '</div>'
            );
          }
          return '<div class="msg-agent-flow"><div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span></div><div class="msg-prose">' + esc(m.text) + '</div></div>';
        }).join("");

        var opHtml = chat.opStage === "running"
          ? '<div class="op-live-row">' + IC.signal + '<span>Выполняется дополнительная проверка и формирование ответа агента...</span></div>'
          : "";

        chatHtml = (
          '<section class="chat-stage" aria-label="Диалог">' +
            '<div class="dialog-scroll"><div class="dialog-column">' + streamHtml + opHtml + '</div></div>' +
            '<div class="composer-dock">' + renderComposer(cs, chat, proj, esc) + '</div>' +
          '</section>'
        );
      }
    }

    var toolbarBar = (
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:8px 20px;background:var(--surface-topbar);border-bottom:1px solid var(--border-hairline);">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<strong>' + esc(proj ? proj.title : chat.title) + '</strong>' +
          '<span class="meta-sep">·</span>' +
          '<span class="meta-text">' + esc(chat.pinnedVersion) + '</span>' +
          (role === "intern" && chat.ttlHours ? '<span class="meta-sep">·</span><span class="meta-text">Бронь ' + chat.ttlHours + ' ч</span>' : '') +
          (proj ? '<button type="button" class="btn-link" style="padding:2px 8px;" data-csact="open-project" data-proj="' + esc(proj.id) + '">Сборки проекта</button>' : '') +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
          (proj ? '<button type="button" class="btn-ghost ' + (chat.techMode === "logs" ? "active" : "") + '" data-csact="toggle-logs">' + IC.logs + '<span>Логи</span></button>' : '') +
          (proj && proj.kind === "polygon" ? '<button type="button" class="btn-ghost ' + (chat.techMode === "stand" ? "active" : "") + '" data-csact="toggle-stand">' + IC.stand + '<span>Стенд</span></button>' : '') +
          (chat.incidentId === "И-1042" ? '<button type="button" class="btn-ghost ' + (chat.techMode === "soc_plan" ? "active" : "") + '" data-csact="open-soc-plan">' + IC.signal + '<span>Инструкция ОУ</span></button>' : '') +
          (chat.hasReport && role !== "partner" ? '<button type="button" class="btn-ghost" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">' + IC.report + '<span>Отчет W3</span></button>' : '') +
        '</div>' +
      '</div>'
    );

    var handleHtml = (showTech && !cs.techFullscreen)
      ? '<div class="split-handle" id="csSplitHandle" role="separator" aria-orientation="vertical"></div>'
      : '';

    return toolbarBar + '<div class="w1-split">' + chatHtml + handleHtml + renderTechPanel(cs, chat, proj, role, esc) + '</div>';
  }

  function renderProjectOverview(cs, role, esc) {
    var proj = cs.projects.find(function (p) { return p.id === cs.activeProjectId; }) || cs.projects[0];
    var chats = Object.keys(cs.chats).map(function (k) { return cs.chats[k]; }).filter(function (c) { return c.projectId === proj.id; });
    var latest = cs.getLatestBuild(proj);
    var eligibility = cs.getPassportEligibility(proj);
    var canUpload = role === "partner" || role === "moderator" || role === "admin";

    var rows = proj.builds.slice().reverse().map(function (b, idx) {
      var st = b.status === "clean_retested" ? "Повторная проверка чиста (0 крит. / 0 выс.)"
        : b.status === "passport_issued" ? "Киберпаспорт выдан"
        : b.status === "soc_active" ? "Активный шлюз мониторинга"
        : (b.openCrit || b.openHigh) ? ("Открыты уязвимости: крит. " + b.openCrit + ", выс. " + b.openHigh)
        : "Допущена";
      return '<tr><td><strong>' + esc(b.version) + '</strong>' + (idx === 0 ? ' <span class="meta-text">(актуальная)</span>' : '') + '</td><td><code>' + esc(b.sha256) + '</code></td><td>' + esc(b.uploadedAt) + '</td><td>' + esc(st) + '</td></tr>';
    }).join("");

    return (
      '<div class="view-scroll"><div class="view-container" style="max-width:none;">' +
        '<div class="view-header-row">' +
          '<div><h1 class="view-h1">' + esc(proj.title) + '</h1><p class="view-lead">' + esc(proj.ownerOrg) + ' · Контур: ' + esc(proj.runtimeType) + ' (' + esc(proj.targetUrl) + ')' + (proj.isNda ? ' · NDA' : '') + '</p></div>' +
          '<div class="clean-row-actions">' +
            (canUpload && proj.kind === "polygon" ? '<button type="button" class="btn-primary" data-csact="open-modal-build" data-proj="' + esc(proj.id) + '">' + IC.plus + '<span>Загрузить новую сборку</span></button>' : '') +
            '<button type="button" class="btn-secondary" data-csact="open-proj-chat" data-proj="' + esc(proj.id) + '">' + IC.newChat + '<span>Новый разбор</span></button>' +
          '</div>' +
        '</div>' +
        (proj.kind === "polygon" ? (
          '<div class="status-note ' + (eligibility.allowed ? "ok" : "") + '"><strong>Киберпаспорт (' + esc(latest.version) + '):</strong> ' +
            (eligibility.allowed ? 'Готов / Выдан для чистой сборки.' : esc(eligibility.reason)) +
          '</div>'
        ) : '') +
        '<h2 class="section-heading">Неизменяемые версии и сборки</h2>' +
        '<table class="data-table"><thead><tr><th>Версия</th><th>Контрольная сумма SHA-256</th><th>Загружена</th><th>Результат</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<h2 class="section-heading">Связанные сессии разбора</h2>' +
        '<div class="clean-list">' + chats.map(function (c) {
          return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(c.title) + '</div><div class="clean-row-meta"><span>Сборка: ' + esc(c.pinnedVersion) + '</span></div></div><button type="button" class="btn-secondary" data-csact="open-chat" data-chat="' + c.id + '">Открыть в W1</button></div>';
        }).join("") + '</div>' +
      '</div></div>'
    );
  }

  function renderW2(cs, role, esc) {
    var isPartner = role === "partner";
    var isL2 = role === "moderator" || role === "admin";
    if (isPartner) cs.w2Tab = "partner_reqs";
    else if (cs.w2Tab === "partner_reqs") cs.w2Tab = "available";

    var tabs = isPartner
      ? '<div class="segmented-control"><button type="button" class="seg-opt active">Проекты и сборки на аудит</button></div>'
      : '<div class="segmented-control">' +
          '<button type="button" class="seg-opt ' + (cs.w2Tab === "available" ? "active" : "") + '" data-csact="w2-tab" data-tab="available">Доступные</button>' +
          '<button type="button" class="seg-opt ' + (cs.w2Tab === "mine" ? "active" : "") + '" data-csact="w2-tab" data-tab="mine">Мои задачи (бронь 24 ч)</button>' +
          '<button type="button" class="seg-opt ' + (cs.w2Tab === "review" ? "active" : "") + '" data-csact="w2-tab" data-tab="review">На проверке L2</button>' +
          (isL2 ? '<button type="button" class="seg-opt ' + (cs.w2Tab === "handover" ? "active" : "") + '" data-csact="w2-tab" data-tab="handover">Передача смены (N1 -> N2)</button>' : '') +
        '</div>';

    var body = "";
    if (cs.w2Tab === "partner_reqs") {
      body = '<div class="clean-list">' + cs.projects.filter(function (p) { return p.kind === "polygon"; }).map(function (p) {
        var lb = cs.getLatestBuild(p);
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(p.title) + (p.isNda ? ' · NDA' : '') + '</div><div class="clean-row-meta"><span>Сборка: ' + esc(lb.version) + '</span><span>SHA-256: <code>' + esc(lb.sha256) + '</code></span></div></div><div class="clean-row-actions"><button type="button" class="btn-secondary" data-csact="open-modal-build" data-proj="' + p.id + '">+ Новая сборка</button><button type="button" class="btn-link" data-csact="open-project" data-proj="' + p.id + '">Открыть проект</button></div></div>';
      }).join("") + '</div>';
    } else if (cs.w2Tab === "available") {
      body = '<div class="clean-list">' + cs.tasks.filter(function (t) { return t.bucket === "available" && !t.blindExam; }).map(function (t) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(t.title) + '</div><div class="clean-row-meta"><span>' + esc(t.projectName) + '</span><span>' + esc(t.version) + '</span><span>' + esc(t.slaNote) + '</span></div></div><button type="button" class="btn-primary" data-csact="claim-task" data-tid="' + t.id + '">Взять в работу (24 ч)</button></div>';
      }).join("") + '</div>';
    } else if (cs.w2Tab === "mine") {
      body = '<div class="clean-list">' + cs.tasks.filter(function (t) { return t.bucket === "mine"; }).map(function (t) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(t.title) + (t.blindExam ? ' · Контроль без ИИ (blind_no_ai)' : '') + '</div><div class="clean-row-meta"><span>' + esc(t.projectName) + '</span><span>Бронь: ' + t.ttlHours + ' ч</span></div></div><div class="clean-row-actions">' + (t.chatId ? '<button type="button" class="btn-primary" data-csact="open-chat" data-chat="' + t.chatId + '">Открыть в W1</button>' : '') + (!t.blindExam ? '<button type="button" class="btn-secondary" data-csact="release-task" data-tid="' + t.id + '">Освободить</button>' : '') + '</div></div>';
      }).join("") + '</div>';
    } else if (cs.w2Tab === "review") {
      body = '<div class="clean-list">' + cs.reports.filter(function (r) { return r.status === "submitted" || r.status === "returned"; }).map(function (r) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(r.title) + '</div><div class="clean-row-meta"><span>' + esc(r.author) + '</span><span>' + esc(r.buildVersion) + '</span></div></div><button type="button" class="btn-primary" data-csact="attach-report" data-rid="' + r.id + '">Проверить в W3</button></div>';
      }).join("") + '</div>';
    } else if (cs.w2Tab === "handover") {
      var sh = cs.shiftHandover;
      body = (
        '<div class="status-note ' + (sh.receiptId ? "ok" : "warn") + '">' +
          '<strong>' + esc(sh.shiftName) + '</strong><div style="margin-top:6px;">' + esc(sh.notes) + '</div>' +
          (sh.receiptId ? '<div style="margin-top:8px;"><strong>Квитанция:</strong> <code>' + esc(sh.receiptId) + '</code></div>' : '<div style="margin-top:10px;display:flex;gap:8px;"><button type="button" class="btn-primary" data-csact="confirm-handover">Принять смену и зафиксировать квитанцию</button><button type="button" class="btn-secondary" data-csact="open-chat" data-chat="chat-soc-1042">Открыть И-1042 в W1</button></div>') +
        '</div>'
      );
    }

    return (
      '<div class="view-scroll"><div class="view-container" style="max-width:none;">' +
        '<div class="view-header-row"><div><h1 class="view-h1">' + (isPartner ? "Запросы на аудит ПО" : "Очередь задач и смен") + '</h1><p class="view-lead">' + (isPartner ? "Регистрируйте проекты и новые сборки ПО для проверки уязвимостей." : "Задачи на бронь 24 ч, персональные зачеты без ИИ и передача смены.") + '</p></div>' +
        ((isPartner || isL2) ? '<button type="button" class="btn-primary" data-csact="open-modal-project">' + IC.plus + '<span>Создать проект</span></button>' : '') +
        '</div>' + tabs + body +
      '</div></div>'
    );
  }

  function renderW3(cs, role, esc) {
    var visible = role === "partner" ? cs.reports.filter(function (r) { return r.kind === "polygon"; }) : cs.reports;
    var rep = visible.find(function (r) { return r.id === cs.activeReportId; }) || visible[0];
    if (rep) cs.activeReportId = rep.id;
    var proj = rep ? cs.projects.find(function (p) { return p.id === rep.projectId; }) : null;
    var isL2 = role === "moderator" || role === "admin";

    var left = visible.map(function (r) {
      return '<button type="button" class="w3-doc-item ' + (rep && rep.id === r.id && cs.w3Section === "doc" ? "active" : "") + '" data-csact="sel-rep" data-rid="' + r.id + '"><strong style="font-size:var(--text-ui);">' + esc(r.title) + '</strong><span class="meta-text">' + esc(r.buildVersion) + ' · ' + esc(r.status) + '</span></button>';
    }).join("");

    var right = "";
    if (cs.w3Section === "passport") {
      var poly = cs.projects.filter(function (p) { return p.kind === "polygon"; });
      var ppProj = poly.find(function (p) { return p.id === cs.activeProjectId; }) || poly[0];
      var elig = cs.getPassportEligibility(ppProj);
      var lb = cs.getLatestBuild(ppProj);
      right = (
        '<div class="doc-sheet">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '<div><h2 style="margin:0;font-size:20px;">Киберпаспорт · ' + esc(ppProj.title) + '</h2><div class="meta-text">Актуальная сборка: <strong>' + esc(lb.version) + '</strong></div></div>' +
            '<select id="csPassportProj" class="field-select">' + poly.map(function (p) { return '<option value="' + p.id + '" ' + (p.id === ppProj.id ? "selected" : "") + '>' + esc(p.title) + '</option>'; }).join("") + '</select>' +
          '</div>' +
          (elig.allowed
            ? '<div class="status-note ok"><strong>Все проверки на ' + esc(lb.version) + ' пройдены чисто.</strong><div class="meta-text" style="margin-top:4px;">SHA-256: <code>' + esc(lb.sha256) + '</code></div>' + (isL2 && !elig.issued ? '<div style="margin-top:10px;"><button type="button" class="btn-primary" data-csact="issue-passport" data-pid="' + ppProj.id + '">Выпустить Киберпаспорт</button></div>' : '') + (elig.issued ? '<div style="margin-top:8px;"><strong>Статус: Киберпаспорт выдан.</strong></div>' : '') + '</div>'
            : '<div class="status-note crit"><strong>Выпуск заблокирован:</strong> ' + esc(elig.reason) + '<div style="margin-top:10px;"><button type="button" class="btn-secondary" data-csact="open-project" data-proj="' + ppProj.id + '">К сборкам проекта</button></div></div>') +
        '</div>'
      );
    } else if (cs.w3Section === "nckci") {
      right = (
        '<div class="doc-sheet"><h2 style="margin:0;font-size:20px;">Пакет уведомления НКЦКИ (187-ФЗ)</h2>' +
          '<pre class="code-block-plain">' + esc(JSON.stringify({ schema: "nckci-187fz-v1", incident_id: "И-1042", organization: "ОУ-015 · Школа N15", vector: "TLS_CERT_EXPIRED_PROXY_502", pii: "masked_at_sensor", status: "localized_verified" }, null, 2)) + '</pre>' +
        '</div>'
      );
    } else if (rep) {
      var examHtml = "";
      if (rep.kind === "exam" && rep.examRubric) {
        var score = rep.examRubric.filter(function (x) { return x.checked; }).length;
        examHtml = (
          '<div class="doc-section"><strong>Рубрика зачетной работы без ИИ (' + score + ' / 6)</strong>' +
            rep.examRubric.map(function (c, i) {
              return '<label class="consent-toggle" style="padding:6px 0;"><input type="checkbox" data-csact="toggle-rubric" data-rid="' + rep.id + '" data-idx="' + i + '" ' + (c.checked ? "checked" : "") + ' ' + (!isL2 ? "disabled" : "") + ' /><span>' + esc(c.label) + '</span></label>';
            }).join("") +
            '<div class="status-note ' + (score >= 5 ? "ok" : "warn") + '">Допуск к смене (14 дн): ' + (score >= 5 ? "Сдал (" + score + "/6)" : "Ниже порога 5/6") + (rep.l2_2Verified ? " · Сверка L2-2 подтверждена" : "") + (rep.scosExported ? " · Выгружено в СЦОС" : "") + '</div>' +
            (isL2 ? '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-csact="verify-l2-2" data-rid="' + rep.id + '">Слепая сверка L2-2</button><button type="button" class="btn-primary" data-csact="export-scos" data-rid="' + rep.id + '" ' + (score >= 5 ? "" : "disabled") + '>Экспорт в СЦОС</button></div>' : '') +
          '</div>'
        );
      }
      right = (
        '<div class="doc-sheet">' +
          '<div><h2 style="margin:0;font-size:20px;">' + esc(rep.title) + '</h2><div class="meta-text">' + esc(rep.author) + ' · ' + esc(rep.buildVersion) + ' · ' + esc(rep.status) + '</div></div>' +
          (rep.mentorComment ? '<div class="status-note warn"><strong>Замечание L2:</strong> ' + esc(rep.mentorComment) + '</div>' : '') +
          '<div class="doc-section"><label class="field-label" for="csRepSum">Резюме и доказанные факты</label><textarea id="csRepSum" class="doc-textarea">' + esc(rep.summary) + '</textarea></div>' +
          '<div class="doc-section"><strong>Доказательства из W1</strong>' + rep.proofs.map(function (pf, pi) {
            return '<div class="clean-row" style="padding:6px 0;"><span>' + (pf.included ? "" : "(исключено) ") + esc(pf.label) + '</span>' + (role !== "partner" ? '<button type="button" class="btn-link" data-csact="toggle-proof" data-rid="' + rep.id + '" data-pidx="' + pi + '">' + (pf.included ? "Исключить" : "Вернуть") + '</button>' : '') + '</div>';
          }).join("") + '</div>' +
          examHtml +
          (role !== "partner" ? '<div class="doc-section" style="flex-direction:row;gap:8px;flex-wrap:wrap;">' +
            (role === "intern" && (rep.status === "draft" || rep.status === "returned") ? '<button type="button" class="btn-primary" data-csact="submit-rep" data-rid="' + rep.id + '">Отправить L2</button>' : '') +
            (isL2 && rep.status !== "approved" ? '<button type="button" class="btn-primary" data-csact="approve-rep" data-rid="' + rep.id + '">Подтвердить отчет</button><button type="button" class="btn-secondary" data-csact="return-rep" data-rid="' + rep.id + '">Вернуть на доработку</button>' : '') +
          '</div>' : '') +
        '</div>'
      );
    }

    return (
      '<div class="w3-split">' +
        '<aside class="w3-list-pane" aria-label="Отчеты и паспорта">' +
          '<div style="padding:4px 6px 8px;display:flex;flex-direction:column;gap:8px;"><strong>Отчеты и паспорта</strong>' +
            '<div class="segmented-control" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));">' +
              '<button type="button" class="seg-opt ' + (cs.w3Section === "doc" ? "active" : "") + '" data-csact="w3-sec" data-sec="doc">Отчеты</button>' +
              '<button type="button" class="seg-opt ' + (cs.w3Section === "passport" ? "active" : "") + '" data-csact="w3-sec" data-sec="passport">Паспорта</button>' +
              (role !== "partner" ? '<button type="button" class="seg-opt ' + (cs.w3Section === "nckci" ? "active" : "") + '" data-csact="w3-sec" data-sec="nckci">НКЦКИ</button>' : '') +
            '</div>' +
          '</div>' + left +
        '</aside>' +
        '<div class="w3-doc-pane">' + right + '</div>' +
      '</div>'
    );
  }

  function renderW4(cs, esc) {
    var prof = cs.profileData;
    return (
      '<div class="view-scroll"><div class="view-container" style="max-width:none;">' +
        '<div class="view-header-row"><div><h1 class="view-h1">' + esc(prof.internName) + '</h1><p class="view-lead">' + esc(prof.university) + ' · Допуск к дежурству без ИИ: ' + prof.readinessValidDays + ' дн.</p></div></div>' +
        '<h2 class="section-heading">Подтвержденная практика (работы, одобренные L2)</h2>' +
        '<div class="clean-list">' + prof.verifiedCases.map(function (c) {
          return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(c.title) + '</div><div class="clean-row-meta"><span>' + esc(c.project) + '</span><span>Подтвердил: ' + esc(c.mentor) + '</span><span>' + esc(c.verifiedAt) + '</span></div></div><span class="sev-label ok">' + IC.ok + '<span>Подтверждено L2</span></span></div>';
        }).join("") + '</div>' +
        '<h2 class="section-heading">Гранулярные согласия 152-ФЗ (сохраняется в SQLite)</h2>' +
        '<div class="clean-list">' + prof.consents.map(function (cn) {
          return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(cn.employer_code) + ' · ' + esc(cn.employer_name) + '</div><div class="clean-row-meta"><span>' + esc(cn.scope) + '</span><span>Обновлено: ' + esc(cn.updated_at) + '</span></div></div><label class="consent-toggle"><input type="checkbox" data-csact="toggle-consent" data-cid="' + esc(cn.id) + '" ' + (cn.granted ? "checked" : "") + ' /><span>' + (cn.granted ? "Активно" : "Отозвано") + '</span></label></div>';
        }).join("") + '</div>' +
      '</div></div>'
    );
  }

  function renderW5(cs, esc) {
    var cab = cs.ouCabinet;
    return (
      '<div class="view-scroll"><div class="view-container" style="max-width:none;">' +
        '<div class="view-header-row">' +
          '<div><h1 class="view-h1">' + esc(cab.orgName) + '</h1><p class="view-lead">Простые пошаговые действия по поддержанию безопасности школы.</p></div>' +
          '<button type="button" class="btn-secondary" data-csact="toggle-ou-offline">' + (cab.sensorOffline ? "Восстановить коллектор" : "Смоделировать сбой коллектора") + '</button>' +
        '</div>' +
        '<div class="status-note ' + (cab.sensorOffline ? "warn" : "ok") + '"><strong>' + (cab.sensorOffline ? "Канал мониторинга недоступен" : "Мониторинг работает в штатном режиме") + '</strong>' +
          '<div style="margin-top:4px;">' + (cab.sensorOffline ? "События временно сохраняются в локальный буфер шлюза и будут переданы при восстановлении связи." : ("Последний обмен со шлюзом: " + esc(cab.lastCollectorSync))) + '</div>' +
        '</div>' +
        '<h2 class="section-heading">Активные обращения к администратору школы</h2>' +
        cab.appeals.map(function (ap) {
          var done = ap.status === "confirmed";
          return (
            '<div class="doc-sheet" style="max-width:none;padding:18px 22px;gap:10px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
                '<strong>' + esc(ap.id) + ' · ' + esc(ap.title) + '</strong>' +
                '<span class="sev-label ' + (done ? "ok" : "high") + '">' + (done ? IC.ok : IC.warn) + '<span>' + (done ? "Выполнено (" + esc(ap.confirm_msg_id) + ")" : esc(ap.severity)) + '</span></span>' +
              '</div>' +
              '<ol style="margin:0;padding-left:20px;color:var(--ink-secondary);font-size:var(--text-ui);">' + (ap.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>' +
              (done ? '<div class="meta-text">Подтверждение доставлено в дежурную смену SOC (' + esc(ap.confirmed_at) + ').</div>' : '<div><button type="button" class="btn-primary" data-csact="confirm-ou" data-aid="' + esc(ap.id) + '">Подтвердить выполнение</button></div>') +
            '</div>'
          );
        }).join("") +
      '</div></div>'
    );
  }

  function renderCyberModals(cs, esc) {
    if (!cs.modal) return "";
    if (cs.modal === "new_project") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet">' +
          '<div class="modal-head"><h2 class="modal-title">Создать проект на проверку</h2><button type="button" class="file-rm-btn" data-csact="close-modal">' + IC.close + '</button></div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="csProjTitle">Название системы</label><input id="csProjTitle" class="field-input" style="width:100%;" placeholder="Личный кабинет студента" /></div>' +
            '<div class="form-row-2"><div><label class="field-label" for="csProjVer">Версия</label><input id="csProjVer" class="field-input" style="width:100%;" value="v1.0" /></div><div><label class="field-label" for="csProjRt">Контур</label><select id="csProjRt" class="field-select" style="width:100%;"><option>URL + Docker</option><option>Docker-контейнер</option></select></div></div>' +
            '<div><label class="field-label" for="csProjUrl">Целевой URL или образ Docker</label><input id="csProjUrl" class="field-input" style="width:100%;" value="https://sandbox.omsk.local" /></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-csact="close-modal">Отмена</button><button type="button" class="btn-primary" data-csact="submit-new-project">Создать проект</button></div>' +
        '</div></div>'
      );
    }
    if (cs.modal === "new_build") {
      var proj = cs.projects.find(function (p) { return p.id === cs.activeProjectId; }) || cs.projects[0];
      var sug = cs.nextBuildSuggestion(proj);
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet">' +
          '<div class="modal-head"><h2 class="modal-title">Новая сборка · ' + esc(proj.title) + '</h2><button type="button" class="file-rm-btn" data-csact="close-modal">' + IC.close + '</button></div>' +
          '<div class="form-grid"><div><label class="field-label" for="csBuildVer">Номер сборки</label><input id="csBuildVer" class="field-input" style="width:100%;" value="' + esc(sug) + '" /></div></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-csact="close-modal">Отмена</button><button type="button" class="btn-primary" data-csact="submit-new-build" data-proj="' + esc(proj.id) + '">Загрузить сборку</button></div>' +
        '</div></div>'
      );
    }
    return "";
  }

  window.CS_W1_W5 = {
    renderW1: renderW1,
    renderProjectOverview: renderProjectOverview,
    renderW2: renderW2,
    renderW3: renderW3,
    renderW4: renderW4,
    renderW5: renderW5,
    renderCyberModals: renderCyberModals
  };
})();
