/* Единый клиентский контроллер платформы «КиберЩит-55»:
   Региональный календарь ИТ-мероприятий, рейтинг ИТ-компаний Омской области
   и полная рабочая среда практики ИБ (W1-W5).
*/
(function () {
  var IC = window.CS_ICONS;
  var CS = window.CS_CYBER_STORE;
  var W15 = window.CS_W1_W5;

  var state = {
    view: "calendar", // calendar | companies | moderation | admin | w1 | w1_proj | w2 | w3 | w4 | w5
    railCollapsed: false,
    user: null,
    today: "2026-12-16",

    events: [],
    months: [],
    nearestEventId: null,
    pendingModerationCount: 0,
    evFilters: {
      q: "",
      month_period: "",
      participants: "",
      responsible_org: "",
      company_inn: "",
      date_from: "",
      date_to: "",
      only_top10: false,
      timeline: "" // "" | active | past
    },
    didAutoScrollNearest: false,
    aiNav: { open: false, audience: "Школьники", interest: "программирование и кибербезопасность", loading: false, result: null },

    companies: [],
    companiesTotal: 0,
    weights: null,
    syncLogs: [],
    compFilters: { q: "", only_top10: false },
    adminUsers: [],
    aiConfig: { configured: false, source: "none", key_hint: "", base_url: "https://polza.ai/api/v1", model: "openai/gpt-4o-mini" },

    modal: null,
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
    if (!res.ok) throw new Error(data.error || ("Ошибка HTTP " + res.status));
    return data;
  }

  function roleLabel(role) {
    return {
      admin: "Администратор",
      moderator: "Модератор · Эксперт L2",
      partner: "Партнер",
      intern: "Стажер L1",
      org_admin: "Админ ОУ-015"
    }[role] || "Гость";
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
    if (f.company_inn) p.set("company_inn", f.company_inn);
    if (f.date_from) p.set("date_from", f.date_from);
    if (f.date_to) p.set("date_to", f.date_to);
    if (f.only_top10) p.set("only_top10", "1");
    if (f.timeline) p.set("timeline", f.timeline);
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
    var res = await Promise.all([api("/api/admin/users"), api("/api/admin/ai-config")]);
    state.adminUsers = res[0].users || [];
    state.aiConfig = res[1] || state.aiConfig;
  }

  async function loadCyber() {
    if (!state.user) return;
    var d = await api("/api/cyber/state");
    CS.syncFromServer(d);
  }

  async function refreshAll(setHomeByRole) {
    await loadAuth();
    var tasks = [loadEvents(), loadCompanies()];
    if (state.user) tasks.push(loadCyber());
    await Promise.all(tasks);
    if (state.user && state.user.role === "admin") {
      await loadAdminUsers();
    }
    if (setHomeByRole && state.user) {
      if (state.user.role === "org_admin") state.view = "w5";
      else if (state.user.role === "intern") state.view = "w1";
      else if (state.user.role === "partner") state.view = "calendar";
      else if (state.user.role === "moderator") state.view = "w2";
      else if (state.user.role === "admin") state.view = "admin";
    }
    render();
    if (state.view === "calendar" && !state.didAutoScrollNearest) {
      scrollToNearestEvent();
    }
  }

  function scrollToNearestEvent() {
    var scroller = document.querySelector(".view-scroll");
    var el = document.querySelector('[data-nearest="true"]');
    if (scroller && el) {
      var top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 52;
      scroller.scrollTo({ top: Math.max(0, top), behavior: "instant" });
      state.didAutoScrollNearest = true;
    }
  }

  function recalcTechPx() {
    var shell = document.getElementById("appRoot");
    if (!shell) return;
    var railW = state.railCollapsed ? 72 : 304;
    var avail = Math.max(600, window.innerWidth - railW);
    CS.techPanelPx = Math.round(avail * (CS.techWidthPct / 100));
  }

  function renderRail() {
    var u = state.user;
    var role = u ? u.role : "guest";
    var col = state.railCollapsed;

    function navBtn(viewId, iconHtml, label, badge, isActiveOverride) {
      var active = typeof isActiveOverride === "boolean" ? isActiveOverride : (state.view === viewId);
      return (
        '<button type="button" class="rail-link ' + (active ? "active" : "") + '" data-act="nav" data-view="' + viewId + '" title="' + esc(label) + '">' +
          '<span class="rail-link-inner">' + iconHtml + (col ? "" : '<span>' + esc(label) + '</span>') + '</span>' +
          (!col && badge ? '<span class="rail-count">' + esc(badge) + '</span>' : '') +
        '</button>'
      );
    }

    var regionNav =
      navBtn("calendar", IC.calendar, "Календарь мероприятий", String(state.events.filter(function (e) { return e.status === "published"; }).length)) +
      navBtn("companies", IC.enterprise, "ИТ-компании Омска", "ТОП-10") +
      ((role === "moderator" || role === "admin")
        ? navBtn("moderation", IC.tasks, "На модерации", state.pendingModerationCount > 0 ? String(state.pendingModerationCount) : "")
        : "");

    var cyberNav = "";
    var projTreeHtml = "";
    if (u && role !== "org_admin") {
      var isFreeNew = state.view === "w1" && CS.activeChatId === "chat-new-free";
      cyberNav =
        '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-hairline);">' +
          navBtn("w1_new", IC.newChat, "Новый чат", "", isFreeNew) +
          navBtn("w2", IC.tasks, role === "partner" ? "Запросы на аудит" : "Задачи и смена", "") +
          navBtn("w3", IC.report, "Отчеты и паспорта", "") +
          (role !== "partner" ? navBtn("w4", IC.user, "Профиль и 152-ФЗ", "") : "") +
          ((role === "moderator" || role === "admin") ? navBtn("w5", IC.stand, "Кабинет ОУ-015", "") : "") +
        '</div>';

      if (!col) {
        var visibleProjs = role === "partner"
          ? CS.projects.filter(function (p) { return p.kind === "polygon"; })
          : CS.projects;
        var allChats = Object.keys(CS.chats).map(function (k) { return CS.chats[k]; });

        projTreeHtml = (
          '<div class="rail-tree">' +
            '<div class="rail-sec-row">' +
              '<button type="button" class="rail-sec-btn" data-csact="toggle-projects"><span>Проекты</span>' + (CS.projectsOpen ? IC.icon("chevronDown", 15) : IC.icon("chevronRight", 15)) + '</button>' +
              ((role === "partner" || role === "moderator" || role === "admin")
                ? '<button type="button" class="rail-mini-btn" data-csact="open-modal-project" title="Создать проект">' + IC.plus + '</button>'
                : '') +
            '</div>' +
            (CS.projectsOpen ? visibleProjs.map(function (p) {
              var exp = !!CS.expandedProjects[p.id];
              var pChats = allChats.filter(function (c) { return c.projectId === p.id; });
              var isProjOverviewActive = state.view === "w1_proj" && CS.activeProjectId === p.id;
              return (
                '<div class="rail-proj-group">' +
                  '<div class="rail-proj-head-row ' + (isProjOverviewActive ? "active" : "") + '">' +
                    '<button type="button" class="rail-mini-btn" data-csact="toggle-proj" data-proj="' + p.id + '" title="Свернуть/развернуть">' + (exp ? IC.folderOpen : IC.folder) + '</button>' +
                    '<button type="button" class="rail-proj-title-btn" data-csact="open-project" data-proj="' + p.id + '" title="' + esc(p.title) + '"><span class="rail-proj-title">' + esc(p.title) + '</span></button>' +
                  '</div>' +
                  (exp ? '<div class="rail-chat-list">' + pChats.map(function (c) {
                    var active = state.view === "w1" && CS.activeChatId === c.id;
                    return '<button type="button" class="rail-chat-item ' + (active ? "active" : "") + '" data-csact="open-chat" data-chat="' + c.id + '" title="' + esc(c.title) + '"><span class="rail-chat-title">' + esc(c.title) + '</span><span class="rail-meta-ver">' + esc(c.pinnedVersion) + '</span></button>';
                  }).join("") + '</div>' : '') +
                '</div>'
              );
            }).join("") : "") +
          '</div>'
        );
      }
    } else if (role === "org_admin") {
      cyberNav = '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-hairline);">' + navBtn("w5", IC.stand, "Кабинет ОУ-015", "") + '</div>';
    }

    var adminNav = role === "admin"
      ? '<div style="padding:6px 12px 4px;border-top:1px solid var(--border-hairline);">' + navBtn("admin", IC.settings, "Администрирование", "") + '</div>'
      : '';

    var footHtml = u ? (
      '<div class="rail-foot">' +
        '<span class="rail-avatar" title="' + esc(u.full_name) + '">' + esc((u.full_name || "U").slice(0, 2).toUpperCase()) + '</span>' +
        (col ? "" : (
          '<div class="rail-user-meta"><div class="rail-user-name">' + esc(u.full_name) + '</div><div class="rail-user-role">' + esc(roleLabel(u.role)) + '</div></div>' +
          '<button type="button" class="rail-icon-btn" data-act="logout" title="Выйти" aria-label="Выйти">' + IC.logout + '</button>'
        )) +
      '</div>'
    ) : (
      '<div class="rail-foot">' +
        (col
          ? '<button type="button" class="rail-icon-btn" data-act="open-login" title="Войти">' + IC.login + '</button>'
          : '<div class="rail-user-meta"><div class="rail-user-name">Гостевой режим</div><div class="rail-user-role">Открытый доступ</div></div><button type="button" class="btn-primary" style="height:34px;padding:0 12px;" data-act="open-login">' + IC.login + '<span>Войти</span></button>') +
      '</div>'
    );

    return (
      '<aside class="rail ' + (col ? "collapsed" : "") + '" aria-label="Навигация">' +
        '<div class="rail-head" style="' + (col ? "justify-content:center;padding:0;" : "") + '">' +
          (col ? "" : '<div class="rail-brand"><span class="rail-brand-mark">' + IC.brand + '</span><span>КиберЩит-55 · Омск</span></div>') +
          '<button type="button" class="rail-icon-btn" data-act="toggle-rail" title="' + (col ? "Развернуть" : "Свернуть") + '">' + (col ? IC.collapseRight : IC.collapseLeft) + '</button>' +
        '</div>' +
        '<nav class="rail-nav" style="' + (projTreeHtml ? "" : "flex:1;overflow-y:auto;") + '">' + regionNav + cyberNav + '</nav>' +
        projTreeHtml +
        adminNav +
        footHtml +
      '</aside>'
    );
  }

  function renderContextBar() {
    var u = state.user;
    var breadcrumb = {
      calendar: "Омская область · Календарь ИТ-мероприятий",
      companies: "Омская область · Реестр ИТ-компаний",
      moderation: "Омская область · Очередь модерации",
      admin: "Управление платформой · Пользователи и веса",
      w1: "Рабочая среда · Полигон и AI-SOC",
      w1_proj: "Рабочая среда · Проект и сборки",
      w2: "Рабочая среда · Задачи и смены",
      w3: "Рабочая среда · Отчеты и паспорта",
      w4: "Рабочая среда · Профиль и 152-ФЗ",
      w5: "Школа N15 (ОУ-015) · Состояние безопасности"
    }[state.view] || "КиберЩит-55";

    return (
      '<header class="context-bar" style="min-height:46px;padding:6px 24px;">' +
        '<div class="context-row">' +
          '<div class="context-meta-strip">' +
            '<span class="meta-text" style="font-weight:600;color:var(--ink-primary);">' + esc(breadcrumb) + '</span>' +
            '<span class="meta-sep">·</span>' +
            '<span class="meta-text">Дата: ' + esc(state.today) + ' (OMST)</span>' +
          '</div>' +
          '<div class="context-actions">' +
            '<span class="meta-text">' + esc(u ? (u.full_name + " · " + roleLabel(u.role)) : "Режим: Гость") + '</span>' +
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
      if (ev.is_demo) badges.push('<span class="tag-inline demo">Демо-данные</span>');
      if (ev.status === "pending_moderation") badges.push('<span class="tag-inline pending">На модерации</span>');
      if (ev.status === "rejected") badges.push('<span class="tag-inline rejected">Отклонено</span>');

      var timeTxt = ev.timeline_state === "current" ? "Идет сейчас" : (ev.timeline_state === "past" ? "Завершено" : "Предстоящее");

      var actBtns = "";
      if (showModerationActions && canEdit && ev.status === "pending_moderation") {
        actBtns = '<div style="display:flex;gap:6px;"><button type="button" class="btn-primary" style="height:32px;padding:0 10px;" data-act="approve-event" data-eid="' + ev.id + '">Одобрить</button><button type="button" class="btn-secondary" style="height:32px;padding:0 10px;" data-act="open-reject" data-eid="' + ev.id + '">Отклонить</button></div>';
      } else if (canEdit) {
        actBtns = '<button type="button" class="btn-link" data-act="open-edit-event" data-eid="' + ev.id + '">Изменить</button>';
      }

      return (
        '<tr class="' + rowCls + '" ' + (isNearest ? 'data-nearest="true"' : '') + '>' +
          '<td style="white-space:nowrap;"><span class="meta-text">' + esc(ev.month_period) + '</span><div class="meta-text">N ' + esc(ev.order_no) + ' · ' + timeTxt + '</div></td>' +
          '<td>' +
            '<div style="font-weight:600;color:var(--ink-primary);">' + esc(ev.title) + '</div>' +
            (badges.length ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:5px;">' + badges.join("") + '</div>' : '') +
            '<div class="meta-text" style="margin-top:4px;">' + esc(ev.description) + '</div>' +
          '</td>' +
          '<td style="white-space:nowrap;"><div>' + esc(ev.date_range_text) + '</div><div class="meta-text">' + esc(ev.start_date) + ' (' + ev.duration_days + ' дн.)</div></td>' +
          '<td>' + esc(ev.participants) + '</td>' +
          '<td><div>' + esc(ev.responsible_org) + '</div>' + (ev.company_name ? '<div class="meta-text">Реестр: ' + esc(ev.company_name) + '</div>' : '') + '</td>' +
          (canEdit ? '<td>' + actBtns + '</td>' : '') +
        '</tr>'
      );
    }).join("");

    return (
      '<table class="data-table"><thead><tr><th>Период / статус</th><th>Мероприятие</th><th>Сроки</th><th>Участники</th><th>Ответственные</th>' + (canEdit ? '<th>Действия</th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table>'
    );
  }

  function renderCalendarView() {
    var role = state.user ? state.user.role : "guest";
    var f = state.evFilters;
    var monthOpts = state.months.map(function (m) {
      return '<option value="' + esc(m) + '" ' + (f.month_period === m ? "selected" : "") + '>' + esc(m) + '</option>';
    }).join("");

    var actionsHtml = '<button type="button" class="btn-secondary" data-act="toggle-ai-nav">AI-навигатор</button> <button type="button" class="btn-secondary" data-act="scroll-nearest">К ближайшему событию</button>';
    if (role === "partner") {
      actionsHtml += ' <button type="button" class="btn-secondary" data-act="open-import">' + IC.download + '<span>Импорт (CSV / API)</span></button>';
    }
    if (role === "moderator" || role === "admin") {
      actionsHtml += ' <button type="button" class="btn-primary" data-act="open-new-event">' + IC.plus + '<span>Добавить мероприятие</span></button>';
    }

    var aiNavHtml = "";
    if (state.aiNav.open) {
      var resAi = state.aiNav.result;
      aiNavHtml = (
        '<section class="doc-sheet" style="max-width:none;margin-bottom:12px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '<strong>AI-подбор траектории ИТ-образования (Омский регион)</strong>' +
            '<span class="meta-text">' + (resAi ? (resAi.mode === "polza_ai" ? "Polza AI · " + esc(resAi.model) : "Локальный подборщик без ключа") : "Готово к подбору") + '</span>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">' +
            '<div style="min-width:190px;flex:1;"><label class="field-label" for="aiNavAud">Ваш профиль</label><select id="aiNavAud" class="field-select" style="width:100%;"><option ' + (state.aiNav.audience === "Школьники" ? "selected" : "") + ' value="Школьники">Школьник</option><option ' + (state.aiNav.audience === "ПОО" ? "selected" : "") + ' value="ПОО">Студент колледжа (СПО/ПОО)</option><option ' + (state.aiNav.audience === "ООВО" ? "selected" : "") + ' value="ООВО">Студент вуза (ООВО)</option><option ' + (state.aiNav.audience === "Специалисты" ? "selected" : "") + ' value="Специалисты">ИТ/ИБ-специалист</option></select></div>' +
            '<div style="min-width:260px;flex:2;"><label class="field-label" for="aiNavInt">Интересы и цель</label><input id="aiNavInt" class="field-input" style="width:100%;" value="' + esc(state.aiNav.interest) + '" placeholder="Python, веб-разработка, безопасность, ИИ..." /></div>' +
            '<button type="button" class="btn-primary" data-act="run-ai-nav" ' + (state.aiNav.loading ? "disabled" : "") + '>' + (state.aiNav.loading ? "Подбор..." : "Подобрать") + '</button>' +
          '</div>' +
          (resAi ? (
            '<div class="status-note ok" style="margin-top:8px;">' +
              '<div class="ai-md">' + (window.CS_RENDER_MD ? window.CS_RENDER_MD(resAi.summary, esc) : esc(resAi.summary)) + '</div>' +
              '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">' +
                (resAi.recommended_events || []).map(function (re) {
                  return '<button type="button" class="btn-secondary" style="height:28px;font-size:12px;" data-act="jump-ev-title" data-title="' + esc(re.title) + '">' + esc(re.date_range_text) + ' · ' + esc(re.title.slice(0, 48)) + '</button>';
                }).join("") +
              '</div>' +
            '</div>'
          ) : '') +
        '</section>'
      );
    }

    var audChips = [
      { label: "Все группы", val: "" },
      { label: "Школьники", val: "школь" },
      { label: "Студенты СПО/ПОО", val: "поо" },
      { label: "Студенты вузов", val: "вуз" },
      { label: "Специалисты", val: "специал" }
    ];

    return (
      '<div class="view-scroll">' +
        '<div class="view-container-wide">' +
          '<div class="view-header-row">' +
            '<div>' +
              '<h1 class="view-h1">Календарный план мероприятий ИТ и ИТ-образования</h1>' +
              '<p class="view-lead">Единый график региональных мероприятий. Автоматически позиционируется на ближайшем по дате событии; часть записей текущего года отмечена как демонстрационная выборка.</p>' +
            '</div>' +
            '<div class="clean-row-actions">' + actionsHtml + '</div>' +
          '</div>' +
          '<div class="filter-bar">' +
            '<div class="filter-field"><label class="field-label" for="evFilterQ">Поиск</label><input id="evFilterQ" class="field-input" placeholder="Название, описание, участники..." value="' + esc(f.q) + '" /></div>' +
            '<div class="filter-field"><label class="field-label" for="evFilterMonth">Период</label><select id="evFilterMonth" class="field-select"><option value="">Все периоды</option>' + monthOpts + '</select></div>' +
            '<div class="filter-field"><label class="field-label" for="evFilterPart">Участники</label><input id="evFilterPart" class="field-input" placeholder="Школьники, СПО, вузы..." value="' + esc(f.participants) + '" /></div>' +
            '<div class="filter-field"><label class="field-label" for="evFilterOrg">Организатор</label><input id="evFilterOrg" class="field-input" placeholder="Компания или ведомство..." value="' + esc(f.responsible_org) + '" /></div>' +
            '<div class="filter-field"><label class="field-label" for="evFilterFrom">Дата с</label><input id="evFilterFrom" type="date" class="field-input" value="' + esc(f.date_from) + '" /></div>' +
            '<div class="filter-field"><label class="field-label" for="evFilterTo">Дата по</label><input id="evFilterTo" type="date" class="field-input" value="' + esc(f.date_to) + '" /></div>' +
            '<div class="filter-subrow">' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
                '<div class="segmented-control" role="tablist">' +
                  '<button type="button" class="seg-opt ' + (f.timeline === "" ? "active" : "") + '" data-act="set-timeline" data-tl="">Все мероприятия</button>' +
                  '<button type="button" class="seg-opt ' + (f.timeline === "active" ? "active" : "") + '" data-act="set-timeline" data-tl="active">Текущие и предстоящие</button>' +
                  '<button type="button" class="seg-opt ' + (f.timeline === "past" ? "active" : "") + '" data-act="set-timeline" data-tl="past">Завершенные</button>' +
                '</div>' +
                audChips.map(function (ch) {
                  var activeAud = f.participants.toLowerCase() === ch.val;
                  return '<button type="button" class="btn-secondary" style="height:28px;padding:0 9px;font-size:12px;' + (activeAud ? 'background:var(--ink-primary);color:#fff;border-color:var(--ink-primary);' : '') + '" data-act="quick-aud" data-aud="' + esc(ch.val) + '">' + esc(ch.label) + '</button>';
                }).join("") +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:14px;">' +
                '<label class="consent-toggle"><input type="checkbox" id="evFilterTop10" ' + (f.only_top10 ? "checked" : "") + ' /><span>Только особо рекомендуемые (ТОП-10)</span></label>' +
                '<button type="button" class="btn-ghost" style="height:32px;" data-act="reset-ev-filters">Сбросить фильтры</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          aiNavHtml +
          '<div id="eventsTableWrap">' + buildEventsTableHtml(state.events, false) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderModerationView() {
    var pending = state.events.filter(function (e) { return e.status === "pending_moderation"; });
    return (
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row"><div><h1 class="view-h1">Заявки партнеров на модерации</h1><p class="view-lead">Загруженные из внешних источников мероприятия публикуются в общем календаре после проверки модератором.</p></div></div>' +
        (pending.length ? buildEventsTableHtml(pending, true) : '<div class="status-note ok">Очередь модерации пуста. Все одобренные мероприятия уже в общем календаре.</div>') +
      '</div></div>'
    );
  }

  function buildCompaniesTableHtml() {
    if (!state.companies.length) return '<div class="status-note">Компаний по вашему запросу не найдено.</div>';
    var rows = state.companies.map(function (c) {
      var ogrnTxt = c.ogrn
        ? ('ОГРН: ' + esc(c.ogrn))
        : 'ОГРН: округлен в источнике (не указан полностью)';
      return (
        '<tr class="' + (c.is_top10 ? "company-row-top10" : "") + '">' +
          '<td style="white-space:nowrap;">' +
            (c.is_top10
              ? '<span class="rank-top10">#' + c.rank + '</span><span class="rank-top10-sub">ТОП-10</span>'
              : '<span class="meta-text" style="font-weight:600;">#' + c.rank + '</span>') +
          '</td>' +
          '<td>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<div style="font-weight:600;color:var(--ink-primary);">' + esc(c.name) + '</div>' +
              (c.total_events || c.planned_events
                ? '<button type="button" class="btn-link" data-act="company-events" data-inn="' + esc(c.inn) + '" data-org="' + esc(c.name) + '">Мероприятия (' + (c.total_events + c.planned_events) + ') →</button>'
                : '') +
            '</div>' +
            '<div class="meta-text">ИНН: <code>' + esc(c.inn) + '</code> · ' + ogrnTxt + ' · Аккредитация от ' + esc(c.decision_date || "-") + (c.decision_number ? ' (' + esc(c.decision_number) + ')' : '') + (c.cyber_mentorship ? ' · Практика КиберЩит-55: ' + c.cyber_mentorship : '') + '</div>' +
          '</td>' +
          '<td style="white-space:nowrap;"><strong>' + c.total_events + '</strong> <span class="meta-text">(за год: ' + c.recent_year_events + (c.planned_events ? ', план: ' + c.planned_events : '') + ')</span></td>' +
          '<td style="white-space:nowrap;"><strong>' + c.total_days + '</strong> <span class="meta-text">(за год: ' + c.recent_year_days + ')</span></td>' +
          '<td style="white-space:nowrap;">' + c.unique_audiences + '</td>' +
          '<td style="white-space:nowrap;">' + c.tenure_years + ' л.</td>' +
          '<td style="white-space:nowrap;"><strong style="font-size:15.5px;">' + c.score.toFixed(1) + '</strong></td>' +
        '</tr>'
      );
    }).join("");

    return (
      '<table class="data-table"><thead><tr><th>Место</th><th>Организация (ИНН 55* · Действует)</th><th>Проведено мероприятий</th><th>Дней</th><th>Аудиторий</th><th>Стаж аккред.</th><th>Индекс (0-100)</th></tr></thead><tbody>' + rows + '</tbody></table>'
    );
  }

  function renderCompaniesView() {
    var role = state.user ? state.user.role : "guest";
    var w = state.weights || {};
    return (
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row">' +
          '<div><h1 class="view-h1">Лучшие ИТ-компании Омской области</h1><p class="view-lead">Аккредитованные ИТ-организации региона со статусом «Действует». Всего в актуальной выборке: <strong>' + state.companiesTotal + '</strong>.</p></div>' +
          '<div class="clean-row-actions">' +
            ((role === "admin" || role === "moderator") ? '<button type="button" class="btn-secondary" data-act="open-sync">' + IC.sync + '<span>Актуализировать реестр</span></button>' : '') +
            (role === "admin" ? '<button type="button" class="btn-primary" data-act="nav" data-view="admin">Настроить веса рейтинга</button>' : '') +
          '</div>' +
        '</div>' +
        '<details class="rating-details">' +
          '<summary>Как рассчитывается рейтинг</summary>' +
          '<div class="rating-details-body">' +
            '<div>1. Учитываются только фактически начатые к текущей дате (<strong>' + esc(state.today) + '</strong>) опубликованные мероприятия; будущие запланированные события баллов не добавляют. На дату демонстрационного стенда текущие баллы отражают демонстрационную выборку Д-1..Д-13 (мероприятия официального плана Приложения 1 запланированы на 2027-2028 гг.).</div>' +
            '<div>2. Каждый из 6 показателей перед умножением на вес нормализуется к шкале <code>[0..1]</code> делением на максимум среди компаний региона, чтобы длительность в днях не перевешивала количество событий. Итоговый индекс приведен к шкале <code>0-100</code>.</div>' +
            '<div>3. Стаж аккредитации рассчитывается строго по дате решения об аккредитации организации.</div>' +
            '<div>4. Действующие веса: всего событий (' + (w.w_total_events || 0) + '), за последние 365 дней (' + (w.w_recent_year_events || 0) + '), дней всего (' + (w.w_total_days || 0) + '), дней за год (' + (w.w_recent_year_days || 0) + '), охваченных аудиторий (' + (w.w_unique_audiences || 0) + '), стаж аккредитации (' + (w.w_tenure_years || 0) + '). Первые 10 компаний выделяются как ТОП-10 региона.</div>' +
          '</div>' +
        '</details>' +
        '<div class="filter-bar" style="grid-template-columns:1fr auto;">' +
          '<div class="filter-field"><label class="field-label" for="compFilterQ">Поиск по названию или ИНН</label><input id="compFilterQ" class="field-input" placeholder="Например: Сатори, 5504..." value="' + esc(state.compFilters.q) + '" /></div>' +
          '<label class="consent-toggle" style="height:38px;"><input type="checkbox" id="compFilterTop10" ' + (state.compFilters.only_top10 ? "checked" : "") + ' /><span>Показать только ТОП-10</span></label>' +
        '</div>' +
        '<div id="companiesTableWrap">' + buildCompaniesTableHtml() + '</div>' +
      '</div></div>'
    );
  }

  function renderAdminView() {
    if (!state.user || state.user.role !== "admin") {
      return '<div class="view-scroll"><div class="view-container-wide"><div class="status-note crit">Доступ разрешен только Администратору системы.</div></div></div>';
    }
    var w = state.weights || {};
    var usersRows = state.adminUsers.map(function (u) {
      return '<tr><td><strong>' + esc(u.username) + '</strong></td><td>' + esc(u.full_name) + '</td><td>' + esc(roleLabel(u.role)) + '</td><td>' + esc(u.org_name || "-") + '</td><td>' + esc(u.created_at) + '</td></tr>';
    }).join("");

    return (
      '<div class="view-scroll"><div class="view-container-wide">' +
        '<div class="view-header-row"><div><h1 class="view-h1">Администрирование</h1><p class="view-lead">Управление учетными записями, параметрами нормализованного рейтинга и обновлением реестра компаний.</p></div></div>' +
        '<section class="doc-sheet" style="max-width:none;">' +
          '<h2 class="section-heading">Весовые коэффициенты рейтинга ИТ-компаний (нормализованная шкала 0-100)</h2>' +
          '<div class="weights-grid">' +
            '<div><label class="field-label" for="wTotalEv">Проведенных мероприятий</label><input id="wTotalEv" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_total_events) + '" /></div>' +
            '<div><label class="field-label" for="wRecEv">Мероприятий за 365 дней</label><input id="wRecEv" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_recent_year_events) + '" /></div>' +
            '<div><label class="field-label" for="wTotDays">Всего дней мероприятий</label><input id="wTotDays" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_total_days) + '" /></div>' +
            '<div><label class="field-label" for="wRecDays">Дней за 365 дней</label><input id="wRecDays" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_recent_year_days) + '" /></div>' +
            '<div><label class="field-label" for="wAud">Разных аудиторий</label><input id="wAud" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_unique_audiences) + '" /></div>' +
            '<div><label class="field-label" for="wTenure">Стаж аккредитации</label><input id="wTenure" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_tenure_years) + '" /></div>' +
            '<div><label class="field-label" for="wCyber">Доп. коэффициент наставничества</label><input id="wCyber" type="number" step="1" class="field-input" style="width:100%;" value="' + esc(w.w_cyber_mentorship) + '" /></div>' +
          '</div>' +
          '<div><button type="button" class="btn-primary" data-act="save-weights">Применить веса и пересчитать ТОП-10</button></div>' +
        '</section>' +
        '<section class="doc-sheet" style="max-width:none;">' +
          '<h2 class="section-heading">Регистрация пользователя</h2>' +
          '<div class="weights-grid">' +
            '<div><label class="field-label" for="uNewLogin">Логин</label><input id="uNewLogin" class="field-input" style="width:100%;" placeholder="partner_omsk2" /></div>' +
            '<div><label class="field-label" for="uNewPass">Пароль</label><input id="uNewPass" type="password" class="field-input" style="width:100%;" /></div>' +
            '<div><label class="field-label" for="uNewName">ФИО</label><input id="uNewName" class="field-input" style="width:100%;" /></div>' +
            '<div><label class="field-label" for="uNewRole">Роль</label><select id="uNewRole" class="field-select" style="width:100%;"><option value="partner">Партнер</option><option value="moderator">Модератор · Эксперт L2</option><option value="intern">Стажер L1</option><option value="org_admin">Админ ОУ</option><option value="admin">Администратор</option></select></div>' +
            '<div><label class="field-label" for="uNewOrg">Организация</label><input id="uNewOrg" class="field-input" style="width:100%;" /></div>' +
            '<div><label class="field-label" for="uNewInn">ИНН (для Партнера)</label><input id="uNewInn" class="field-input" style="width:100%;" /></div>' +
          '</div>' +
          '<div><button type="button" class="btn-primary" data-act="create-user">Создать пользователя</button></div>' +
          '<table class="data-table"><thead><tr><th>Логин</th><th>ФИО</th><th>Роль</th><th>Организация</th><th>Создан</th></tr></thead><tbody>' + usersRows + '</tbody></table>' +
        '</section>' +
        '<section class="doc-sheet" style="max-width:none;">' +
          '<h2 class="section-heading">Внешний ИИ-ассистент Polza AI (опционально для живого демо)</h2>' +
          '<div class="meta-text">Статус: <strong>' + (state.aiConfig.configured ? ('Подключен (' + esc(state.aiConfig.source) + ', ключ ' + esc(state.aiConfig.key_hint) + ')') : 'Не настроен (используется офлайн-эмулятор)') + '</strong>. В зачетном режиме <code>blind_no_ai</code> вызов ИИ заблокирован сервером (HTTP 403).</div>' +
          '<div class="weights-grid">' +
            '<div><label class="field-label" for="aiKeyInput">API-ключ Polza AI (не попадает в ZIP)</label><input id="aiKeyInput" type="password" class="field-input" style="width:100%;" placeholder="Введите новый ключ или оставьте пустым" /></div>' +
            '<div><label class="field-label" for="aiModelInput">Модель</label><input id="aiModelInput" class="field-input" style="width:100%;" value="' + esc(state.aiConfig.model || "openai/gpt-4o-mini") + '" /></div>' +
            '<div><label class="field-label" for="aiBaseUrlInput">Base URL</label><input id="aiBaseUrlInput" class="field-input" style="width:100%;" value="' + esc(state.aiConfig.base_url || "https://polza.ai/api/v1") + '" /></div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-act="save-ai-cfg">Сохранить настройки Polza AI</button><button type="button" class="btn-secondary" data-act="clear-ai-cfg">Отключить ключ</button></div>' +
        '</section>' +
        '<section class="section-block">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;"><h2 class="section-heading">Журнал обновления реестра</h2><button type="button" class="btn-secondary" data-act="open-sync">' + IC.sync + '<span>Обновить реестр</span></button></div>' +
          state.syncLogs.map(function (lg) {
            return '<div class="meta-text">' + esc(lg.synced_at) + ' · [' + esc(lg.source_type) + '] · ' + esc(lg.message) + ' (активных компаний: ' + lg.omsk_active_count + ')</div>';
          }).join("") +
        '</section>' +
      '</div></div>'
    );
  }

  function renderModal() {
    if (!state.modal) return "";
    if (state.modal === "login") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Вход"><div class="modal-sheet">' +
          '<div class="modal-head"><h2 class="modal-title">Вход в платформу «КиберЩит-55»</h2><button type="button" class="file-rm-btn" data-act="close-modal">' + IC.close + '</button></div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="loginUser">Логин</label><input id="loginUser" class="field-input" style="width:100%;" placeholder="Введите логин" /></div>' +
            '<div><label class="field-label" for="loginPass">Пароль</label><input id="loginPass" type="password" class="field-input" style="width:100%;" placeholder="Введите пароль" /></div>' +
          '</div>' +
          '<div class="auth-hint-row">' +
            '<span class="meta-text" style="width:100%;">Демо-доступ по ролям:</span>' +
            '<button type="button" class="btn-secondary" style="height:30px;padding:0 9px;font-size:12px;" data-act="fill-login" data-u="intern" data-p="Intern2026!">Стажер L1</button>' +
            '<button type="button" class="btn-secondary" style="height:30px;padding:0 9px;font-size:12px;" data-act="fill-login" data-u="moderator" data-p="Moder2026!">Модератор / Эксперт L2</button>' +
            '<button type="button" class="btn-secondary" style="height:30px;padding:0 9px;font-size:12px;" data-act="fill-login" data-u="partner" data-p="Partner2026!">Партнер</button>' +
            '<button type="button" class="btn-secondary" style="height:30px;padding:0 9px;font-size:12px;" data-act="fill-login" data-u="ou_admin" data-p="OmskOu2026!">Админ ОУ-015</button>' +
            '<button type="button" class="btn-secondary" style="height:30px;padding:0 9px;font-size:12px;" data-act="fill-login" data-u="admin" data-p="Admin2026!">Администратор</button>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-act="close-modal">Отмена</button><button type="button" class="btn-primary" data-act="submit-login">Войти</button></div>' +
        '</div></div>'
      );
    }
    if (state.modal === "event_form") {
      var ev = state.editingEvent || { order_no: "1.", month_period: "Январь 2027 г.", title: "", date_range_text: "20 - 22 января 2027 г.", start_date: "2027-01-20", end_date: "2027-01-22", participants: "Студенты СПО/ПОО", description: "", responsible_org: "", company_inn: "" };
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet" style="max-width:620px;">' +
          '<div class="modal-head"><h2 class="modal-title">' + (ev.id ? "Редактировать мероприятие" : "Новое мероприятие") + '</h2><button type="button" class="file-rm-btn" data-act="close-modal">' + IC.close + '</button></div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="efTitle">Наименование</label><input id="efTitle" class="field-input" style="width:100%;" value="' + esc(ev.title) + '" /></div>' +
            '<div class="form-row-2"><div><label class="field-label" for="efMonth">Период</label><input id="efMonth" class="field-input" style="width:100%;" value="' + esc(ev.month_period) + '" /></div><div><label class="field-label" for="efOrder">N п/п</label><input id="efOrder" class="field-input" style="width:100%;" value="' + esc(ev.order_no) + '" /></div></div>' +
            '<div class="form-row-2"><div><label class="field-label" for="efStart">Дата начала</label><input id="efStart" type="date" class="field-input" style="width:100%;" value="' + esc(ev.start_date) + '" /></div><div><label class="field-label" for="efEnd">Дата окончания</label><input id="efEnd" type="date" class="field-input" style="width:100%;" value="' + esc(ev.end_date) + '" /></div></div>' +
            '<div><label class="field-label" for="efRange">Сроки</label><input id="efRange" class="field-input" style="width:100%;" value="' + esc(ev.date_range_text) + '" /></div>' +
            '<div><label class="field-label" for="efPart">Участники</label><input id="efPart" class="field-input" style="width:100%;" value="' + esc(ev.participants) + '" /></div>' +
            '<div class="form-row-2"><div><label class="field-label" for="efOrg">Ответственные</label><input id="efOrg" class="field-input" style="width:100%;" value="' + esc(ev.responsible_org) + '" /></div><div><label class="field-label" for="efInn">ИНН компании</label><input id="efInn" class="field-input" style="width:100%;" value="' + esc(ev.company_inn || "") + '" /></div></div>' +
            '<div><label class="field-label" for="efDesc">Описание</label><textarea id="efDesc" class="doc-textarea" style="min-height:64px;">' + esc(ev.description) + '</textarea></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-act="close-modal">Отмена</button><button type="button" class="btn-primary" data-act="save-event">Сохранить</button></div>' +
        '</div></div>'
      );
    }
    if (state.modal === "import_events") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet" style="max-width:640px;">' +
          '<div class="modal-head"><h2 class="modal-title">Импорт мероприятий</h2><button type="button" class="file-rm-btn" data-act="close-modal">' + IC.close + '</button></div>' +
          '<div class="status-note">Загруженные мероприятия поступают на проверку модератору и публикуются в календаре после подтверждения.</div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="impUrl">Внешний API-источник</label><div style="display:flex;gap:8px;"><input id="impUrl" class="field-input" style="flex:1;" value="' + esc(window.location.origin + "/api/external/events-feed") + '" /><button type="button" class="btn-primary" data-act="run-import-url">Импорт с API</button></div></div>' +
            '<div><label class="field-label" for="impCsvFile">Файл CSV (<a href="/api/events/template.csv" style="color:var(--steel-accent);">скачать шаблон</a>)</label><input id="impCsvFile" type="file" accept=".csv" class="field-input" style="width:100%;padding-top:6px;" /><textarea id="impCsvText" class="doc-textarea" style="margin-top:8px;min-height:84px;font-family:var(--font-mono);font-size:12px;">Месяц;№ п/п;Наименование;Сроки;Дата начала;Дата окончания;Участники;Описание;Ответственные;ИНН компании\nФевраль 2027 г.;3.;Митап по безопасному DevSecOps;10 - 11 февраля 2027 г.;2027-02-10;2027-02-11;Студенты вузов, студенты СПО/ПОО;Разбор практик безопасного CI/CD;ООО «Сатори Партнер»;5504087176</textarea></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-act="close-modal">Закрыть</button><button type="button" class="btn-primary" data-act="run-import-csv">Отправить CSV на модерацию</button></div>' +
        '</div></div>'
      );
    }
    if (state.modal === "sync_registry") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet">' +
          '<div class="modal-head"><h2 class="modal-title">Обновление реестра ИТ-компаний</h2><button type="button" class="file-rm-btn" data-act="close-modal">' + IC.close + '</button></div>' +
          '<div class="form-grid">' +
            '<div><label class="field-label" for="syncUrl">URL источника (при недоступности используется локальный файл реестра)</label><input id="syncUrl" class="field-input" style="width:100%;" placeholder="Оставьте пустым для локального CSV" /></div>' +
            '<div><label class="field-label" for="syncCsvFile">Или выберите CSV-файл вручную</label><input id="syncCsvFile" type="file" accept=".csv" class="field-input" style="width:100%;padding-top:6px;" /></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-act="close-modal">Отмена</button><button type="button" class="btn-primary" data-act="run-sync">Обновить выборку</button></div>' +
        '</div></div>'
      );
    }
    if (state.modal === "reject_event") {
      return (
        '<div class="modal-backdrop" role="dialog" aria-modal="true"><div class="modal-sheet">' +
          '<div class="modal-head"><h2 class="modal-title">Отклонить заявку</h2><button type="button" class="file-rm-btn" data-act="close-modal">' + IC.close + '</button></div>' +
          '<input id="rejectNote" class="field-input" style="width:100%;" value="Уточните сроки и целевую аудиторию мероприятия." />' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="button" class="btn-secondary" data-act="close-modal">Отмена</button><button type="button" class="btn-primary" data-act="confirm-reject">Подтвердить</button></div>' +
        '</div></div>'
      );
    }
    return "";
  }

  function render() {
    recalcTechPx();
    var role = state.user ? state.user.role : "guest";
    var content = "";
    if (state.view === "calendar") content = renderCalendarView();
    else if (state.view === "moderation") content = renderModerationView();
    else if (state.view === "companies") content = renderCompaniesView();
    else if (state.view === "admin") content = renderAdminView();
    else if (state.view === "w1") content = W15.renderW1(CS, role, esc);
    else if (state.view === "w1_proj") content = W15.renderProjectOverview(CS, role, esc);
    else if (state.view === "w2") content = W15.renderW2(CS, role, esc);
    else if (state.view === "w3") content = W15.renderW3(CS, role, esc);
    else if (state.view === "w4") content = W15.renderW4(CS, esc);
    else if (state.view === "w5") content = W15.renderW5(CS, role, esc);

    document.getElementById("appRoot").innerHTML =
      renderRail() +
      '<main class="stage-main">' + renderContextBar() + content + '</main>' +
      renderModal() +
      W15.renderCyberModals(CS, esc);
  }

  document.addEventListener("mousedown", function (e) {
    if (e.target && e.target.id === "csSplitHandle") {
      CS.resizing = true;
      e.preventDefault();
    }
  });
  document.addEventListener("mousemove", function (e) {
    if (!CS.resizing) return;
    var split = document.querySelector(".w1-split");
    if (!split) return;
    var rect = split.getBoundingClientRect();
    var pct = Math.round(((rect.right - e.clientX) / rect.width) * 100);
    if (pct < 28) pct = 28;
    if (pct > 75) pct = 75;
    CS.techWidthPct = pct;
    CS.diffManualOverride = false;
    recalcTechPx();
    var panel = document.querySelector(".tech-panel");
    if (panel) panel.style.width = pct + "%";
  });
  document.addEventListener("mouseup", function () {
    if (CS.resizing) {
      CS.resizing = false;
      render();
    }
  });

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
      }, 160);
    } else if (id === "compFilterQ") {
      state.compFilters.q = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async function () {
        await loadCompanies();
        var wrap = document.getElementById("companiesTableWrap");
        if (wrap) wrap.innerHTML = buildCompaniesTableHtml();
      }, 160);
    } else if (id === "csPrompt") {
      var chat = CS.chats[CS.activeChatId];
      if (chat) chat.draft = e.target.value;
    } else if (id === "csLogSearch") {
      var c2 = CS.chats[CS.activeChatId];
      if (c2) {
        c2.logsQuery = e.target.value;
        render();
        var elS = document.getElementById("csLogSearch");
        if (elS) { elS.focus(); elS.setSelectionRange(elS.value.length, elS.value.length); }
      }
    } else if (id === "socPlanTxt") {
      var c3 = CS.chats["chat-soc-1042"];
      if (c3 && c3.socState) c3.socState.instructionDraft = e.target.value;
    }
  });

  document.addEventListener("change", async function (e) {
    var id = e.target.id;
    if (id === "evFilterMonth" || id === "evFilterFrom" || id === "evFilterTo" || id === "evFilterTop10") {
      if (id === "evFilterMonth") state.evFilters.month_period = e.target.value;
      if (id === "evFilterFrom") state.evFilters.date_from = e.target.value;
      if (id === "evFilterTo") state.evFilters.date_to = e.target.value;
      if (id === "evFilterTop10") state.evFilters.only_top10 = e.target.checked;
      await loadEvents(); render();
    } else if (id === "compFilterTop10") {
      state.compFilters.only_top10 = e.target.checked;
      await loadCompanies(); render();
    } else if (id === "csStandPreset") {
      CS.standPreset = e.target.value; render();
    } else if (id === "csPassportProj") {
      CS.activeProjectId = e.target.value; render();
    } else if (id === "impCsvFile" && e.target.files && e.target.files[0]) {
      var txt = await e.target.files[0].text();
      var ta = document.getElementById("impCsvText");
      if (ta) ta.value = txt;
    } else if (e.target.getAttribute("data-csact") === "toggle-consent") {
      try {
        await api("/api/cyber/consents/" + encodeURIComponent(e.target.getAttribute("data-cid")) + "/toggle", { method: "POST", body: "{}" });
        await loadCyber(); render(); toast("Статус согласия 152-ФЗ обновлен.");
      } catch (err) { toast(err.message, true); }
    } else if (e.target.getAttribute("data-csact") === "toggle-rubric") {
      try {
        var r = CS.reports.find(function (x) { return x.id === e.target.getAttribute("data-rid"); });
        if (r && r.examRubric) {
          r.examRubric[Number(e.target.getAttribute("data-idx"))].checked = e.target.checked;
          await api("/api/cyber/reports/" + encodeURIComponent(r.id) + "/action", { method: "POST", body: JSON.stringify({ action: "save_rubric", rubric: r.examRubric }) });
          await loadCyber(); render(); toast("Оценка сохранена в БД.");
        }
      } catch (err) { toast(err.message, true); }
    }
  });

  document.addEventListener("click", async function (e) {
    var csEl = e.target.closest("[data-csact]");
    if (csEl) {
      var csa = csEl.getAttribute("data-csact");
      var chat = CS.chats[CS.activeChatId];
      try {
        if (csa === "toggle-projects") CS.projectsOpen = !CS.projectsOpen;
        else if (csa === "toggle-proj") {
          var pid = csEl.getAttribute("data-proj");
          CS.expandedProjects[pid] = !CS.expandedProjects[pid];
        } else if (csa === "open-project") {
          CS.activeProjectId = csEl.getAttribute("data-proj");
          state.view = "w1_proj";
        } else if (csa === "open-chat") {
          CS.activeChatId = csEl.getAttribute("data-chat");
          CS.techFullscreen = false;
          CS.diffManualOverride = false;
          state.view = "w1";
        } else if (csa === "open-proj-chat") {
          var pid2 = csEl.getAttribute("data-proj");
          var pObj = CS.projects.find(function (x) { return x.id === pid2; });
          var newCid = "chat-" + Date.now();
          var lb = CS.getLatestBuild(pObj);
          CS.chats[newCid] = {
            id: newCid, projectId: pid2, pinnedVersion: lb ? lb.version : "v1.0",
            aiMode: "assisted", hasReport: false, title: "Проверка " + (lb ? lb.version : ""),
            analysisMode: "deep", attachments: [], draft: "", techMode: "collapsed",
            selectedFindingId: null, logsTab: "raw", logsQuery: "", logsSource: "all", logsPeriod: "09_10",
            expandedLogId: null, opStage: null, messages: []
          };
          CS.activeChatId = newCid;
          CS.expandedProjects[pid2] = true;
          state.view = "w1";
        } else if (csa === "open-finding") {
          chat.selectedFindingId = csEl.getAttribute("data-fid");
          chat.techMode = "finding";
          CS.techFullscreen = false;
          CS.diffManualOverride = false;
          CS.techWidthPct = chat.selectedFindingId === "f-jwt" ? 36 : 56;
        } else if (csa === "open-in-diff-editor") {
          CS.techWidthPct = 58;
          CS.diffViewMode = "split";
          CS.diffManualOverride = true;
          var ff = chat.messages.reduce(function (acc, m) { return acc || (m.findings || []).find(function (f) { return f.id === chat.selectedFindingId; }); }, null);
          if (ff) ff.detailKind = "diff";
        } else if (csa === "diff-mode") {
          CS.diffViewMode = csEl.getAttribute("data-dmode");
          CS.diffManualOverride = true;
        } else if (csa === "copy-diff") {
          CS.copiedDiff = true; toast("Дифф скопирован.");
        } else if (csa === "toggle-logs") {
          chat.techMode = chat.techMode === "logs" ? "collapsed" : "logs";
          CS.techWidthPct = 58;
        } else if (csa === "toggle-stand") {
          chat.techMode = chat.techMode === "stand" ? "collapsed" : "stand";
          CS.techWidthPct = 54;
        } else if (csa === "open-soc-plan") {
          chat.techMode = "soc_plan";
          CS.techWidthPct = 46;
        } else if (csa === "close-tech") {
          chat.techMode = "collapsed"; CS.techFullscreen = false;
        } else if (csa === "toggle-fullscreen") {
          CS.techFullscreen = !CS.techFullscreen;
        } else if (csa === "logs-tab") {
          chat.logsTab = csEl.getAttribute("data-tab");
        } else if (csa === "toggle-log-sort") {
          CS.logsSortAsc = !CS.logsSortAsc;
        } else if (csa === "toggle-log-row") {
          var lid = csEl.getAttribute("data-lid");
          chat.expandedLogId = chat.expandedLogId === lid ? null : lid;
        } else if (csa === "execute-stand-req") {
          var pStand = csEl.getAttribute("data-proj") || "proj-portal";
          var sProj = CS.projects.find(function (p) { return p.id === pStand; });
          var probe = await api("/api/cyber/stand/probe", { method: "POST", body: JSON.stringify({ project_id: pStand, version: sProj ? sProj.latestVersion : "", preset: CS.standPreset }) });
          CS.standLastResp = probe;
          toast("Запрос выполнен через локальный эмулятор стенда и сохранен в БД.");
        } else if (csa === "retest-project") {
          var rpId = csEl.getAttribute("data-proj");
          var rpVer = csEl.getAttribute("data-ver") || "";
          var rt = await api("/api/cyber/projects/" + encodeURIComponent(rpId) + "/retest", { method: "POST", body: JSON.stringify({ version: rpVer, evidence: "Подтвержденная повторная проверка сборки " + rpVer + " без открытых уязвимостей", open_crit: 0, open_high: 0 }) });
          await loadCyber();
          toast("Повторная проверка завершена (" + rt.run_id + "): уязвимости не найдены.");
        } else if (csa === "simulate-stand-err") {
          CS.errorActive = true;
        } else if (csa === "recover-error") {
          CS.errorActive = false; toast("Подключение к стенду восстановлено.");
        } else if (csa === "confirm-canary-s40") {
          chat.socState.canaryConfirmedS40 = true; toast("Проверка маяка S40 зафиксирована.");
        } else if (csa === "send-ou-plan") {
          chat.socState.instructionSentToOu = true; toast("Инструкция передана в кабинет ОУ-015.");
        } else if (csa === "attach-report" || csa === "sel-rep") {
          CS.activeReportId = csEl.getAttribute("data-rid");
          CS.w3Section = "doc";
          state.view = "w3";
        } else if (csa === "toggle-attach") { CS.attachOpen = !CS.attachOpen; CS.modeMenuOpen = false; }
        else if (csa === "toggle-mode-menu") { CS.modeMenuOpen = !CS.modeMenuOpen; CS.attachOpen = false; }
        else if (csa === "set-mode") { chat.analysisMode = csEl.getAttribute("data-mode"); CS.modeMenuOpen = false; }
        else if (csa === "add-file") {
          var fn = csEl.getAttribute("data-file");
          if (!chat.attachments.some(function (a) { return a.name === fn; })) chat.attachments.push({ name: fn, meta: csEl.getAttribute("data-meta") });
          CS.attachOpen = false;
        } else if (csa === "rm-file") { chat.attachments.splice(Number(csEl.getAttribute("data-idx")), 1); }
        else if (csa === "send-msg") {
          var ta = document.getElementById("csPrompt");
          var txt = (ta ? ta.value : chat.draft).trim();
          if (!txt) return;
          chat.draft = "";
          chat.messages.push({ id: "u-" + Date.now(), kind: "user", author: "Вы", time: "Сейчас", text: txt });
          if (chat.aiMode === "blind_no_ai") {
            await api("/api/cyber/reports/rep-exam-1049/action", { method: "POST", body: JSON.stringify({ action: "submit", summary: txt }) });
            await loadCyber();
            toast("Решение сохранено в БД и передано наставнику L2.");
            state.view = "w3"; CS.activeReportId = "rep-exam-1049"; CS.w3Section = "doc";
          } else {
            var aiRes = await api("/api/cyber/ai/assist", { method: "POST", body: JSON.stringify({ chat_id: chat.id, project_id: chat.projectId || "", prompt: txt }) });
            chat.messages.push({ id: "a-" + Date.now(), kind: "prose", author: aiRes.mode === "polza_ai" ? ("Polza AI · " + aiRes.model) : "Локальный ассистент (эмулятор)", time: "Сейчас", text: aiRes.reply });
          }
          render();
          var ds = document.querySelector(".dialog-scroll");
          if (ds) ds.scrollTop = ds.scrollHeight;
          return;
        } else if (csa === "stop-op") { chat.opStage = null; }
        else if (csa === "w2-tab") { CS.w2Tab = csEl.getAttribute("data-tab"); }
        else if (csa === "claim-task") {
          await api("/api/cyber/tasks/" + encodeURIComponent(csEl.getAttribute("data-tid")) + "/claim", { method: "POST", body: "{}" });
          await loadCyber(); CS.w2Tab = "mine"; toast("Задача забронирована на 24 часа (SQLite).");
        } else if (csa === "release-task") {
          await api("/api/cyber/tasks/" + encodeURIComponent(csEl.getAttribute("data-tid")) + "/release", { method: "POST", body: "{}" });
          await loadCyber(); toast("Бронь задачи освобождена.");
        } else if (csa === "confirm-handover") {
          var ho = await api("/api/cyber/handover", { method: "POST", body: "{}" });
          await loadCyber(); toast("Смена принята, квитанция " + ho.receipt_id + " сохранена в БД.");
        } else if (csa === "w3-sec") { CS.w3Section = csEl.getAttribute("data-sec"); }
        else if (csa === "toggle-proof") {
          await api("/api/cyber/reports/" + encodeURIComponent(csEl.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: "toggle_proof", idx: Number(csEl.getAttribute("data-pidx")) }) });
          await loadCyber();
        } else if (csa === "submit-rep") {
          var sumEl = document.getElementById("csRepSum");
          await api("/api/cyber/reports/" + encodeURIComponent(csEl.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: "submit", summary: sumEl ? sumEl.value : "" }) });
          await loadCyber(); toast("Отчет сохранен и отправлен эксперту L2.");
        } else if (csa === "approve-rep") {
          await api("/api/cyber/reports/" + encodeURIComponent(csEl.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: "approve" }) });
          await loadCyber(); toast("Отчет утвержден в БД и добавлен в практику.");
        } else if (csa === "return-rep") {
          await api("/api/cyber/reports/" + encodeURIComponent(csEl.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: "return", comment: "Добавьте подтвержденный лог воспроизведения." }) });
          await loadCyber(); toast("Отчет возвращен на доработку.");
        } else if (csa === "verify-l2-2") {
          await api("/api/cyber/reports/" + encodeURIComponent(csEl.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: "verify_l2_2" }) });
          await loadCyber(); toast("Независимая сверка L2-2 сохранена в БД.");
        } else if (csa === "export-scos") {
          await api("/api/cyber/reports/" + encodeURIComponent(csEl.getAttribute("data-rid")) + "/action", { method: "POST", body: JSON.stringify({ action: "export_scos" }) });
          await loadCyber(); toast("Результат экспорта (имитация шлюза СЦОС) сохранен в БД.");
        } else if (csa === "issue-passport") {
          var pKind = csEl.getAttribute("data-kind") || "verified";
          await api("/api/cyber/projects/" + encodeURIComponent(csEl.getAttribute("data-pid")) + "/passport", { method: "POST", body: JSON.stringify({ passport_kind: pKind }) });
          await loadCyber(); toast(pKind === "demo" ? "Выпущен демонстрационный Киберпаспорт." : "Достоверный Киберпаспорт выпущен.");
        } else if (csa === "open-modal-project") { CS.modal = "new_project"; }
        else if (csa === "open-modal-build") { CS.activeProjectId = csEl.getAttribute("data-proj"); CS.modal = "new_build"; }
        else if (csa === "close-modal") { CS.modal = null; }
        else if (csa === "submit-new-project") {
          var pTitle = (document.getElementById("csProjTitle").value || "").trim() || "Новый проект";
          var pVer = (document.getElementById("csProjVer").value || "").trim() || "v1.0";
          var pRt = document.getElementById("csProjRt").value;
          var pUrl = document.getElementById("csProjUrl").value;
          var pFileEl = document.getElementById("csProjArtifact");
          var pB64 = null;
          if (pFileEl && pFileEl.files && pFileEl.files[0]) {
            var pBuf = await pFileEl.files[0].arrayBuffer();
            var pBytes = new Uint8Array(pBuf);
            var pBin = "";
            for (var pi = 0; pi < pBytes.length; pi += 0x8000) pBin += String.fromCharCode.apply(null, pBytes.subarray(pi, pi + 0x8000));
            pB64 = btoa(pBin);
          }
          var pRes = await api("/api/cyber/projects", { method: "POST", body: JSON.stringify({ title: pTitle, version: pVer, runtime_type: pRt, target_url: pUrl, artifact_base64: pB64 }) });
          CS.modal = null;
          await loadCyber();
          CS.activeProjectId = pRes.id;
          state.view = "w1_proj";
          toast("Проект «" + pTitle + "» создан (" + (pRes.sha256_is_demo ? "демо-хеш" : "SHA-256 файла") + ", статус: непроверенная).");
        } else if (csa === "submit-new-build") {
          var bpId = csEl.getAttribute("data-proj");
          var bVer = (document.getElementById("csBuildVer").value || "").trim();
          var bFileEl = document.getElementById("csBuildArtifact");
          var bB64 = null;
          if (bFileEl && bFileEl.files && bFileEl.files[0]) {
            var bBuf = await bFileEl.files[0].arrayBuffer();
            var bBytes = new Uint8Array(bBuf);
            var bBin = "";
            for (var bi = 0; bi < bBytes.length; bi += 0x8000) bBin += String.fromCharCode.apply(null, bBytes.subarray(bi, bi + 0x8000));
            bB64 = btoa(bBin);
          }
          var bRes = await api("/api/cyber/projects/" + encodeURIComponent(bpId) + "/builds", { method: "POST", body: JSON.stringify({ version: bVer, artifact_base64: bB64 }) });
          CS.modal = null;
          await loadCyber();
          toast("Сборка " + bVer + " зарегистрирована (" + (bRes.sha256_is_demo ? "демо-хеш" : "SHA-256 файла") + ", требуется повторная проверка).");
        } else if (csa === "toggle-ou-offline") {
          CS.ouCabinet.sensorOffline = !CS.ouCabinet.sensorOffline;
        } else if (csa === "confirm-ou") {
          await api("/api/cyber/ou/" + encodeURIComponent(csEl.getAttribute("data-aid")) + "/confirm", { method: "POST", body: "{}" });
          await loadCyber(); toast("Выполнение подтверждено администратором ОУ в БД.");
        }
        render();
      } catch (err) { toast(err.message, true); }
      return;
    }

    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");

    try {
      if (act === "toggle-rail") { state.railCollapsed = !state.railCollapsed; render(); }
      else if (act === "nav") {
        var v = el.getAttribute("data-view");
        if (v === "w1_new") {
          CS.activeChatId = "chat-new-free";
          state.view = "w1";
        } else {
          state.view = v;
        }
        if (state.view === "admin") await loadAdminUsers();
        render();
        if (state.view === "calendar") scrollToNearestEvent();
      } else if (act === "set-timeline") {
        state.evFilters.timeline = el.getAttribute("data-tl");
        await loadEvents(); render();
      } else if (act === "scroll-nearest") {
        state.didAutoScrollNearest = false;
        scrollToNearestEvent();
      } else if (act === "open-login") { state.modal = "login"; render(); }
      else if (act === "close-modal") { state.modal = null; state.editingEvent = null; render(); }
      else if (act === "fill-login") {
        document.getElementById("loginUser").value = el.getAttribute("data-u");
        document.getElementById("loginPass").value = el.getAttribute("data-p");
      } else if (act === "submit-login") {
        await api("/api/auth/login", { method: "POST", body: JSON.stringify({ username: document.getElementById("loginUser").value, password: document.getElementById("loginPass").value }) });
        state.modal = null;
        await refreshAll(true);
        toast("Вход выполнен.");
      } else if (act === "logout") {
        await api("/api/auth/logout", { method: "POST", body: "{}" });
        state.view = "calendar";
        state.didAutoScrollNearest = false;
        await refreshAll(false);
        toast("Вы перешли в гостевой режим.");
      } else if (act === "reset-ev-filters") {
        state.evFilters = { q: "", month_period: "", participants: "", responsible_org: "", company_inn: "", date_from: "", date_to: "", only_top10: false, timeline: "" };
        await loadEvents(); render();
      } else if (act === "quick-aud") {
        state.evFilters.participants = el.getAttribute("data-aud") || "";
        await loadEvents(); render();
      } else if (act === "company-events") {
        state.evFilters = { q: "", month_period: "", participants: "", responsible_org: "", company_inn: el.getAttribute("data-inn") || "", date_from: "", date_to: "", only_top10: false, timeline: "" };
        state.view = "calendar";
        await loadEvents(); render();
        toast("Фильтр по компании: " + (el.getAttribute("data-org") || ""));
      } else if (act === "toggle-ai-nav") {
        state.aiNav.open = !state.aiNav.open; render();
      } else if (act === "run-ai-nav") {
        var audEl = document.getElementById("aiNavAud");
        var intEl = document.getElementById("aiNavInt");
        state.aiNav.audience = audEl ? audEl.value : state.aiNav.audience;
        state.aiNav.interest = intEl ? intEl.value : state.aiNav.interest;
        state.aiNav.loading = true; render();
        try {
          state.aiNav.result = await api("/api/events/ai-recommend", { method: "POST", body: JSON.stringify({ audience: state.aiNav.audience, interest: state.aiNav.interest }) });
        } finally { state.aiNav.loading = false; }
        render();
      } else if (act === "jump-ev-title") {
        state.evFilters.q = el.getAttribute("data-title") || "";
        await loadEvents(); render();
      } else if (act === "save-ai-cfg") {
        state.aiConfig = await api("/api/admin/ai-config", { method: "PUT", body: JSON.stringify({ api_key: document.getElementById("aiKeyInput").value, model: document.getElementById("aiModelInput").value, base_url: document.getElementById("aiBaseUrlInput").value }) });
        render(); toast("Настройки Polza AI сохранены.");
      } else if (act === "clear-ai-cfg") {
        state.aiConfig = await api("/api/admin/ai-config", { method: "PUT", body: JSON.stringify({ clear: true }) });
        render(); toast("Ключ Polza AI удален (включен локальный режим).");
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
          toast("Мероприятие добавлено.");
        }
        state.modal = null; await Promise.all([loadEvents(), loadCompanies()]); render();
      } else if (act === "open-import") { state.modal = "import_events"; render(); }
      else if (act === "run-import-url") {
        var rUrl = await api("/api/events/import", { method: "POST", body: JSON.stringify({ mode: "url", source_url: document.getElementById("impUrl").value }) });
        state.modal = null; await loadEvents(); render();
        toast("Загружено мероприятий: " + rUrl.imported_count + " (на модерации).");
      } else if (act === "run-import-csv") {
        var rCsv = await api("/api/events/import", { method: "POST", body: JSON.stringify({ mode: "csv", csv_text: document.getElementById("impCsvText").value }) });
        state.modal = null; await loadEvents(); render();
        toast("Импортировано из CSV: " + rCsv.imported_count + " (на модерации).");
      } else if (act === "approve-event") {
        await api("/api/events/" + el.getAttribute("data-eid") + "/moderate", { method: "POST", body: JSON.stringify({ decision: "approve" }) });
        await Promise.all([loadEvents(), loadCompanies()]); render();
        toast("Мероприятие одобрено и опубликовано.");
      } else if (act === "open-reject") { state.rejectEventId = el.getAttribute("data-eid"); state.modal = "reject_event"; render(); }
      else if (act === "confirm-reject") {
        await api("/api/events/" + state.rejectEventId + "/moderate", { method: "POST", body: JSON.stringify({ decision: "reject", note: document.getElementById("rejectNote").value }) });
        state.modal = null; await loadEvents(); render(); toast("Заявка отклонена.");
      } else if (act === "open-sync") { state.modal = "sync_registry"; render(); }
      else if (act === "run-sync") {
        var fEl = document.getElementById("syncCsvFile");
        var syCsv = (fEl && fEl.files && fEl.files[0]) ? await fEl.files[0].text() : null;
        var sRes = await api("/api/companies/sync", { method: "POST", body: JSON.stringify({ source_url: document.getElementById("syncUrl").value, csv_text: syCsv }) });
        state.modal = null; await loadCompanies(); render();
        toast(sRes.message + " (активных компаний: " + sRes.omsk_active_count + ")");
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
        await Promise.all([loadCompanies(), loadEvents()]); render();
        toast("Веса обновлены, рейтинг пересчитан.");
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
        toast("Пользователь зарегистрирован.");
      }
    } catch (err) { toast(err.message, true); }
  });

  refreshAll(false).catch(function (err) {
    document.getElementById("appRoot").innerHTML = '<div style="padding:32px;">Ошибка загрузки API: ' + esc(err.message) + '</div>';
  });
})();
