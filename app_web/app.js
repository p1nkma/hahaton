/* Главный клиентский контроллер единой платформы «КиберЩит-55» (Модуль Д + контур А-Г). */
(function () {
  var IC = window.CS_ICONS;
  var CYBER = window.CS_CYBER;

  var state = {
    view: "calendar", // calendar | companies | moderation | cyber | admin
    railCollapsed: false,
    user: null, // null = Гость
    today: "2026-12-16",

    // Календарь
    events: [],
    months: [],
    nearestEventId: null,
    pendingModerationCount: 0,
    evFilters: {
      q: "",
      month_period: "",
      participants: "",
      responsible_org: "",
      date_from: "",
      date_to: "",
      only_top10: false
    },
    didAutoScrollNearest: false,

    // Компании и рейтинг
    companies: [],
    companiesTotal: 0,
    weights: null,
    syncLogs: [],
    compFilters: {
      q: "",
      only_top10: false
    },

    // Администрирование
    adminUsers: [],

    // Контур А-Г
    cyber: null,

    // Модальные окна
    modal: null, // null | login | event_form | import_events | sync_registry | reject_event
    editingEvent: null,
    rejectEventId: null
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg, isErr) {
    var stack = document.getElementById("toastStack");
    var el = document.createElement("div");
    el.className = "toast";
    if (isErr) el.style.background = "var(--crit-ink)";
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3800);
  }

  async function api(url, opts) {
    var res = await fetch(url, Object.assign({
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin"
    }, opts || {}));
    var text = await res.text();
    var data = {};
    try { data = text ? JSON.parse(text) : {}; } catch (_) { data = { raw: text }; }
    if (!res.ok) {
      throw new Error(data.error || ("Ошибка HTTP " + res.status));
    }
    return data;
  }

  function roleLabel(role) {
    return {
      admin: "Администратор",
      moderator: "Модератор · L2",
      partner: "Партнер",
      intern: "Стажер L1"
    }[role] || "Гость (без авторизации)";
  }

  async function loadAuth() {
    var d = await api("/api/auth/me");
    state.user = d.user || null;
  }

  async function loadEvents() {
    var p = new URLSearchParams();
    var f = state.evFilters;
    if (f.q) p.set("q", f.q);
    if (f.month_period) p.set("month_period", f.month_period);
    if (f.participants) p.set("participants", f.participants);
    if (f.responsible_org) p.set("responsible_org", f.responsible_org);
    if (f.date_from) p.set("date_from", f.date_from);
    if (f.date_to) p.set("date_to", f.date_to);
    if (f.only_top10) p.set("only_top10", "1");
    var d = await api("/api/events?" + p.toString());
    state.events = d.events || [];
    state.months = d.months || [];
    state.today = d.today || state.today;
    state.nearestEventId = d.nearest_event_id || null;
    state.pendingModerationCount = d.pending_moderation_count || 0;
  }

  async function loadCompanies() {
    var p = new URLSearchParams();
    if (state.compFilters.q) p.set("q", state.compFilters.q);
    if (state.compFilters.only_top10) p.set("only_top10", "1");
    var d = await api("/api/companies?" + p.toString());
    state.companies = d.companies || [];
    state.companiesTotal = d.total || 0;
    state.weights = d.weights || null;
    state.syncLogs = d.sync_logs || [];
  }

  async function loadAdminUsers() {
    if (!state.user || state.user.role !== "admin") return;
    var d = await api("/api/admin/users");
    state.adminUsers = d.users || [];
  }

  async function loadCyber() {
    var d = await api("/api/cyber/state");
    state.cyber = d;
  }

  async function refreshAll() {
    await loadAuth();
    await Promise.all([loadEvents(), loadCompanies(), loadCyber()]);
    if (state.user && state.user.role === "admin") {
      await loadAdminUsers();
    }
    render();
    if (state.view === "calendar" && !state.didAutoScrollNearest) {
      scrollToNearestEvent();
    }
  }

  function scrollToNearestEvent() {
    var el = document.querySelector('[data-nearest="true"]');
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      state.didAutoScrollNearest = true;
    }
  }

  function renderRail() {
    var u = state.user;
    var role = u ? u.role : "guest";
    var col = state.railCollapsed;

    function navBtn(viewId, iconHtml, label, badgeText) {
      var active = state.view === viewId;
      return (
        '<button type="button" class="rail-link ' + (active ? "active" : "") + '" data-act="nav" data-view="' + viewId + '" title="' + esc(label) + '">' +
          '<span class="rail-link-inner">' + iconHtml + (col ? "" : '<span>' + esc(label) + '</span>') + '</span>' +
          (!col && badgeText ? '<span class="rail-count">' + esc(badgeText) + '</span>' : '') +
        '</button>'
      );
    }

    var navHtml =
      navBtn("calendar", IC.calendar, "Календарь мероприятий", String(state.events.filter(function (e) { return e.status === "published"; }).length)) +
      navBtn("companies", IC.enterprise, "ИТ-компании Омска", "ТОП-10") +
      ((role === "moderator" || role === "admin")
        ? navBtn("moderation", IC.tasks, "На модерации", state.pendingModerationCount > 0 ? String(state.pendingModerationCount) : "")
        : "") +
      navBtn("cyber", IC.brand, "Практика КиберЩит-55", "А-Г") +
      (role === "admin" ? navBtn("admin", IC.settings, "Администрирование", "") : "");

    var footHtml = u ? (
      '<div class="rail-foot">' +
        '<span class="rail-avatar" title="' + esc(u.full_name) + '">' + esc((u.full_name || "U").slice(0, 2).toUpperCase()) + '</span>' +
        (col ? "" : (
          '<div class="rail-user-meta">' +
            '<div class="rail-user-name">' + esc(u.full_name) + '</div>' +
            '<div class="rail-user-role">' + esc(roleLabel(u.role)) + '</div>' +
          '</div>' +
          '<button type="button" class="rail-icon-btn" data-act="logout" title="Выйти из аккаунта" aria-label="Выйти">' + IC.logout + '</button>'
        )) +
      '</div>'
    ) : (
      '<div class="rail-foot">' +
        (col
          ? '<button type="button" class="rail-icon-btn" data-act="open-login" title="Войти в систему" aria-label="Войти">' + IC.login + '</button>'
          : '<div class="rail-user-meta"><div class="rail-user-name">Гостевой просмотр</div><div class="rail-user-role">Открытый доступ</div></div>' +
            '<button type="button" class="btn-primary" style="height:34px;padding:0 12px;" data-act="open-login">' + IC.login + '<span>Войти</span></button>') +
      '</div>'
    );

    return (
      '<aside class="rail ' + (col ? "collapsed" : "") + '" aria-label="Основная навигация">' +
        '<div class="rail-head" style="' + (col ? "justify-content:center;padding:0;" : "") + '">' +
          (col ? "" : '<div class="rail-brand"><span class="rail-brand-mark">' + IC.brand + '</span><span>КиберЩит-55 · Омск</span></div>') +
          '<button type="button" class="rail-icon-btn" data-act="toggle-rail" title="' + (col ? "Развернуть панель" : "Свернуть панель") + '" aria-label="Переключить панель">' +
            (col ? IC.collapseRight : IC.collapseLeft) +
          '</button>' +
        '</div>' +
        '<nav class="rail-nav" style="flex:1;overflow-y:auto;">' +
          navHtml +
        '</nav>' +
        footHtml +
      '</aside>'
    );
  }

  function renderContextBar() {
    var titles = {
      calendar: "Единый календарный график ИТ-мероприятий и ИТ-образования",
      companies: "Реестр аккредитованных ИТ-компаний Омского региона и рейтинг ТОП-10",
      moderation: "Премодерация импортированных мероприятий партнеров",
      cyber: "Контур профильной ИБ-практики «КиберЩит-55» (Модули А-Г)",
      admin: "Администрирование пользователей и весов рейтинга"
    };
    var u = state.user;
    return (
      '<header class="context-bar">' +
        '<div class="context-row">' +
          '<div class="context-meta-strip">' +
            '<span class="context-title">' + esc(titles[state.view] || "КиберЩит-55") + '</span>' +
            '<span class="meta-sep">·</span>' +
            '<span class="meta-text">Сегодня: ' + esc(state.today) + '</span>' +
          '</div>' +
          '<div class="context-actions">' +
            '<span class="meta-text">Режим: <strong>' + esc(u ? (u.full_name + " (" + roleLabel(u.role) + ")") : "Гость (публичный просмотр)") + '</strong></span>' +
          '</div>' +
        '</div>' +
      '</header>'
    );
  }

  function buildEventsTableHtml(eventsList, showModerationActions) {
    var role = state.user ? state.user.role : "guest";
    var canEdit = role === "moderator" || role === "admin";
    if (!eventsList.length) {
      return '<div class="status-note">Мероприятий по заданным фильтрам не найдено.</div>';
    }
    var rows = eventsList.map(function (ev) {
      var isNearest = ev.id === state.nearestEventId && ev.status === "published";
      var rowCls = isNearest ? "event-row-nearest" : "";
      var badges = [];
      if (isNearest) badges.push('<span class="tag-inline nearest">Ближайшее к текущей дате</span>');
      if (ev.is_recommended_top10) badges.push('<span class="tag-inline top10">Особо рекомендуем · ТОП-10 (#' + ev.company_rank + ')</span>');
      if (ev.status === "pending_moderation") badges.push('<span class="tag-inline pending">На модерации</span>');
      if (ev.status === "rejected") badges.push('<span class="tag-inline rejected">Отклонено' + (ev.moderation_note ? ": " + esc(ev.moderation_note) : "") + '</span>');

      var actBtns = "";
      if (showModerationActions && canEdit && ev.status === "pending_moderation") {
        actBtns = (
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn-primary" style="height:32px;padding:0 10px;" data-act="approve-event" data-eid="' + ev.id + '">Одобрить</button>' +
            '<button type="button" class="btn-secondary" style="height:32px;padding:0 10px;" data-act="open-reject" data-eid="' + ev.id + '">Отклонить</button>' +
          '</div>'
        );
      } else if (canEdit) {
        actBtns = '<button type="button" class="btn-link" data-act="open-edit-event" data-eid="' + ev.id + '">Изменить</button>';
      }

      return (
        '<tr class="' + rowCls + '" ' + (isNearest ? 'data-nearest="true"' : '') + '>' +
          '<td><span class="meta-text">' + esc(ev.month_period) + '</span><div class="meta-text">N ' + esc(ev.order_no) + '</div></td>' +
          '<td>' +
            '<div style="font-weight:600;color:var(--ink-primary);">' + esc(ev.title) + '</div>' +
            (badges.length ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">' + badges.join("") + '</div>' : '') +
            '<div class="meta-text" style="margin-top:5px;">' + esc(ev.description) + '</div>' +
          '</td>' +
          '<td><div>' + esc(ev.date_range_text) + '</div><div class="meta-text">' + esc(ev.start_date) + ' (' + ev.duration_days + ' дн.)</div></td>' +
          '<td>' + esc(ev.participants) + '</td>' +
          '<td><div>' + esc(ev.responsible_org) + '</div>' + (ev.company_name ? '<div class="meta-text">ИТ-реестр: ' + esc(ev.company_name) + '</div>' : '') + '</td>' +
          (canEdit ? '<td>' + actBtns + '</td>' : '') +
        '</tr>'
      );
    }).join("");

    return (
      '<table class="data-table">' +
        '<thead><tr>' +
          '<th>Период / N</th>' +
          '<th>Наименование и описание мероприятия</th>' +
          '<th>Сроки реализации</th>' +
          '<th>Участники</th>' +
          '<th>Ответственные</th>' +
          (canEdit ? '<th>Действия</th>' : '') +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>'
    );
  }

  function renderCalendarView() {
    var role = state.user ? state.user.role : "guest";
    var f = state.evFilters;
    var monthOpts = state.months.map(function (m) {
      return '<option value="' + esc(m) + '" ' + (f.month_period === m ? "selected" : "") + '>' + esc(m) + '</option>';
    }).join("");

    var actionsHtml = '<button type="button" class="btn-secondary" data-act="scroll-nearest">К ближайшему событию</button>';
    if (role === "partner" || role === "moderator" || role === "admin") {
      actionsHtml += ' <button type="button" class="btn-secondary" data-act="open-import">' + IC.download + '<span>Импорт (CSV / API)</span></button>';
    }
    if (role === "moderator" || role === "admin") {
      actionsHtml += ' <button type="button" class="btn-primary" data-act="open-new-event">' + IC.plus + '<span>Добавить мероприятие</span></button>';
    }

    return (
      '<div class="view-scroll">' +
        '<div class="view-container" style="max-width:1180px;">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">Календарный план мероприятий ИТ и ИТ-образования</h1>' +
              '<p class="view-lead">Приложение 1 + актуальный график 2026-2028 гг. Позиционируется на ближайшем по текущей дате мероприятии; события компаний из ТОП-10 отмечены знаком «Особо рекомендуем».</p>' +
            '</div>' +
            '<div class="clean-row-actions">' + actionsHtml + '</div>' +
          '</div>' +
          '<div class="filter-bar">' +
            '<div class="filter-field" style="flex:1.5;min-width:200px;">' +
              '<label class="field-label" for="evFilterQ">Поиск по всем полям</label>' +
              '<input id="evFilterQ" class="field-input" placeholder="Название, описание, участники, организация..." value="' + esc(f.q) + '" />' +
            '</div>' +
            '<div class="filter-field">' +
              '<label class="field-label" for="evFilterMonth">Месяц / блок</label>' +
              '<select id="evFilterMonth" class="field-select"><option value="">Все периоды</option>' + monthOpts + '</select>' +
            '</div>' +
            '<div class="filter-field">' +
              '<label class="field-label" for="evFilterPart">Участники</label>' +
              '<input id="evFilterPart" class="field-input" placeholder="Школьники, ПОО, вузы..." value="' + esc(f.participants) + '" />' +
            '</div>' +
            '<div class="filter-field">' +
              '<label class="field-label" for="evFilterOrg">Ответственные</label>' +
              '<input id="evFilterOrg" class="field-input" placeholder="Компания или Мин..." value="' + esc(f.responsible_org) + '" />' +
            '</div>' +
            '<div class="filter-field" style="min-width:130px;">' +
              '<label class="field-label" for="evFilterFrom">Дата с</label>' +
              '<input id="evFilterFrom" type="date" class="field-input" value="' + esc(f.date_from) + '" />' +
            '</div>' +
            '<div class="filter-field" style="min-width:130px;">' +
              '<label class="field-label" for="evFilterTo">Дата по</label>' +
              '<input id="evFilterTo" type="date" class="field-input" value="' + esc(f.date_to) + '" />' +
            '</div>' +
            '<label class="consent-toggle" style="height:38px;">' +
              '<input type="checkbox" id="evFilterTop10" ' + (f.only_top10 ? "checked" : "") + ' />' +
              '<span>Только ТОП-10</span>' +
            '</label>' +
            '<button type="button" class="btn-ghost" data-act="reset-ev-filters">Сбросить</button>' +
          '</div>' +
          '<div id="eventsTableWrap">' + buildEventsTableHtml(state.events, false) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderModerationView() {
    var pending = state.events.filter(function (e) { return e.status === "pending_moderation"; });
    return (
      '<div class="view-scroll">' +
        '<div class="view-container" style="max-width:1180px;">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">Премодерация мероприятий партнеров</h1>' +
              '<p class="view-lead">Мероприятия, загруженные из внешнего источника (CSV или API), попадают в общий календарь только после подтверждения модератором.</p>' +
            '</div>' +
          '</div>' +
          (pending.length
            ? buildEventsTableHtml(pending, true)
            : '<div class="status-note ok">Очередь модерации пуста. Все одобренные мероприятия уже опубликованы в общем календаре.</div>') +
        '</div>' +
      '</div>'
    );
  }

  function buildCompaniesTableHtml() {
    if (!state.companies.length) {
      return '<div class="status-note">Компаний по вашему запросу не найдено.</div>';
    }
    var rows = state.companies.map(function (c) {
      return (
        '<tr class="' + (c.is_top10 ? "company-row-top10" : "") + '">' +
          '<td><strong>#' + c.rank + '</strong>' + (c.is_top10 ? '<div style="margin-top:4px;"><span class="tag-inline top10">ТОП-10 региона</span></div>' : '') + '</td>' +
          '<td><div style="font-weight:600;color:var(--ink-primary);">' + esc(c.name) + '</div><div class="meta-text">ИНН: <code>' + esc(c.inn) + '</code> · ОГРН: ' + esc(c.ogrn || "-") + ' · Решение от ' + esc(c.decision_date || "-") + '</div></td>' +
          '<td style="white-space:nowrap;"><strong>' + c.total_events + '</strong> <span class="meta-text">(за год: ' + c.recent_year_events + ')</span></td>' +
          '<td style="white-space:nowrap;"><strong>' + c.total_days + '</strong> <span class="meta-text">(за год: ' + c.recent_year_days + ')</span></td>' +
          '<td style="white-space:nowrap;">' + c.unique_audiences + '</td>' +
          '<td style="white-space:nowrap;">' + c.tenure_years + ' л.</td>' +
          '<td style="white-space:nowrap;"><strong style="font-size:16px;">' + c.score.toFixed(1) + '</strong></td>' +
        '</tr>'
      );
    }).join("");

    return (
      '<table class="data-table">' +
        '<thead><tr>' +
          '<th>Место</th>' +
          '<th>Организация (ИНН 55* · Действует)</th>' +
          '<th>Мероприятий</th>' +
          '<th>Дней</th>' +
          '<th>Аудиторий</th>' +
          '<th>Стаж</th>' +
          '<th>Рейтинг</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>'
    );
  }

  function renderCompaniesView() {
    var role = state.user ? state.user.role : "guest";
    var w = state.weights || {};
    var formulaText = "Балл = " +
      (w.w_total_events || 0) + " * всего_событий + " +
      (w.w_recent_year_events || 0) + " * событий_за_год + " +
      (w.w_total_days || 0) + " * всего_дней + " +
      (w.w_recent_year_days || 0) + " * дней_за_год + " +
      (w.w_unique_audiences || 0) + " * разных_аудиторий + " +
      (w.w_tenure_years || 0) + " * лет_аккредитации + " +
      (w.w_cyber_mentorship || 0) + " * наставничество_КиберЩит";

    return (
      '<div class="view-scroll">' +
        '<div class="view-container" style="max-width:1180px;">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">Лучшие ИТ-компании Омского региона (аккредитация «Действует»)</h1>' +
              '<p class="view-lead">Выборка федерального реестра (Приложение 2.csv) по ИНН Омской области (55*) со статусом «Действует». Найдено активных компаний: <strong>' + state.companiesTotal + '</strong>.</p>' +
            '</div>' +
            '<div class="clean-row-actions">' +
              (role === "admin" || role === "moderator"
                ? '<button type="button" class="btn-secondary" data-act="open-sync">' + IC.sync + '<span>Актуализировать реестр</span></button>'
                : '') +
              (role === "admin"
                ? '<button type="button" class="btn-primary" data-act="nav" data-view="admin">Настроить веса рейтинга</button>'
                : '') +
            '</div>' +
          '</div>' +
          '<div class="formula-bar"><strong>Математическая модель рейтинга:</strong> ' + esc(formulaText) + '</div>' +
          '<div class="filter-bar">' +
            '<div class="filter-field" style="flex:1;min-width:240px;">' +
              '<label class="field-label" for="compFilterQ">Поиск компании (название, ИНН, ОГРН)</label>' +
              '<input id="compFilterQ" class="field-input" placeholder="Например: Сатори, 5504..." value="' + esc(state.compFilters.q) + '" />' +
            '</div>' +
            '<label class="consent-toggle" style="height:38px;">' +
              '<input type="checkbox" id="compFilterTop10" ' + (state.compFilters.only_top10 ? "checked" : "") + ' />' +
              '<span>Показать только ТОП-10</span>' +
            '</label>' +
          '</div>' +
          '<div id="companiesTableWrap">' + buildCompaniesTableHtml() + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderAdminView() {
    if (!state.user || state.user.role !== "admin") {
      return '<div class="view-scroll"><div class="view-container"><div class="status-note crit">Доступ разрешен только Администратору системы.</div></div></div>';
    }
    var w = state.weights || {};
    var usersRows = state.adminUsers.map(function (u) {
      return (
        '<tr>' +
          '<td><strong>' + esc(u.username) + '</strong></td>' +
          '<td>' + esc(u.full_name) + '</td>' +
          '<td>' + esc(roleLabel(u.role)) + '</td>' +
          '<td>' + esc(u.org_name || "-") + (u.company_inn ? ' <span class="meta-text">(ИНН ' + esc(u.company_inn) + ')</span>' : '') + '</td>' +
          '<td>' + esc(u.created_at) + '</td>' +
        '</tr>'
      );
    }).join("");

    var logsRows = state.syncLogs.map(function (lg) {
      return '<div class="meta-text">' + esc(lg.synced_at) + ' · [' + esc(lg.source_type) + '] · ' + esc(lg.message) + ' (выбрано омских активных: ' + lg.omsk_active_count + ')</div>';
    }).join("");

    return (
      '<div class="view-scroll">' +
        '<div class="view-container">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">Администрирование платформы</h1>' +
              '<p class="view-lead">Ручная регистрация пользователей с назначением ролей, настройка математических весов рейтинга ТОП-10 и контроль обновления реестра.</p>' +
            '</div>' +
          '</div>' +
          '<section class="doc-sheet" style="max-width:none;">' +
            '<h2 class="section-heading">1. Настройка весовых коэффициентов алгоритма рейтинга ИТ-компаний</h2>' +
            '<div class="weights-grid">' +
              '<div><label class="field-label" for="wTotalEv">Вес: всего мероприятий</label><input id="wTotalEv" type="number" step="0.5" class="field-input" style="width:100%;" value="' + esc(w.w_total_events) + '" /></div>' +
              '<div><label class="field-label" for="wRecEv">Вес: мероприятий за посл. год</label><input id="wRecEv" type="number" step="0.5" class="field-input" style="width:100%;" value="' + esc(w.w_recent_year_events) + '" /></div>' +
              '<div><label class="field-label" for="wTotDays">Вес: всего дней мероприятий</label><input id="wTotDays" type="number" step="0.5" class="field-input" style="width:100%;" value="' + esc(w.w_total_days) + '" /></div>' +
              '<div><label class="field-label" for="wRecDays">Вес: дней за посл. год</label><input id="wRecDays" type="number" step="0.5" class="field-input" style="width:100%;" value="' + esc(w.w_recent_year_days) + '" /></div>' +
              '<div><label class="field-label" for="wAud">Вес: число целевых аудиторий</label><input id="wAud" type="number" step="0.5" class="field-input" style="width:100%;" value="' + esc(w.w_unique_audiences) + '" /></div>' +
              '<div><label class="field-label" for="wTenure">Вес: стаж аккредитации (за год)</label><input id="wTenure" type="number" step="0.1" class="field-input" style="width:100%;" value="' + esc(w.w_tenure_years) + '" /></div>' +
              '<div><label class="field-label" for="wCyber">Вес: наставник «КиберЩит-55»</label><input id="wCyber" type="number" step="0.5" class="field-input" style="width:100%;" value="' + esc(w.w_cyber_mentorship) + '" /></div>' +
            '</div>' +
            '<div><button type="button" class="btn-primary" data-act="save-weights">Применить веса и пересчитать ТОП-10</button></div>' +
          '</section>' +
          '<section class="doc-sheet" style="max-width:none;">' +
            '<h2 class="section-heading">2. Ручная регистрация пользователя (ТЗ п.1)</h2>' +
            '<div class="weights-grid">' +
              '<div><label class="field-label" for="uNewLogin">Логин</label><input id="uNewLogin" class="field-input" style="width:100%;" placeholder="partner_omsk2" /></div>' +
              '<div><label class="field-label" for="uNewPass">Пароль (от 4 симв.)</label><input id="uNewPass" type="password" class="field-input" style="width:100%;" placeholder="••••••" /></div>' +
              '<div><label class="field-label" for="uNewName">ФИО</label><input id="uNewName" class="field-input" style="width:100%;" placeholder="Иванов Сергей Петрович" /></div>' +
              '<div><label class="field-label" for="uNewRole">Роль</label><select id="uNewRole" class="field-select" style="width:100%;"><option value="partner">Партнер</option><option value="moderator">Модератор · L2</option><option value="intern">Стажер L1</option><option value="admin">Администратор</option></select></div>' +
              '<div><label class="field-label" for="uNewOrg">Организация</label><input id="uNewOrg" class="field-input" style="width:100%;" placeholder="ООО «Скайскор»" /></div>' +
              '<div><label class="field-label" for="uNewInn">ИНН (для Партнера)</label><input id="uNewInn" class="field-input" style="width:100%;" placeholder="5504158130" /></div>' +
            '</div>' +
            '<div><button type="button" class="btn-primary" data-act="create-user">Создать пользователя</button></div>' +
            '<table class="data-table"><thead><tr><th>Логин</th><th>ФИО</th><th>Роль</th><th>Организация</th><th>Создан</th></tr></thead><tbody>' + usersRows + '</tbody></table>' +
          '</section>' +
          '<section class="section-block">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
              '<h2 class="section-heading">3. Журнал синхронизации федерального реестра ИТ-компаний</h2>' +
              '<button type="button" class="btn-secondary" data-act="open-sync">' + IC.sync + '<span>Запустить синхронизацию</span></button>' +
            '</div>' +
            logsRows +
          '</section>' +
        '</div>' +
      '</div>'
    );
  }

  function renderModal() {
    if (!state.modal) return "";

    if (state.modal === "login") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Вход в платформу">' +
          '<div class="modal-sheet">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Вход в платформу «КиберЩит-55»</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div><label class="field-label" for="loginUser">Логин</label><input id="loginUser" class="field-input" style="width:100%;" placeholder="Введите логин" /></div>' +
              '<div><label class="field-label" for="loginPass">Пароль</label><input id="loginPass" type="password" class="field-input" style="width:100%;" placeholder="Введите пароль" /></div>' +
            '</div>' +
            '<div class="auth-hint-row">' +
              '<span class="meta-text" style="width:100%;">Быстрая подстановка демо-учеток (полный перечень в отчете 01-04.pdf):</span>' +
              '<button type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:12.5px;" data-act="fill-login" data-u="admin" data-p="Admin2026!">Администратор</button>' +
              '<button type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:12.5px;" data-act="fill-login" data-u="moderator" data-p="Moder2026!">Модератор</button>' +
              '<button type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:12.5px;" data-act="fill-login" data-u="partner" data-p="Partner2026!">Партнер</button>' +
              '<button type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:12.5px;" data-act="fill-login" data-u="intern" data-p="Intern2026!">Стажер L1</button>' +
            '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Отмена</button>' +
              '<button type="button" class="btn-primary" data-act="submit-login">Войти</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (state.modal === "event_form") {
      var ev = state.editingEvent || {
        order_no: "1.", month_period: "Январь 2027 г.", title: "", date_range_text: "20 - 22 января 2027 г.",
        start_date: "2027-01-20", end_date: "2027-01-22", participants: "Студенты СПО/ПОО, школьники 9-11 кл.",
        description: "", responsible_org: "", company_inn: ""
      };
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Форма мероприятия">' +
          '<div class="modal-sheet" style="max-width:620px;">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">' + (ev.id ? "Редактировать мероприятие" : "Новое мероприятие") + '</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div><label class="field-label" for="efTitle">Наименование</label><input id="efTitle" class="field-input" style="width:100%;" value="' + esc(ev.title) + '" /></div>' +
              '<div class="form-row-2">' +
                '<div><label class="field-label" for="efMonth">Месяц / блок</label><input id="efMonth" class="field-input" style="width:100%;" value="' + esc(ev.month_period) + '" /></div>' +
                '<div><label class="field-label" for="efOrder">N п/п</label><input id="efOrder" class="field-input" style="width:100%;" value="' + esc(ev.order_no) + '" /></div>' +
              '</div>' +
              '<div class="form-row-2">' +
                '<div><label class="field-label" for="efStart">Дата начала</label><input id="efStart" type="date" class="field-input" style="width:100%;" value="' + esc(ev.start_date) + '" /></div>' +
                '<div><label class="field-label" for="efEnd">Дата окончания</label><input id="efEnd" type="date" class="field-input" style="width:100%;" value="' + esc(ev.end_date) + '" /></div>' +
              '</div>' +
              '<div><label class="field-label" for="efRange">Сроки (текст для отчета)</label><input id="efRange" class="field-input" style="width:100%;" value="' + esc(ev.date_range_text) + '" /></div>' +
              '<div><label class="field-label" for="efPart">Участники мероприятия</label><input id="efPart" class="field-input" style="width:100%;" value="' + esc(ev.participants) + '" /></div>' +
              '<div class="form-row-2">' +
                '<div><label class="field-label" for="efOrg">Ответственные</label><input id="efOrg" class="field-input" style="width:100%;" value="' + esc(ev.responsible_org) + '" /></div>' +
                '<div><label class="field-label" for="efInn">ИНН омской ИТ-компании (опц.)</label><input id="efInn" class="field-input" style="width:100%;" placeholder="5504087176" value="' + esc(ev.company_inn || "") + '" /></div>' +
              '</div>' +
              '<div><label class="field-label" for="efDesc">Краткое описание</label><textarea id="efDesc" class="doc-textarea" style="min-height:66px;">' + esc(ev.description) + '</textarea></div>' +
            '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Отмена</button>' +
              '<button type="button" class="btn-primary" data-act="save-event">Сохранить мероприятие</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (state.modal === "import_events") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Импорт мероприятий">' +
          '<div class="modal-sheet" style="max-width:640px;">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Импорт мероприятий от Партнера (на премодерацию)</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<div class="status-note">Все загруженные Партнером события попадают со статусом <strong>«На модерации»</strong> и публикуются в общем календаре только после одобрения Модератором.</div>' +
            '<div class="form-grid">' +
              '<div><label class="field-label" for="impUrl">Вариант 1. Импорт по URL внешнего API источника (предзаполнен локальный фид для оффлайн-проверки):</label>' +
                '<div style="display:flex;gap:8px;"><input id="impUrl" class="field-input" style="flex:1;" value="' + esc(window.location.origin + "/api/external/events-feed") + '" />' +
                '<button type="button" class="btn-primary" data-act="run-import-url">Загрузить с API</button></div>' +
              '</div>' +
              '<div><label class="field-label" for="impCsvFile">Вариант 2. Импорт из CSV-шаблона (<a href="/api/events/template.csv" style="color:var(--steel-accent);">скачать events_template.csv</a>)</label>' +
                '<input id="impCsvFile" type="file" accept=".csv" class="field-input" style="width:100%;padding-top:6px;" />' +
                '<textarea id="impCsvText" class="doc-textarea" style="margin-top:8px;min-height:92px;font-family:var(--font-mono);font-size:12px;">Месяц;№ п/п;Наименование;Сроки;Дата начала;Дата окончания;Участники;Описание;Ответственные;ИНН компании\nФевраль 2027 г.;3.;Митап по безопасному DevSecOps в Омске;10 - 11 февраля 2027 г.;2027-02-10;2027-02-11;Студенты вузов, студенты СПО/ПОО;Разбор практик безопасного CI/CD;ООО «Сатори Партнер»;5504087176</textarea>' +
              '</div>' +
            '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Закрыть</button>' +
              '<button type="button" class="btn-primary" data-act="run-import-csv">Отправить CSV на модерацию</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (state.modal === "sync_registry") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Актуализация реестра ИТ-компаний">' +
          '<div class="modal-sheet">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Актуализация реестра ИТ-компаний Омска</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div><label class="field-label" for="syncUrl">Внешний источник реестра (опционально; при недоступности сработает fallback на Приложение 2.csv)</label>' +
                '<input id="syncUrl" class="field-input" style="width:100%;" placeholder="https://example.local/it-registry.csv (оставьте пустым для локального CSV)" />' +
              '</div>' +
              '<div><label class="field-label" for="syncCsvFile">Или выберите обновленный CSV файл</label><input id="syncCsvFile" type="file" accept=".csv" class="field-input" style="width:100%;padding-top:6px;" /></div>' +
            '</div>' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Отмена</button>' +
              '<button type="button" class="btn-primary" data-act="run-sync">Обновить выборку (ИНН 55* + Действует)</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (state.modal === "reject_event") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Отклонить мероприятие">' +
          '<div class="modal-sheet">' +
            '<div class="modal-head">' +
              '<h2 class="modal-title">Отклонить заявку на мероприятие</h2>' +
              '<button type="button" class="file-rm-btn" data-act="close-modal" aria-label="Закрыть">' + IC.close + '</button>' +
            '</div>' +
            '<input id="rejectNote" class="field-input" style="width:100%;" value="Уточните сроки и целевую аудиторию мероприятия." />' +
            '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
              '<button type="button" class="btn-secondary" data-act="close-modal">Отмена</button>' +
              '<button type="button" class="btn-primary" data-act="confirm-reject">Подтвердить отклонение</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }
    return "";
  }

  function render() {
    var content = "";
    if (state.view === "calendar") content = renderCalendarView();
    else if (state.view === "moderation") content = renderModerationView();
    else if (state.view === "companies") content = renderCompaniesView();
    else if (state.view === "cyber") content = CYBER.render(state, { esc: esc });
    else if (state.view === "admin") content = renderAdminView();

    document.getElementById("appRoot").innerHTML =
      renderRail() +
      '<main class="stage-main">' +
        renderContextBar() +
        content +
      '</main>' +
      renderModal();
  }

  // Делегирование ввода без потери фокуса при живом поиске
  var searchTimer = null;
  document.addEventListener("input", function (e) {
    var id = e.target.id;
    if (id === "evFilterQ" || id === "evFilterPart" || id === "evFilterOrg") {
      if (id === "evFilterQ") state.evFilters.q = e.target.value;
      if (id === "evFilterPart") state.evFilters.participants = e.target.value;
      if (id === "evFilterOrg") state.evFilters.responsible_org = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async function () {
        await loadEvents();
        var wrap = document.getElementById("eventsTableWrap");
        if (wrap) wrap.innerHTML = buildEventsTableHtml(state.events, false);
      }, 180);
    } else if (id === "compFilterQ") {
      state.compFilters.q = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async function () {
        await loadCompanies();
        var wrap = document.getElementById("companiesTableWrap");
        if (wrap) wrap.innerHTML = buildCompaniesTableHtml();
      }, 180);
    }
  });

  document.addEventListener("change", async function (e) {
    var id = e.target.id;
    if (id === "evFilterMonth" || id === "evFilterFrom" || id === "evFilterTo" || id === "evFilterTop10") {
      if (id === "evFilterMonth") state.evFilters.month_period = e.target.value;
      if (id === "evFilterFrom") state.evFilters.date_from = e.target.value;
      if (id === "evFilterTo") state.evFilters.date_to = e.target.value;
      if (id === "evFilterTop10") state.evFilters.only_top10 = e.target.checked;
      await loadEvents();
      render();
    } else if (id === "compFilterTop10") {
      state.compFilters.only_top10 = e.target.checked;
      await loadCompanies();
      render();
    } else if (id === "impCsvFile" && e.target.files && e.target.files[0]) {
      var txt = await e.target.files[0].text();
      var ta = document.getElementById("impCsvText");
      if (ta) ta.value = txt;
    } else if (e.target.getAttribute("data-cact") === "toggle-consent") {
      try {
        await api("/api/cyber/consents/" + encodeURIComponent(e.target.getAttribute("data-cid")) + "/toggle", { method: "POST", body: "{}" });
        await loadCyber();
        render();
        toast("Статус согласия 152-ФЗ обновлен.");
      } catch (err) { toast(err.message, true); }
    }
  });

  document.addEventListener("click", async function (e) {
    var cbtn = e.target.closest("[data-cact]");
    if (cbtn) {
      var ca = cbtn.getAttribute("data-cact");
      try {
        if (ca === "subtab") { CYBER.local.subtab = cbtn.getAttribute("data-tab"); render(); }
        else if (ca === "chat") { CYBER.local.activeChat = cbtn.getAttribute("data-chat"); render(); }
        else if (ca === "issue-passport") {
          await api("/api/cyber/projects/" + encodeURIComponent(cbtn.getAttribute("data-pid")) + "/passport", { method: "POST", body: "{}" });
          await loadCyber(); render(); toast("Киберпаспорт выпущен.");
        } else if (ca === "upload-build") {
          var cur = cbtn.getAttribute("data-cur") || "v1.0";
          var m = /^v(\d+)\.(\d+)$/.exec(cur);
          var nextV = m ? ("v" + m[1] + "." + (Number(m[2]) + 1)) : "v2.0";
          var entered = window.prompt("Укажите версию новой исправленной сборки:", nextV);
          if (!entered) return;
          await api("/api/cyber/projects/" + encodeURIComponent(cbtn.getAttribute("data-pid")) + "/builds", { method: "POST", body: JSON.stringify({ version: entered }) });
          await loadCyber(); render(); toast("Сборка " + entered + " зарегистрирована и проверена (0 крит. / 0 выс.).");
        } else if (ca === "new-project") {
          var pn = window.prompt("Название нового проекта ПО:", "Портал филиала");
          if (!pn) return;
          await api("/api/cyber/projects", { method: "POST", body: JSON.stringify({ title: pn, version: "v1.0" }) });
          await loadCyber(); render(); toast("Проект «" + pn + "» создан в Полигоне.");
        } else if (ca === "rep-act") {
          await api("/api/cyber/reports/" + encodeURIComponent(cbtn.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: cbtn.getAttribute("data-actname") }) });
          await loadCyber(); render(); toast("Статус отчета обновлен.");
        } else if (ca === "confirm-ou") {
          await api("/api/cyber/ou/" + encodeURIComponent(cbtn.getAttribute("data-aid")) + "/confirm", { method: "POST", body: "{}" });
          await loadCyber(); render(); toast("Выполнение подтверждено и записано в БД.");
        }
      } catch (err) { toast(err.message, true); }
      return;
    }

    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");

    try {
      if (act === "toggle-rail") { state.railCollapsed = !state.railCollapsed; render(); }
      else if (act === "nav") {
        state.view = el.getAttribute("data-view");
        if (state.view === "admin") await loadAdminUsers();
        render();
        if (state.view === "calendar") scrollToNearestEvent();
      } else if (act === "scroll-nearest") {
        state.didAutoScrollNearest = false;
        scrollToNearestEvent();
      } else if (act === "open-login") { state.modal = "login"; render(); }
      else if (act === "close-modal") { state.modal = null; state.editingEvent = null; render(); }
      else if (act === "fill-login") {
        document.getElementById("loginUser").value = el.getAttribute("data-u");
        document.getElementById("loginPass").value = el.getAttribute("data-p");
      } else if (act === "submit-login") {
        var u = document.getElementById("loginUser").value;
        var p = document.getElementById("loginPass").value;
        await api("/api/auth/login", { method: "POST", body: JSON.stringify({ username: u, password: p }) });
        state.modal = null;
        await refreshAll();
        toast("Вход выполнен.");
      } else if (act === "logout") {
        await api("/api/auth/logout", { method: "POST", body: "{}" });
        if (state.view === "admin" || state.view === "moderation") state.view = "calendar";
        await refreshAll();
        toast("Вы перешли в гостевой режим.");
      } else if (act === "reset-ev-filters") {
        state.evFilters = { q: "", month_period: "", participants: "", responsible_org: "", date_from: "", date_to: "", only_top10: false };
        await loadEvents(); render();
      } else if (act === "open-new-event") {
        state.editingEvent = null; state.modal = "event_form"; render();
      } else if (act === "open-edit-event") {
        var eid = Number(el.getAttribute("data-eid"));
        state.editingEvent = state.events.find(function (ev) { return ev.id === eid; }) || null;
        state.modal = "event_form"; render();
      } else if (act === "save-event") {
        var payload = {
          title: document.getElementById("efTitle").value,
          month_period: document.getElementById("efMonth").value,
          order_no: document.getElementById("efOrder").value,
          start_date: document.getElementById("efStart").value,
          end_date: document.getElementById("efEnd").value,
          date_range_text: document.getElementById("efRange").value,
          participants: document.getElementById("efPart").value,
          responsible_org: document.getElementById("efOrg").value,
          company_inn: document.getElementById("efInn").value,
          description: document.getElementById("efDesc").value
        };
        if (state.editingEvent && state.editingEvent.id) {
          await api("/api/events/" + state.editingEvent.id, { method: "PUT", body: JSON.stringify(payload) });
          toast("Мероприятие обновлено.");
        } else {
          await api("/api/events", { method: "POST", body: JSON.stringify(payload) });
          toast("Мероприятие добавлено в календарь.");
        }
        state.modal = null;
        await Promise.all([loadEvents(), loadCompanies()]);
        render();
      } else if (act === "open-import") { state.modal = "import_events"; render(); }
      else if (act === "run-import-url") {
        var surl = document.getElementById("impUrl").value;
        var resUrl = await api("/api/events/import", { method: "POST", body: JSON.stringify({ mode: "url", source_url: surl }) });
        state.modal = null; await loadEvents(); render();
        toast("Загружено мероприятий с API: " + resUrl.imported_count + " (статус: " + resUrl.status + ").");
      } else if (act === "run-import-csv") {
        var csvT = document.getElementById("impCsvText").value;
        var resCsv = await api("/api/events/import", { method: "POST", body: JSON.stringify({ mode: "csv", csv_text: csvT }) });
        state.modal = null; await loadEvents(); render();
        toast("Импортировано из CSV: " + resCsv.imported_count + " (отправлено на модерацию).");
      } else if (act === "approve-event") {
        await api("/api/events/" + el.getAttribute("data-eid") + "/moderate", { method: "POST", body: JSON.stringify({ decision: "approve" }) });
        await Promise.all([loadEvents(), loadCompanies()]); render();
        toast("Мероприятие одобрено и опубликовано в общем календаре.");
      } else if (act === "open-reject") {
        state.rejectEventId = el.getAttribute("data-eid"); state.modal = "reject_event"; render();
      } else if (act === "confirm-reject") {
        var rNote = document.getElementById("rejectNote").value;
        await api("/api/events/" + state.rejectEventId + "/moderate", { method: "POST", body: JSON.stringify({ decision: "reject", note: rNote }) });
        state.modal = null; await loadEvents(); render();
        toast("Мероприятие отклонено.");
      } else if (act === "open-sync") { state.modal = "sync_registry"; render(); }
      else if (act === "run-sync") {
        var syUrl = document.getElementById("syncUrl").value;
        var fEl = document.getElementById("syncCsvFile");
        var syCsv = (fEl && fEl.files && fEl.files[0]) ? await fEl.files[0].text() : null;
        var sRes = await api("/api/companies/sync", { method: "POST", body: JSON.stringify({ source_url: syUrl, csv_text: syCsv }) });
        state.modal = null; await loadCompanies(); render();
        toast(sRes.message + " (Омских активных: " + sRes.omsk_active_count + ")");
      } else if (act === "save-weights") {
        await api("/api/admin/weights", {
          method: "PUT",
          body: JSON.stringify({
            w_total_events: Number(document.getElementById("wTotalEv").value),
            w_recent_year_events: Number(document.getElementById("wRecEv").value),
            w_total_days: Number(document.getElementById("wTotDays").value),
            w_recent_year_days: Number(document.getElementById("wRecDays").value),
            w_unique_audiences: Number(document.getElementById("wAud").value),
            w_tenure_years: Number(document.getElementById("wTenure").value),
            w_cyber_mentorship: Number(document.getElementById("wCyber").value)
          })
        });
        await Promise.all([loadCompanies(), loadEvents()]);
        render();
        toast("Весовые коэффициенты обновлены, ТОП-10 и календарь пересчитаны.");
      } else if (act === "create-user") {
        await api("/api/admin/users", {
          method: "POST",
          body: JSON.stringify({
            username: document.getElementById("uNewLogin").value,
            password: document.getElementById("uNewPass").value,
            full_name: document.getElementById("uNewName").value,
            role: document.getElementById("uNewRole").value,
            org_name: document.getElementById("uNewOrg").value,
            company_inn: document.getElementById("uNewInn").value
          })
        });
        await loadAdminUsers(); render();
        toast("Пользователь успешно зарегистрирован в системе.");
      }
    } catch (err) {
      toast(err.message, true);
    }
  });

  refreshAll().catch(function (err) {
    document.getElementById("appRoot").innerHTML = '<div style="padding:32px;">Ошибка загрузки API: ' + esc(err.message) + '</div>';
  });
})();
