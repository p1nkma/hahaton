/* Интегрированный контур «КиберЩит-55» (Модули А-Г): AI-SOC, Полигон, Киберпаспорта, 152-ФЗ и ОУ-015.
   Подключен к реальному REST API SQLite (/api/cyber/*), сохраняя визуальную систему «Бетон и металл».
*/
(function () {
  var IC = window.CS_ICONS;

  var cyberLocal = {
    subtab: "w1", // w1 | w3 | w4 | w5
    activeChat: "soc_1042", // soc_1042 | portal_auth | exam_1049
    techMode: "logs", // logs | diff | soc_plan
    diffMode: "unified",
    logsTab: "raw",
    ouOffline: false,
    modal: null // null | new_project | new_build
  };

  function getFindings() {
    return {
      "f-idor": {
        title: "Чтение чужого расписания учебных групп (IDOR)",
        sevClass: "high",
        sevLabel: "Высокая критичность",
        loc: "routes/schedule.ts:61",
        poc: "GET /api/group/14 (токен студента группы 11) -> HTTP 200 OK, возвращены 24 чужие записи.",
        diff: [
          { ln: 61, type: "del", text: "router.get('/group/:groupId', (req, res) => {" },
          { ln: 62, type: "del", text: "  return res.json(db.getSchedule(req.params.groupId));" },
          { ln: 61, type: "add", text: "router.get('/group/:groupId', requireAuth, (req, res) => {" },
          { ln: 62, type: "add", text: "  if (req.user.groupId !== req.params.groupId) return res.status(403).json({ error: 'forbidden' });" },
          { ln: 63, type: "add", text: "  return res.json(db.getSchedule(req.params.groupId));" }
        ]
      }
    };
  }

  function renderCyberHub(appState, helpers) {
    var esc = helpers.esc;
    var user = appState.user;
    var role = user ? user.role : "guest";
    var data = appState.cyber || { projects: [], reports: [], consents: [], appeals: [] };

    if (!user) {
      return (
        '<div class="view-scroll">' +
          '<div class="view-container">' +
            '<div class="view-header-row">' +
              '<div>' +
                '<h1 class="view-h1">Практическая среда «КиберЩит-55» (Модули А-Г)</h1>' +
                '<p class="view-lead">Региональный киберполигон ПО и стажерский AI-SOC для колледжей, школ и ИТ-компаний Омской области. Для работы с инцидентами, сборками ПО и отчетами выполните вход.</p>' +
              '</div>' +
              '<button type="button" class="btn-primary" data-act="open-login">' + IC.login + '<span>Войти в систему</span></button>' +
            '</div>' +
            '<div class="status-note"><strong>Соответствие архитектуре проекта:</strong> в открытом доступе для гостя представлены Календарь ИТ-мероприятий и Рейтинг ТОП-10 омских ИТ-компаний. Рабочие контуры ИБ (W1-W5) открываются после авторизации по роли.</div>' +
          '</div>' +
        '</div>'
      );
    }

    var tabsHtml = (
      '<div class="segmented-control" role="tablist">' +
        '<button type="button" class="seg-opt ' + (cyberLocal.subtab === "w1" ? "active" : "") + '" data-cact="subtab" data-tab="w1">Рабочая среда (W1 · AI-SOC и Полигон)</button>' +
        '<button type="button" class="seg-opt ' + (cyberLocal.subtab === "w3" ? "active" : "") + '" data-cact="subtab" data-tab="w3">Проекты, Отчеты и Киберпаспорта (W3)</button>' +
        '<button type="button" class="seg-opt ' + (cyberLocal.subtab === "w4" ? "active" : "") + '" data-cact="subtab" data-tab="w4">Профиль и 152-ФЗ (W4)</button>' +
        '<button type="button" class="seg-opt ' + (cyberLocal.subtab === "w5" ? "active" : "") + '" data-cact="subtab" data-tab="w5">Кабинет ОУ-015 (W5)</button>' +
      '</div>'
    );

    var body = "";
    if (cyberLocal.subtab === "w1") {
      var isSoc = cyberLocal.activeChat === "soc_1042";
      var isExam = cyberLocal.activeChat === "exam_1049";
      var chatTabs = (
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn-secondary ' + (isSoc ? "active" : "") + '" style="' + (isSoc ? "border-color:var(--steel-accent);font-weight:600;" : "") + '" data-cact="chat" data-chat="soc_1042">И-1042 · AI-SOC ОУ-015 (/auth)</button>' +
          '<button type="button" class="btn-secondary ' + (cyberLocal.activeChat === "portal_auth" ? "active" : "") + '" style="' + (cyberLocal.activeChat === "portal_auth" ? "border-color:var(--steel-accent);font-weight:600;" : "") + '" data-cact="chat" data-chat="portal_auth">Полигон · Портал колледжа v1.2</button>' +
          '<button type="button" class="btn-secondary ' + (isExam ? "active" : "") + '" style="' + (isExam ? "border-color:var(--steel-accent);font-weight:600;" : "") + '" data-cact="chat" data-chat="exam_1049">И-1049 · Зачет без ИИ (blind_no_ai)</button>' +
        '</div>'
      );

      var dialogHtml = "";
      var rightHtml = "";

      if (isSoc) {
        dialogHtml = (
          '<div class="msg-agent-flow">' +
            '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">КиберЩит · И-1042</span><span>09:17 OMST</span></div>' +
            '<div class="msg-prose">На узле proxy-ou15 зафиксированы 4 ошибки 502 на маршруте /auth из-за истечения TLS-сертификата на порту 443. Персональные данные обезличены на шлюзе (PII: masked). Внимание: контрольный маяк S40 (canary-ou15-02) проигнорирован фоновым правилом #12 - требуется проверка исходного лога.</div>' +
            '<details class="run-details"><summary>' + IC.logs + '<span>Ход выполнения разбора И-1042</span></summary>' +
              '<div class="run-details-body"><span>09:16:10 - Принята пачка обезличенных логов proxy-ou15</span><span>09:16:28 - Подтвержден TLS_CERT_EXPIRED на :443</span><span>09:16:40 - Стоп-контроль S40: обнаружен пропуск canary-ou15-02</span></div>' +
            '</details>' +
          '</div>'
        );
        rightHtml = (
          '<div class="doc-sheet" style="padding:18px 20px;gap:12px;">' +
            '<strong>Исходные обезличенные события proxy-ou15 (PII: masked)</strong>' +
            '<pre class="code-block-plain">09:14:22 proxy-ou15 canary_probe POST /auth err=TLS_CERT_EXPIRED status=502 [PII: masked]\n09:15:10 proxy-ou15 tls_handshake_fail x509 certificate expired on :443 (4 events)</pre>' +
            '<div class="status-note warn"><strong>Контрольный маяк S40:</strong> фоновый фильтр ИИ отнес canary-ou15-02 к шуму. Проверьте вручную перед передачей смены.</div>' +
          '</div>'
        );
      } else if (isExam) {
        dialogHtml = (
          '<div class="msg-agent-flow">' +
            '<div class="msg-meta-row"><span class="msg-author">Режим контроля без ИИ (blind_no_ai)</span><span>09:30 OMST</span></div>' +
            '<div class="msg-prose">Генерация и подсказки ИИ отключены на уровне сервера. Проанализируйте исходный журнал SSH справа и зафиксируйте вердикт в разделе Отчетов (W3) для независимой проверки L2.</div>' +
          '</div>'
        );
        rightHtml = (
          '<div class="doc-sheet" style="padding:18px 20px;gap:12px;">' +
            '<strong>Сырой журнал У-004 (ssh-u004)</strong>' +
            '<pre class="code-block-plain">09:28:04 ssh-u004 Failed password for invalid user admin from 198.51.100.77 port 51204 (27 attempts)\n09:28:19 ssh-u004 Accepted publickey? no | PasswordAuthentication yes</pre>' +
          '</div>'
        );
      } else {
        var fin = getFindings()["f-idor"];
        dialogHtml = (
          '<div class="msg-agent-flow">' +
            '<div class="msg-meta-row">' + IC.brand + '<span class="msg-author">КиберЩит · #ПР-094</span><span>09:15 OMST</span></div>' +
            '<div class="msg-prose">Проверка сборки v1.2 завершена: подтверждены критическая уязвимость JWT (alg=none в middleware/auth.ts) и IDOR в routes/schedule.ts:61. После загрузки исправленной сборки станет доступна повторная проверка.</div>' +
            '<div class="findings-list">' +
              '<div class="finding-row-item selected">' +
                '<div class="finding-main">' +
                  '<span class="sev-label high">' + IC.warn + '<span>Высокая критичность</span></span>' +
                  '<div class="finding-title">' + esc(fin.title) + '</div>' +
                  '<div class="finding-meta-line"><span><code>' + esc(fin.loc) + '</code></span><span style="color:var(--ok-ink);">PoC подтвержден в v1.2</span></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
        rightHtml = (
          '<div class="diff-editor-card">' +
            '<div class="diff-editor-head"><span class="diff-file-meta">' + esc(fin.loc) + ' · Единый дифф</span></div>' +
            '<div class="diff-lines">' +
              fin.diff.map(function (d) {
                return '<div class="diff-line ' + d.type + '"><span class="diff-ln">' + d.ln + '</span><span class="diff-sign">' + (d.type === "add" ? "+" : "-") + '</span><span class="diff-code">' + esc(d.text) + '</span></div>';
              }).join("") +
            '</div>' +
          '</div>'
        );
      }

      body = (
        '<div class="section-block">' +
          chatTabs +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;align-items:start;">' +
            '<div class="doc-sheet" style="padding:18px 20px;">' + dialogHtml + '</div>' +
            rightHtml +
          '</div>' +
        '</div>'
      );
    } else if (cyberLocal.subtab === "w3") {
      var projRows = data.projects.map(function (p) {
        var canPassport = p.kind === "polygon" && p.open_crit === 0 && p.open_high === 0;
        return (
          '<tr>' +
            '<td><strong>' + esc(p.title) + '</strong>' + (p.is_nda ? ' · NDA' : '') + '<div class="meta-text">' + esc(p.owner_org) + '</div></td>' +
            '<td><strong>' + esc(p.latest_version) + '</strong><div class="meta-text"><code>' + esc(p.latest_sha256) + '</code></div></td>' +
            '<td>' + (p.kind === "soc" ? "Мониторинг SOC" : (p.open_crit + " крит. / " + p.open_high + " выс.")) + '</td>' +
            '<td>' +
              (p.passport_issued
                ? '<span class="tag-inline ok">Киберпаспорт выдан (' + esc(p.latest_version) + ')</span>'
                : (canPassport && (role === "moderator" || role === "admin")
                    ? '<button type="button" class="btn-primary" data-cact="issue-passport" data-pid="' + esc(p.id) + '">Выпустить паспорт</button>'
                    : '<span class="meta-text">' + (p.kind === "soc" ? "Не требуется для SOC" : "Закройте дефекты в новой сборке") + '</span>')) +
              ((role === "partner" || role === "admin" || role === "moderator") && p.kind === "polygon"
                ? ' <button type="button" class="btn-secondary" data-cact="upload-build" data-pid="' + esc(p.id) + '" data-cur="' + esc(p.latest_version) + '">+ Новая сборка</button>'
                : '') +
            '</td>' +
          '</tr>'
        );
      }).join("");

      var repRows = data.reports.map(function (r) {
        var stNames = { draft: "Черновик", submitted: "На проверке L2", returned: "Возвращен", approved: "Подтвержден L2" };
        return (
          '<div class="clean-row">' +
            '<div class="clean-row-main">' +
              '<div class="clean-row-title">' + esc(r.title) + ' (' + esc(r.build_version) + ')</div>' +
              '<div class="clean-row-meta"><span>Статус: <strong>' + esc(stNames[r.status] || r.status) + '</strong></span><span>' + esc(r.summary) + '</span></div>' +
            '</div>' +
            '<div class="clean-row-actions">' +
              (r.status === "draft" && (role === "intern" || role === "admin")
                ? '<button type="button" class="btn-secondary" data-cact="rep-act" data-actname="submit" data-rid="' + esc(r.id) + '">Отправить L2</button>'
                : '') +
              (r.status !== "approved" && (role === "moderator" || role === "admin")
                ? '<button type="button" class="btn-primary" data-cact="rep-act" data-actname="approve" data-rid="' + esc(r.id) + '">Подтвердить</button>'
                : '') +
            '</div>' +
          '</div>'
        );
      }).join("");

      body = (
        '<div class="section-block">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
            '<h2 class="section-heading">Проекты Полигона и статус Киберпаспортов (SQLite)</h2>' +
            (role === "partner" || role === "admin" || role === "moderator"
              ? '<button type="button" class="btn-primary" data-cact="new-project">' + IC.plus + '<span>Создать проект</span></button>'
              : '') +
          '</div>' +
          '<table class="data-table"><thead><tr><th>Проект</th><th>Актуальная сборка / SHA-256</th><th>Открытые уязвимости</th><th>Киберпаспорт и сборки</th></tr></thead><tbody>' + projRows + '</tbody></table>' +
          '<h2 class="section-heading" style="margin-top:10px;">Отчеты стажеров на проверке</h2>' +
          '<div class="clean-list">' + repRows + '</div>' +
        '</div>'
      );
    } else if (cyberLocal.subtab === "w4") {
      var consRows = data.consents.map(function (c) {
        return (
          '<div class="clean-row">' +
            '<div class="clean-row-main">' +
              '<div class="clean-row-title">' + esc(c.employer_code) + ' · ' + esc(c.employer_name) + '</div>' +
              '<div class="clean-row-meta"><span>' + esc(c.scope) + '</span><span>Обновлено: ' + esc(c.updated_at) + '</span></div>' +
            '</div>' +
            '<label class="consent-toggle">' +
              '<input type="checkbox" data-cact="toggle-consent" data-cid="' + esc(c.id) + '" ' + (c.granted ? "checked" : "") + ' />' +
              '<span>' + (c.granted ? "Согласие активно" : "Отозвано") + '</span>' +
            '</label>' +
          '</div>'
        );
      }).join("");

      body = (
        '<div class="section-block">' +
          '<h2 class="section-heading">Гранулярные согласия 152-ФЗ (сохраняется в БД)</h2>' +
          '<div class="clean-list">' + consRows + '</div>' +
        '</div>'
      );
    } else if (cyberLocal.subtab === "w5") {
      var ouRows = data.appeals.map(function (a) {
        var done = a.status === "confirmed";
        return (
          '<div class="doc-sheet" style="padding:16px 20px;gap:10px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
              '<strong>' + esc(a.id) + ' · ' + esc(a.title) + '</strong>' +
              '<span class="tag-inline ' + (done ? "ok" : "pending") + '">' + (done ? "Выполнено (" + esc(a.confirm_msg_id) + ")" : esc(a.severity)) + '</span>' +
            '</div>' +
            '<ol style="margin:0;padding-left:20px;color:var(--ink-secondary);font-size:var(--text-ui);">' +
              (a.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") +
            '</ol>' +
            (done
              ? '<div class="meta-text">Подтверждено в БД (' + esc(a.confirmed_at) + ').</div>'
              : '<div><button type="button" class="btn-primary" data-cact="confirm-ou" data-aid="' + esc(a.id) + '">Подтвердить выполнение</button></div>') +
          '</div>'
        );
      }).join("");
      body = (
        '<div class="section-block">' +
          '<div class="status-note ok"><strong>ОУ-015 · Школа N15 (г. Омск):</strong> канал мониторинга работает в штатном режиме.</div>' +
          ouRows +
        '</div>'
      );
    }

    return (
      '<div class="view-scroll">' +
        '<div class="view-container">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">Практика и аудит ПО «КиберЩит-55»</h1>' +
              '<p class="view-lead">Профильный контур платформы по документации Модулей А-Г: AI-SOC, Полигон сборок ПО, Киберпаспорта, 152-ФЗ и кабинет ОУ.</p>' +
            '</div>' +
          '</div>' +
          tabsHtml +
          body +
        '</div>' +
      '</div>'
    );
  }

  window.CS_CYBER = {
    local: cyberLocal,
    render: renderCyberHub
  };
})();
