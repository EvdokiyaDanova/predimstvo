/* Профили, синхронизация на прогреса и корекции на отговорите (Supabase).
 * Без config.js (празни url/anonKey) приложението работи като досега – само локално. */
(function () {
  'use strict';
  const cfg = window.PR_CONFIG || {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEYS = ['priority-guided-v1-release', 'priority-quiz-v1'];
  const STAFF_DOMAIN = '@staff.predimstvo.app';
  const isStaffLogin = u => String(u?.email || '').endsWith(STAFF_DOMAIN);
  const ROLE = { student: 'Курсист', teacher: 'Учител', admin: 'Администратор' };
  const configured = !!(cfg.url && cfg.anonKey && window.supabase);
  const sb = configured ? window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, detectSessionInUrl: true } }) : null;
  const A = { user: null, profile: null, view: 'main', msg: '', busy: false, kind: 'worksheet', item: '1', questions: null, reports: [], asks: [], notes: [], corrNew: [], students: null, student: null, drafts: {}, filter: 'all', parent: null, stuSort: 'act' };
  const itemName = (kind, id) => kind === 'worksheet' ? 'Кръстовище ' + id : 'Въпрос № ' + id;
  const openReports = () => A.reports.filter(r => r.status === 'open');

  /* ---------- стил ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
    .acc-btn{margin-left:auto;display:inline-flex;align-items:center;gap:7px;background:#fff;color:#1d232b;border:0;border-radius:999px;padding:4px 12px 4px 4px;font:700 13.5px inherit;cursor:pointer;max-width:55vw;box-shadow:0 1px 3px rgba(0,0,0,.25);white-space:nowrap}
    .acc-btn:hover{background:#f4f6f2}
    .acc-ava{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--sign-yellow,#f6c400);color:#1d232b}
    .acc-ava svg{width:16px;height:16px}
    .acc-name{overflow:hidden;text-overflow:ellipsis;display:flex;flex-direction:column;line-height:1.1;text-align:left}
    .acc-name small{font-weight:600;font-size:10.5px;color:#5b6570}
    .acc-btn .acc-badge{margin-left:2px}
    .top .cat{margin-left:8px;white-space:nowrap}@media (max-width:420px){.top .cat{display:none}.top h1{font-size:15px}}
    .acc-dlg{width:min(520px,calc(100vw - 24px));max-height:88vh;overflow:auto}
    .acc-dlg h3{margin:0 0 10px}
    .acc-form{display:flex;flex-direction:column;gap:10px}
    .acc-form>.btn,.acc-dlg .acc-form .btn{flex:none;min-height:46px}
    .acc-opt input[type=checkbox],.acc-opt input[type=radio]{width:22px;height:22px;flex:none}
    .acc-newnote>summary{min-height:44px;display:flex;align-items:center;font-weight:700;cursor:pointer}
    .acc-form label{display:flex;flex-direction:column;gap:4px;font-size:13.5px;font-weight:600}
    .acc-form input,.acc-form textarea,.acc-form select{font:15px inherit;padding:9px 10px;border-radius:10px;border:1.5px solid var(--line,#ccd);background:var(--surface,#fff);color:var(--ink,#111)}
    .acc-row{display:flex;gap:8px;flex-wrap:wrap}
    .acc-row>*{flex:1}
    .acc-msg{font-size:14px;padding:8px 10px;border-radius:8px;background:var(--bad-bg,#fdecec)}
    .acc-msg.ok{background:var(--ok-bg,#e6f6ea)}
    .acc-hist{font-size:13px;display:flex;flex-direction:column;gap:6px;padding-left:16px;margin:0}
    .acc-pill{display:inline-block;font-size:12px;font-weight:700;padding:1px 8px;border-radius:999px;background:var(--sign-yellow,#f6c400);color:#111}
    .acc-opt{display:flex;gap:8px;align-items:flex-start;font-weight:500 !important;flex-direction:row !important}
    .acc-users{display:flex;flex-direction:column;gap:6px}
    .acc-users .acc-user{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line,#ccd)}.acc-user span small{display:block;font-size:12px;opacity:.7}.acc-users select{min-height:44px;font-size:15px;padding:6px 8px;border-radius:10px;border:1.5px solid var(--line,#ccd);background:var(--surface,#fff);color:var(--ink,#111)}
    .acc-menu{display:flex;flex-direction:column;gap:8px;margin:6px 0 12px}.acc-menu .btn{display:flex!important;flex-wrap:wrap;align-items:center;gap:4px 6px}.acc-menu .btn small{flex-basis:100%;display:block;font-weight:400;font-size:12px;line-height:1.3;opacity:.8}.acc-sec{margin:8px 0 0;font:700 11px inherit;letter-spacing:.06em;text-transform:uppercase;opacity:.6}.acc-menu .btn{width:100%;text-align:left;justify-content:flex-start;padding:12px 14px;font-size:15px}
    .staff-only{display:none !important}body.is-staff .staff-only{display:inline-flex !important}
    .acc-badge{display:inline-block;min-width:18px;padding:0 5px;border-radius:999px;background:var(--sign-red,#d32);color:#fff;font:700 11px/18px inherit;text-align:center}
    .acc-card{border:1.5px solid var(--line,#ccd);border-radius:12px;padding:10px 12px;margin:8px 0;display:flex;flex-direction:column;gap:6px;font-size:14px}
    .acc-card.open{border-color:var(--sign-red,#d32)}
    .acc-card .acc-row button{flex:none}
    .acc-card textarea{font:14px inherit;padding:6px 8px;border-radius:8px;border:1.5px solid var(--line,#ccd)}
    .acc-stu{width:100%;text-align:left;background:var(--surface,#fff);color:var(--ink,#111);cursor:pointer}
    .acc-stu small{display:block;color:var(--muted,#667);font-weight:400}
    .acc-tbl{width:100%;border-collapse:collapse;font-size:13px}.acc-tbl th,.acc-tbl td{padding:4px 6px;border-bottom:1px solid var(--line,#ccd);text-align:left}.acc-tbl td.n,.acc-tbl th.n{text-align:right;font-variant-numeric:tabular-nums}
    body.is-staff .student-only{display:none !important}
    .acc-file{position:relative;display:flex;align-items:center;justify-content:center;cursor:pointer}.acc-file input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer}.acc-file:focus-within{outline:2px solid var(--sign-blue,#2f7de1);outline-offset:2px}
    .acc-photo-prev{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.acc-photo-prev img{max-width:140px;max-height:110px;border-radius:8px;border:1px solid var(--line,#ccd)}
    .acc-photo summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px}.acc-photo summary::-webkit-details-marker{display:none}.acc-photo summary img{width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--line,#ccd)}.acc-photo[open] summary img{display:none}.acc-photo>img{width:100%;border-radius:8px;margin-top:6px}
    .acc-thumb{width:96px;height:72px;object-fit:contain;border-radius:8px;border:1px solid var(--line,#ccd);background:#fff;flex:none}
    .acc-ask-head{display:flex;gap:10px;align-items:center}
    .acc-answer{background:var(--ok-bg,#e6f6ea);border-radius:8px;padding:8px 10px}
    .acc-dlg h4{margin:14px 0 4px;font-size:15px}
    .acc-dlg.wide{width:min(860px,calc(100vw - 16px))}
    .acc-list{display:flex;flex-direction:column;gap:6px}
    details.acc-stu{border:1.5px solid var(--line,#ccd);border-radius:12px;background:var(--surface,#fff)}
    details.acc-stu[open]{border-color:var(--go,#1a7f37)}
    details.acc-stu>summary{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:10px 12px;cursor:pointer;list-style:none}
    details.acc-stu>summary::-webkit-details-marker{display:none}
    .acc-rank{flex:none;width:26px;height:26px;border-radius:50%;background:var(--sign-yellow,#f6c400);color:#111;font-weight:800;display:grid;place-items:center;font-size:13px}
    .acc-who{flex:1 1 180px;min-width:0}.acc-who small{display:block;color:var(--muted,#667);font-size:12px}
    .acc-chips{display:flex;gap:6px;flex-wrap:wrap}.acc-chips span{font-size:12.5px;font-weight:700;background:var(--bg,#f2f3f0);border-radius:999px;padding:2px 9px;white-space:nowrap}
    .acc-trend{font-size:12.5px;white-space:nowrap}
    .acc-detail{padding:4px 12px 12px;border-top:1px solid var(--line,#ccd)}
    .acc-scroll{overflow-x:auto}
    .acc-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}.acc-head h3{margin:0 0 10px}
    .acc-out{flex:none;border:1.5px solid var(--sign-red,#c22);color:var(--sign-red,#c22);background:transparent;border-radius:999px;padding:5px 12px;font:700 13px inherit;cursor:pointer}.acc-out:hover{background:var(--bad-bg,#fdecec)}
    @media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .acc-out{color:#ff9b9b;border-color:#ff9b9b}}:root[data-theme="dark"] .acc-out{color:#ff9b9b;border-color:#ff9b9b}
    .acc-task{margin:0 0 4px;font-size:15px}
    .acc-good{color:#15803d;font-weight:700}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .acc-good{color:#4ade80}}:root[data-theme="dark"] .acc-good{color:#4ade80}
    .acc-dlg .acc-msg[role=status]{position:sticky;top:-2px;z-index:3;box-shadow:0 2px 8px rgba(0,0,0,.12)}
    .acc-out{min-height:40px}
    .acc-dlg details>summary{min-height:44px;display:flex;align-items:center;gap:6px;cursor:pointer}
    .acc-more{margin-top:4px;border-top:1px solid var(--line,#ccd)}.acc-more>summary{font-weight:700;cursor:pointer;min-height:44px;display:flex;align-items:center;gap:6px;list-style:none}.acc-more>summary::-webkit-details-marker{display:none}.acc-more>summary small{font-weight:400;color:var(--muted,#667)}
    .acc-filters{display:flex;flex-wrap:wrap;gap:6px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none;position:sticky;top:-2px;background:var(--surface,#fff);z-index:2}
    .acc-filters button{flex:none;min-height:40px;border:1.5px solid var(--line,#ccd);border-radius:999px;background:var(--surface,#fff);color:var(--ink,#111);padding:4px 12px;font:600 13px inherit;cursor:pointer}
    .acc-filters button[aria-pressed=true]{background:var(--ink,#111);color:var(--bg,#fff);border-color:var(--ink,#111)}
    .acc-wait{font-size:12px;font-weight:700;color:#8a4b00;background:#fff3d6;border-radius:999px;padding:1px 8px;white-space:nowrap}
    .acc-card .acc-actions{display:flex;gap:6px;flex-wrap:wrap}.acc-card .acc-actions .btn{flex:1 1 auto;min-height:44px;height:auto;font-size:14px}
    .acc-search{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0 8px}.acc-search input{flex:1 1 180px;min-height:44px;font:15px inherit;padding:8px 10px;border-radius:10px;border:1.5px solid var(--line,#ccd);background:var(--surface,#fff);color:var(--ink,#111)}
    .acc-search button{min-height:44px}
    .acc-sub{margin:12px 0 4px;font:700 12px inherit;letter-spacing:.05em;text-transform:uppercase;opacity:.65}
    .acc-title{margin:0 0 12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-right:52px}
    .acc-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .acc-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-height:104px;padding:12px;border:1.5px solid var(--line,#ccd);border-radius:14px;background:var(--surface,#fff);color:var(--ink,#111);text-align:left;font:700 15px/1.25 inherit;cursor:pointer}
    .acc-tile .ico{font-size:26px;line-height:1}.acc-tile small{font-weight:500;font-size:12px;line-height:1.3;color:var(--muted,#667)}
    .acc-tile.hot{border-color:#15803d;background:color-mix(in srgb,#15803d 13%,var(--surface,#fff))}
    .acc-tile .acc-badge{position:absolute;top:8px;right:8px;font-size:12px;min-width:22px;line-height:22px}
    .acc-tile .txt{display:flex;flex-direction:column;gap:3px;padding-right:22px}
    .acc-tile.wide{grid-column:1/-1;flex-direction:row;align-items:center;gap:12px;min-height:64px}
    @media(hover:hover){.acc-tile:hover,.acc-link:hover{background:color-mix(in srgb,var(--ink,#111) 8%,var(--surface,#fff));color:var(--ink,#111)}}
    .acc-tile:active,.acc-link:active{background:color-mix(in srgb,var(--ink,#111) 14%,var(--surface,#fff));color:var(--ink,#111)}
    .acc-links{display:flex;flex-direction:column;border-top:1px solid var(--line,#ccd)}
    .acc-link{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 4px;border:0;border-bottom:1px solid var(--line,#ccd);background:transparent;color:var(--ink,#111);font:600 14.5px/1.3 inherit;text-align:left;cursor:pointer}
    .acc-link .ico{width:24px;text-align:center;font-size:17px;flex:none}.acc-link>span:nth-child(2){flex:1;min-width:0}.acc-link small{display:block;font-weight:400;font-size:12px;color:var(--muted,#667)}.acc-link .chev{font-size:20px;color:var(--muted,#667)}
    .acc-link[data-acc=logout]{color:var(--sign-red,#c22)}
    @media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .acc-link[data-acc=logout]{color:#ff9b9b}}:root[data-theme="dark"] .acc-link[data-acc=logout]{color:#ff9b9b}
    .acc-toast{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 58px);z-index:40;width:min(440px,calc(100vw - 20px));display:flex;align-items:center;gap:6px;background:var(--surface,#fff);color:var(--ink,#111);border:2px solid var(--sign-yellow,#f6c400);border-radius:14px;padding:8px 8px 8px 12px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
    .acc-toast[hidden]{display:none}.acc-toast-t{flex:1;min-width:0;display:flex;flex-direction:column;font-size:13.5px;line-height:1.3}.acc-toast-t span{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .acc-toast button{flex:none;min-height:40px;min-width:40px;border:0;border-radius:10px;font:700 14px inherit;cursor:pointer;background:transparent;color:var(--ink,#111)}.acc-toast button[data-t=go]{background:#15803d;color:#fff;padding:0 14px}
    .acc-return{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:30;display:flex;gap:2px;box-shadow:0 4px 16px rgba(0,0,0,.3);border-radius:999px;overflow:hidden}
    .acc-return[hidden]{display:none}.acc-return button{border:0;background:var(--ink,#1d232b);color:var(--bg,#fff);font:700 14px inherit;min-height:46px;padding:0 16px;cursor:pointer}.acc-return button+button{padding:0 14px;opacity:.85}.acc-bad{color:var(--sign-red,#c22);font-weight:700}
  </style>`);

  /* ---------- UI ---------- */
  const btn = document.createElement('button');
  btn.className = 'acc-btn'; btn.type = 'button'; btn.id = 'acc-open';
  const header = $('header.top');
  if (header) header.insertBefore(btn, header.querySelector('.cat'));
  const dlg = document.createElement('dialog');
  dlg.className = 'pt-dlg acc-dlg'; dlg.id = 'acc-dialog'; document.body.append(dlg);
  function paintButton() {
    const n = A.user ? noticeCount() : 0;
    const icon = '<span class="acc-ava" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.6-4.6 4.2-7.2 8.5-7.2s7.9 2.6 8.5 7.2z"/></svg></span>';
    const label = A.profile ? `<span class="acc-name">${esc(A.profile.display_name || 'Профил')}${isStaff() ? (A.profile.display_name && A.profile.display_name !== ROLE[A.profile.role] ? '<small>' + ROLE[A.profile.role] + '</small>' : '') : '<small>Моят профил</small>'}</span>` : '<span class="acc-name">Вход</span>';
    btn.innerHTML = icon + label;
    btn.title = A.user ? 'Профил: име, имейл, изход' : 'Вход'; btn.setAttribute('aria-label', btn.title);
    window.PRNav?.refresh?.();
  }
  const isStaff = () => A.profile && (A.profile.role === 'teacher' || A.profile.role === 'admin');
  const msg = () => A.msg ? `<p class="acc-msg ${A.msgOk ? 'ok' : ''}" role="status">${esc(A.msg)}</p>` : '';
  const say = (t, ok) => { A.msg = t; A.msgOk = !!ok; draw(); };

  // Написаното в полетата се пази при всяко пречертаване, а позицията в списъка остава.
  function saveDrafts() { dlg.querySelectorAll('[data-draft]').forEach(el => { A.drafts[el.dataset.draft] = el.value; }); }
  function restoreDrafts() { dlg.querySelectorAll('[data-draft]').forEach(el => { const v = A.drafts[el.dataset.draft]; if (v != null && !el.value) el.value = v; }); }
  function clearDraft(key) { delete A.drafts[key]; const el = dlg.querySelector(`[data-draft="${key}"]`); if (el) el.value = ''; }
  function draw() {
    saveDrafts();
    const same = A.lastView === A.view && dlg.open, top = dlg.scrollTop;
    render(); restoreDrafts(); afterRender();
    if (same) dlg.scrollTop = top;
    A.lastView = A.view;
  }
  function render() {
    dlg.classList.remove('wide');
    if (!configured) {
      dlg.innerHTML = `<h3>Профил</h3><p>Профилите още не са включени. Резултатите се пазят само на това устройство.</p><div class="actions"><button class="btn primary" data-acc="close">Добре</button></div>`;
      return;
    }
    if (!A.user) return drawLogin();
    if (A.view === 'fix' && isStaff()) return drawFix();
    if (A.view === 'roles' && A.profile.role === 'admin') return drawRoles();
    if (A.view === 'history' && isStaff()) return drawHistory();
    if (A.view === 'ask' && A.ask) return drawAsk();
    if (A.view === 'myasks') return drawMyAsks();
    if ((A.view === 'queue' || A.view === 'inbox' || A.view === 'asks' || A.view === 'myreports') && isStaff()) return drawQueue();
    if (A.view === 'students' && isStaff()) return drawStudents();
    if (A.view === 'notes' && isStaff()) return drawNotes();
    if (A.view === 'contact') { dlg.innerHTML = `<h3>✉ Имейл за известия</h3>${msg()}<p class="small">${isStaff() ? 'Напиши имейл, ако искаш да получаваш известия за сигнали и статистика за курсистите.' : 'По желание.'}</p>${contactForm(A.profile || {})}<div class="actions"><button class="btn ghost" data-acc="back">← Назад</button></div>`; return; }
    const p = A.profile || {};
    if (isStaff()) return drawStaffMenu(p);
    dlg.innerHTML = `<div class="acc-head"><h3>${esc(p.display_name || 'Профил')} <span class="acc-pill">${ROLE[p.role] || ''}</span></h3><button class="acc-out" data-acc="logout" title="Излез от профила">🚪 Изход</button></div>
      <p class="small muted">${isStaffLogin(A.user) ? 'Служебен профил: ' + esc(A.user.email.replace(STAFF_DOMAIN, '')) : esc(A.user.email)}</p>${msg()}
      <div class="acc-menu"><button class="btn ${newAnswers().length ? 'primary' : 'ghost'}" data-acc="myasks">💬 Моите въпроси към учителя${newAnswers().length ? ' <span class="acc-badge">' + newAnswers().length + ' нов отговор</span>' : ''}</button></div>
      <p class="small">Резултатите и прогресът ти се пазят в профила и се виждат на всяко устройство, на което влезеш. Имаш въпрос за задача? ${window.PRHow ? PRHow.path('ⓘ За задачата', '💬 Питай учителя') : '„ⓘ За задачата“ → „Питай учителя“'}</p>
      <form class="acc-form" data-acc-form="name"><label>Име, което виждат учителите<input id="acc-name" value="${esc(p.display_name || '')}" maxlength="60" required></label><button class="btn ghost" type="submit">Запази името</button></form>
      <form class="acc-form" data-acc-form="contact" style="margin-top:10px"><label>Имейл за известия (по желание)<input id="acc-contact" type="email" value="${esc(p.contact_email || '')}" placeholder="${isStaffLogin(A.user) ? 'имейл@пример.bg' : esc(A.user.email)}"></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nstats" ${p.notify_stats ? 'checked' : ''}> <span>Искам статистика за напредъка по имейл</span></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nnews" ${p.notify_news ? 'checked' : ''}> <span>Искам информационни имейли за приложението</span></label>
        <button class="btn ghost" type="submit">Запази настройките за имейл</button></form>
      <div class="actions"><button class="btn primary" data-acc="close">Затвори</button></div>`;
  }

  function contactForm(p) {
    return `<form class="acc-form" data-acc-form="contact"><label>Имейл за известия (по желание)<input id="acc-contact" type="email" value="${esc(p.contact_email || '')}" placeholder="${isStaffLogin(A.user) ? 'имейл@пример.bg' : esc(A.user.email)}"></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nstats" ${p.notify_stats ? 'checked' : ''}> <span>Искам статистика за напредъка по имейл</span></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nnews" ${p.notify_news ? 'checked' : ''}> <span>Искам информационни имейли за приложението</span></label>
        <button class="btn ghost" type="submit">Запази</button></form>`;
  }
  // Меню за учител и администратор: най-честите действия горе, останалото в „Още“.
  function currentItemName() {
    const cur = window.PRQuiz?.current?.();
    if (cur && cur.q) return 'Въпрос № ' + cur.q.id;
    return window.PriorityTrainer?.currentTitle?.() || '';
  }
  // Инструментите на учителя/администратора са в ☰ Меню; тук остава само профилът.
  function drawStaffMenu(p) {
    dlg.innerHTML = `<div class="acc-head"><h3>${esc(p.display_name || ROLE[p.role])} <span class="acc-pill">${ROLE[p.role]}</span></h3><button class="acc-out" data-acc="logout" title="Излез от профила">🚪 Изход</button></div>
      <p class="small muted">Служебен профил${isStaffLogin(A.user) ? ': ' + esc(A.user.email.replace(STAFF_DOMAIN, '')) : ''}</p>${msg()}
      <p class="small">Въпросите от курсистите, курсистите${p.role === 'admin' ? ', ролите и всичко за преглед' : ' и писмата до администратора'} са в <b>☰ Меню → ${ROLE[p.role]}</b>.</p>
      <form class="acc-form" data-acc-form="name"><label>Име, което виждат другите<input id="acc-name" value="${esc(p.display_name || '')}" maxlength="60" required></label><button class="btn ghost" type="submit">Запази името</button></form>
      <div style="margin-top:10px">${contactForm(p)}</div>
      <div class="actions"><button class="btn primary" data-acc="close">Затвори</button></div>`;
  }

  function drawLogin() {
    if (A.view === 'staff') {
      dlg.innerHTML = `<h3>Вход за учител / администратор</h3>${msg()}
        <form class="acc-form" data-acc-form="staff">
          <label>Потребителско име (instruktor или admin)<input id="acc-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
          <label>Парола<input id="acc-pass" type="password" autocomplete="current-password" required></label>
          <button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>Влез</button>
        </form>
        <p class="small muted">Служебните профили не са свързани с имейл. Създава ги администраторът.</p>
        <div class="actions"><button class="link" data-acc="to-login">Вход за курсисти</button><button class="btn ghost" data-acc="close">Затвори</button></div>`;
      return;
    }
    const reg = A.view === 'register', reset = A.view === 'reset';
    dlg.innerHTML = `<h3>${reg ? 'Нов профил' : reset ? 'Нова парола' : 'Вход'}</h3>${msg()}
      <form class="acc-form" data-acc-form="${reg ? 'register' : reset ? 'reset' : 'login'}">
        ${reg ? '<label>Име<input id="acc-dname" autocomplete="name" maxlength="60" required></label>' : ''}
        <label>Имейл<input id="acc-email" type="email" autocomplete="email" required></label>
        ${reset ? '' : `<label>Парола<input id="acc-pass" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" minlength="8" required></label>`}
        <button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>${reg ? 'Създай профил' : reset ? 'Изпрати линк' : 'Влез'}</button>
      </form>
      <div class="acc-row" style="margin-top:10px">
        ${reg || reset ? '<button class="link" data-acc="to-login">Имам профил – вход</button>' : '<button class="link" data-acc="to-register">Нов профил</button><button class="link" data-acc="to-reset">Забравена парола</button>'}
      </div>
      <p class="small muted">Без профил тренажорът работи, но резултатите остават само на това устройство.</p>
      ${reg || reset ? '' : '<div class="actions"><button class="btn ghost" data-acc="to-staff">🔑 Вход за учител / администратор</button></div>'}
      <div class="actions"><button class="btn ghost" data-acc="close">Затвори</button></div>`;
  }

  /* ---- Корекции: ✎ „Поправи отговора“ (учител/администратор) ---- */
  function currentQuestion() {
    if (!A.questions) return null;
    return A.questions.categories.concat(A.questions.priority).find(q => String(q.id) === String(A.item).replace(/\D/g, ''));
  }
  async function loadQuestions() {
    if (A.questions) return;
    const r = await fetch('questions.json'); const j = await r.json();
    A.questions = window.PRCorrections.applyQuestions(j);
  }
  function historyFor(kind, id) {
    return window.PRCorrections.list.filter(r => r.kind === kind && String(r.item_id) === String(id))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }
  // Кратко описание на една корекция за историята и известията.
  function corrText(r) {
    if (!r.value) return 'върнат е оригиналният отговор';
    if (r.value.key) return 'нов ред: ' + r.value.key;
    const q = A.questions && A.questions.categories.concat(A.questions.priority).find(x => String(x.id) === String(r.item_id));
    const opts = q ? q._origOptions.concat(r.value.added || []) : null;
    const names = (r.value.correct || []).map(i => opts && opts[i] != null ? '„' + opts[i] + '“' : 'отговор ' + (i + 1));
    return 'верни: ' + names.join(', ') + (r.value.added && r.value.added.length ? ' (добавен нов отговор)' : '');
  }
  const thumb = (src, alt) => src ? `<img class="acc-thumb" src="${esc(src)}" alt="${esc(alt || '')}" loading="lazy">` : '';
  const svgThumb = svg => svg ? `<img class="acc-thumb" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}" alt="Кръстовището">` : '';
  const histList = hist => hist.length ? '<ol class="acc-hist">' + hist.slice(0, 20).map(r => `<li><b>${esc(r.author_name || '—')}</b>, ${new Date(r.created_at).toLocaleString('bg-BG')}: ${esc(corrText(r))}${r.note ? ' – ' + esc(r.note) : ''}</li>`).join('') + '</ol>' : '<p class="small muted">Още няма корекции.</p>';

  function drawFix() {
    if (A.draft && A.draft.item !== A.kind + ':' + A.item) A.draft = null;
    if (A.pendingFix) return drawFixConfirm();
    const W = window.WORKSHEETS || [];
    let body = '';
    if (A.kind === 'worksheet') {
      const w = W.find(x => String(x.id) === String(A.item));
      body = `<p class="acc-task">🚦 <b>${esc(w ? 'Кръстовище ' + w.id : (window.PriorityTrainer?.currentTitle?.() || itemName('worksheet', A.item)))}</b></p>`;
      if (!w) body += '<p class="small">Тази ситуация не е от листовете на курса – тук може само сигнал към администратора.</p>';
      else body += `<p class="small">Сега верният ред е: <b class="mono">${esc(w.key || '—')}</b>${w._origKey && w._origKey !== w.key ? `<br>Оригинал от листа: <span class="mono">${esc(w._origKey)}</span>` : ''}</p>
        <label>Верният ред (групи с „…“, коли със запетая)<input id="acc-key" value="${esc(A.draft?.key ?? w.key ?? '')}" placeholder="6 / 5 / 1 2 / 3" autocapitalize="none"></label>
        <p class="small muted">Групите дели с „…“, „/“ или нов ред; колите в група – със запетая или интервал. Пример: <span class="mono">4 10 9 / 5 11 / 2 7 1 6 / 3 8</span></p>`;
    } else {
      const q = currentQuestion();
      body = `<p class="acc-task">📝 <b>Въпрос № ${esc(A.item)}</b></p>`;
      if (!A.questions) body += '<p class="small muted">Зареждам въпроса…</p>';
      else if (!q) body += '<p class="small">Този въпрос не е намерен. Затвори и натисни „✎ Поправи“ до въпроса.</p>';
      else body += `${thumb(q.image, 'Илюстрация към въпроса')}<p><b>${esc(q.q)}</b></p>
        <p class="small">Отметни <b>верните</b> отговори:</p>
        <div class="acc-form">${q.options.map((o, i) => `<label class="acc-opt"><input type="checkbox" name="acc-correct" value="${i}" ${(A.draft?.correct ?? q.correct).includes(i) ? 'checked' : ''}> <span>${esc(o)}${(q._origCorrect || []).includes(i) ? ' <span class="small muted">(верен по ИААА)</span>' : ''}${i >= q._origOptions.length ? ' <span class="small muted">(добавен от учител)</span>' : ''}</span></label>`).join('')}</div>
        ${(window.PR_EXPLAIN || {})[q.id] && !q.correction ? `<p class="small">Сега курсистите виждат обяснение: <i>${esc(window.PR_EXPLAIN[q.id])}</i><br><span class="muted">След поправката вместо него ще виждат твоето обяснение.</span></p>` : ''}
        <label>Верният отговор липсва? Напиши го тук (по желание)<input id="acc-added" maxlength="300" placeholder="текст на верния отговор" value="${esc(A.draft?.added || '')}"></label>`;
    }
    const hist = historyFor(A.kind, A.kind === 'worksheet' ? A.item : String(A.item).replace(/\D/g, ''));
    dlg.innerHTML = `<h3>✎ Поправи отговора</h3><p class="small muted">Знаеш верния отговор – поправи го (важи веднага за всички). Не си сигурен – изпрати само сигнал към администратора.</p>${msg()}
      <form class="acc-form" data-acc-form="fix">${body}
        <label>Обяснение защо това е верният отговор (виждат го курсистите)<textarea id="acc-note" rows="3" maxlength="1500" required placeholder="напр. 3 е на пътя без предимство, затова пропуска 5 (чл. 50, ал. 1 ЗДвП)">${esc(A.draft?.note || '')}</textarea></label>
        <button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>Поправи – важи веднага за всички</button>
        <div class="acc-row"><button class="btn ghost" type="button" data-acc="only-report">Не знам верния – само сигнал</button>${hist.length ? '<button class="btn ghost" type="button" data-acc="revert">Върни оригинала</button>' : ''}</div>
      </form>
      <h3 style="margin-top:14px;font-size:15px">История на корекциите</h3>${histList(hist)}
      <div class="actions"><button class="btn ghost" data-acc="back">← Назад</button></div>`;
    if (A.kind === 'question' && !A.questions) loadQuestions().then(draw).catch(() => say('Въпросите не се заредиха.'));
  }

  // Групи от текст: „…“, „...“, „/“ или нов ред делят групите; запетая или интервал – колите.
  const parseKey = t => String(t).split(/…|\.\.\.|\/|\n/).map(g => g.split(/[\s,;]+/).map(n => n.trim()).filter(Boolean)).filter(g => g.length);
  function readDraft() {
    A.draft = { item: A.kind + ':' + A.item, key: $('#acc-key')?.value, note: $('#acc-note')?.value || '', added: $('#acc-added')?.value || '' };
    const checks = [...dlg.querySelectorAll('[name="acc-correct"]')]; if (checks.length) A.draft.correct = checks.filter(x => x.checked).map(x => +x.value);
  }
  // Първо проверка и преглед; записът е едва след „Потвърди“.
  function saveFix(revert) {
    readDraft();
    const note = A.draft.note.trim();
    if (!note) return say('Напиши обяснение – курсистите го виждат до новия отговор.');
    let id, value, preview = '', warn = [];
    if (A.kind === 'worksheet') {
      id = String(A.item);
      const w = (window.WORKSHEETS || []).find(x => String(x.id) === id);
      if (!w) return sendReport(note);
      if (revert) preview = 'Връщаш оригиналния ред от листа: <b class="mono">' + esc(w._origKey || '—') + '</b>';
      else {
        const groups = parseKey((A.draft.key || '').trim());
        const names = new Set((w.cars || []).map(c => c.n).concat((w.walkers || []).map(c => c.n)));
        const flat = groups.flat();
        if (!flat.length) return say('Напиши верния ред.');
        const bad = flat.filter(n => !names.has(n));
        if (bad.length) return say('В задачата няма участник ' + bad.join(', ') + '. Участниците са: ' + [...names].join(', ') + '.');
        if (new Set(flat).size !== flat.length) return say('Има повторен участник: ' + flat.filter((n, i) => flat.indexOf(n) !== i).join(', ') + '.');
        const before = parseKey(w.key || '').flat(), missing = before.filter(n => !flat.includes(n));
        if (missing.length) warn.push('В новия ред липсват ' + missing.join(', ') + ', а в сегашния ги има. Ако тези коли не тръгват (напр. червено), остави ги така; иначе ги добави.');
        const check = window.PriorityRules?.validate?.(w, groups);
        if (check && check.assessable && !check.ok) warn.push('Правилата на тренажора дават друг ред: ' + check.reference.map(g => g.join(', ')).join(' … ') + '. Провери още веднъж.');
        value = { key: groups.map(g => g.join(',')).join(' … ') };
        preview = 'Нов верен ред: <b class="mono">' + esc(value.key) + '</b><br><span class="small muted">Сега: ' + esc(w.key || '—') + '</span>';
      }
    } else {
      const q = currentQuestion(); if (!q) return say('Избери въпрос.');
      id = String(q.id);
      if (revert) preview = 'Връщаш верния отговор по ИААА.';
      else {
        const correct = (A.draft.correct || []).slice();
        const added = q.options.slice(q._origOptions.length), extra = (A.draft.added || '').trim();
        if (extra) { correct.push(q.options.length); added.push(extra); }
        if (!correct.length) return say('Отметни верния отговор или го напиши.');
        value = added.length ? { correct, added } : { correct };
        const opts = q.options.concat(extra ? [extra] : []);
        preview = 'Верни отговори:<ul>' + correct.map(i => '<li>' + esc(opts[i]) + '</li>').join('') + '</ul>';
      }
    }
    A.pendingFix = { revert, id, value, note, preview, warn }; A.msg = ''; draw();
  }
  function drawFixConfirm() {
    const f = A.pendingFix;
    dlg.innerHTML = `<h3>Потвърди поправката</h3>${msg()}
      <p class="acc-task"><b>${esc(itemName(A.kind, f.id))}</b></p><p>${f.preview}</p>
      <p class="small">Обяснение за курсистите: ${esc(f.note)}</p>
      ${f.warn.map(t => `<p class="acc-msg">⚠ ${esc(t)}</p>`).join('')}
      <p class="small"><b>Важи веднага за всички курсисти.</b> Старият отговор остава в историята и може да се върне.</p>
      <div class="actions"><button class="btn ghost" data-acc="fix-edit">← Промени</button><button class="btn primary" data-acc="fix-confirm" ${A.busy ? 'disabled' : ''}>Потвърди и запиши</button></div>`;
  }
  async function commitFix() {
    const f = A.pendingFix; if (!f) return;
    A.busy = true; draw();
    const { error } = await sb.from('corrections').insert({ kind: A.kind, item_id: f.id, value: f.revert ? null : f.value, note: f.note, author_name: A.profile.display_name || A.user.email });
    A.busy = false;
    if (error) { A.pendingFix = null; return say('Корекцията не се записа: ' + error.message); }
    A.pendingFix = null; A.draft = null;
    await refreshCorrections(false);
    if (A.fromReport) { await sb.from('reports').update({ status: 'fixed', answer: 'Коригирано: ' + f.note, resolved_by: A.profile.display_name || A.user.email, resolved_at: new Date().toISOString() }).eq('id', A.fromReport); A.fromReport = null; await loadNotices(); }
    // Прилагаме веднага: въпросите се преизчисляват на място, кръстовищата – с презареждане на задачата.
    if (A.kind === 'question') { A.questions = null; window.PRQuiz?.reapply?.(); await loadQuestions(); if (A.parent && A.parent !== 'close') { A.view = A.parent; A.parent = null; } say('Поправено ✓ Курсистите виждат новия верен отговор и обяснението.', true); }
    else { sessionStorage.setItem('pr-after-fix', 'Поправено ✓ Курсистите виждат новия ред и обяснението.'); location.hash = 'k=' + f.id; location.reload(); }
  }


  async function sendReport(note) {
    note = (note || $('#acc-note')?.value || '').trim();
    const item = String(A.kind === 'question' ? String(A.item).replace(/\D/g, '') : A.item);
    if (!item) return say('Избери кръстовище или въпрос.');
    if (!note) return say('Опиши какво не е наред.');
    A.busy = true; draw();
    const { error } = await sb.from('reports').insert({ kind: A.kind, item_id: item, note, author_name: A.profile.display_name || A.user.email });
    A.busy = false;
    if (error) return say('Сигналът не се изпрати: ' + error.message);
    await loadNotices();
    A.view = 'main'; say('Сигналът за ' + itemName(A.kind, item) + ' е изпратен до администратора.', true);
  }

  /* ---- Известия: сигнали, въпроси от курсисти, корекции на учителите ---- */
  async function loadNotices() {
    if (!A.user) return;
    const jobs = [sb.from('asks').select('*').order('created_at', { ascending: false }).limit(300)];
    if (isStaff()) jobs.push(sb.from('reports').select('*').order('created_at', { ascending: false }).limit(200), sb.from('notes').select('*').order('created_at', { ascending: false }).limit(200));
    const [asks, reports, notes] = await Promise.all(jobs);
    if (notes) { A.notes = notes.error || !notes.data ? [] : notes.data; A.notesError = notes.error ? notes.error.message : ''; }
    A.asks = asks.error || !asks.data ? [] : asks.data; A.asksError = asks.error ? asks.error.message : '';
    if (reports) { A.reports = reports.error || !reports.data ? [] : reports.data; A.reportsError = reports.error ? reports.error.message : ''; }
    if (A.profile?.role === 'admin') {
      await refreshCorrections(false);
      const seen = A.profile.seen_at || '1970';
      A.corrNew = window.PRCorrections.list.filter(r => r.author && r.author !== A.user.id && String(r.created_at) > String(seen));
    } else A.corrNew = [];
    paintButton(); notify();
  }
  const loadReports = loadNotices;
  const openAsks = () => A.asks.filter(a => !a.answered_at);
  const newAnswers = () => A.asks.filter(a => a.user_id === A.user?.id && a.answered_at && !a.student_seen);
  const openNotes = () => A.notes.filter(n => n.status === 'open');
  const newNoteAnswers = () => A.notes.filter(n => n.author === A.user?.id && !n.author_seen);
  // Кратко „какво чака“ за менюто и известието.
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  function noticeParts() {
    const admin = A.profile?.role === 'admin', out = [];
    if (!isStaff()) { if (newAnswers().length) out.push(plural(newAnswers().length, 'нов отговор от учителя', 'нови отговора от учителя')); return out; }
    if (admin && openNotes().length) out.push(plural(openNotes().length, 'въпрос/предложение от учителя', 'въпроса/предложения от учителя'));
    if (admin && openReports().length) out.push(plural(openReports().length, 'сигнал за грешка', 'сигнала за грешка'));
    if (admin && A.corrNew.length) out.push(plural(A.corrNew.length, 'поправка на отговор', 'поправки на отговори'));
    if (openAsks().length) out.push(plural(openAsks().length, 'въпрос от курсист', 'въпроса от курсисти'));
    if (!admin && newNoteAnswers().length) out.push(plural(newNoteAnswers().length, 'отговор от администратора', 'отговора от администратора'));
    return out;
  }
  // Известие при ново нещо (проверява се на всяка минута, докато сайтът е отворен).
  const toast = document.createElement('div'); toast.className = 'acc-toast'; toast.setAttribute('role', 'status'); toast.hidden = true; document.body.append(toast);
  const baseTitle = document.title;
  function noticeItems() {
    if (!A.user) return [];
    const admin = A.profile?.role === 'admin', it = [];
    if (!isStaff()) newAnswers().forEach(a => it.push({ id: 'ans:' + a.id, view: 'myasks', text: '💬 Учителят отговори на въпроса ти' }));
    else {
      if (admin) openNotes().forEach(n => it.push({ id: 'note:' + n.id, view: 'queue', f: 'notes', text: (n.topic === 'other' ? '❓ Въпрос от ' : '💡 Предложение от ') + (n.author_name || 'учителя') + ': „' + String(n.body).slice(0, 80) + '“' }));
      if (admin) openReports().forEach(r => it.push({ id: 'report:' + r.id, view: 'queue', f: 'reports', text: '⚑ Сигнал от ' + (r.author_name || 'учителя') + ': „' + String(r.note).slice(0, 80) + '“' }));
      if (admin) A.corrNew.forEach(c => it.push({ id: 'corr:' + (c.id ?? c.kind + c.item_id + c.created_at), view: 'queue', f: 'corr', text: '✎ ' + (c.author_name || 'Учителят') + ' поправи отговор' }));
      openAsks().forEach(a => it.push({ id: 'ask:' + a.id, view: admin ? 'queue' : 'asks', f: 'asks', text: '💬 Въпрос от ' + (a.user_name || 'курсист') + ': „' + String(a.body).slice(0, 80) + '“' }));
      if (!admin) newNoteAnswers().forEach(n => it.push({ id: 'noteans:' + n.id + ':' + n.answered_at, view: 'notes', mode: n.topic === 'other' ? 'q' : 'p', text: n.topic === 'other' ? '❓ Администраторът отговори на въпроса ти' : '💡 Администраторът отговори на предложението ти' }));
    }
    return it;
  }
  function notify() {
    const n = A.user ? noticeCount() : 0;
    document.title = n ? '(' + n + ') ' + baseTitle : baseTitle;
    if (!A.user) { toast.hidden = true; return; }
    const key = 'pr-notified-' + A.user.id; let seen; try { seen = new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { seen = new Set(); }
    const items = noticeItems(), fresh = items.filter(x => !seen.has(x.id));
    const save = () => { try { localStorage.setItem(key, JSON.stringify(items.map(x => x.id).slice(-500))); } catch { } };
    // Докато е отворен списъкът, в който се виждат новите неща, те се броят за видени.
    if (dlg.open) { if (['queue', 'asks', 'notes', 'myasks'].includes(A.view)) save(); return; }
    if (!fresh.length) return;
    const first = fresh[0], one = fresh.length === 1;
    toast.innerHTML = `<span class="acc-toast-t"><b>🔔 ${one ? 'Ново известие' : fresh.length + ' нови известия'}</b><span>${esc(one ? first.text : noticeParts().join(' · '))}</span></span><button data-t="go">Виж</button><button data-t="x" aria-label="Скрий">✕</button>`;
    toast.dataset.view = first.view; toast.dataset.mode = first.mode || ''; toast.dataset.f = one && first.f ? first.f : 'all'; toast.hidden = false; toast.save = save;
    // Известието се брои за видяно, когато го затвориш, отвориш или то изчезне само след 15 секунди.
    clearTimeout(notify.t); notify.t = setTimeout(() => { toast.hidden = true; save(); }, 15000);
  }
  toast.addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return; toast.hidden = true; clearTimeout(notify.t); toast.save?.(); if (b.dataset.t !== 'go') return;
    A.filter = toast.dataset.f || 'all'; const t = document.createElement('button'); t.dataset.acc = toast.dataset.view; if (toast.dataset.mode) t.dataset.mode = toast.dataset.mode; t.hidden = true;
    A.view = 'main'; draw(); dlg.append(t); dlg.showModal(); t.click(); t.remove();
  });
  const notesCount = () => !isStaff() ? 0 : A.profile.role === 'admin' ? openNotes().length : newNoteAnswers().length;
  const noticeCount = () => !isStaff() ? newAnswers().length : A.profile.role === 'admin' ? openReports().length + openAsks().length + A.corrNew.length + openNotes().length : openAsks().length + newNoteAnswers().length;

  /* ---- Забележки: учител → администратор (функционалност, изглед) ---- */
  const TOPIC = { other: '❓ Въпрос', feature: '💡 Предложение · функция', design: '💡 Предложение · изглед' };
  // Учителят пише на администратора в два отделни списъка: въпроси (topic other) и предложения (feature, design).
  const inMode = n => !A.noteMode || (A.noteMode === 'q' ? n.topic === 'other' : n.topic !== 'other');
  const NOTE_STATUS = { open: 'Чака', done: '✓ Направено', declined: '✕ Няма да се прави' };
  function noteCard(n, admin) {
    const open = n.status === 'open';
    return `<div class="acc-card ${open || (n.author === A.user.id && !n.author_seen) ? 'open' : ''}" data-card="note-${n.id}">
      <div><b>${TOPIC[n.topic] || TOPIC.other}</b> · <span class="small muted">${esc(n.author_name || '—')}, ${when(n.created_at)}</span>${open ? ' ' + waitTag(n.created_at) : ''}</div>
      ${n.item_title ? `<div class="acc-ask-head">${n.snapshot ? svgThumb(n.snapshot) : ''}<div><b>📍 ${esc(n.item_title)}</b>${n.kind && n.item_id ? `<br><button class="link" data-acc="goto" data-kind="${esc(n.kind)}" data-id="${esc(n.item_id)}" data-card="note-${n.id}">👁 Виж задачата →</button>` : ''}</div></div>` : ''}
      <div style="white-space:pre-wrap">${esc(n.body)}</div>
      ${okPhoto(n.photo) ? `<details class="acc-photo"><summary><img src="${n.photo}" alt="Снимка към записа"><span class="small">Докосни за голям размер</span></summary><img src="${n.photo}" alt="Снимка към записа – голям размер"></details>` : ''}
      ${n.answered_at ? `<div class="acc-answer"><b>${NOTE_STATUS[n.status]}</b> · ${esc(n.answered_by || 'Администратор')}, ${new Date(n.answered_at).toLocaleDateString('bg-BG')}${n.answer ? `<div style="white-space:pre-wrap">${esc(n.answer)}</div>` : ''}</div>` : ''}
      ${admin ? `<textarea data-acc-note-answer="${n.id}" data-draft="nans-${n.id}" rows="2" maxlength="2000" placeholder="${open ? 'Отговор към учителя (по желание)' : 'Нов отговор (по желание)'}"></textarea>
      <div class="acc-row">${open ? '' : `<button class="btn ghost" data-acc="note-open" data-id="${n.id}">↺ Отвори пак</button>`}<button class="btn ${open ? 'primary' : 'ghost'}" data-acc="note-done" data-id="${n.id}">✓ Направено</button><button class="btn ghost" data-acc="note-declined" data-id="${n.id}">✕ Няма да се прави</button></div>`
        : open ? '<div class="small muted">Чака администратора.</div>' : ''}
    </div>`;
  }
  // Задачата, за която е записът: отворената в момента (кръстовище или изпитен въпрос).
  function noteTarget() {
    const cur = window.PRQuiz?.current?.(), tabNow = document.querySelector('.tabbar [aria-current="page"]')?.dataset.tab || 'priority';
    if (tabNow !== 'priority' && cur && cur.q) return { kind: 'question', item_id: String(cur.q.id), item_title: 'Въпрос № ' + cur.q.id + ': ' + String(cur.q.q).slice(0, 140), snapshot: '' };
    const T = window.PriorityTrainer; if (!T || tabNow !== 'priority') return null;
    const rnd = !!T.state?.sc?.random;
    return { kind: rnd ? '' : 'worksheet', item_id: rnd ? '' : String(T.currentId()), item_title: T.currentTitle() || 'Кръстовище', snapshot: (T.snapshot() || '').slice(0, 290000) };
  }
  const okPhoto = p => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(p || ''));
  function readPhoto(file) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        let q = .8, d = c.toDataURL('image/jpeg', q); while (d.length > 900000 && q > .3) { q -= .15; d = c.toDataURL('image/jpeg', q); }
        res(d);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }
  function noteItemField() {
    const t = A.noteTargetNow;
    const sel = `<label>За коя задача<select id="acc-note-item"><option value="none" ${A.noteItem !== 'cur' ? 'selected' : ''}>Общо – не е за конкретна задача</option>${t ? `<option value="cur" ${A.noteItem === 'cur' ? 'selected' : ''}>📍 ${esc(t.item_title.slice(0, 60))} (отворената)</option>` : ''}</select></label>`;
    const prev = A.noteItem === 'cur' && t ? `<div class="acc-ask-head">${t.snapshot ? svgThumb(t.snapshot) : ''}<div class="small">Администраторът ще види ${t.snapshot ? 'тази схема' : 'задачата'} и ще може да я отвори.</div></div>` : '';
    const hint = t ? '' : '<p class="small muted">За конкретна задача: отвори я и натисни ' + (window.PRHow ? PRHow.path('ⓘ За задачата', '✉️ Пиши на администратора') : '„ⓘ За задачата“ → „Пиши на администратора“') + '</p>';
    return sel + prev + hint;
  }
  function notePhotoField() {
    return `<label class="btn ghost acc-file">📷 ${A.notePhoto ? 'Смени снимката' : 'Прикачи снимка (по желание)'}<input type="file" id="acc-note-photo" accept="image/*"></label>
      ${A.notePhoto ? `<div class="acc-photo-prev"><img src="${A.notePhoto}" alt="Прикачената снимка"><button type="button" class="btn ghost" data-acc="note-photo-x">✕ Махни снимката</button></div>` : ''}`;
  }
  function drawNotes() {
    dlg.classList.add('wide');
    const admin = A.profile.role === 'admin', m = admin ? null : A.noteMode || 'p', q = m === 'q';
    const mine = A.notes.filter(inMode);
    const fresh = admin ? [] : mine.filter(n => A.freshIds?.has(n.id)), open = mine.filter(n => n.status === 'open' && !fresh.includes(n)), closed = mine.filter(n => n.status !== 'open' && !fresh.includes(n));
    const title = admin ? '❓💡 Въпроси и предложения от учителя' : q ? '❓ Въпроси към администратора' : '💡 Предложения към администратора';
    const word = q ? 'въпрос' : admin ? 'запис' : 'предложение';
    dlg.innerHTML = `<h3>${title}</h3>${msg()}
      ${A.notesError ? `<p class="acc-msg">Списъкът не се зареди: ${esc(A.notesError)}. Пусни отново supabase/schema.sql в Supabase → SQL Editor.</p>` : ''}
      <p class="small">${admin ? 'Тук учителят пита или предлага промени в приложението. Отговори и отбележи какво е направено.' : q ? 'Питай администратора за нещо в приложението. Отговорът ще дойде тук и ще получиш известие.' : 'Предложи нова функция или промяна в изгледа (цветове, размери, текстове). Отговорът ще дойде тук.'}</p>
      ${fresh.length ? `<h4>🔔 Нов отговор от администратора <span class="acc-badge">${fresh.length}</span></h4>${fresh.map(n => noteCard(n, admin)).join('')}` : ''}
      ${admin ? '<details class="acc-newnote"><summary>➕ Нов запис</summary>' : ''}<form class="acc-form" data-acc-form="note">
        ${q ? '<input type="hidden" id="acc-note-topic" value="other">' : `<label>За какво е<select id="acc-note-topic">${Object.entries(TOPIC).filter(([k]) => admin || k !== 'other').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>`}
        <label>${q ? 'Въпрос' : admin ? 'Текст' : 'Предложение'}<textarea id="acc-note-body" data-draft="note-body-${m || 'a'}" rows="4" maxlength="3000" required placeholder="${q ? 'Напр.: Как да видя кои курсисти са решили задача 7?' : 'Напр.: Бутонът „Следваща“ да е по-голям на телефона.'}"></textarea></label>
        ${noteItemField()}${notePhotoField()}
        <button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>Изпрати ${q ? 'въпроса' : admin ? '' : 'предложението'}</button>
      </form>${admin ? '</details>' : ''}
      <h4>Чакат отговор ${open.length ? '<span class="acc-badge">' + open.length + '</span>' : ''}</h4>
      ${open.length ? open.map(n => noteCard(n, admin)).join('') : `<p class="small muted">Няма чакащи ✓</p>`}
      ${closed.length ? `<details><summary class="small">С отговор (${closed.length})</summary>${closed.map(n => noteCard(n, admin)).join('')}</details>` : ''}
      <div class="actions"><button class="btn ghost" data-acc="back">← Меню</button></div>`;
    // „Видяно“ важи за всички записи на автора, затова се праща само когато другият списък няма нови отговори.
    if (!admin && newNoteAnswers().length && newNoteAnswers().every(inMode)) sb.rpc('notes_seen').then(({ error }) => { if (!error) { A.notes.forEach(n => { if (n.author === A.user.id) n.author_seen = true; }); paintButton(); } });
    void word;
  }
  async function sendNote() {
    const body = ($('#acc-note-body')?.value || '').trim(), topic = $('#acc-note-topic')?.value || 'other';
    if (!body) return say(A.noteMode === 'q' ? 'Напиши въпроса.' : 'Напиши текста.');
    A.busy = true; draw();
    const row = { topic, body, author_name: A.profile.display_name || A.user.email }, t = A.noteItem === 'cur' ? A.noteTargetNow : null;
    if (t) Object.assign(row, { kind: t.kind, item_id: t.item_id, item_title: t.item_title, snapshot: t.snapshot });
    if (A.notePhoto) row.photo = A.notePhoto;
    const { error } = await sb.from('notes').insert(row);
    A.busy = false;
    if (error) { say(/column|schema cache/i.test(error.message) && (t || A.notePhoto) ? 'Базата още не е обновена за задачи и снимки. Администраторът трябва да пусне новия SQL от supabase/schema.sql в Supabase → SQL Editor. Без задача и снимка записът ще мине.' : 'Не се изпрати: ' + error.message); const tb = $('#acc-note-body'); if (tb) tb.value = body; return; }
    A.notePhoto = ''; A.noteItem = 'none';
    clearDraft('note-body-' + (A.profile.role === 'admin' ? 'a' : A.noteMode || 'p')); await loadNotices(); say(A.noteMode === 'q' ? 'Въпросът е изпратен ✓ Администраторът ще получи известие.' : 'Изпратено ✓ Администраторът ще получи известие.', true);
  }
  async function answerNote(id, status) {
    const txt = (dlg.querySelector(`[data-acc-note-answer="${id}"]`)?.value || '').trim();
    const { error } = await sb.rpc('answer_note', { note_id: id, new_status: status, txt });
    if (error) return say('Не се записа: ' + error.message);
    clearDraft('nans-' + id); await loadNotices(); say(status === 'open' ? 'Забележката е отворена пак.' : 'Записано. Учителят ще види отговора.', true);
  }

  const when = d => new Date(d).toLocaleString('bg-BG', { dateStyle: 'short', timeStyle: 'short' });
  const byOld = (x, y) => String(x.created_at).localeCompare(String(y.created_at));
  function waitTag(d) {
    const h = (Date.now() - new Date(d)) / 36e5;
    const t = h < 1 ? 'току-що' : h < 24 ? 'чака ' + Math.floor(h) + ' ч' : 'чака ' + Math.floor(h / 24) + (Math.floor(h / 24) === 1 ? ' ден' : ' дни');
    return `<span class="acc-wait">${t}</span>`;
  }
  function askLink(a, card) { return `<button class="link" data-acc="goto" data-kind="${a.kind}" data-id="${esc(a.item_id)}" data-card="${card || ''}">Отвори задачата →</button>`; }
  const viewBtn = (x, card) => `<button class="btn ghost" data-acc="goto" data-kind="${x.kind}" data-id="${esc(x.item_id)}" data-card="${card}">👁 Виж задачата</button>`;
  const fixFor = (x, extra) => `<button class="btn ghost" data-acc="fix-item" data-kind="${x.kind}" data-id="${esc(x.item_id)}" ${extra || ''}>✎ Поправи отговора</button>`;
  function askVisual(a) { return a.image ? thumb(a.image, a.item_title) : svgThumb(a.snapshot); }
  function askCard(a, staff) {
    const card = 'ask-' + a.id;
    return `<div class="acc-card ${a.answered_at ? '' : 'open'}" data-card="${card}">
      <div class="acc-ask-head">${askVisual(a)}<div><b>${esc(a.item_title || itemName(a.kind, a.item_id))}</b>${staff ? '' : '<br>' + askLink(a, card)}</div></div>
      <div class="small muted">${staff ? '<b>' + esc(a.user_name || 'Курсист') + '</b> · ' : ''}${when(a.created_at)} ${staff && !a.answered_at ? waitTag(a.created_at) : ''}</div>
      <div>❓ ${esc(a.body)}</div>
      ${a.answered_at ? `<div class="acc-answer">💬 <b>${esc(a.answered_by || 'Учител')}:</b> ${esc(a.answer)}</div>${staff ? `<div class="acc-actions">${viewBtn(a, card)}</div>` : ''}`
        : staff ? `<textarea data-acc-reply="${a.id}" data-draft="reply-${a.id}" rows="3" maxlength="2000" placeholder="Твоят отговор към ${esc(a.user_name || 'курсиста')}"></textarea>
          <div class="acc-actions"><button class="btn primary" data-acc="reply" data-id="${a.id}">Изпрати отговора</button></div>
          <div class="acc-actions">${viewBtn(a, card)}${fixFor(a)}</div>`
        : '<div class="small muted">Чака отговор от учителя.</div>'}
    </div>`;
  }

  function reportCard(r) {
    const closed = r.status !== 'open', admin = A.profile.role === 'admin', card = 'rep-' + r.id;
    return `<div class="acc-card ${closed ? '' : 'open'}" data-card="${card}">
      <div><b>${esc(itemName(r.kind, r.item_id))}</b> · <span class="small muted">${esc(r.author_name || '—')}, ${when(r.created_at)}</span> ${!closed ? waitTag(r.created_at) : ''}</div>
      <div>${esc(r.note)}</div>
      ${closed ? `<div class="small"><b>${r.status === 'fixed' ? '✓ Оправено' : '✕ Не е грешка'}</b> · ${esc(r.resolved_by || '—')}${r.resolved_at ? ', ' + new Date(r.resolved_at).toLocaleDateString('bg-BG') : ''}${r.answer ? ' – ' + esc(r.answer) : ''}</div><div class="acc-actions">${viewBtn(r, card)}</div>`
        : admin ? `<textarea data-acc-answer="${r.id}" data-draft="rep-${r.id}" rows="2" maxlength="600" placeholder="Отговор към учителя (по желание)"></textarea>
      <div class="acc-actions"><button class="btn primary" data-acc="goto-fix" data-id="${r.id}">✎ Поправи отговора</button>${viewBtn(r, card)}</div>
      <div class="acc-actions"><button class="btn ghost" data-acc="resolve-fixed" data-id="${r.id}">✓ Оправено</button><button class="btn ghost" data-acc="resolve-rejected" data-id="${r.id}">✕ Не е грешка</button></div>`
        : `<div class="small muted">Чака администратора.</div><div class="acc-actions">${viewBtn(r, card)}</div>`}
    </div>`;
  }
  function corrCard(r) {
    const card = 'corr-' + r.kind + r.item_id + r.created_at;
    return `<div class="acc-card open" data-card="${esc(card)}"><div><b>${esc(itemName(r.kind, r.item_id))}</b> · <span class="small muted">${esc(r.author_name || '—')}, ${when(r.created_at)}</span></div>
      <div>✎ ${esc(corrText(r))}</div>${r.note ? `<div class="small">Обяснение: ${esc(r.note)}</div>` : ''}<div class="acc-actions">${viewBtn(r, esc(card))}${fixFor(r)}</div></div>`;
  }
  // Една опашка: за учителя – въпросите на курсистите (или сигналите му); за администратора – всичко с филтри.
  function drawQueue() {
    const admin = A.profile.role === 'admin';
    if (A.view === 'inbox') A.view = admin ? 'queue' : 'asks';
    if (A.view === 'queue' && !admin) A.view = 'asks';
    const err = A.asksError || A.reportsError;
    const errHtml = err ? `<p class="acc-msg">Не се заредиха: ${esc(err)}. Пусни отново supabase/schema.sql в Supabase → SQL Editor.</p>` : '';
    const asks = openAsks().slice().sort(byOld), answered = A.asks.filter(a => a.answered_at).slice(0, 40);
    const open = openReports().slice().sort(byOld), closed = A.reports.filter(r => r.status !== 'open').slice(0, 30);
    const back = '<div class="actions"><button class="btn ghost" data-acc="back">← Меню</button></div>';
    const askSec = (head) => `${head ? `<p class="acc-sub">💬 Въпроси от курсисти (${asks.length})</p>` : ''}${asks.length ? asks.map(a => askCard(a, true)).join('') : '<p class="small muted">Няма въпроси без отговор ✓</p>'}
      ${answered.length ? `<details><summary class="small">Отговорени (${answered.length})</summary>${answered.map(a => askCard(a, true)).join('')}</details>` : ''}`;
    if (A.view === 'asks') {
      dlg.classList.add('wide');
      dlg.innerHTML = `<h3>💬 Въпроси от курсистите</h3>${msg()}${errHtml}<p class="small muted">Най-старият въпрос е най-горе. Отговорът стига до курсиста като известие.</p>${askSec(false)}${back}`;
      return;
    }
    if (A.view === 'myreports') {
      dlg.innerHTML = `<h3>⚑ Сигнали за грешки</h3>${msg()}${errHtml}<p class="small muted">Сигналите отиват при администратора. Изпраща се от „ⓘ За задачата“ → „✎ Поправи отговора“ → „Не знам верния – само сигнал“.</p>
        <p class="acc-sub">Чакат администратора (${open.length})</p>${open.length ? open.map(reportCard).join('') : '<p class="small muted">Няма чакащи ✓</p>'}
        ${closed.length ? `<details><summary class="small">Затворени (${closed.length})</summary>${closed.map(reportCard).join('')}</details>` : ''}${back}`;
      return;
    }
    dlg.classList.add('wide');
    const notesOpen = openNotes().slice().sort(byOld), corr = A.corrNew.slice().sort(byOld);
    const F = [['all', 'Всички', noticeCount()], ['asks', '💬 Въпроси', asks.length], ['reports', '⚑ Сигнали', open.length], ['corr', '✎ Поправки', corr.length], ['notes', '❓💡 От учителя', notesOpen.length]];
    const f = A.filter, show = k => f === 'all' || f === k;
    const empty = !noticeCount() && f === 'all';
    dlg.innerHTML = `<h3>📥 За преглед</h3>${msg()}${errHtml}
      <div class="acc-filters" role="group" aria-label="Филтър">${F.map(([k, t, n]) => `<button data-acc="filter" data-f="${k}" aria-pressed="${f === k}">${t}${n ? ' · ' + n : ''}</button>`).join('')}</div>
      ${empty ? '<p class="acc-msg ok">Всичко е прегледано ✓</p>' : ''}
      ${show('notes') && (notesOpen.length || f === 'notes') ? `<p class="acc-sub">❓💡 Въпроси и предложения от учителя (${notesOpen.length})</p>${notesOpen.length ? notesOpen.map(n => noteCard(n, true)).join('') : '<p class="small muted">Няма чакащи ✓</p>'}${f === 'notes' ? '<div class="acc-actions"><button class="btn ghost" data-acc="notes">Всички въпроси и предложения →</button></div>' : ''}` : ''}
      ${show('reports') && (open.length || f === 'reports') ? `<p class="acc-sub">⚑ Сигнали от учителя (${open.length})</p>${open.length ? open.map(reportCard).join('') : '<p class="small muted">Няма нови сигнали ✓</p>'}${f === 'reports' && closed.length ? `<details><summary class="small">Затворени (${closed.length})</summary>${closed.map(reportCard).join('')}</details>` : ''}` : ''}
      ${show('corr') && (corr.length || f === 'corr') ? `<p class="acc-sub">✎ Нови поправки от учителя (${corr.length})</p>${corr.length ? corr.map(corrCard).join('') + '<div class="acc-actions"><button class="btn ghost" data-acc="corr-seen">✓ Прегледах поправките</button></div>' : '<p class="small muted">Няма нови поправки ✓</p>'}` : ''}
      ${show('asks') && (asks.length || f === 'asks') ? askSec(true) : ''}
      ${f === 'all' ? '<div class="acc-actions"><button class="btn ghost" data-acc="history">📜 История на корекциите</button></div>' : ''}${back}`;
  }
  async function resolveReport(id, status) {
    const answer = (dlg.querySelector(`[data-acc-answer="${id}"]`)?.value || '').trim();
    const { error } = await sb.from('reports').update({ status, answer, resolved_by: A.profile.display_name || A.user.email, resolved_at: new Date().toISOString() }).eq('id', id);
    if (error) return say('Не се записа: ' + error.message);
    clearDraft('rep-' + id); await loadNotices(); say(status === 'fixed' ? 'Отбелязано като оправено.' : 'Отбелязано: не е грешка.', true);
  }
  async function sendReply(id) {
    const txt = (dlg.querySelector(`[data-acc-reply="${id}"]`)?.value || '').trim();
    if (!txt) return say('Напиши отговор.');
    const { error } = await sb.rpc('answer_ask', { ask_id: id, txt });
    if (error) return say('Отговорът не се изпрати: ' + error.message);
    clearDraft('reply-' + id); await loadNotices(); say('Отговорът е изпратен. Курсистът ще види известие.', true);
  }
  async function markCorrSeen() {
    const now = new Date().toISOString();
    const { error } = await sb.from('profiles').update({ seen_at: now }).eq('id', A.user.id);
    if (error) return say('Не се записа: ' + error.message);
    A.profile.seen_at = now; await loadNotices(); say('Отбелязано като видяно.', true);
  }
  async function drawHistory() {
    dlg.innerHTML = '<h3>📜 История на корекциите</h3><p class="small muted">Зареждам…</p>';
    await refreshCorrections(false); await loadQuestions().catch(() => { });
    if (A.view !== 'history') return;
    const all = window.PRCorrections.list.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    dlg.innerHTML = `<h3>📜 История на корекциите</h3><p class="small">Всяка поправка – коя задача, от кого, кога и какво е променено. Нищо не се изтрива.</p>
      ${all.length ? all.map(r => `<div class="acc-card"><div><b>${esc(itemName(r.kind, r.item_id))}</b> · <span class="small muted">${esc(r.author_name || '—')}, ${new Date(r.created_at).toLocaleString('bg-BG')}</span> ${askLink(r)}</div><div>✎ ${esc(corrText(r))}</div>${r.note ? `<div class="small">Обяснение: ${esc(r.note)}</div>` : ''}</div>`).join('') : '<p class="small muted">Още няма корекции.</p>'}
      <div class="actions"><button class="btn ghost" data-acc="back">← Назад</button></div>`;
  }

  /* ---- Въпрос към учителя (курсист) ---- */
  async function openAsk(kind, item) {
    A.view = 'ask'; A.ask = { kind, item_id: String(item), item_title: itemName(kind, item), image: '', snapshot: '' };
    if (kind === 'worksheet') {
      const T = window.PriorityTrainer;
      if (T && String(T.currentId()) === String(item)) { A.ask.item_title = T.currentTitle() || A.ask.item_title; A.ask.snapshot = (T.snapshot() || '').slice(0, 290000); }
    }
    draw(); dlg.showModal();
    if (kind === 'question' && window.PRQuiz) {
      const q = await window.PRQuiz.find(item).catch(() => null);
      if (q) { A.ask.item_title = 'Въпрос № ' + q.id + ': ' + q.q.slice(0, 140); A.ask.image = q.image || ''; if (A.view === 'ask') draw(); }
    }
  }
  function drawAsk() {
    const a = A.ask;
    dlg.innerHTML = `<h3>💬 Въпрос към учителя</h3>${msg()}
      <div class="acc-ask-head">${askVisual(a)}<div><b>${esc(a.item_title)}</b></div></div>
      <form class="acc-form" data-acc-form="ask" style="margin-top:10px">
        <label>Твоят въпрос<textarea id="acc-ask" rows="4" maxlength="2000" required placeholder="напр. Защо 5 минава преди 3, нали 3 е отдясно?"></textarea></label>
        <button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>Изпрати на учителя</button>
      </form>
      <p class="small muted">Ще получиш известие тук (👤 горе), когато учителят отговори. Всички въпроси и отговори са в „Моите въпроси“.</p>
      <div class="actions"><button class="btn ghost" data-acc="close">Затвори</button></div>`;
  }
  async function sendAsk() {
    const body = ($('#acc-ask')?.value || '').trim();
    if (!body) return say('Напиши въпроса си.');
    A.busy = true; draw();
    const { error } = await sb.from('asks').insert({ ...A.ask, body, user_name: A.profile.display_name || A.user.email });
    A.busy = false;
    if (error) return say('Въпросът не се изпрати: ' + error.message);
    await loadNotices();
    A.view = 'myasks'; say('Въпросът е изпратен ✓ Учителят ще ти отговори.', true);
  }
  function drawMyAsks() {
    const mine = A.asks.filter(a => a.user_id === A.user.id);
    dlg.innerHTML = `<h3>💬 Моите въпроси към учителя</h3>${msg()}
      ${A.asksError ? `<p class="acc-msg">Не се заредиха: ${esc(A.asksError)}</p>` : ''}
      ${mine.length ? mine.map(a => askCard(a, false)).join('') : '<p class="small muted">Още нямаш въпроси. ' + (window.PRHow ? PRHow.path('ⓘ За задачата', '💬 Питай учителя') : '„ⓘ За задачата“ → „Питай учителя“') + '</p>'}
      <div class="actions"><button class="btn ghost" data-acc="back">← Назад</button></div>`;
    if (newAnswers().length) sb.rpc('asks_seen').then(() => { A.asks.forEach(a => { if (a.user_id === A.user.id) a.student_seen = true; }); paintButton(); });
  }
  // „Виж задачата“ затваря прозореца, а лентата долу връща обратно към същата карта.
  const ret = document.createElement('div'); ret.className = 'acc-return'; ret.hidden = true; document.body.append(ret);
  ret.addEventListener('click', e => {
    const b = e.target.closest('[data-ret]'); if (!b) return;
    ret.hidden = true; if (b.dataset.ret !== 'go' || !A.returnTo) return;
    const r = A.returnTo; A.returnTo = null; A.view = r.view; A.msg = ''; draw(); dlg.showModal();
    setTimeout(() => { const c = r.card && dlg.querySelector(`[data-card="${CSS.escape(r.card)}"]`); if (c) c.scrollIntoView({ block: 'center' }); }, 60);
  });
  async function gotoItem(kind, id, card) {
    if (isStaff() && A.view !== 'main') {
      const a = card && card.startsWith('ask-') ? A.asks.find(x => 'ask-' + x.id === card) : null;
      A.returnTo = { view: A.view, card };
      ret.innerHTML = `<button data-ret="go">← Обратно${a ? ' към въпроса на ' + esc((a.user_name || 'курсиста').split(' ')[0]) : ' към списъка'}</button><button data-ret="x" aria-label="Скрий">✕</button>`;
      ret.hidden = false;
    }
    dlg.close();
    const push = () => setTimeout(() => { if (A.returnTo && !ret.hidden) try { history.pushState({ tab: document.querySelector('.tabbar [aria-current="page"]')?.dataset.tab, ret: 1 }, ''); } catch {} }, 80);
    if (kind === 'question') { const r = await window.PRQuiz?.open(id); push(); return r; }
    if (!window.PriorityTrainer?.open(id)) alert('Тази ситуация не е от листовете на курса и не може да се отвори по номер.');
    push();
  }

  /* ---- Напредък на курсистите (учител/администратор) ---- */
  const mmss = ms => { const t = Math.round(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  // Прогресът се пише от браузъра на курсиста – преди показване всяко поле става число или текст с очаквания вид.
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const str = (v, max) => String(v ?? '').slice(0, max || 200);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const arr = v => Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [];
  function clean(d) {
    const g = obj(d[KEYS[0]]), q0 = obj(d[KEYS[1]]);
    const history = arr(g.history).slice(-1000).map(h => obj(h)).map(h => ({ id: str(h.id, 20), title: str(h.title, 120), date: str(h.date, 40), decideMs: num(h.decideMs), errors: num(h.errors) }));
    const quiz = {};
    Object.entries(q0).forEach(([b, items]) => { if (b[0] === '_' || !/^[\w-]{1,40}$/.test(b)) return; quiz[b] = {}; Object.entries(obj(items)).slice(0, 2000).forEach(([id, x]) => { x = obj(x); quiz[b][str(id, 20)] = { attempts: num(x.attempts), correct: num(x.correct), last: x.last === true, date: str(x.date, 40) }; }); });
    const exams = arr(q0._exams).slice(-50).map(e => obj(e)).map(e => ({ bank: str(e.bank, 40), date: str(e.date, 40), n: num(e.n), ok: num(e.ok), need: num(e.need), ms: num(e.ms), pass: e.pass === true }));
    return { history, quiz, exams };
  }
  function summarize(row) {
    const c = clean(obj(row.data)), g = { history: c.history }, q = c.quiz, exams = c.exams;
    const hist = (g.history || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const timed = hist.filter(h => h.decideMs > 0).map(h => h.decideMs);
    const k = Math.min(5, Math.floor(timed.length / 2));
    const first = k ? avg(timed.slice(0, k)) : 0, last = k ? avg(timed.slice(-k)) : 0;
    const banks = {};
    Object.entries(q).forEach(([bank, items]) => { const v = Object.values(items || {}); banks[bank] = { done: v.length, ok: v.filter(x => x.last).length, attempts: v.reduce((a, x) => a + (x.attempts || 0), 0) }; });
    const per = {};
    hist.forEach(h => { const p = per[h.id] || (per[h.id] = { title: h.title || ('Кръстовище ' + h.id), times: [], tries: 0, errors: 0 }); p.tries++; p.errors += h.errors || 0; if (h.decideMs > 0) p.times.push(h.decideMs); });
    const dates = hist.map(h => h.date).concat(...Object.values(q).map(items => Object.values(items || {}).map(x => x.date))).filter(Boolean).sort();
    const quizDates = [].concat(...Object.values(q).map(items => Object.values(items || {}).map(x => x.date))).filter(Boolean);
    return { exams, quizDates, hist, timed, first, last, k, banks, per, unique: Object.keys(per).length, avgT: avg(timed), best: timed.length ? Math.min(...timed) : 0, lastActive: dates[dates.length - 1] || row.updated_at };
  }
  const BANK = { categories: 'Изпит: категории', priority: 'Изпит: предимство', 'priority-questions': 'Изпит: предимство', 'category-questions': 'Категории' };
  const trend = s => !s.k ? '<span class="muted">малко данни</span>' : s.last < s.first ? `<span class="acc-good">▼ ${mmss(s.first - s.last)} по-бързо</span>` : s.last > s.first ? `<span class="acc-bad">▲ ${mmss(s.last - s.first)} по-бавно</span>` : 'без промяна';
  // Активност за последните 14 дни – по нея се подреждат курсистите.
  function activity(s) {
    const from = new Date(Date.now() - 14 * 864e5).toISOString();
    return s.hist.filter(h => String(h.date) >= from).length + s.quizDates.filter(d => String(d) >= from).length;
  }
  const ago = d => { if (!d) return 'никога'; const days = Math.floor((Date.now() - new Date(d)) / 864e5); return days <= 0 ? 'днес' : days === 1 ? 'вчера' : 'преди ' + days + ' дни'; };
  function quizTotals(s) { const v = Object.values(s.banks); return { done: v.reduce((a, x) => a + x.done, 0), ok: v.reduce((a, x) => a + x.ok, 0) }; }
  function studentDetail(u) {
    const s = u.s;
    const rows = Object.entries(s.per).sort((a, b) => (+a[0] || 0) - (+b[0] || 0)).map(([id, p]) => `<tr><td>${esc(p.title)}</td><td class="n">${p.tries}</td><td class="n">${p.times.length ? mmss(p.times[0]) : '—'}</td><td class="n">${p.times.length ? mmss(p.times[p.times.length - 1]) : '—'}</td><td class="n">${p.times.length ? mmss(Math.min(...p.times)) : '—'}</td><td class="n">${p.errors}</td></tr>`).join('');
    const recent = s.hist.slice(-10).reverse().map(h => `<li>${new Date(h.date).toLocaleString('bg-BG')} – ${esc(h.title || 'Кръстовище ' + h.id)}: ${h.decideMs > 0 ? mmss(h.decideMs) : '—'}, ${h.errors || 0} грешни проверки</li>`).join('');
    return `<div class="acc-detail">
      <div class="pt-stats-grid"><div><b>${s.hist.length}</b><span>решени кръстовища</span></div><div><b>${s.timed.length ? mmss(s.avgT) : '—'}</b><span>средно за решение</span></div><div><b>${s.best ? mmss(s.best) : '—'}</b><span>най-бързо</span></div></div>
      <p class="small">Тенденция: ${trend(s)}${s.k ? ` (първите ${s.k}: ${mmss(s.first)} → последните ${s.k}: ${mmss(s.last)})` : ''}</p>
      <h4>📝 Тестове</h4>
      ${Object.keys(s.banks).length ? `<table class="acc-tbl"><tr><th>Раздел</th><th class="n">въпроси</th><th class="n">верни сега</th><th class="n">опити</th></tr>${Object.entries(s.banks).map(([b, v]) => `<tr><td>${BANK[b] || esc(b)}</td><td class="n">${v.done}</td><td class="n">${v.ok} (${v.done ? Math.round(v.ok / v.done * 100) : 0}%)</td><td class="n">${v.attempts}</td></tr>`).join('')}</table>` : '<p class="small muted">Още не е решавал тестове.</p>'}
      <h4>⏱ Пробни изпити</h4>
      ${s.exams.length ? `<div class="acc-scroll"><table class="acc-tbl"><tr><th>Дата</th><th>Раздел</th><th class="n">верни</th><th class="n">време</th><th>резултат</th></tr>${s.exams.slice(-10).reverse().map(e => `<tr><td>${new Date(e.date).toLocaleString('bg-BG', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${BANK[e.bank] || esc(e.bank)}</td><td class="n">${e.ok}/${e.n}</td><td class="n">${mmss(e.ms)}</td><td>${e.pass ? '<span class="acc-good">✓ издържан</span>' : '<span class="acc-bad">✕ неиздържан</span>'}</td></tr>`).join('')}</table></div>` : '<p class="small muted">Още няма пробни изпити.</p>'}
      <h4>🚦 По кръстовища</h4>
      ${rows ? `<div class="acc-scroll"><table class="acc-tbl"><tr><th>Кръстовище</th><th class="n">пъти</th><th class="n">първо</th><th class="n">последно</th><th class="n">най-бързо</th><th class="n">грешки</th></tr>${rows}</table></div>` : '<p class="small muted">Още не е решавал кръстовища.</p>'}
      ${recent ? `<details><summary class="small">Последни 10 опита</summary><ol class="acc-hist">${recent}</ol></details>` : ''}
    </div>`;
  }
  function studentRow(u, i) {
    const s = u.s, qt = quizTotals(s);
    return `<details class="acc-stu" ${A.student === u.id ? 'open' : ''} data-stu="${u.id}" data-name="${esc(String(u.display_name || '').toLowerCase())}"><summary>
        <span class="acc-who"><b>${esc(u.display_name || '—')}</b><small>последно: ${ago(s.lastActive)} · ${u.act} решени за 14 дни</small></span>
        <span class="acc-chips"><span title="Решени кръстовища">🚦 ${s.hist.length}</span><span title="Средно време за решение">⏱ ${s.timed.length ? mmss(s.avgT) : '—'}</span>${s.exams.length ? `<span title="Издържани пробни изпити">🎓 ${s.exams.filter(e => e.pass).length}/${s.exams.length}</span>` : ''}<span title="Решени тестови въпроси (верни)">📝 ${qt.done}${qt.done ? ' · ' + Math.round(qt.ok / qt.done * 100) + '%' : ''}</span></span>
        <span class="acc-trend">${trend(s)}</span>
      </summary>${studentDetail(u)}</details>`;
  }
  async function drawStudents() {
    dlg.classList.add('wide');
    if (!A.students) {
      dlg.innerHTML = `<h3>📊 Напредък на курсистите</h3><p class="small muted">Зареждам…</p>`;
      const [p, g] = await Promise.all([sb.from('profiles').select('id,display_name,role,created_at'), sb.from('progress').select('user_id,data,updated_at')]);
      if (p.error || g.error) return say('Не се зареди: ' + (p.error || g.error).message);
      const prog = new Map((g.data || []).map(r => [r.user_id, r]));
      A.students = (p.data || []).filter(u => u.role === 'student' || prog.has(u.id))
        .map(u => { const s = summarize(prog.get(u.id) || { data: {}, updated_at: null }); return { ...u, s, act: activity(s) }; })
        .sort((a, b) => b.act - a.act || (b.s.hist.length + quizTotals(b.s).done) - (a.s.hist.length + quizTotals(a.s).done) || String(b.s.lastActive || '').localeCompare(String(a.s.lastActive || '')));
      if (A.view !== 'students') return;
    }
    const has = u => u.s.hist.length || quizTotals(u.s).done || u.s.exams.length;
    const az = (x, y) => !x.display_name - !y.display_name || String(x.display_name || '').localeCompare(String(y.display_name || ''), 'bg');
    const active = A.students.filter(has).slice(), idle = A.students.filter(u => !has(u)).sort(az);
    if (A.stuSort === 'az') active.sort(az);
    dlg.innerHTML = `<h3>👥 Курсисти</h3>${msg()}
      <div class="acc-search"><input type="search" id="acc-stu-q" data-draft="stu-q" placeholder="🔍 Търси по име" aria-label="Търси курсист по име" autocomplete="off">
        <button class="chip" data-acc="stu-sort" data-v="act" aria-pressed="${A.stuSort !== 'az'}">По активност</button><button class="chip" data-acc="stu-sort" data-v="az" aria-pressed="${A.stuSort === 'az'}">А–Я</button></div>
      <p class="small muted">Натисни име за подробности. 🚦 решени кръстовища · ⏱ средно време за решение · 📝 тестови въпроси · 🎓 издържани пробни изпити · ▼ става по-бърз.</p>
      <div class="acc-list">${active.length ? active.map(studentRow).join('') : '<p class="small muted">Още никой не е решавал задачи.</p>'}</div>
      <p class="small muted" id="acc-stu-none" hidden>Няма курсист с такова име.</p>
      ${idle.length ? `<details class="small" id="acc-idle"><summary>Още не са решавали (${idle.length})</summary><div class="acc-list">${idle.map(u => `<div class="acc-idle" data-name="${esc(String(u.display_name || '').toLowerCase())}">${esc(u.display_name || '—')}</div>`).join('')}</div></details>` : ''}
      <div class="actions"><button class="btn ghost" data-acc="refresh-students">Обнови</button><button class="btn ghost" data-acc="back">← Меню</button></div>`;
    restoreDrafts(); afterRender();
  }

  /* ---- Роли (само администратор) ---- */
  async function drawRoles() {
    if (A.pendingRole) {
      const r = A.pendingRole;
      dlg.innerHTML = `<h3>Смяна на роля</h3>${msg()}<p>Смени ролята на <b>${esc(r.label)}</b> от <b>${ROLE[r.from]}</b> на <b>${ROLE[r.to]}</b>?</p>
        <p class="small">${r.to === 'student' ? 'Губи достъпа до поправките, известията и напредъка на курсистите.' : r.to === 'admin' ? 'Ще може да сменя роли и да вижда всичко.' : 'Ще може да поправя отговори за всички и да вижда напредъка на курсистите.'}</p>
        <div class="actions"><button class="btn ghost" data-acc="role-cancel">Отказ</button><button class="btn primary" data-acc="role-confirm" ${A.busy ? 'disabled' : ''}>Да, смени</button></div>`;
      return;
    }
    dlg.innerHTML = `<h3>👥 Роли</h3>${msg()}<p class="small muted">Зареждам…</p>`;
    let { data, error } = await sb.rpc('admin_profiles');
    if (error || !Array.isArray(data)) ({ data, error } = await sb.from('profiles').select('id,display_name,role,created_at,contact_email').order('created_at'));
    if (error) ({ data, error } = await sb.from('profiles').select('id,display_name,role,created_at').order('created_at'));
    if (error) return say('Не се заредиха: ' + error.message);
    if (A.view !== 'roles' || A.pendingRole) return;
    A.roleRows = data;
    const rank = { admin: 0, teacher: 1, student: 2 };
    data = data.slice().sort((x, y) => rank[x.role] - rank[y.role] || String(x.display_name || '').localeCompare(String(y.display_name || ''), 'bg'));
    const row = u => `<div class="acc-user" data-name="${esc((String(u.display_name || '') + ' ' + String(u.contact_email || '')).toLowerCase())}">`;
    dlg.innerHTML = `<h3>🔑 Роли</h3>${msg()}<p class="small">Учителите поправят отговори и виждат напредъка. Само администратор сменя роли. Всяка смяна се потвърждава.</p>
      <div class="acc-search"><input type="search" id="acc-role-q" data-draft="role-q" placeholder="🔍 Търси по име или имейл" aria-label="Търси потребител" autocomplete="off"></div>
      <div class="acc-users">${data.map((u, i) => `${i === 0 || (data[i - 1].role === 'student') !== (u.role === 'student') ? `<p class="acc-sub">${u.role === 'student' ? 'Курсисти' : 'Служители'}</p>` : ''}${row(u)}<span><b>${esc(u.display_name || '(без име)')}</b>${u.id === A.user.id ? ' <span class="acc-pill">ти</span>' : ''}<small>${[u.contact_email ? esc(u.contact_email) : '', u.created_at && !isNaN(new Date(u.created_at)) ? 'от ' + new Date(u.created_at).toLocaleDateString('bg-BG') : ''].filter(Boolean).join(' · ')}</small></span>
        <select data-acc-role="${u.id}" aria-label="Роля на ${esc(u.display_name || 'потребителя')}" ${u.id === A.user.id ? 'disabled title="Собствената си роля не можеш да смениш"' : ''}>${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}</div>
      <p class="small muted" id="acc-role-none" hidden>Няма потребител с такова име.</p>
      <div class="actions"><button class="btn ghost" data-acc="back">← Меню</button></div>`;
    restoreDrafts(); afterRender();
    if (A.roleFocus) { const el = dlg.querySelector(`[data-acc-role="${A.roleFocus}"]`); A.roleFocus = null; if (el) el.closest('.acc-user').scrollIntoView({ block: 'center' }); }
  }
  // Филтър по име в „Курсисти“ и „Роли“ – без пречертаване, за да не се губи фокусът.
  function afterRender() {
    const f = (inputId, sel, none) => {
      const inp = dlg.querySelector(inputId); if (!inp) return;
      const q = inp.value.trim().toLowerCase(); let shown = 0;
      dlg.querySelectorAll(sel).forEach(el => { const ok = !q || el.dataset.name.includes(q); el.hidden = !ok; if (ok) shown++; });
      const n = dlg.querySelector(none); if (n) n.hidden = !q || shown > 0;
      const idle = dlg.querySelector('#acc-idle'); if (idle && q) idle.open = true;
    };
    f('#acc-stu-q', '.acc-stu,.acc-idle', '#acc-stu-none');
    f('#acc-role-q', '.acc-user', '#acc-role-none');
    dlg.querySelectorAll('.acc-sub').forEach(h => { if (dlg.querySelector('#acc-role-q')) { let n = h.nextElementSibling, any = false; while (n && n.classList.contains('acc-user')) { if (!n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; } });
  }


  /* ---------- синхронизация на прогреса ---------- */
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const rawSet = Storage.prototype.setItem;
  function writeLocal(k, v) { if (v == null) return; try { rawSet.call(localStorage, k, JSON.stringify(v)); } catch (e) { } }
  function mergeGuided(a, b) {
    if (!a) return b; if (!b) return a;
    const seen = new Set(), history = [];
    (a.history || []).concat(b.history || []).forEach(h => { const k = h.id + '|' + h.date; if (!seen.has(k)) { seen.add(k); history.push(h); } });
    history.sort((x, y) => String(x.date).localeCompare(String(y.date)));
    return { id: a.id ?? b.id, completed: Object.assign({}, b.completed, a.completed), history: history.slice(-1000) };
  }
  function mergeQuiz(a, b) {
    if (!a) return b; if (!b) return a;
    const out = {};
    // Пробните изпити са списък: обединяваме по дата и раздел, пазим последните 50.
    const ex = [].concat(Array.isArray(a._exams) ? a._exams : Object.values(a._exams || {}), Array.isArray(b._exams) ? b._exams : Object.values(b._exams || {})), seen = new Set();
    const exams = ex.filter(e => e && e.date && !seen.has(e.date + '|' + e.bank) && seen.add(e.date + '|' + e.bank)).sort((x, y) => String(x.date).localeCompare(String(y.date))).slice(-50);
    if (exams.length) out._exams = exams;
    for (const bank of new Set(Object.keys(a).concat(Object.keys(b)))) {
      if (bank === '_exams') continue;
      out[bank] = Object.assign({}, b[bank]);
      for (const [id, r] of Object.entries(a[bank] || {})) {
        const o = out[bank][id];
        if (!o || String(r.date) > String(o.date)) out[bank][id] = r;
      }
    }
    return out;
  }
  let pushTimer = null, syncing = false;
  function schedulePush() { if (!A.user || syncing || isStaffLogin(A.user)) return; clearTimeout(pushTimer); pushTimer = setTimeout(pushProgress, 1500); }
  async function pushProgress() {
    if (!A.user || isStaffLogin(A.user)) return;
    const data = {}; KEYS.forEach(k => { data[k] = read(k); });
    await sb.from('progress').upsert({ user_id: A.user.id, data, updated_at: new Date().toISOString() });
  }
  async function pullProgress() {
    syncing = true;
    const { data } = await sb.from('progress').select('data').eq('user_id', A.user.id).maybeSingle();
    const remote = (data && data.data) || {};
    let changed = false;
    const before = KEYS.map(k => localStorage.getItem(k));
    writeLocal(KEYS[0], mergeGuided(read(KEYS[0]), remote[KEYS[0]]));
    writeLocal(KEYS[1], mergeQuiz(read(KEYS[1]), remote[KEYS[1]]));
    KEYS.forEach((k, i) => { if (localStorage.getItem(k) !== before[i] && before[i] !== null || (before[i] === null && remote[k])) changed = true; });
    syncing = false;
    await pushProgress();
    return changed;
  }
  Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === localStorage && KEYS.includes(k)) schedulePush(); };
  window.addEventListener('pagehide', () => { if (pushTimer) { clearTimeout(pushTimer); pushProgress(); } });

  /* ---------- корекции от сървъра ---------- */
  async function refreshCorrections(reloadIfChanged) {
    const { data, error } = await sb.from('corrections').select('kind,item_id,value,note,author,author_name,created_at').order('created_at');
    if (error || !data) return;
    const changed = window.PRCorrections.store(data);
    if (changed && reloadIfChanged && !sessionStorage.getItem('pr-corr-reloaded')) {
      sessionStorage.setItem('pr-corr-reloaded', '1'); location.reload();
    } else if (changed) { A.questions = null; }
  }

  /* ---------- сесия ---------- */
  async function loadProfile() {
    // Имейлът за известия е личен: след schema.sql §9 идва от my_contact(); преди това – директно.
    let { data, error } = await sb.from('profiles').select('display_name,role,seen_at').eq('id', A.user.id).maybeSingle();
    if (error) ({ data } = await sb.from('profiles').select('display_name,role').eq('id', A.user.id).maybeSingle());
    A.profile = data || { display_name: A.user.email.split('@')[0], role: 'student' };
    const c = await sb.rpc('my_contact');
    const row = !c.error && (Array.isArray(c.data) ? c.data[0] : c.data);
    if (row) Object.assign(A.profile, row);
    else { const d = await sb.from('profiles').select('contact_email,notify_stats,notify_news').eq('id', A.user.id).maybeSingle(); if (!d.error && d.data) Object.assign(A.profile, d.data); }
    document.body.classList.toggle('is-staff', isStaff());
    paintButton();
    loadNotices();
  }
  async function onSignedIn(user, fresh) {
    A.user = user; await loadProfile();
    const changed = isStaffLogin(user) ? false : await pullProgress();
    if (changed && fresh && !sessionStorage.getItem('pr-sync-reloaded')) { sessionStorage.setItem('pr-sync-reloaded', '1'); location.reload(); }
  }

  // Една стъпка назад в профила. Връща false, когато няма къде – тогава прозорецът се затваря.
  function goBack() {
    if (!dlg.open) return false;
    if (A.pendingFix) { A.pendingFix = null; draw(); return true; }
    if (A.pendingRole) { A.roleFocus = A.pendingRole.id; A.pendingRole = null; draw(); return true; }
    if (!A.user) { if (A.view === 'main') return false; A.view = 'main'; draw(); return true; }
    if (A.view === 'main' || A.view === 'ask') return false;
    if (A.fromNav && !A.parent) { A.fromNav = false; return false; }
    if (A.parent === 'close') { A.parent = null; return false; }
    A.view = A.parent || 'main'; A.parent = null; A.fromReport = null; A.msg = ''; draw(); return true;
  }
  window.PRAccount = { back: () => { const ok = goBack(); if (!ok && dlg.open) dlg.close(); return ok; },
    // „Назад“ след „Виж задачата“: връща към списъка, от който е отворена задачата.
    returnBack: () => { if (ret.hidden || !A.returnTo) return false; ret.querySelector('[data-ret="go"]')?.click(); return true; } };

  // За менюто (nav.js): кой е влязъл, колко чака, и отваряне на изглед от профила.
  window.PRAccount.info = () => {
    const role = A.profile?.role || (A.user ? 'student' : null), staff = isStaff();
    const ans = A.user && staff ? newNoteAnswers() : [];
    return { configured: !!configured, user: !!A.user, role, name: A.profile?.display_name || '', staffLogin: !!(A.user && isStaffLogin(A.user)),
      notices: A.user ? noticeCount() : 0, parts: A.user ? noticeParts() : [], asks: staff ? openAsks().length : 0,
      qNew: ans.filter(n => n.topic === 'other').length, pNew: ans.filter(n => n.topic !== 'other').length,
      myAnswers: A.user && !staff ? newAnswers().length : 0, myOpen: A.user ? A.reports.filter(r => r.status === 'open' && r.author === A.user.id).length : 0 };
  };
  window.PRAccount.go = (act, mode, item) => {
    ret.hidden = true; A.msg = ''; A.view = 'main'; A.parent = null; A.pendingFix = null; A.pendingRole = null; draw();
    if (!dlg.open) dlg.showModal();
    if (act === 'main' || act === 'login') return;
    A.fromNav = true;
    const b = document.createElement('button'); b.dataset.acc = act; if (mode) b.dataset.mode = mode; if (item) b.dataset.item = '1'; b.hidden = true; dlg.append(b); b.click(); b.remove();
  };

  /* ---------- събития ---------- */
  btn.addEventListener('click', () => { A.fromNav = false; ret.hidden = true; A.msg = ''; A.view = 'main'; A.parent = null; A.pendingFix = null; A.pendingRole = null; draw(); dlg.showModal(); });
  dlg.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-acc]'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const a = b.dataset.acc; A.msg = '';
    if (a === 'close') return dlg.close();
    if (a === 'to-register') { A.view = 'register'; return draw(); }
    if (a === 'to-login') { A.view = 'main'; return draw(); }
    if (a === 'to-reset') { A.view = 'reset'; return draw(); }
    if (a === 'to-staff') { A.view = 'staff'; return draw(); }
    if (a === 'roles') { A.view = 'roles'; A.pendingRole = null; return draw(); }
    if (a === 'new-report') { A.parent = null; const cur = window.PRQuiz?.current?.(); A.view = 'fix'; A.pendingFix = null; if (cur && cur.q) { A.kind = 'question'; A.item = String(cur.q.id); } else { A.kind = 'worksheet'; A.item = String(window.PriorityTrainer?.currentId?.() || '1'); } return draw(); }
    if (a === 'only-report') return sendReport();
    if (a === 'reply') return sendReply(+b.dataset.id);
    if (a === 'corr-seen') return markCorrSeen();
    if (a === 'history') { A.parent = A.view === 'main' ? null : A.view; A.view = 'history'; return draw(); }
    if (a === 'myasks') { A.view = 'myasks'; draw(); await loadNotices(); if (A.view === 'myasks') draw(); return; }
    if (a === 'goto') return gotoItem(b.dataset.kind, b.dataset.id, b.dataset.card);
    if (a === 'inbox' || a === 'queue' || a === 'asks' || a === 'myreports') {
      A.view = a === 'inbox' ? (A.profile.role === 'admin' ? 'queue' : 'asks') : a; const v = A.view; A.parent = null; draw();
      await Promise.all([loadNotices(), A.profile.role === 'admin' ? loadQuestions().catch(() => { }) : null]); if (A.view === v) draw(); return;
    }
    if (a === 'filter') { A.filter = b.dataset.f; dlg.scrollTop = 0; A.lastView = null; return draw(); }
    if (a === 'stu-sort') { A.stuSort = b.dataset.v; return draw(); }
    if (a === 'fix-item') { A.parent = A.view; A.view = 'fix'; A.pendingFix = null; A.kind = b.dataset.kind; A.item = b.dataset.id; A.questions = null; return draw(); }
    if (a === 'students') { A.view = 'students'; A.parent = null; return draw(); }
    if (a === 'solve') { dlg.close(); document.querySelector('.tabbar [data-tab="priority"]')?.click(); return; }
    if (a === 'notes') { A.noteMode = A.profile.role === 'admin' ? null : (b.dataset.mode || A.noteMode || 'p'); A.noteTargetNow = noteTarget(); A.noteItem = b.dataset.item ? 'cur' : (A.noteItem === 'cur' && A.noteTargetNow ? 'cur' : 'none'); A.parent = A.view === 'queue' ? 'queue' : null; const mark = () => newNoteAnswers().forEach(n => n.answered_at && A.freshIds.add(n.id)); A.view = 'notes'; A.freshIds = new Set(); mark(); draw(); await loadNotices(); mark(); if (A.view === 'notes') draw(); return; }
    if (a === 'note-photo-x') { A.notePhoto = ''; return draw(); }
    if (a === 'note-done' || a === 'note-declined' || a === 'note-open') return answerNote(+b.dataset.id, a.slice(5));
    if (a === 'contact') { A.view = 'contact'; return draw(); }
    if (a === 'refresh-students') { A.students = null; return draw(); }
    if (a === 'resolve-fixed' || a === 'resolve-rejected') return resolveReport(+b.dataset.id, a === 'resolve-fixed' ? 'fixed' : 'rejected');
    if (a === 'goto-fix') { const r = A.reports.find(x => x.id === +b.dataset.id); A.parent = A.view; A.view = 'fix'; A.pendingFix = null; A.kind = r.kind; A.item = r.item_id; A.fromReport = r.id; A.questions = null; return draw(); }
    if (a === 'back') { goBack(); return; }
    if (a === 'inbox-refresh') { await loadNotices(); return draw(); }
    if (a === 'kind-worksheet') { A.kind = 'worksheet'; A.item = '1'; return draw(); }
    if (a === 'kind-question') { A.kind = 'question'; A.item = ''; return draw(); }
    if (a === 'revert') return saveFix(true);
    if (a === 'role-cancel') { A.roleFocus = A.pendingRole?.id; A.pendingRole = null; return draw(); }
    if (a === 'role-confirm') {
      const r = A.pendingRole; A.busy = true; draw();
      const { error } = await sb.rpc('set_role', { target: r.id, new_role: r.to }); A.busy = false; A.pendingRole = null; A.roleFocus = r.id;
      return say(error ? 'Ролята не се смени: ' + error.message : 'Ролята на ' + r.label + ' е сменена на ' + ROLE[r.to] + '.', !error);
    }
    if (a === 'fix-edit') { A.pendingFix = null; return draw(); }
    if (a === 'fix-confirm') return commitFix();
    if (a === 'logout') {
      await pushProgress(); await sb.auth.signOut();
      if (!isStaffLogin(A.user)) KEYS.forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem('pr-sync-reloaded');
      location.reload();
    }
  });
  dlg.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.id === 'acc-item' && A.kind === 'worksheet') { A.item = t.value; return draw(); }
    if (t.id === 'acc-note-item') { A.noteItem = t.value; return draw(); }
    if (t.id === 'acc-note-photo' && t.files && t.files[0]) {
      const f = t.files[0]; if (!/^image\//.test(f.type)) return say('Това не е снимка.');
      try { A.notePhoto = await readPhoto(f); A.msg = ''; } catch { return say('Снимката не може да се прочете. Опитай с JPG или PNG.'); }
      return draw();
    }
    if (t.dataset.accRole) {
      // Не сменяме веднага: първо въпрос „Сигурен ли си?“.
      const u = (A.roleRows || []).find(x => x.id === t.dataset.accRole); if (!u) return;
      A.roleFocus = u.id; A.pendingRole = { id: u.id, label: u.display_name || u.contact_email || '(без име)', from: u.role, to: t.value }; A.msg = ''; return draw();
    }
  });
  dlg.addEventListener('input', ev => { if (ev.target.id === 'acc-stu-q' || ev.target.id === 'acc-role-q') { A.drafts[ev.target.dataset.draft] = ev.target.value; return afterRender(); } if (ev.target.id === 'acc-item' && A.kind === 'question') { A.item = ev.target.value; clearTimeout(A.t); A.t = setTimeout(() => { const pos = ev.target.selectionStart; draw(); const el = $('#acc-item'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }, 400); } });
  dlg.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target.dataset.accForm;
    if (f === 'fix') return saveFix(false);
    if (f === 'ask') return sendAsk();
    if (f === 'note') return sendNote();
    if (f === 'contact') {
      const v = { contact_email: $('#acc-contact').value.trim(), notify_stats: $('#acc-nstats').checked, notify_news: $('#acc-nnews').checked };
      if ((v.notify_stats || v.notify_news) && !v.contact_email && isStaffLogin(A.user)) return say('Напиши имейл, на който да идват известията.');
      const { error } = await sb.from('profiles').update(v).eq('id', A.user.id);
      if (!error) Object.assign(A.profile, v);
      return say(error ? 'Не се записа: ' + error.message : 'Настройките за имейл са записани.', !error);
    }
    if (f === 'staff') {
      const typed = $('#acc-user').value.trim().toLowerCase().replace(/\s+/g, '');
      const user = ({ 'учител': 'instruktor', 'учителка': 'instruktor', 'инструктор': 'instruktor', 'uchitel': 'instruktor', 'админ': 'admin', 'администратор': 'admin' })[typed] || typed;
      A.busy = true; draw();
      const res = await sb.auth.signInWithPassword({ email: user + STAFF_DOMAIN, password: ev.target.querySelector('#acc-pass')?.value || '' });
      A.busy = false;
      if (res.error) { A.view = 'staff'; return say(res.error.message === 'Invalid login credentials' ? 'Грешно потребителско име или парола.' : res.error.message); }
      await onSignedIn(res.data.user, true);
      A.view = 'main'; return draw();
    }
    if (f === 'newpass') return;
    if (f === 'name') {
      const name = $('#acc-name').value.trim(); if (!name) return;
      const { error } = await sb.from('profiles').update({ display_name: name }).eq('id', A.user.id);
      if (!error) { A.profile.display_name = name; paintButton(); }
      return say(error ? 'Не се записа: ' + error.message : 'Името е записано.', !error);
    }
    const email = $('#acc-email').value.trim();
    A.busy = true; draw(); $('#acc-email') && ($('#acc-email').value = email);
    let res;
    const here = location.origin + location.pathname;
    if (f === 'login') res = await sb.auth.signInWithPassword({ email, password: ev.target.querySelector('#acc-pass')?.value || '' });
    if (f === 'register') res = await sb.auth.signUp({ email, password: ev.target.querySelector('#acc-pass')?.value || '', options: { data: { display_name: ev.target.querySelector('#acc-dname')?.value.trim() }, emailRedirectTo: here } });
    if (f === 'reset') res = await sb.auth.resetPasswordForEmail(email, { redirectTo: here });
    A.busy = false;
    if (res.error) return say(res.error.message === 'Invalid login credentials' ? 'Грешен имейл или парола.' : res.error.message);
    if (f === 'register' && !res.data.session) { A.view = 'main'; return say('Изпратихме ти имейл. Потвърди адреса от линка и влез.', true); }
    if (f === 'reset') return say('Изпратихме линк за нова парола на ' + email + '.', true);
    await onSignedIn(res.data.user, true);
    A.view = 'main'; draw();
    if (A.afterLogin) { const f = A.afterLogin; A.afterLogin = null; f(); }
  });

  document.addEventListener('click', ev => {
    const ask = ev.target.closest('[data-ask]');
    if (ask) {
      ev.preventDefault(); ev.stopPropagation(); A.msg = '';
      const [kind, item] = ask.dataset.ask.split(':');
      if (!configured) { draw(); return dlg.showModal(); }
      if (!A.user) { A.view = 'main'; A.afterLogin = () => openAsk(kind, item); say('Влез в профила си, за да зададеш въпрос на учителя.'); return dlg.showModal(); }
      return openAsk(kind, item);
    }
    const b = ev.target.closest('[data-report]'); if (!b || !isStaff()) return;
    ev.preventDefault(); ev.stopPropagation();
    const [kind, item] = b.dataset.report.split(':');
    A.msg = ''; A.view = 'fix'; A.parent = 'close'; A.pendingFix = null; A.kind = kind; A.item = item; A.questions = null; draw(); dlg.showModal();
  }, true);

  /* ---------- линкове към задача: #q=5159 (въпрос) или #k=13 (кръстовище) ---------- */
  function openHash() {
    const m = /^#(q|k)=([\w-]+)$/.exec(location.hash); if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (m[1] === 'q') window.PRQuiz?.open(m[2]); else window.PriorityTrainer?.open(m[2]);
  }
  window.addEventListener('hashchange', openHash);
  setTimeout(openHash, 0);
  const afterFix = sessionStorage.getItem('pr-after-fix');
  if (afterFix) { sessionStorage.removeItem('pr-after-fix'); setTimeout(() => { A.view = 'main'; A.msg = afterFix; A.msgOk = true; if (A.user) { draw(); dlg.showModal(); } }, 1500); }
  setInterval(() => { if (A.user && !document.hidden && !dlg.open) loadNotices(); }, 60000);

  /* ---------- старт ---------- */
  paintButton();
  if (sb) {
    refreshCorrections(true);
    sb.auth.getSession().then(({ data }) => { if (data.session) onSignedIn(data.session.user, true); });
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') { A.view = 'main'; A.msg = ''; dlg.innerHTML = `<h3>Нова парола</h3><form class="acc-form" data-acc-form="newpass"><label>Нова парола<input id="acc-newpass" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn primary" type="submit">Запази</button></form>`; dlg.showModal(); }
    });
    dlg.addEventListener('submit', async ev => {
      if (ev.target.dataset.accForm !== 'newpass') return;
      const { error } = await sb.auth.updateUser({ password: $('#acc-newpass').value });
      say(error ? error.message : 'Паролата е сменена.', !error);
    });
  }
})();
