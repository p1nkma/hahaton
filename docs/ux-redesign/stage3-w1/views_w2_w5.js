/* Модульные представления Этапа III: Представление проекта (W1), Задачи (W2), Отчеты/Паспорта/Зачет (W3),
   Профиль и 152-ФЗ (W4), Кабинет ОУ (W5) и диалоги создания проекта / сборки. */
(function () {
  var IC = window.CS_ICONS;

  function renderProjectOverview(store, esc) {
    var proj = store.projects.find(function (p) { return p.id === store.activeProjectId; }) || store.projects[0];
    var chats = Object.keys(store.chats).map(function (k) { return store.chats[k]; }).filter(function (c) {
      return c.projectId === proj.id;
    });
    var latest = store.getLatestBuild(proj);
    var eligibility = store.getPassportEligibility(proj);
    var canUpload = store.role === "partner" || store.role === "l2";

    var buildsRows = proj.builds.slice().reverse().map(function (b, idx) {
      var isLatest = idx === 0;
      var statusText = b.status === "clean_retested"
        ? "Повторная проверка чиста (0 крит. / 0 выс.)"
        : b.status === "passport_issued"
          ? "Подтвержден Киберпаспортом"
          : b.status === "soc_active"
            ? "Активный узел мониторинга"
            : b.openCrit || b.openHigh
              ? "Открыты уязвимости: крит. " + b.openCrit + ", выс. " + b.openHigh
              : "Допущена, ожидает проверки";

      var actionHtml = "";
      if (b.status === "tested_idle" && store.role !== "partner") {
        actionHtml = '<button type="button" class="btn-secondary" data-act="run-retest-build" data-proj="' + proj.id + '" data-ver="' + esc(b.version) + '">Запустить повторную проверку</button>';
      } else if (isLatest && proj.kind === "polygon") {
        actionHtml = '<button type="button" class="btn-link" data-act="open-proj-new-chat" data-proj="' + proj.id + '" data-ver="' + esc(b.version) + '">Открыть проверку в W1</button>';
      }

      return (
        '<tr>' +
          '<td><strong>' + esc(b.version) + '</strong>' + (isLatest ? ' <span class="meta-text">(актуальная)</span>' : '') + '</td>' +
          '<td><code>' + esc(b.sha256) + '</code></td>' +
          '<td>' + esc(b.uploadedAt) + '</td>' +
          '<td>' + esc(statusText) + '</td>' +
          '<td>' + actionHtml + '</td>' +
        '</tr>'
      );
    }).join("");

    var chatsHtml = chats.length ? chats.map(function (c) {
      return (
        '<div class="clean-row">' +
          '<div class="clean-row-main">' +
            '<div class="clean-row-title">' + esc(c.title) + '</div>' +
            '<div class="clean-row-meta"><span>Сборка: ' + esc(c.pinnedVersion) + '</span><span>Сообщений: ' + c.messages.length + '</span></div>' +
          '</div>' +
          '<div class="clean-row-actions">' +
            '<button type="button" class="btn-secondary" data-act="open-chat" data-chat="' + c.id + '">Открыть диалог</button>' +
          '</div>' +
        '</div>'
      );
    }).join("") : '<div class="meta-text">Связанных диалогов пока нет.</div>';

    var passportNote = "";
    if (proj.kind === "polygon") {
      if (eligibility.allowed) {
        passportNote = (
          '<div class="status-note ok">' +
            '<strong>Киберпаспорт ' + (eligibility.issued ? "выдан" : "доступен к выпуску") + ' для сборки ' + esc(latest.version) + '</strong>' +
            '<div class="meta-text" style="margin-top:4px;">SHA-256: <code>' + esc(latest.sha256) + '</code> · Прогон: ' + esc(latest.runId) + '</div>' +
            '<div style="margin-top:8px;"><button type="button" class="btn-primary" data-act="goto-passport" data-proj="' + proj.id + '">Перейти к Киберпаспорту (W3)</button></div>' +
          '</div>'
        );
      } else {
        passportNote = (
          '<div class="status-note">' +
            '<strong>Состояние Киберпаспорта:</strong> ' + esc(eligibility.reason) +
          '</div>'
        );
      }
    }

    return (
      '<div class="view-scroll">' +
        '<div class="view-container">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">' + esc(proj.title) + '</h1>' +
              '<p class="view-lead">' + esc(proj.ownerOrg) + ' · Контур: ' + esc(proj.runtimeType) + ' (' + esc(proj.targetUrl) + ')' + (proj.isNda ? ' · NDA (результаты закрыты для публичного портфолио)' : '') + '</p>' +
            '</div>' +
            '<div class="clean-row-actions">' +
              (canUpload ? '<button type="button" class="btn-primary" data-act="open-modal-build" data-proj="' + proj.id + '">' + IC.plus + '<span>Загрузить новую сборку</span></button>' : '') +
              '<button type="button" class="btn-secondary" data-act="open-proj-new-chat" data-proj="' + proj.id + '" data-ver="' + esc(latest ? latest.version : "v1.0") + '">' + IC.newChat + '<span>Новый разбор</span></button>' +
            '</div>' +
          '</div>' +
          passportNote +
          '<section class="section-block">' +
            '<h2 class="section-heading">Неизменяемые версии и сборки</h2>' +
            '<table class="data-table">' +
              '<thead><tr><th>Версия</th><th>Контрольная сумма SHA-256</th><th>Загружена</th><th>Результат проверки</th><th>Действие</th></tr></thead>' +
              '<tbody>' + buildsRows + '</tbody>' +
            '</table>' +
          '</section>' +
          '<section class="section-block">' +
            '<h2 class="section-heading">Сессии разбора в этом проекте</h2>' +
            '<div class="clean-list">' + chatsHtml + '</div>' +
          '</section>' +
        '</div>' +
      '</div>'
    );
  }

  function renderW2(store, esc) {
    var role = store.role;
    if (role === "partner" && store.w2Tab !== "partner_reqs") {
      store.w2Tab = "partner_reqs";
    } else if (role !== "partner" && store.w2Tab === "partner_reqs") {
      store.w2Tab = "available";
    }

    var tabsHtml = role === "partner" ? (
      '<div class="segmented-control" role="tablist">' +
        '<button type="button" class="seg-opt active" data-act="set-w2-tab" data-tab="partner_reqs">Мои проекты и запросы на аудит</button>' +
      '</div>'
    ) : (
      '<div class="segmented-control" role="tablist">' +
        '<button type="button" class="seg-opt ' + (store.w2Tab === "available" ? "active" : "") + '" data-act="set-w2-tab" data-tab="available">Доступные</button>' +
        '<button type="button" class="seg-opt ' + (store.w2Tab === "mine" ? "active" : "") + '" data-act="set-w2-tab" data-tab="mine">Мои задачи (бронь 24 ч)</button>' +
        '<button type="button" class="seg-opt ' + (store.w2Tab === "review" ? "active" : "") + '" data-act="set-w2-tab" data-tab="review">На проверке L2</button>' +
        (role === "l2"
          ? '<button type="button" class="seg-opt ' + (store.w2Tab === "handover" ? "active" : "") + '" data-act="set-w2-tab" data-tab="handover">Передача смены (N1 -&gt; N2)</button>'
          : '') +
      '</div>'
    );

    var bodyHtml = "";

    if (store.w2Tab === "partner_reqs") {
      var projList = store.projects.filter(function (p) { return p.kind === "polygon"; });
      bodyHtml = (
        '<div class="clean-list">' +
          projList.map(function (p) {
            var latest = store.getLatestBuild(p);
            return (
              '<div class="clean-row">' +
                '<div class="clean-row-main">' +
                  '<div class="clean-row-title">' + esc(p.title) + (p.isNda ? ' · NDA' : '') + '</div>' +
                  '<div class="clean-row-meta"><span>Актуальная сборка: ' + esc(latest.version) + '</span><span>SHA-256: <code>' + esc(latest.sha256) + '</code></span><span>Контур: ' + esc(p.runtimeType) + '</span></div>' +
                '</div>' +
                '<div class="clean-row-actions">' +
                  '<button type="button" class="btn-secondary" data-act="open-modal-build" data-proj="' + p.id + '">+ Новая сборка</button>' +
                  '<button type="button" class="btn-link" data-act="open-project" data-proj="' + p.id + '">Открыть проект</button>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      );
    } else if (store.w2Tab === "available") {
      // Строго без утечки контрольной задачи blind_no_ai в публичный каталог (T05)!
      var avail = store.tasks.filter(function (t) { return t.bucket === "available" && !t.blindExam; });
      bodyHtml = (
        '<div class="clean-list">' +
          (avail.length ? avail.map(function (t) {
            return (
              '<div class="clean-row">' +
                '<div class="clean-row-main">' +
                  '<div class="clean-row-title">' + esc(t.title) + '</div>' +
                  '<div class="clean-row-meta"><span>' + esc(t.projectName) + '</span><span>Сборка: ' + esc(t.version) + '</span><span>' + esc(t.slaNote) + '</span></div>' +
                '</div>' +
                '<div class="clean-row-actions">' +
                  '<button type="button" class="btn-primary" data-act="claim-task" data-tid="' + t.id + '">Взять в работу (24 ч)</button>' +
                '</div>' +
              '</div>'
            );
          }).join("") : '<div class="status-note">Свободных задач сейчас нет.</div>') +
        '</div>'
      );
    } else if (store.w2Tab === "mine") {
      var mine = store.tasks.filter(function (t) { return t.bucket === "mine"; });
      bodyHtml = (
        '<div class="clean-list">' +
          mine.map(function (t) {
            return (
              '<div class="clean-row">' +
                '<div class="clean-row-main">' +
                  '<div class="clean-row-title">' + esc(t.title) + (t.blindExam ? ' · Режим контроля без ИИ (blind_no_ai)' : '') + '</div>' +
                  '<div class="clean-row-meta"><span>' + esc(t.projectName) + '</span><span>Осталось брони: ' + t.ttlHours + ' ч</span>' + (t.assignedIntern ? '<span>Назначено: ' + esc(t.assignedIntern) + '</span>' : '') + '</div>' +
                '</div>' +
                '<div class="clean-row-actions">' +
                  (t.chatId ? '<button type="button" class="btn-primary" data-act="open-chat" data-chat="' + t.chatId + '">Открыть в W1</button>' : '') +
                  (!t.blindExam ? '<button type="button" class="btn-secondary" data-act="release-task" data-tid="' + t.id + '">Освободить бронь</button>' : '') +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      );
    } else if (store.w2Tab === "review") {
      var inReview = store.reports.filter(function (r) { return r.status === "submitted" || r.status === "returned"; });
      bodyHtml = (
        '<div class="clean-list">' +
          inReview.map(function (r) {
            return (
              '<div class="clean-row">' +
                '<div class="clean-row-main">' +
                  '<div class="clean-row-title">' + esc(r.title) + '</div>' +
                  '<div class="clean-row-meta"><span>Автор: ' + esc(r.author) + '</span><span>Версия: ' + esc(r.buildVersion) + '</span><span>Статус: ' + (r.status === "submitted" ? "Ожидает решения L2" : "Возвращен на доработку") + '</span></div>' +
                '</div>' +
                '<div class="clean-row-actions">' +
                  '<button type="button" class="btn-primary" data-act="open-report" data-rid="' + r.id + '">Проверить в W3</button>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      );
    } else if (store.w2Tab === "handover") {
      var sh = store.shiftHandover;
      bodyHtml = (
        '<div class="section-block">' +
          '<div class="status-note ' + (sh.receiptId ? "ok" : "warn") + '">' +
            '<strong>' + esc(sh.shiftName) + '</strong>' +
            '<div style="margin-top:6px;">' + esc(sh.notes) + '</div>' +
            (sh.receiptId
              ? '<div style="margin-top:8px;"><strong>Квитанция передачи:</strong> <code>' + esc(sh.receiptId) + '</code> (смена принята)</div>'
              : '<div style="margin-top:10px; display:flex; gap:10px; flex-wrap:wrap;">' +
                  '<button type="button" class="btn-primary" data-act="confirm-handover">Принять смену и зафиксировать квитанцию</button>' +
                  '<button type="button" class="btn-secondary" data-act="open-chat" data-chat="chat-soc-1042">Открыть пропуск S40 в W1</button>' +
                '</div>') +
          '</div>' +
          '<div class="section-block" style="margin-top:10px;">' +
            '<h2 class="section-heading">Выдача зачетных задач (blind_no_ai)</h2>' +
            '<div class="clean-row">' +
              '<div class="clean-row-main">' +
                '<div class="clean-row-title">И-1049 · Контрольный разбор SSH (У-004)</div>' +
                '<div class="clean-row-meta"><span>Назначено индивидуально: Антон Петров (L1)</span><span>Скрыто из публичного каталога</span></div>' +
              '</div>' +
              '<div class="clean-row-actions">' +
                '<button type="button" class="btn-secondary" data-act="assign-blind-exam">Назначить новую зачетную задачу</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="view-scroll">' +
        '<div class="view-container">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">' + (role === "partner" ? "Запросы на аудит и проекты" : "Очередь задач и смен") + '</h1>' +
              '<p class="view-lead">' + (role === "partner" ? "Создавайте проекты, загружайте новые сборки для динамической перепроверки и отслеживайте выпуск Киберпаспортов." : "Берите свободные задания на бронь 24 часа, открывайте персональные зачеты без ИИ и принимайте смену.") + '</p>' +
            '</div>' +
            (role === "partner" || role === "l2"
              ? '<button type="button" class="btn-primary" data-act="open-modal-project">' + IC.plus + '<span>Создать проект</span></button>'
              : '') +
          '</div>' +
          tabsHtml +
          bodyHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderW3(store, esc) {
    var visibleReports = store.role === "partner"
      ? store.reports.filter(function (r) { return r.kind === "polygon"; })
      : store.reports;

    var curRep = visibleReports.find(function (r) { return r.id === store.activeReportId; }) || visibleReports[0];
    if (curRep) store.activeReportId = curRep.id;
    var proj = curRep ? store.projects.find(function (p) { return p.id === curRep.projectId; }) : null;
    var eligibility = proj ? store.getPassportEligibility(proj) : { allowed: false, reason: "Выберите проект Полигона." };

    var listHtml = visibleReports.map(function (r) {
      var stMap = {
        draft: "Черновик",
        submitted: "На проверке L2",
        returned: "На доработке",
        approved: "Подтвержден L2"
      };
      return (
        '<button type="button" class="w3-doc-item ' + (curRep && curRep.id === r.id && store.w3Section === "doc" ? "active" : "") + '" data-act="select-report" data-rid="' + r.id + '">' +
          '<strong style="font-size:var(--text-ui);">' + esc(r.title) + '</strong>' +
          '<span class="meta-text">' + esc(r.buildVersion) + ' · ' + esc(stMap[r.status] || r.status) + '</span>' +
        '</button>'
      );
    }).join("");

    var rightHtml = "";
    if (store.w3Section === "passport") {
      var polyProjects = store.projects.filter(function (p) { return p.kind === "polygon"; });
      var ppProj = polyProjects.find(function (p) { return p.id === store.activeProjectId; }) || polyProjects[0];
      var ppElig = store.getPassportEligibility(ppProj);
      var ppLatest = store.getLatestBuild(ppProj);

      rightHtml = (
        '<div class="doc-sheet">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
            '<div>' +
              '<h2 style="margin:0;font-size:20px;">Киберпаспорт · ' + esc(ppProj.title) + '</h2>' +
              '<div class="meta-text">Проверяется актуальная допущенная сборка: <strong>' + esc(ppLatest ? ppLatest.version : "-") + '</strong></div>' +
            '</div>' +
            '<select class="field-select" id="s3PassportProj">' +
              polyProjects.map(function (p) {
                return '<option value="' + p.id + '" ' + (p.id === ppProj.id ? "selected" : "") + '>' + esc(p.title) + '</option>';
              }).join("") +
            '</select>' +
          '</div>' +
          (ppElig.allowed ? (
            '<div class="status-note ok">' +
              '<strong>Все проверки на актуальной сборке ' + esc(ppLatest.version) + ' пройдены чисто.</strong>' +
              '<div class="meta-text" style="margin-top:6px;">Контрольная сумма: <code>' + esc(ppLatest.sha256) + '</code> · Прогон: ' + esc(ppLatest.runId) + ' · Критических и высоких дефектов: 0</div>' +
              '<div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;">' +
                (ppElig.issued
                  ? '<button type="button" class="btn-secondary" data-act="download-passport" data-proj="' + ppProj.id + '">' + IC.download + '<span>Скачать Киберпаспорт (' + esc(ppLatest.version) + ')</span></button>'
                  : '<button type="button" class="btn-primary" data-act="issue-passport" data-proj="' + ppProj.id + '">Выпустить Киберпаспорт для ' + esc(ppLatest.version) + '</button>') +
              '</div>' +
            '</div>'
          ) : (
            '<div class="status-note crit">' +
              '<strong>Выпуск Киберпаспорта заблокирован</strong>' +
              '<div style="margin-top:6px;">' + esc(ppElig.reason) + '</div>' +
              '<div style="margin-top:10px;"><button type="button" class="btn-secondary" data-act="open-project" data-proj="' + ppProj.id + '">Перейти к сборкам проекта</button></div>' +
            '</div>'
          )) +
        '</div>'
      );
    } else if (store.w3Section === "nckci") {
      rightHtml = (
        '<div class="doc-sheet">' +
          '<h2 style="margin:0;font-size:20px;">Пакет уведомления НКЦКИ (187-ФЗ)</h2>' +
          '<div class="meta-text">Сформирован из подтвержденных обезличенных артефактов инцидента И-1042 (ОУ-015 · Школа N15).</div>' +
          '<pre class="code-block-plain">' + esc(JSON.stringify({
            schema: "nckci-187fz-v1",
            incident_id: "И-1042",
            organization: "БОЕУ г. Омска Школа N15 (ОУ-015)",
            detected_at_omst: "2026-12-16T09:14:22+06:00",
            vector: "TLS_CERT_EXPIRED_PROXY_502",
            pii_status: "masked_at_sensor",
            evidence_sha256: "9c40ef11b208...88a30d",
            status: "localized_verified"
          }, null, 2)) + '</pre>' +
          '<div style="display:flex;gap:10px;">' +
            '<button type="button" class="btn-primary" data-act="download-nckci">' + IC.download + '<span>Выгрузить JSON + контрольную сумму</span></button>' +
          '</div>' +
        '</div>'
      );
    } else if (curRep) {
      var stLabel = {
        draft: "Черновик (не отправлен)",
        submitted: "На проверке у наставника L2",
        returned: "Возвращен L2 на доработку",
        approved: "Подтвержден наставником L2"
      }[curRep.status];

      var examBlock = "";
      if (curRep.kind === "exam" && curRep.examRubric) {
        var score = curRep.examRubric.filter(function (c) { return c.checked; }).length;
        var passed = score >= 5;
        examBlock = (
          '<div class="doc-section">' +
            '<strong>Рубрика зачетной проверки без ИИ (' + score + ' / 6)</strong>' +
            '<div class="clean-list">' +
              curRep.examRubric.map(function (c, i) {
                return (
                  '<label class="consent-toggle" style="padding:8px 4px;border-bottom:1px solid var(--border-hairline);">' +
                    '<input type="checkbox" data-act="toggle-rubric" data-rid="' + curRep.id + '" data-idx="' + i + '" ' + (c.checked ? "checked" : "") + ' ' + (store.role !== "l2" ? "disabled" : "") + ' />' +
                    '<span>' + esc(c.label) + '</span>' +
                  '</label>'
                );
              }).join("") +
            '</div>' +
            '<div class="status-note ' + (passed ? "ok" : "warn") + '">' +
              '<strong>Результат: ' + score + ' / 6</strong> · Статус допуска к смене (14 дн): ' + (passed ? "Сдал" : "Порог 5/6 не достигнут") +
              (curRep.l2_2Verified ? ' · Независимая сверка L2-2 подтверждена' : '') +
              (curRep.scosExported ? ' · Выгружено в СЦОС' : '') +
            '</div>' +
            (store.role === "l2" ? (
              '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
                '<button type="button" class="btn-secondary" data-act="verify-l2-2" data-rid="' + curRep.id + '">' + (curRep.l2_2Verified ? "Сверка L2-2 выполнена" : "Провести слепую сверку L2-2") + '</button>' +
                '<button type="button" class="btn-primary" data-act="export-scos" data-rid="' + curRep.id + '" ' + (passed ? "" : "disabled") + '>Экспортировать зачет в СЦОС</button>' +
              '</div>'
            ) : '') +
          '</div>'
        );
      }

      rightHtml = (
        '<div class="doc-sheet">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">' +
            '<div>' +
              '<h2 style="margin:0;font-size:20px;">' + esc(curRep.title) + '</h2>' +
              '<div class="meta-text" style="margin-top:4px;">Автор: ' + esc(curRep.author) + ' · Сборка/контур: <strong>' + esc(curRep.buildVersion) + '</strong> · ' + esc(stLabel) + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" class="btn-ghost" data-act="download-doc-md" data-rid="' + curRep.id + '">' + IC.download + '<span>Скачать</span></button>' +
            '</div>' +
          '</div>' +
          (curRep.mentorComment ? '<div class="status-note warn"><strong>Замечание L2:</strong> ' + esc(curRep.mentorComment) + '</div>' : '') +
          '<div class="doc-section">' +
            '<label class="field-label" for="w3Summary">Резюме проверки и подтвержденный факт</label>' +
            '<textarea id="w3Summary" class="doc-textarea" ' + (store.role === "partner" ? "readonly" : "") + '>' + esc(curRep.summary) + '</textarea>' +
          '</div>' +
          '<div class="doc-section">' +
            '<label class="field-label" for="w3Remed">Рекомендуемое устранение</label>' +
            '<textarea id="w3Remed" class="doc-textarea" ' + (store.role === "partner" ? "readonly" : "") + '>' + esc(curRep.remediation) + '</textarea>' +
          '</div>' +
          '<div class="doc-section">' +
            '<strong>Прикрепленные доказательства (источник: W1)</strong>' +
            '<div class="clean-list">' +
              curRep.proofs.map(function (pf, pIdx) {
                return (
                  '<div class="clean-row" style="padding:8px 6px;">' +
                    '<span style="font-size:var(--text-ui);">' + (pf.included ? "" : "(исключено) ") + esc(pf.label) + '</span>' +
                    (store.role !== "partner" ? (
                      '<button type="button" class="btn-link" data-act="toggle-proof" data-rid="' + curRep.id + '" data-pidx="' + pIdx + '">' + (pf.included ? "Исключить" : "Вернуть") + '</button>'
                    ) : '') +
                  '</div>'
                );
              }).join("") +
            '</div>' +
          '</div>' +
          examBlock +
          '<div class="doc-section">' +
            '<strong>История версий документа</strong>' +
            '<div class="meta-text" style="display:flex;flex-direction:column;gap:4px;">' +
              curRep.revisions.map(function (rv) { return '<span>' + esc(rv) + '</span>'; }).join("") +
            '</div>' +
          '</div>' +
          (store.role !== "partner" ? (
            '<div class="doc-section" style="flex-direction:row;flex-wrap:wrap;gap:10px;">' +
              (store.role === "l1" && (curRep.status === "draft" || curRep.status === "returned")
                ? '<button type="button" class="btn-primary" data-act="submit-report" data-rid="' + curRep.id + '">Отправить на проверку L2</button>'
                : '') +
              (store.role === "l2" && curRep.status !== "approved"
                ? '<button type="button" class="btn-primary" data-act="approve-report" data-rid="' + curRep.id + '">Подтвердить отчет (зачесть в практику W4)</button>' +
                  '<button type="button" class="btn-secondary" data-act="return-report" data-rid="' + curRep.id + '">Вернуть на доработку</button>'
                : '') +
              (proj && proj.kind === "polygon" && eligibility.allowed
                ? '<button type="button" class="btn-secondary" data-act="goto-passport" data-proj="' + proj.id + '">Киберпаспорт (' + esc(eligibility.latest.version) + ')</button>'
                : '') +
            '</div>'
          ) : '') +
        '</div>'
      );
    }

    return (
      '<div class="w3-split">' +
        '<aside class="w3-list-pane" aria-label="Список отчетов и паспортов">' +
          '<div style="padding:4px 8px 8px;display:flex;flex-direction:column;gap:8px;">' +
            '<strong style="font-size:16px;">Отчеты и паспорта</strong>' +
            '<div class="segmented-control" style="width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));">' +
              '<button type="button" class="seg-opt ' + (store.w3Section === "doc" ? "active" : "") + '" data-act="set-w3-sec" data-sec="doc">Отчеты</button>' +
              '<button type="button" class="seg-opt ' + (store.w3Section === "passport" ? "active" : "") + '" data-act="set-w3-sec" data-sec="passport">Паспорта</button>' +
              (store.role !== "partner" ? '<button type="button" class="seg-opt ' + (store.w3Section === "nckci" ? "active" : "") + '" data-act="set-w3-sec" data-sec="nckci">НКЦКИ</button>' : '') +
            '</div>' +
          '</div>' +
          listHtml +
        '</aside>' +
        '<div class="w3-doc-pane">' + rightHtml + '</div>' +
      '</div>'
    );
  }

  function renderW4(store, esc) {
    var prof = store.profileData;
    var casesRows = prof.verifiedCases.map(function (c) {
      return (
        '<div class="clean-row">' +
          '<div class="clean-row-main">' +
            '<div class="clean-row-title">' + esc(c.title) + (c.isNda ? ' · NDA' : '') + '</div>' +
            '<div class="clean-row-meta"><span>' + esc(c.project) + '</span><span>Подтвердил: ' + esc(c.mentor) + '</span><span>Дата: ' + esc(c.verifiedAt) + '</span></div>' +
          '</div>' +
          '<span class="sev-label ok">' + IC.ok + '<span>Подтверждено L2</span></span>' +
        '</div>'
      );
    }).join("");

    var consentsRows = prof.consents.map(function (cn) {
      return (
        '<div class="clean-row">' +
          '<div class="clean-row-main">' +
            '<div class="clean-row-title">' + esc(cn.employerCode) + ' · ' + esc(cn.employerName) + '</div>' +
            '<div class="clean-row-meta"><span>' + esc(cn.scope) + '</span><span>Обновлено: ' + esc(cn.updatedAt) + '</span></div>' +
          '</div>' +
          '<label class="consent-toggle">' +
            '<input type="checkbox" data-act="toggle-consent" data-cid="' + cn.id + '" ' + (cn.granted ? "checked" : "") + ' />' +
            '<span>' + (cn.granted ? "Согласие активно" : "Отозвано") + '</span>' +
          '</label>' +
        '</div>'
      );
    }).join("");

    return (
      '<div class="view-scroll">' +
        '<div class="view-container">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">' + esc(prof.internName) + '</h1>' +
              '<p class="view-lead">' + esc(prof.university) + ' · Допуск к дежурству без ИИ: действителен еще ' + prof.readinessValidDays + ' дн.</p>' +
            '</div>' +
          '</div>' +
          '<section class="section-block">' +
            '<h2 class="section-heading">Подтвержденная практика (только одобренные L2 работы)</h2>' +
            '<div class="clean-list">' + casesRows + '</div>' +
          '</section>' +
          '<section class="section-block">' +
            '<h2 class="section-heading">Гранулярные согласия 152-ФЗ для партнеров и работодателей</h2>' +
            '<p class="meta-text" style="margin:0;">Каждое согласие отзывается отдельно и сразу закрывает доступ к выбранному объему данных.</p>' +
            '<div class="clean-list">' + consentsRows + '</div>' +
          '</section>' +
        '</div>' +
      '</div>'
    );
  }

  function renderW5(store, esc) {
    var cab = store.ouCabinet;
    var appealsHtml = cab.appeals.map(function (ap) {
      var done = ap.status === "confirmed" || ap.status === "verified_ok";
      return (
        '<div class="doc-sheet" style="padding:18px 22px;gap:12px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">' +
            '<div>' +
              '<strong style="font-size:17px;">' + esc(ap.id) + ' · ' + esc(ap.title) + '</strong>' +
              '<div class="meta-text" style="margin-top:3px;">Поступило в ' + esc(ap.createdAt) + ' OMST · ' + esc(ap.severity) + '</div>' +
            '</div>' +
            '<span class="sev-label ' + (done ? "ok" : "high") + '">' + (done ? IC.ok : IC.warn) + '<span>' + (done ? "Выполнено (" + esc(ap.confirmMsgId) + ")" : "Требует действия") + '</span></span>' +
          '</div>' +
          '<ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:var(--text-ui);color:var(--ink-secondary);">' +
            ap.steps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join("") +
          '</ol>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:6px;border-top:1px solid var(--border-hairline);">' +
            (done
              ? '<span class="meta-text">Подтверждение доставлено дежурной смене SOC (' + esc(ap.confirmMsgId) + ', ' + esc(ap.confirmedAt) + ').</span>'
              : '<button type="button" class="btn-primary" data-act="confirm-ou-appeal" data-aid="' + ap.id + '">Подтвердить выполнение</button>') +
          '</div>' +
        '</div>'
      );
    }).join("");

    return (
      '<div class="view-scroll">' +
        '<div class="view-container">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">' + esc(cab.orgName) + '</h1>' +
              '<p class="view-lead">Простые пошаговые действия по защите узлов школы. Сложные технические журналы разбирает дежурная смена КиберЩит.</p>' +
            '</div>' +
            '<button type="button" class="btn-secondary" data-act="toggle-ou-offline">' +
              (cab.sensorOffline ? "Восстановить связь коллектора" : "Смоделировать сбой коллектора (Т14)") +
            '</button>' +
          '</div>' +
          '<div class="status-note ' + (cab.sensorOffline ? "warn" : "ok") + '">' +
            '<strong>' + (cab.sensorOffline ? "Канал мониторинга временно недоступен" : "Мониторинг работает в штатном режиме") + '</strong>' +
            '<div style="margin-top:4px;">' +
              (cab.sensorOffline
                ? "Новые события временно сохраняются в локальный буфер шлюза ОУ-015 и передадутся автоматически после восстановления связи. По текущим обращениям ниже можно продолжать работу."
                : "Последний обмен со шлюзом ОУ-015: " + esc(cab.lastCollectorSync) + ".") +
            '</div>' +
          '</div>' +
          '<div class="section-block">' +
            '<h2 class="section-heading">Активные обращения к администратору</h2>' +
            appealsHtml +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderModals(store, esc) {
    if (!store.modal) return "";
    if (store.modal === "new_project") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Создание нового проекта">' +
          '<div class="modal-sheet">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Создать проект</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div><label class="field-label" for="mProjName">Название системы</label><input id="mProjName" class="field-input" style="width:100%;" placeholder="Например: Личный кабинет студента" /></div>' +
              '<div class="form-row-2">' +
                '<div><label class="field-label" for="mProjRuntime">Контур запуска</label><select id="mProjRuntime" class="field-select" style="width:100%;"><option>URL + Docker</option><option>Docker-контейнер</option></select></div>' +
                '<div><label class="field-label" for="mProjVer">Первая сборка</label><input id="mProjVer" class="field-input" style="width:100%;" value="v1.0" /></div>' +
              '</div>' +
              '<div><label class="field-label" for="mProjUrl">Целевой URL или образ Docker</label><input id="mProjUrl" class="field-input" style="width:100%;" placeholder="https://sandbox.omsk.local" /></div>' +
              '<label class="consent-toggle"><input type="checkbox" id="mProjNda" /><span>Проект под NDA (закрыть от публичного портфолио)</span></label>' +
            '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Отмена</button>' +
              '<button type="button" class="btn-primary" data-act="submit-new-project">Создать и допустить сборку</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (store.modal === "new_build") {
      var proj = store.projects.find(function (p) { return p.id === store.activeProjectId; }) || store.projects[0];
      var suggested = store.nextBuildSuggestion(proj);
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Регистрация новой сборки">' +
          '<div class="modal-sheet">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Новая сборка · ' + esc(proj.title) + '</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-row-2">' +
                '<div><label class="field-label" for="mBuildVer">Номер сборки</label><input id="mBuildVer" class="field-input" style="width:100%;" value="' + esc(suggested) + '" /></div>' +
                '<div><label class="field-label" for="mBuildRuntime">Контур</label><input id="mBuildRuntime" class="field-input" style="width:100%;" value="' + esc(proj.runtimeType) + '" /></div>' +
              '</div>' +
              '<div><label class="field-label" for="mBuildNote">Что исправлено в сборке</label><input id="mBuildNote" class="field-input" style="width:100%;" value="Закрыты замечания предыдущего прогона" /></div>' +
            '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Отмена</button>' +
              '<button type="button" class="btn-primary" data-act="submit-new-build" data-proj="' + proj.id + '">Загрузить сборку ' + esc(suggested) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (store.modal === "search") {
      var q = store.searchQuery.toLowerCase();
      var chats = Object.keys(store.chats).map(function (k) { return store.chats[k]; }).filter(function (c) {
        return !q || c.title.toLowerCase().indexOf(q) !== -1 || c.pinnedVersion.toLowerCase().indexOf(q) !== -1;
      });
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Поиск по проектам и чатам">' +
          '<div class="modal-sheet">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Поиск по сессиям</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<input id="mSearchInput" class="field-input" style="width:100%;" placeholder="Введите название или версию..." value="' + esc(store.searchQuery) + '" />' +
            '<div class="clean-list" style="max-height:260px;overflow-y:auto;">' +
              chats.map(function (c) {
                return (
                  '<button type="button" class="mode-option-btn" data-act="open-chat" data-chat="' + c.id + '">' +
                    '<span>' + esc(c.title) + '</span>' +
                    '<span class="meta-text">' + esc(c.pinnedVersion) + '</span>' +
                  '</button>'
                );
              }).join("") +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }
    return "";
  }

  window.CS_VIEWS = {
    renderProjectOverview: renderProjectOverview,
    renderW2: renderW2,
    renderW3: renderW3,
    renderW4: renderW4,
    renderW5: renderW5,
    renderModals: renderModals
  };
})();
