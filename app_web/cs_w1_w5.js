/* Рендерер рабочей среды «КиберЩит-55» (W1-W5), синхронизированный с серверным API. */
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
          '<div class="diff-side-col"><div class="diff-side-banner">Исходный код (' + esc(versionLabel) + ')</div><div class="diff-lines">' +
            leftLines.map(function (dl) { return '<div class="diff-line ' + dl.type + '"><span class="diff-ln">' + (dl.lnOld || "") + '</span><span class="diff-sign">' + (dl.type === "del" ? "-" : " ") + '</span><span class="diff-code">' + esc(dl.text) + '</span></div>'; }).join("") +
          '</div></div>' +
          '<div class="diff-side-col"><div class="diff-side-banner">Предложено (не применено)</div><div class="diff-lines">' +
            rightLines.map(function (dl) { return '<div class="diff-line ' + dl.type + '"><span class="diff-ln">' + (dl.lnNew || "") + '</span><span class="diff-sign">' + (dl.type === "add" ? "+" : " ") + '</span><span class="diff-code">' + esc(dl.text) + '</span></div>'; }).join("") +
          '</div></div>' +
        '</div>'
      );
    } else {
      bodyHtml = '<div class="diff-lines">' + finding.diffLines.map(function (dl) {
        var sign = dl.type === "add" ? "+" : (dl.type === "del" ? "-" : " ");
        return '<div class="diff-line ' + dl.type + '"><span class="diff-ln">' + (dl.lnNew || dl.lnOld || "") + '</span><span class="diff-sign">' + sign + '</span><span class="diff-code">' + esc(dl.text) + '</span></div>';
      }).join("") + '</div>';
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
        '</div>' + bodyHtml +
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
            '<div class="tech-head"><div class="tech-title-wrap"><span class="sev-label ' + fin.severityClass + '">' + IC.icon(fin.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(fin.severity) + '</span></span><h2 class="tech-title">' + esc(fin.title) + '</h2></div>' + headControls + '</div>' +
            '<div class="tech-body">' +
              '<div class="meta-text">Файл: <code>' + esc(fin.location) + '</code> · ' + esc(fin.status) + '</div>' +
              '<div style="color:var(--ink-secondary);font-size:var(--text-body);">' + esc(fin.summary) + '</div>' +
              '<div><div class="field-label">Предлагаемая замена</div><pre class="code-block-plain">' + esc(fin.diffLines.filter(function (l) { return l.type !== "ctx"; }).map(function (l) { return (l.type === "del" ? "- " : "+ ") + l.text.trim(); }).join("\n")) + '</pre></div>' +
              '<div><div class="field-label">Воспроизведение в ' + esc(chat.pinnedVersion) + ' (PoC)</div><pre class="code-block-plain">' + esc(fin.poc) + '</pre></div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;"><button type="button" class="btn-primary" data-csact="open-in-diff-editor">Открыть в редакторе диффа</button>' +
                (chat.hasReport && role !== "partner" ? '<button type="button" class="btn-secondary" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">' + IC.report + '<span>Открыть в отчетах</span></button>' : '') +
              '</div>' +
            '</div>' +
          '</section>'
        );
      }

      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Редактор диффа">' +
          '<div class="tech-head"><div class="tech-title-wrap"><span class="sev-label ' + fin.severityClass + '">' + IC.icon(fin.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(fin.severity) + '</span></span><h2 class="tech-title">' + esc(fin.title) + '</h2></div>' + headControls + '</div>' +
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
          '<div class="tech-head"><div class="tech-title-wrap">' + IC.signal + '<h2 class="tech-title">Реагирование · ' + esc(chat.incidentId) + '</h2></div>' + headControls + '</div>' +
          '<div class="tech-body">' +
            '<div class="status-note ' + (ss.canaryConfirmedS40 ? "ok" : "warn") + '">' +
              '<strong>Контроль пропуска ИИ (S40):</strong> ' +
              (ss.canaryConfirmedS40 ? 'Маяк canary-ou15-02 проверен в журнале.' : 'Требуется ручная проверка маяка canary-ou15-02 перед передачей смены.') +
              (!ss.canaryConfirmedS40 ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-csact="toggle-logs">Открыть журнал</button><button type="button" class="btn-primary" data-csact="confirm-canary-s40">Подтвердить проверку маяка</button></div>' : '') +
            '</div>' +
            '<div><label class="field-label" for="socPlanTxt">Инструкция для администратора школы (без жаргона)</label><textarea id="socPlanTxt" class="doc-textarea" style="min-height:110px;">' + esc(ss.instructionDraft) + '</textarea></div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;"><button type="button" class="btn-secondary" data-csact="send-ou-plan">Обновить инструкцию в ОУ-015</button><button type="button" class="btn-primary" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">Открыть отчет</button></div>' +
            '<div class="status-note ' + (ss.ouConfirmedId ? "ok" : "") + '">' +
              (ss.ouConfirmedId ? '<strong>Ответ администратора ОУ-015 (' + esc(ss.ouConfirmedId) + '):</strong> Выполнение подтверждено в БД.' : '<strong>Ожидание администратора ОУ-015:</strong> Подтверждение выполняется под учетной записью администратора школы.') +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (chat.techMode === "stand") {
      if (cs.errorActive) {
        return (
          '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Состояние стенда">' +
            '<div class="tech-head"><div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title">Стенд · ' + esc(proj ? proj.title : "") + '</h2></div>' + headControls + '</div>' +
            '<div class="tech-body"><div class="compact-err-bar"><div><strong>Стенд недоступен:</strong> <span>контейнер не отвечает. Анализ логов, кода и отчетов продолжает работать.</span></div><button type="button" class="btn-secondary" style="height:32px;" data-csact="recover-error">Повторить</button></div></div>' +
          '</section>'
        );
      }

      var previewResp = cs.standLastResp || {
        method: "GET", path: "/api/group/14",
        status_text: "Готов к проверке (локальный эмулятор стенда)",
        body: 'Выберите сценарий и нажмите «Отправить запрос» — результат сохранится в журнале проб SQLite.'
      };

      return (
        '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Стенд (локальный эмулятор)">' +
          '<div class="tech-head"><div class="tech-title-wrap">' + IC.stand + '<h2 class="tech-title">Локальный стенд-эмулятор · ' + esc(proj ? proj.title : "") + '</h2></div>' + headControls + '</div>' +
          '<div class="tech-body">' +
            '<div class="stand-builder">' +
              '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;"><label class="field-label" style="margin:0;" for="csStandPreset">Сценарий:</label>' +
                '<select class="field-select" id="csStandPreset" style="flex:1;min-width:210px;">' +
                  '<option value="idor" ' + (cs.standPreset === "idor" ? "selected" : "") + '>F-01: Чужое расписание (GET /api/group/14)</option>' +
                  '<option value="jwt" ' + (cs.standPreset === "jwt" ? "selected" : "") + '>F-02: Подделка JWT alg=none (POST /api/admin/users)</option>' +
                  '<option value="valid" ' + (cs.standPreset === "valid" ? "selected" : "") + '>Контроль: Свое расписание (GET /api/group/11)</option>' +
                '</select>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
                '<button type="button" class="btn-primary" data-csact="execute-stand-req" data-proj="' + esc(proj ? proj.id : "proj-portal") + '">Отправить запрос в стенд</button>' +
                '<button type="button" class="btn-ghost" data-csact="simulate-stand-err">Смоделировать сбой</button>' +
              '</div>' +
            '</div>' +
            '<div><div class="field-label">Ответ эмулятора: <strong>' + esc(previewResp.status_text) + '</strong></div><pre class="code-block-plain">' + esc(previewResp.body) + '</pre></div>' +
          '</div>' +
        '</section>'
      );
    }

    var projLogs = (proj && cs.logsByProject[proj.id]) ? cs.logsByProject[proj.id] : [];
    var filteredLogs = projLogs.filter(function (l) { return !chat.logsQuery || l.raw.toLowerCase().indexOf(chat.logsQuery.toLowerCase()) !== -1; });
    var blindLocked = chat.aiMode === "blind_no_ai";

    return (
      '<section class="' + panelCls + '"' + widthAttr + ' aria-label="Журнал событий">' +
        '<div class="tech-head"><div class="tech-title-wrap">' + IC.logs + '<h2 class="tech-title">Журнал событий · ' + esc(proj ? proj.title : chat.pinnedVersion) + '</h2></div>' + headControls + '</div>' +
        '<div class="tech-body">' +
          '<div class="logs-toolbar"><input type="text" class="field-input" style="flex:1;min-width:170px;" id="csLogSearch" placeholder="Поиск по событиям..." value="' + esc(chat.logsQuery) + '" /></div>' +
          (blindLocked ? '<div class="status-note"><strong>Режим без ИИ:</strong> выводы агента отключены, показаны только обезличенные события.</div>' : (
            '<div class="segmented-control" role="tablist" style="align-self:flex-start;">' +
              '<button type="button" class="seg-opt ' + (chat.logsTab === "raw" ? "active" : "") + '" data-csact="logs-tab" data-tab="raw">Исходные события</button>' +
              '<button type="button" class="seg-opt ' + (chat.logsTab === "agent" ? "active" : "") + '" data-csact="logs-tab" data-tab="agent">Выводы ассистента</button>' +
            '</div>'
          )) +
          '<table class="data-table"><thead><tr><th>Время</th><th>Узел</th><th>' + ((blindLocked || chat.logsTab === "raw") ? "Событие" : "Интерпретация") + '</th><th></th></tr></thead><tbody>' +
            filteredLogs.map(function (l) {
              var isExp = chat.expandedLogId === l.id;
              return '<tr><td><code>' + esc(l.time) + '</code></td><td><code>' + esc(l.source) + '</code></td><td><code>' + esc((blindLocked || chat.logsTab === "raw") ? l.raw : (l.agentNote || l.raw)) + '</code></td><td><button type="button" class="btn-link" data-csact="toggle-log-row" data-lid="' + l.id + '">' + (isExp ? "Свернуть" : "Раскрыть") + '</button></td></tr>' +
                (isExp ? '<tr class="log-expanded-row"><td colspan="4"><pre class="code-block-plain">' + esc(l.payload) + '</pre>' + (l.aiMissAnnotation && !blindLocked ? '<div class="log-ai-annotation">' + esc(l.aiMissAnnotation) + '</div>' : '') + '</td></tr>' : '');
            }).join("") +
          '</tbody></table>' +
        '</div>' +
      '</section>'
    );
  }

  function renderComposer(cs, chat, proj, esc) {
    var blindLocked = chat.aiMode === "blind_no_ai";
    var standBroken = cs.errorActive;
    var modeLabels = { fast: "Быстрый", deep: "Глубокий", stand: "Стенд" };

    var filesHtml = chat.attachments.length ? (
      '<div class="composer-files">' + chat.attachments.map(function (fObj, idx) {
        return '<div class="file-attachment-card">' + IC.code + '<div class="file-attachment-meta"><span class="file-attachment-name">' + esc(fObj.name) + '</span><span class="file-attachment-size">' + esc(fObj.meta) + '</span></div><button type="button" class="file-rm-btn" data-csact="rm-file" data-idx="' + idx + '">' + IC.close + '</button></div>';
      }).join("") + '</div>'
    ) : '';

    var rightCtrl = blindLocked
      ? '<button type="button" class="btn-primary" data-csact="send-msg">' + IC.send + '<span>Отправить в зачет</span></button>'
      : '<button type="button" class="btn-primary" data-csact="send-msg">' + IC.send + '<span class="lbl-full">Отправить</span><span class="lbl-short">Отпр.</span></button>';

    return (
      '<div class="composer-card">' +
        '<textarea class="composer-input" id="csPrompt" rows="2" placeholder="' + (blindLocked ? "Опишите вывод по сырым логам (ИИ отключен)" : "Задайте вопрос или добавьте заметку по разбору (локальный режим)") + '">' + esc(chat.draft) + '</textarea>' +
        filesHtml +
        '<div class="composer-footer">' +
          '<div class="composer-tools-left">' +
            '<button type="button" class="btn-ghost" data-csact="toggle-attach">' + IC.clip + '<span class="lbl-full">Материалы</span><span class="lbl-short">Файлы</span></button>' +
            (!blindLocked ? '<button type="button" class="btn-ghost" data-csact="toggle-mode-menu"><span>' + esc(modeLabels[chat.analysisMode] || "Глубокий") + '</span></button>' : '<span class="meta-text">blind_no_ai</span>') +
          '</div>' +
          '<div class="composer-tools-right">' + rightCtrl + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderW1(cs, role, esc) {
    var chat = cs.chats[cs.activeChatId] || Object.values(cs.chats)[0];
    var proj = chat.projectId ? cs.projects.find(function (p) { return p.id === chat.projectId; }) : null;
    var showTech = chat.techMode !== "collapsed";
    var hideChat = showTech && cs.techFullscreen;
    var isEmpty = chat.messages.length === 0;

    var nextHint = "";
    if (proj && proj.kind === "polygon") {
      nextHint = (proj.latestVersion !== chat.pinnedVersion)
        ? (' Доступна новая сборка ' + esc(proj.latestVersion) + ' (статус: ' + esc(proj.buildStatus) + ').')
        : ' Повторная проверка исправлений станет доступна после загрузки новой сборки.';
    }

    var chatHtml = "";
    if (!hideChat) {
      if (isEmpty) {
        chatHtml = '<section class="chat-stage"><div class="empty-stage"><div class="empty-inner"><div class="empty-headline"><h1>' + (proj ? "Что проверить в этой сборке?" : "Новая рабочая сессия") + '</h1><p>Добавьте заметку, изучите код или откройте журнал событий.</p></div>' + renderComposer(cs, chat, proj, esc) + '</div></div></section>';
      } else {
        var stream = chat.messages.map(function (m) {
          if (m.kind === "user") return '<div class="msg-user-wrap"><div class="msg-user-bubble"><div class="msg-meta-row"><span class="msg-author">Вы</span><span>' + esc(m.time) + '</span></div><div class="msg-prose">' + esc(m.text) + '</div></div></div>';
          if (m.kind === "verification_report") {
            return (
              '<div class="msg-agent-flow">' +
                '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span><span class="run-id">' + esc(m.runId) + '</span></div>' +
                '<div class="msg-prose">' + esc(m.summaryText) + '</div>' +
                '<div class="findings-list">' + m.findings.map(function (f) {
                  var sel = showTech && chat.techMode === "finding" && chat.selectedFindingId === f.id;
                  return '<div class="finding-row-item ' + (sel ? "selected" : "") + '"><div class="finding-main"><span class="sev-label ' + f.severityClass + '">' + IC.icon(f.severityClass === "crit" ? "err" : "warn", 16) + '<span>' + esc(f.severity) + '</span></span><div class="finding-title">' + esc(f.title) + '</div><div class="finding-desc">' + esc(f.summary) + '</div><div class="finding-meta-line"><span>Файл: <code>' + esc(f.location) + '</code></span><span style="color:var(--ok-ink);font-weight:500;">' + esc(f.status) + '</span></div></div><button type="button" class="btn-link" data-csact="open-finding" data-fid="' + f.id + '">Открыть находку</button></div>';
                }).join("") + '</div>' +
                '<div class="msg-prose" style="color:var(--ink-secondary);font-size:var(--text-ui);">Для обеих находок подготовлены патчи.' + nextHint + '</div>' +
              '</div>'
            );
          }
          if (m.kind === "soc_analysis") {
            return '<div class="msg-agent-flow"><div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span><span class="run-id">' + esc(m.runId) + '</span></div><div class="msg-prose">' + esc(m.summaryText) + '</div><div style="display:flex;gap:10px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-csact="toggle-logs">' + IC.logs + '<span>Журнал и маяк S40</span></button><button type="button" class="btn-primary" data-csact="open-soc-plan">' + IC.signal + '<span>Инструкция для ОУ-015</span></button></div></div>';
          }
          return '<div class="msg-agent-flow"><div class="msg-meta-row">' + IC.brand + '<span class="msg-author">' + esc(m.author) + '</span><span>' + esc(m.time) + '</span></div><div class="msg-prose ai-md">' + renderMarkdown(m.text, esc) + '</div></div>';
        }).join("");

        chatHtml = '<section class="chat-stage"><div class="dialog-scroll"><div class="dialog-column">' + stream + '</div></div><div class="composer-dock">' + renderComposer(cs, chat, proj, esc) + '</div></section>';
      }
    }

    var bar = (
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:8px 20px;background:var(--surface-topbar);border-bottom:1px solid var(--border-hairline);">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><strong>' + esc(proj ? proj.title : chat.title) + '</strong><span class="meta-sep">·</span><span class="meta-text">' + esc(chat.pinnedVersion) + '</span>' +
          (proj ? '<button type="button" class="btn-link" style="padding:2px 8px;" data-csact="open-project" data-proj="' + esc(proj.id) + '">Сборки проекта</button>' : '') +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
          (proj ? '<button type="button" class="btn-ghost ' + (chat.techMode === "logs" ? "active" : "") + '" data-csact="toggle-logs">' + IC.logs + '<span>Логи</span></button>' : '') +
          (proj && proj.kind === "polygon" && role !== "partner" ? '<button type="button" class="btn-ghost ' + (chat.techMode === "stand" ? "active" : "") + '" data-csact="toggle-stand">' + IC.stand + '<span>Стенд</span></button>' : '') +
          (chat.incidentId === "И-1042" ? '<button type="button" class="btn-ghost ' + (chat.techMode === "soc_plan" ? "active" : "") + '" data-csact="open-soc-plan">' + IC.signal + '<span>Инструкция ОУ</span></button>' : '') +
          (chat.hasReport && role !== "partner" ? '<button type="button" class="btn-ghost" data-csact="attach-report" data-rid="' + esc(chat.reportId) + '">' + IC.report + '<span>Отчет</span></button>' : '') +
        '</div>' +
      '</div>'
    );

    var handleHtml = (showTech && !cs.techFullscreen) ? '<div class="split-handle" id="csSplitHandle"></div>' : '';
    return bar + '<div class="w1-split">' + chatHtml + handleHtml + renderTechPanel(cs, chat, proj, role, esc) + '</div>';
  }

  function buildStatusLabel(st) {
    return {
      unverified: "Непроверенная сборка (требуется повторная проверка)",
      tested_with_defects: "Проверена: имеются открытые уязвимости",
      clean_retested: "Повторная проверка пройдена (0 крит. / 0 выс.)",
      passport_issued: "Киберпаспорт выдан"
    }[st] || st;
  }

  function renderProjectOverview(cs, role, esc) {
    var proj = cs.projects.find(function (p) { return p.id === cs.activeProjectId; }) || cs.projects[0];
    if (!proj) return '<div class="view-scroll"><div class="status-note">Доступных проектов нет.</div></div>';

    var elig = cs.getPassportEligibility(proj);
    var canUpload = role === "partner" || role === "moderator" || role === "admin";
    var canRetest = role === "intern" || role === "moderator" || role === "admin";

    var rows = (proj.builds || []).slice().reverse().map(function (b, idx) {
      var demoTxt = b.sha256_is_demo ? ' <span class="tag-inline demo">Демо-хеш</span>' : ' <span class="tag-inline ok">SHA-256 файла</span>';
      return (
        '<tr>' +
          '<td><strong>' + esc(b.version) + '</strong>' + (idx === 0 ? ' <span class="meta-text">(актуальная)</span>' : '') + '</td>' +
          '<td><code>' + esc(b.sha256) + '</code>' + demoTxt + '</td>' +
          '<td>' + esc(b.uploaded_at) + '</td>' +
          '<td>' + esc(buildStatusLabel(b.build_status)) + (b.run_id ? ' <span class="meta-text">(' + esc(b.run_id) + ')</span>' : '') + '</td>' +
        '</tr>'
      );
    }).join("");

    return (
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row">' +
          '<div><h1 class="view-h1">' + esc(proj.title) + '</h1><p class="view-lead">' + esc(proj.ownerOrg) + ' · Контур: ' + esc(proj.runtimeType) + ' (' + esc(proj.targetUrl) + ')' + (proj.isNda ? ' · NDA' : '') + '</p></div>' +
          '<div class="clean-row-actions">' +
            (canRetest && proj.kind === "polygon" && (proj.buildStatus === "unverified" || proj.buildStatus === "tested_with_defects")
              ? '<button type="button" class="btn-primary" data-csact="retest-project" data-proj="' + esc(proj.id) + '" data-ver="' + esc(proj.latestVersion) + '">Провести повторную проверку (' + esc(proj.latestVersion) + ')</button>' : '') +
            (canUpload && proj.kind === "polygon"
              ? '<button type="button" class="btn-secondary" data-csact="open-modal-build" data-proj="' + esc(proj.id) + '">' + IC.plus + '<span>Загрузить новую сборку</span></button>' : '') +
          '</div>' +
        '</div>' +
        (proj.kind === "polygon" ? (
          '<div class="status-note ' + (elig.allowed ? "ok" : "") + '"><strong>Киберпаспорт (' + esc(proj.latestVersion) + '):</strong> ' +
            (elig.allowed ? (elig.issued ? (elig.passportKind === "demo" ? 'Выдан демонстрационный паспорт (демо-хеш).' : 'Выдан и подтвержден.') : (elig.isDemo ? 'Повторная проверка пройдена, но SHA-256 демонстрационный (доступен только демо-паспорт).' : 'Повторная проверка пройдена чисто - можно выпустить Киберпаспорт в разделе Отчетов.')) : esc(elig.reason)) +
          '</div>'
        ) : '') +
        '<h2 class="section-heading">Неизменяемые версии и сборки (SQLite)</h2>' +
        '<table class="data-table"><thead><tr><th>Версия</th><th>Контрольная сумма SHA-256</th><th>Загружена</th><th>Статус проверки</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '</div></div>'
    );
  }

  function renderW2(cs, role, esc) {
    var isPartner = role === "partner";
    var isL2 = role === "moderator" || role === "admin";
    if (isPartner) cs.w2Tab = "partner_reqs";
    else if (cs.w2Tab === "partner_reqs") cs.w2Tab = "available";

    var tabs = isPartner
      ? '<div class="segmented-control"><button type="button" class="seg-opt active">Проекты и сборки на проверку</button></div>'
      : '<div class="segmented-control">' +
          '<button type="button" class="seg-opt ' + (cs.w2Tab === "available" ? "active" : "") + '" data-csact="w2-tab" data-tab="available">Доступные</button>' +
          '<button type="button" class="seg-opt ' + (cs.w2Tab === "mine" ? "active" : "") + '" data-csact="w2-tab" data-tab="mine">Мои задачи (бронь 24 ч)</button>' +
          '<button type="button" class="seg-opt ' + (cs.w2Tab === "review" ? "active" : "") + '" data-csact="w2-tab" data-tab="review">На проверке L2</button>' +
          (isL2 ? '<button type="button" class="seg-opt ' + (cs.w2Tab === "handover" ? "active" : "") + '" data-csact="w2-tab" data-tab="handover">Передача смены</button>' : '') +
        '</div>';

    var body = "";
    if (cs.w2Tab === "partner_reqs") {
      body = '<div class="clean-list">' + cs.projects.filter(function (p) { return p.kind === "polygon"; }).map(function (p) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(p.title) + (p.isNda ? ' · NDA' : '') + '</div><div class="clean-row-meta"><span>Сборка: ' + esc(p.latestVersion) + '</span><span>Статус: ' + esc(buildStatusLabel(p.buildStatus)) + '</span><span>SHA-256: <code>' + esc(p.latestSha256.slice(0, 18)) + '...</code>' + (p.sha256IsDemo ? ' (демо)' : '') + '</span></div></div><div class="clean-row-actions"><button type="button" class="btn-secondary" data-csact="open-modal-build" data-proj="' + p.id + '">+ Новая сборка</button><button type="button" class="btn-link" data-csact="open-project" data-proj="' + p.id + '">Открыть проект</button></div></div>';
      }).join("") + '</div>';
    } else if (cs.w2Tab === "available") {
      var avail = cs.tasks.filter(function (t) { return t.bucket === "available" && !t.blind_exam; });
      body = '<div class="clean-list">' + (avail.length ? avail.map(function (t) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(t.title) + '</div><div class="clean-row-meta"><span>' + esc(t.project_name) + '</span><span>' + esc(t.version) + '</span><span>' + esc(t.sla_note) + '</span></div></div>' + (role === "intern" ? '<button type="button" class="btn-primary" data-csact="claim-task" data-tid="' + t.id + '">Взять в работу (24 ч)</button>' : '') + '</div>';
      }).join("") : '<div class="status-note">Свободных задач нет.</div>') + '</div>';
    } else if (cs.w2Tab === "mine") {
      var mine = cs.tasks.filter(function (t) { return t.bucket === "mine"; });
      body = '<div class="clean-list">' + (mine.length ? mine.map(function (t) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(t.title) + (t.blind_exam ? ' · Контроль без ИИ' : '') + '</div><div class="clean-row-meta"><span>' + esc(t.project_name) + '</span><span>Бронь: ' + t.ttl_hours + ' ч</span>' + (t.assigned_name ? '<span>Исполнитель: ' + esc(t.assigned_name) + '</span>' : '') + '</div></div><div class="clean-row-actions">' + (t.chat_id ? '<button type="button" class="btn-primary" data-csact="open-chat" data-chat="' + t.chat_id + '">Открыть в среде</button>' : '') + (!t.blind_exam ? '<button type="button" class="btn-secondary" data-csact="release-task" data-tid="' + t.id + '">Освободить</button>' : '') + '</div></div>';
      }).join("") : '<div class="status-note">Назначенных задач нет.</div>') + '</div>';
    } else if (cs.w2Tab === "review") {
      var rev = cs.reports.filter(function (r) { return r.status === "submitted" || r.status === "returned"; });
      body = '<div class="clean-list">' + (rev.length ? rev.map(function (r) {
        return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(r.title) + '</div><div class="clean-row-meta"><span>' + esc(r.author) + '</span><span>' + esc(r.buildVersion) + '</span></div></div><button type="button" class="btn-primary" data-csact="attach-report" data-rid="' + r.id + '">Проверить отчет</button></div>';
      }).join("") : '<div class="status-note">Отчетов на проверке нет.</div>') + '</div>';
    } else if (cs.w2Tab === "handover") {
      var sh = cs.shiftHandover;
      body = (
        '<div class="status-note ' + (sh.receipt_id ? "ok" : "warn") + '">' +
          '<strong>' + esc(sh.shift_name || "Смена N1 -> Смена N2") + '</strong><div style="margin-top:6px;">' + esc(sh.notes) + '</div>' +
          (sh.receipt_id ? '<div style="margin-top:8px;"><strong>Квитанция (сохранена в БД):</strong> <code>' + esc(sh.receipt_id) + '</code> (' + esc(sh.accepted_at) + ')</div>' : '<div style="margin-top:10px;display:flex;gap:8px;"><button type="button" class="btn-primary" data-csact="confirm-handover">Принять смену и зафиксировать квитанцию</button></div>') +
        '</div>'
      );
    }

    return (
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row"><div><h1 class="view-h1">' + (isPartner ? "Запросы на аудит ПО" : "Очередь задач и смен") + '</h1><p class="view-lead">' + (isPartner ? "Регистрируйте проекты и сборки ПО (каждая новая сборка проходит обязательную проверку)." : "Бронирование задач (SQLite), зачеты без ИИ и передача смены.") + '</p></div>' +
        ((isPartner || isL2) ? '<button type="button" class="btn-primary" data-csact="open-modal-project">' + IC.plus + '<span>Создать проект</span></button>' : '') +
        '</div>' + tabs + body +
      '</div></div>'
    );
  }

  function renderW3(cs, role, esc) {
    var visible = role === "partner" ? cs.reports.filter(function (r) { return r.kind === "polygon"; }) : cs.reports;
    var rep = visible.find(function (r) { return r.id === cs.activeReportId; }) || visible[0];
    if (rep) cs.activeReportId = rep.id;
    var isL2 = role === "moderator" || role === "admin";

    var left = visible.map(function (r) {
      return '<button type="button" class="w3-doc-item ' + (rep && rep.id === r.id && cs.w3Section === "doc" ? "active" : "") + '" data-csact="sel-rep" data-rid="' + r.id + '"><strong style="font-size:var(--text-ui);">' + esc(r.title) + '</strong><span class="meta-text">' + esc(r.buildVersion) + ' · ' + esc(r.status) + '</span></button>';
    }).join("");

    var right = "";
    if (cs.w3Section === "passport") {
      var poly = cs.projects.filter(function (p) { return p.kind === "polygon"; });
      var ppProj = poly.find(function (p) { return p.id === cs.activeProjectId; }) || poly[0];
      if (!ppProj) {
        right = '<div class="status-note">Проектов сборок ПО нет.</div>';
      } else {
        var elig = cs.getPassportEligibility(ppProj);
        right = (
          '<div class="doc-sheet">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<div><h2 style="margin:0;font-size:20px;">Киберпаспорт · ' + esc(ppProj.title) + '</h2><div class="meta-text">Актуальная сборка: <strong>' + esc(ppProj.latestVersion) + '</strong> · ' + esc(buildStatusLabel(ppProj.buildStatus)) + '</div></div>' +
              '<select id="csPassportProj" class="field-select">' + poly.map(function (p) { return '<option value="' + p.id + '" ' + (p.id === ppProj.id ? "selected" : "") + '>' + esc(p.title) + '</option>'; }).join("") + '</select>' +
            '</div>' +
            (elig.allowed
              ? '<div class="status-note ok"><strong>Повторная проверка пройдена (0 крит. / 0 выс.).</strong><div class="meta-text" style="margin-top:4px;">SHA-256: <code>' + esc(ppProj.latestSha256) + '</code>' + (ppProj.sha256IsDemo ? ' (Демо-хеш: достоверный паспорт недоступен без бинарного артефакта)' : ' (SHA-256 бинарного артефакта)') + '</div>' + (isL2 && !elig.issued ? '<div style="margin-top:10px;"><button type="button" class="btn-primary" data-csact="issue-passport" data-pid="' + ppProj.id + '" data-kind="' + (ppProj.sha256IsDemo ? 'demo' : 'verified') + '">' + (ppProj.sha256IsDemo ? 'Выпустить демо-паспорт' : 'Выпустить Киберпаспорт') + '</button></div>' : '') + (elig.issued ? '<div style="margin-top:8px;"><strong>Статус: ' + (ppProj.passportKind === 'demo' || ppProj.sha256IsDemo ? 'Демонстрационный Киберпаспорт выдан (не для промышленного допуска).' : 'Киберпаспорт выдан.') + '</strong></div>' : '') + '</div>'
              : '<div class="status-note crit"><strong>Выпуск заблокирован:</strong> ' + esc(elig.reason) + '<div style="margin-top:10px;"><button type="button" class="btn-secondary" data-csact="open-project" data-proj="' + ppProj.id + '">К сборкам проекта</button></div></div>') +
          '</div>'
        );
      }
    } else if (cs.w3Section === "nckci") {
      right = '<div class="doc-sheet"><h2 style="margin:0;font-size:20px;">Формирование пакета НКЦКИ (шаблон 187-ФЗ)</h2><pre class="code-block-plain">' + esc(JSON.stringify({ schema: "nckci-187fz-v1", incident_id: "И-1042", organization: "ОУ-015 · Школа N15", vector: "TLS_CERT_EXPIRED_PROXY_502", pii: "masked_at_sensor", status: "localized_verified" }, null, 2)) + '</pre></div>';
    } else if (rep) {
      var examHtml = "";
      if (rep.kind === "exam" && rep.examRubric && rep.examRubric.length) {
        var score = rep.examRubric.filter(function (x) { return x.checked; }).length;
        examHtml = (
          '<div class="doc-section"><strong>Рубрика зачетной работы без ИИ (' + score + ' / 6)</strong>' +
            rep.examRubric.map(function (c, i) {
              return '<label class="consent-toggle" style="padding:6px 0;"><input type="checkbox" data-csact="toggle-rubric" data-rid="' + rep.id + '" data-idx="' + i + '" ' + (c.checked ? "checked" : "") + ' ' + (!isL2 ? "disabled" : "") + ' /><span>' + esc(c.label) + '</span></label>';
            }).join("") +
            '<div class="status-note ' + (score >= 5 ? "ok" : "warn") + '">Оценка: ' + score + '/6 · Порог: 5/6' + (rep.l2_2Verified ? " · Независимая проверка L2-2 подтверждена вторым экспертом" : " · Требуется независимая проверка L2-2 от второго эксперта") + (rep.scosExported ? " · Выгружено (эмулятор СЦОС)" : "") + '</div>' +
            (isL2 ? '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-csact="verify-l2-2" data-rid="' + rep.id + '">Подтвердить проверку L2-2</button><button type="button" class="btn-primary" data-csact="export-scos" data-rid="' + rep.id + '" ' + (score >= 5 && rep.l2_2Verified ? "" : "disabled") + '>Экспорт в СЦОС (имитация)</button></div>' : '') +
          '</div>'
        );
      }
      right = (
        '<div class="doc-sheet">' +
          '<div><h2 style="margin:0;font-size:20px;">' + esc(rep.title) + '</h2><div class="meta-text">' + esc(rep.author) + ' · ' + esc(rep.buildVersion) + ' · Статус в БД: <strong>' + esc(rep.status) + '</strong></div></div>' +
          (rep.mentorComment ? '<div class="status-note warn"><strong>Замечание L2:</strong> ' + esc(rep.mentorComment) + '</div>' : '') +
          '<div class="doc-section"><label class="field-label" for="csRepSum">Резюме и доказанные факты</label><textarea id="csRepSum" class="doc-textarea" ' + (role === "partner" ? "readonly" : "") + '>' + esc(rep.summary) + '</textarea></div>' +
          '<div class="doc-section"><strong>Доказательства</strong>' + rep.proofs.map(function (pf, pi) {
            return '<div class="clean-row" style="padding:6px 0;"><span>' + (pf.included ? "" : "(исключено) ") + esc(pf.label) + '</span>' + (role !== "partner" ? '<button type="button" class="btn-link" data-csact="toggle-proof" data-rid="' + rep.id + '" data-pidx="' + pi + '">' + (pf.included ? "Исключить" : "Вернуть") + '</button>' : '') + '</div>';
          }).join("") + '</div>' +
          examHtml +
          (role !== "partner" ? '<div class="doc-section" style="flex-direction:row;gap:8px;flex-wrap:wrap;">' +
            (role === "intern" && (rep.status === "draft" || rep.status === "returned") ? '<button type="button" class="btn-primary" data-csact="submit-rep" data-rid="' + rep.id + '">Отправить на проверку L2</button>' : '') +
            (isL2 && rep.status !== "approved" ? '<button type="button" class="btn-primary" data-csact="approve-rep" data-rid="' + rep.id + '">Утвердить отчет</button><button type="button" class="btn-secondary" data-csact="return-rep" data-rid="' + rep.id + '">Вернуть на доработку</button>' : '') +
          '</div>' : '') +
        '</div>'
      );
    } else {
      right = '<div class="status-note">Для вашей роли нет доступных отчетов.</div>';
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
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row"><div><h1 class="view-h1">' + esc(prof.internName) + '</h1><p class="view-lead">' + esc(prof.university) + ' · Допуск к дежурству без ИИ: ' + prof.readinessValidDays + ' дн.</p></div></div>' +
        '<h2 class="section-heading">Подтвержденная практика (утвержденные экспертом работы)</h2>' +
        '<div class="clean-list">' + prof.verifiedCases.map(function (c) {
          return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(c.title) + '</div><div class="clean-row-meta"><span>' + esc(c.project) + '</span><span>Подтвердил: ' + esc(c.mentor) + '</span><span>' + esc(c.verifiedAt) + '</span></div></div><span class="sev-label ok">' + IC.ok + '<span>Подтверждено L2</span></span></div>';
        }).join("") + '</div>' +
        '<h2 class="section-heading">Гранулярные согласия 152-ФЗ (SQLite)</h2>' +
        '<div class="clean-list">' + (prof.consents.length ? prof.consents.map(function (cn) {
          return '<div class="clean-row"><div class="clean-row-main"><div class="clean-row-title">' + esc(cn.employer_code) + ' · ' + esc(cn.employer_name) + '</div><div class="clean-row-meta"><span>' + esc(cn.scope) + '</span><span>Обновлено: ' + esc(cn.updated_at) + '</span></div></div><label class="consent-toggle"><input type="checkbox" data-csact="toggle-consent" data-cid="' + esc(cn.id) + '" ' + (cn.granted ? "checked" : "") + ' /><span>' + (cn.granted ? "Активно" : "Отозвано") + '</span></label></div>';
        }).join("") : '<div class="status-note">Персональных согласий для текущей роли не задано.</div>') + '</div>' +
      '</div></div>'
    );
  }

  function renderW5(cs, role, esc) {
    var cab = cs.ouCabinet;
    var isOrgAdmin = role === "org_admin";
    return (
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row">' +
          '<div><h1 class="view-h1">' + esc(cab.orgName) + '</h1><p class="view-lead">Пошаговые действия по устранению инцидентов и настройке защиты школы.</p></div>' +
          '<button type="button" class="btn-secondary" data-csact="toggle-ou-offline">' + (cab.sensorOffline ? "Восстановить коллектор" : "Смоделировать сбой коллектора") + '</button>' +
        '</div>' +
        '<div class="status-note ' + (cab.sensorOffline ? "warn" : "ok") + '"><strong>' + (cab.sensorOffline ? "Канал мониторинга недоступен" : "Мониторинг работает в штатном режиме") + '</strong><div style="margin-top:4px;">' + (cab.sensorOffline ? "События буферизуются локально." : ("Последний обмен со шлюзом: " + esc(cab.lastCollectorSync))) + '</div></div>' +
        '<h2 class="section-heading">Обращения к администратору организации</h2>' +
        (cab.appeals.length ? cab.appeals.map(function (ap) {
          var done = ap.status === "confirmed";
          return (
            '<div class="doc-sheet" style="max-width:none;padding:18px 22px;gap:10px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;"><strong>' + esc(ap.id) + ' · ' + esc(ap.title) + '</strong><span class="sev-label ' + (done ? "ok" : "high") + '">' + (done ? IC.ok : IC.warn) + '<span>' + (done ? "Подтверждено (" + esc(ap.confirm_msg_id) + ")" : esc(ap.severity)) + '</span></span></div>' +
              '<ol style="margin:0;padding-left:20px;color:var(--ink-secondary);font-size:var(--text-ui);">' + (ap.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>' +
              (done ? '<div class="meta-text">Подтверждено администратором ОУ (' + esc(ap.confirmed_at) + ').</div>' : (isOrgAdmin ? '<div><button type="button" class="btn-primary" data-csact="confirm-ou" data-aid="' + esc(ap.id) + '">Подтвердить выполнение</button></div>' : '<div class="meta-text">Подтверждение доступно только администратору организации.</div>')) +
            '</div>'
          );
        }).join("") : '<div class="status-note">Активных обращений для вашей организации нет.</div>') +
      '</div></div>'
    );
  }

  function renderCyberModals(cs, esc) {
    if (!cs.modal) return "";
    if (cs.modal === "new_project") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet">' +
          '<div class="modal-head"><h2 class="modal-title">Создать проект</h2><button type="button" class="file-rm-btn" data-csact="close-modal">' + IC.close + '</button></div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="csProjTitle">Название системы</label><input id="csProjTitle" class="field-input" style="width:100%;" placeholder="Личный кабинет студента" /></div>' +
            '<div class="form-row-2"><div><label class="field-label" for="csProjVer">Первая сборка</label><input id="csProjVer" class="field-input" style="width:100%;" value="v1.0" /></div><div><label class="field-label" for="csProjRt">Контур</label><select id="csProjRt" class="field-select" style="width:100%;"><option>URL + Docker</option><option>Docker-контейнер</option></select></div></div>' +
            '<div><label class="field-label" for="csProjUrl">URL или образ Docker</label><input id="csProjUrl" class="field-input" style="width:100%;" value="https://sandbox.omsk.local" /></div>' +
            '<div><label class="field-label" for="csProjArtifact">Файл сборки для вычисления реального SHA-256 (опционально)</label><input id="csProjArtifact" type="file" class="field-input" style="width:100%;padding-top:6px;" /></div>' +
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
          '<div class="modal-head"><h2 class="modal-title">Новая сборка · ' + esc(proj ? proj.title : "") + '</h2><button type="button" class="file-rm-btn" data-csact="close-modal">' + IC.close + '</button></div>' +
          '<div class="status-note">Новая сборка регистрируется со статусом <strong>«Непроверенная»</strong> и требует повторного тестирования перед выпуском Киберпаспорта.</div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="csBuildVer">Номер сборки</label><input id="csBuildVer" class="field-input" style="width:100%;" value="' + esc(sug) + '" /></div>' +
            '<div><label class="field-label" for="csBuildArtifact">Файл/исходник сборки для SHA-256 (без файла хеш помечается как демо)</label><input id="csBuildArtifact" type="file" class="field-input" style="width:100%;padding-top:6px;" /></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-csact="close-modal">Отмена</button><button type="button" class="btn-primary" data-csact="submit-new-build" data-proj="' + esc(proj ? proj.id : "") + '">Загрузить сборку</button></div>' +
        '</div></div>'
      );
    }
    return "";
  }

  function formatInlineMd(text, esc) {
    var codes = [];
    var s = String(text || "").replace(/`([^`]+)`/g, function (_, c) {
      codes.push('<code class="ai-md-code">' + esc(c) + '</code>');
      return "\x00C" + (codes.length - 1) + "\x00";
    });
    s = esc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>");
    s = s.replace(/\x00C(\d+)\x00/g, function (_, idx) {
      return codes[Number(idx)] || "";
    });
    return s;
  }

  function renderMarkdown(raw, esc) {
    var src = String(raw || "").replace(/\r\n/g, "\n");
    var blocks = src.split(/```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g);
    var html = [];
    for (var b = 0; b < blocks.length; b++) {
      if (b % 2 === 1) {
        html.push('<pre class="ai-md-pre"><code>' + esc(blocks[b].replace(/\n$/, "")) + '</code></pre>');
        continue;
      }
      var lines = blocks[b].split("\n");
      var listType = null;
      var para = [];
      function flushPara() {
        if (para.length) {
          html.push("<p>" + para.join("<br>") + "</p>");
          para = [];
        }
      }
      function closeList() {
        if (listType) {
          html.push("</" + listType + ">");
          listType = null;
        }
      }
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i].trim();
        if (!ln) {
          flushPara();
          continue;
        }
        var hm = /^(#{1,3})\s+(.+)$/.exec(ln);
        if (hm) {
          flushPara();
          closeList();
          var tag = hm[1].length <= 2 ? "h3" : "h4";
          html.push("<" + tag + ' class="ai-md-h">' + formatInlineMd(hm[2], esc) + "</" + tag + ">");
          continue;
        }
        var om = /^(\d+)\.\s+(.+)$/.exec(ln);
        if (om) {
          flushPara();
          if (listType !== "ol") {
            closeList();
            listType = "ol";
            html.push('<ol class="ai-md-list" start="' + Number(om[1]) + '">');
          }
          html.push("<li>" + formatInlineMd(om[2], esc) + "</li>");
          continue;
        }
        var um = /^[-*]\s+(.+)$/.exec(ln);
        if (um) {
          flushPara();
          if (listType !== "ul") {
            closeList();
            listType = "ul";
            html.push('<ul class="ai-md-list">');
          }
          html.push("<li>" + formatInlineMd(um[1], esc) + "</li>");
          continue;
        }
        closeList();
        para.push(formatInlineMd(ln, esc));
      }
      flushPara();
      closeList();
    }
    return html.join("");
  }

  window.CS_RENDER_MD = renderMarkdown;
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
