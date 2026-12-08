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
  const A = { user: null, profile: null, view: 'main', msg: '', busy: false, kind: 'worksheet', item: '1', questions: null, reports: [], students: null, student: null };
  const itemName = (kind, id) => kind === 'worksheet' ? 'Кръстовище ' + id : 'Въпрос № ' + id;
  const openReports = () => A.reports.filter(r => r.status === 'open');

  /* ---------- стил ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
    .acc-btn{margin-left:auto;display:inline-flex;align-items:center;gap:6px;background:transparent;color:#fff;border:1.5px solid #fff;border-radius:999px;padding:3px 10px;font:600 13px inherit;cursor:pointer;max-width:45vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .top .cat{margin-left:8px;white-space:nowrap}@media (max-width:420px){.top .cat{display:none}.top h1{font-size:15px}}
    .acc-dlg{width:min(520px,calc(100vw - 24px));max-height:88vh;overflow:auto}
    .acc-dlg h3{margin:0 0 10px}
    .acc-form{display:flex;flex-direction:column;gap:10px}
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
    .acc-users div{display:flex;gap:8px;align-items:center;justify-content:space-between}
    .acc-menu{display:flex;flex-direction:column;gap:8px;margin:6px 0 12px}.acc-menu .btn{width:100%;text-align:left;justify-content:flex-start;padding:12px 14px;font-size:15px}
    .staff-only{display:none !important}body.is-staff .staff-only{display:inline-flex !important}
    .acc-badge{display:inline-block;min-width:18px;padding:0 5px;border-radius:999px;background:var(--sign-red,#d32);color:#fff;font:700 11px/18px inherit;text-align:center}
    .acc-card{border:1.5px solid var(--line,#ccd);border-radius:12px;padding:10px 12px;margin:8px 0;display:flex;flex-direction:column;gap:6px;font-size:14px}
    .acc-card.open{border-color:var(--sign-red,#d32)}
    .acc-card .acc-row button{flex:none}
    .acc-card textarea{font:14px inherit;padding:6px 8px;border-radius:8px;border:1.5px solid var(--line,#ccd)}
    .acc-stu{width:100%;text-align:left;background:var(--surface,#fff);color:var(--ink,#111);cursor:pointer}
    .acc-stu small{display:block;color:var(--muted,#667);font-weight:400}
    .acc-tbl{width:100%;border-collapse:collapse;font-size:13px}.acc-tbl th,.acc-tbl td{padding:4px 6px;border-bottom:1px solid var(--line,#ccd);text-align:left}.acc-tbl td.n,.acc-tbl th.n{text-align:right;font-variant-numeric:tabular-nums}
    .acc-good{color:var(--go,#1a7f37);font-weight:700}.acc-bad{color:var(--sign-red,#c22);font-weight:700}
  </style>`);

  /* ---------- UI ---------- */
  const btn = document.createElement('button');
  btn.className = 'acc-btn'; btn.type = 'button'; btn.id = 'acc-open';
  const header = $('header.top');
  if (header) header.insertBefore(btn, header.querySelector('.cat'));
  const dlg = document.createElement('dialog');
  dlg.className = 'pt-dlg acc-dlg'; dlg.id = 'acc-dialog'; document.body.append(dlg);
  function paintButton() {
    const n = isStaff() ? openReports().length : 0;
    btn.innerHTML = esc(A.profile ? '👤 ' + (A.profile.display_name || 'Профил') : '👤 Вход') + (n ? ' <span class="acc-badge" aria-label="' + n + ' нови известия">' + n + '</span>' : '');
  }
  const isStaff = () => A.profile && (A.profile.role === 'teacher' || A.profile.role === 'admin');
  const msg = () => A.msg ? `<p class="acc-msg ${A.msgOk ? 'ok' : ''}" role="status">${esc(A.msg)}</p>` : '';
  const say = (t, ok) => { A.msg = t; A.msgOk = !!ok; draw(); };

  function draw() {
    if (!configured) {
      dlg.innerHTML = `<h3>Профил</h3><p>Профилите още не са включени. Резултатите се пазят само на това устройство.</p><div class="actions"><button class="btn primary" data-acc="close">Добре</button></div>`;
      return;
    }
    if (!A.user) return drawLogin();
    if (A.view === 'fix' && isStaff()) return drawFix();
    if (A.view === 'roles' && A.profile.role === 'admin') return drawRoles();
    if (A.view === 'report' && isStaff()) return drawReport();
    if (A.view === 'inbox' && isStaff()) return drawInbox();
    if (A.view === 'students' && isStaff()) return drawStudents();
    if (A.view === 'student' && isStaff()) return drawStudent();
    if (A.view === 'contact') { dlg.innerHTML = `<h3>✉ Имейл за известия</h3>${msg()}<p class="small">${isStaff() ? 'Напиши имейл, ако искаш да получаваш известия за сигнали и статистика за курсистите.' : 'По желание.'}</p>${contactForm(A.profile || {})}<div class="actions"><button class="btn ghost" data-acc="back">Назад</button></div>`; return; }
    const p = A.profile || {};
    if (isStaff()) return drawStaffMenu(p);
    dlg.innerHTML = `<h3>${esc(p.display_name || 'Профил')} <span class="acc-pill">${ROLE[p.role] || ''}</span></h3>
      <p class="small muted">${isStaffLogin(A.user) ? 'Служебен профил: ' + esc(A.user.email.replace(STAFF_DOMAIN, '')) : esc(A.user.email)}</p>${msg()}
      <p class="small">Резултатите и прогресът ти се пазят в профила и се виждат на всяко устройство, на което влезеш.</p>
      <form class="acc-form" data-acc-form="name"><label>Име, което виждат учителите<input id="acc-name" value="${esc(p.display_name || '')}" maxlength="60" required></label><button class="btn ghost" type="submit">Запази името</button></form>
      <form class="acc-form" data-acc-form="contact" style="margin-top:10px"><label>Имейл за известия (по желание)<input id="acc-contact" type="email" value="${esc(p.contact_email || '')}" placeholder="${isStaffLogin(A.user) ? 'имейл@пример.bg' : esc(A.user.email)}"></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nstats" ${p.notify_stats ? 'checked' : ''}> <span>Искам статистика за напредъка по имейл</span></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nnews" ${p.notify_news ? 'checked' : ''}> <span>Искам информационни имейли за приложението</span></label>
        <button class="btn ghost" type="submit">Запази настройките за имейл</button></form>
      <div class="actions"><button class="btn ghost" data-acc="logout">Изход</button><button class="btn primary" data-acc="close">Затвори</button></div>`;
  }

  function contactForm(p) {
    return `<form class="acc-form" data-acc-form="contact"><label>Имейл за известия (по желание)<input id="acc-contact" type="email" value="${esc(p.contact_email || '')}" placeholder="${isStaffLogin(A.user) ? 'имейл@пример.bg' : esc(A.user.email)}"></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nstats" ${p.notify_stats ? 'checked' : ''}> <span>Искам статистика за напредъка по имейл</span></label>
        <label class="acc-opt"><input type="checkbox" id="acc-nnews" ${p.notify_news ? 'checked' : ''}> <span>Искам информационни имейли за приложението</span></label>
        <button class="btn ghost" type="submit">Запази</button></form>`;
  }
  // Меню за учител и администратор – само служебните действия.
  function drawStaffMenu(p) {
    const n = openReports().length, admin = p.role === 'admin';
    dlg.innerHTML = `<h3>${esc(p.display_name || 'Профил')} <span class="acc-pill">${ROLE[p.role]}</span></h3>${msg()}
      <div class="acc-menu">
        <button class="btn ${n ? 'primary' : 'ghost'}" data-acc="inbox">🔔 Известия за грешки${n ? ' <span class="acc-badge">' + n + ' нови</span>' : ''}</button>
        <button class="btn ghost" data-acc="students">📊 Напредък на курсистите</button>
        <button class="btn ghost" data-acc="new-report">⚑ Сигнализирай грешка</button>
        <button class="btn ghost" data-acc="fix">✎ Поправи верен отговор</button>
        <button class="btn ghost" data-acc="contact">✉ Имейл за известия${p.contact_email ? ' <span class="small muted">(' + esc(p.contact_email) + ')</span>' : ''}</button>
        ${admin ? '<button class="btn ghost" data-acc="roles">👥 Роли на потребителите</button>' : ''}
      </div>
      <p class="small muted">${admin ? 'Тук идват сигналите от инструктора.' : 'Видиш ли грешка в задача или въпрос – натисни ⚑ горе до него и напиши какво не е наред.'}</p>
      <div class="actions"><button class="btn ghost" data-acc="logout">Изход</button><button class="btn primary" data-acc="close">Затвори</button></div>`;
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

  /* ---- Корекции ---- */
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
  function drawFix() {
    const W = window.WORKSHEETS || [];
    let body = '';
    if (A.kind === 'worksheet') {
      const w = W.find(x => String(x.id) === String(A.item)) || W[0];
      body = `<label>Схема от курса<select id="acc-item">${W.map(x => `<option value="${x.id}" ${String(x.id) === String(w.id) ? 'selected' : ''}>Кръстовище ${x.id}</option>`).join('')}</select></label>
        <p class="small">Оригинален ключ: <b class="mono">${esc(w._origKey || '—')}</b><br>Сега важи: <b class="mono">${esc(w.key || '—')}</b></p>
        <label>Нов ключ (групи с „…“, коли със запетая)<input id="acc-key" value="${esc(w.key || '')}" placeholder="4,10,9 … 5,11 … 2,7,1,6 … 3,8" required></label>`;
    } else {
      const q = currentQuestion();
      body = `<label>Номер на въпроса (№ от екрана с въпроси)<input id="acc-item" inputmode="numeric" value="${esc(A.item)}" placeholder="5159"></label>`;
      if (!A.questions) body += '<p class="small muted">Зареждам въпросите…</p>';
      else if (!q) body += '<p class="small">Няма въпрос с този номер.</p>';
      else body += `<p><b>${esc(q.q)}</b></p><div class="acc-form">${q.options.map((o, i) => `<label class="acc-opt"><input type="checkbox" name="acc-correct" value="${i}" ${q.correct.includes(i) ? 'checked' : ''}> <span>${esc(o)}${(q._origCorrect || []).includes(i) ? ' <span class="small muted">(верен в ИААА)</span>' : ''}</span></label>`).join('')}</div>`;
    }
    const hist = historyFor(A.kind, A.kind === 'worksheet' ? A.item : String(A.item).replace(/\D/g, ''));
    dlg.innerHTML = `<h3>Корекции на отговорите</h3>${msg()}
      <div class="acc-row"><button class="opt ${A.kind === 'worksheet' ? 'on' : ''}" data-acc="kind-worksheet">Схеми от курса</button><button class="opt ${A.kind === 'question' ? 'on' : ''}" data-acc="kind-question">Изпитни въпроси</button></div>
      <form class="acc-form" data-acc-form="fix" style="margin-top:10px">${body}
        <label>Защо се коригира (вижда се от всички)<textarea id="acc-note" rows="2" maxlength="400" required placeholder="напр. По указание на инструктора, чл. 48 ЗДвП"></textarea></label>
        <div class="acc-row"><button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>Запази корекцията</button><button class="btn ghost" type="button" data-acc="revert" ${hist.length ? '' : 'disabled'}>Върни оригинала</button></div>
      </form>
      <h3 style="margin-top:14px;font-size:15px">История</h3>
      ${hist.length ? '<ol class="acc-hist">' + hist.slice(0, 20).map(r => `<li><b>${esc(r.author_name || '—')}</b>, ${new Date(r.created_at).toLocaleString('bg-BG')}: ${r.value ? esc(r.value.key || ('верни: ' + (r.value.correct || []).map(i => i + 1).join(', '))) : 'върнат оригиналът'}${r.note ? ' – ' + esc(r.note) : ''}</li>`).join('') + '</ol>' : '<p class="small muted">Няма корекции.</p>'}
      <div class="actions"><button class="btn ghost" data-acc="back">Назад</button></div>`;
    if (A.kind === 'question' && !A.questions) loadQuestions().then(draw).catch(() => say('Въпросите не се заредиха.'));
  }

  async function saveFix(revert) {
    const note = ($('#acc-note')?.value || '').trim();
    if (!note) return say('Напиши защо се коригира.');
    let id, value;
    if (A.kind === 'worksheet') {
      id = String(A.item);
      if (!revert) {
        const key = ($('#acc-key').value || '').trim();
        const groups = window.PRCorrections.keyGroups(key);
        const w = (window.WORKSHEETS || []).find(x => String(x.id) === id);
        const names = new Set((w.cars || []).map(c => c.n).concat((w.walkers || []).map(c => c.n)));
        const flat = groups.flat();
        if (!flat.length) return say('Ключът е празен.');
        const bad = flat.filter(n => w.cars && !names.has(n));
        if (bad.length) return say('В схемата няма участник ' + bad.join(', ') + '.');
        if (new Set(flat).size !== flat.length) return say('Има повторен участник.');
        value = { key: groups.map(g => g.join(',')).join(' … ') };
      }
    } else {
      const q = currentQuestion(); if (!q) return say('Избери въпрос.');
      id = String(q.id);
      if (!revert) {
        const correct = [...dlg.querySelectorAll('[name="acc-correct"]:checked')].map(x => +x.value);
        if (!correct.length) return say('Отбележи поне един верен отговор.');
        value = { correct };
      }
    }
    A.busy = true; draw();
    const { error } = await sb.from('corrections').insert({ kind: A.kind, item_id: id, value: revert ? null : value, note, author_name: A.profile.display_name || A.user.email });
    A.busy = false;
    if (error) return say('Корекцията не се записа: ' + error.message);
    await refreshCorrections(false);
    if (A.fromReport) { await sb.from('reports').update({ status: 'fixed', answer: 'Коригирано: ' + note, resolved_by: A.profile.display_name || A.user.email, resolved_at: new Date().toISOString() }).eq('id', A.fromReport); A.fromReport = null; await loadReports(); }
    say('Записано. Корекцията важи за всички след презареждане на страницата.', true);
  }

  /* ---- Сигнал за грешка (учител/администратор) ---- */
  function drawReport() {
    const W = window.WORKSHEETS || [];
    const itemField = A.kind === 'worksheet'
      ? `<label>Схема<select id="acc-ritem">${W.map(x => `<option value="${x.id}" ${String(x.id) === String(A.item) ? 'selected' : ''}>Кръстовище ${x.id}</option>`).join('')}${W.some(x => String(x.id) === String(A.item)) ? '' : `<option value="${esc(A.item)}" selected>${esc(A.item)}</option>`}</select></label>`
      : `<label>Номер на въпроса (№ от екрана с въпроси)<input id="acc-ritem" inputmode="numeric" value="${esc(A.item)}" placeholder="5159" required></label>`;
    dlg.innerHTML = `<h3>⚑ Сигнализирай грешка</h3>${msg()}
      <div class="acc-row"><button class="opt ${A.kind === 'worksheet' ? 'on' : ''}" data-acc="rkind-worksheet">Кръстовище</button><button class="opt ${A.kind === 'question' ? 'on' : ''}" data-acc="rkind-question">Изпитен въпрос</button></div>
      <form class="acc-form" data-acc-form="report" style="margin-top:10px">${itemField}
        <label>Какво е грешно и какъв е верният отговор<textarea id="acc-rnote" rows="4" maxlength="1500" required placeholder="напр. 5 трябва да мине след 3, защото… (чл. … ЗДвП)"></textarea></label>
        <button class="btn primary" type="submit" ${A.busy ? 'disabled' : ''}>Изпрати сигнала</button>
      </form>
      <p class="small muted">Сигналът отива при администратора като известие. Отговорът за курсистите не се променя, докато някой не направи корекция.</p>
      <div class="actions"><button class="btn ghost" data-acc="back">Назад</button></div>`;
  }
  async function sendReport() {
    const note = ($('#acc-rnote')?.value || '').trim(), item = String($('#acc-ritem')?.value || '').replace(A.kind === 'question' ? /\D/g : /^$/, '').trim();
    if (!item) return say('Избери кръстовище или въпрос.');
    if (!note) return say('Опиши грешката.');
    A.busy = true; draw();
    const { error } = await sb.from('reports').insert({ kind: A.kind, item_id: item, note, author_name: A.profile.display_name || A.user.email });
    A.busy = false;
    if (error) return say('Сигналът не се изпрати: ' + error.message);
    await loadReports();
    A.view = 'main'; say('Сигналът за ' + itemName(A.kind, item) + ' е изпратен. Ще го видиш в „Известия“.', true);
  }
  async function loadReports() {
    if (!isStaff()) { A.reports = []; return; }
    const { data, error } = await sb.from('reports').select('*').order('created_at', { ascending: false }).limit(200);
    A.reports = error || !data ? [] : data; A.reportsError = error ? error.message : '';
    paintButton();
  }
  function reportCard(r) {
    const closed = r.status !== 'open';
    return `<div class="acc-card ${closed ? '' : 'open'}">
      <div><b>${esc(itemName(r.kind, r.item_id))}</b> · <span class="small muted">${esc(r.author_name || '—')}, ${new Date(r.created_at).toLocaleString('bg-BG')}</span></div>
      <div>${esc(r.note)}</div>
      ${closed ? `<div class="small"><b>${r.status === 'fixed' ? '✓ Оправено' : '✕ Отхвърлено'}</b> от ${esc(r.resolved_by || '—')}${r.resolved_at ? ', ' + new Date(r.resolved_at).toLocaleDateString('bg-BG') : ''}${r.answer ? ' – ' + esc(r.answer) : ''}</div>`
        : `<textarea data-acc-answer="${r.id}" rows="2" maxlength="600" placeholder="Отговор към учителя (по желание)"></textarea>
      <div class="acc-row"><button class="btn primary" data-acc="goto-fix" data-id="${r.id}">Поправи отговора</button><button class="btn ghost" data-acc="resolve-fixed" data-id="${r.id}">✓ Оправено</button><button class="btn ghost" data-acc="resolve-rejected" data-id="${r.id}">✕ Не е грешка</button></div>`}
    </div>`;
  }
  function drawInbox() {
    const open = openReports(), closed = A.reports.filter(r => r.status !== 'open').slice(0, 30);
    dlg.innerHTML = `<h3>🔔 Известия за грешки</h3>${msg()}
      ${A.reportsError ? `<p class="acc-msg">Известията не се заредиха: ${esc(A.reportsError)}. Пусни отново supabase/schema.sql в Supabase → SQL Editor.</p>` : open.length ? open.map(reportCard).join('') : '<p class="acc-msg ok">Няма нови сигнали ✓</p>'}
      ${closed.length ? `<details><summary class="small">Затворени (${closed.length})</summary>${closed.map(reportCard).join('')}</details>` : ''}
      <div class="actions"><button class="btn ghost" data-acc="new-report">⚑ Нов сигнал</button><button class="btn ghost" data-acc="back">Назад</button></div>`;
  }
  async function resolveReport(id, status) {
    const answer = (dlg.querySelector(`[data-acc-answer="${id}"]`)?.value || '').trim();
    const { error } = await sb.from('reports').update({ status, answer, resolved_by: A.profile.display_name || A.user.email, resolved_at: new Date().toISOString() }).eq('id', id);
    if (error) return say('Не се записа: ' + error.message);
    await loadReports(); say(status === 'fixed' ? 'Отбелязано като оправено.' : 'Отбелязано: не е грешка.', true);
  }

  /* ---- Напредък на курсистите (учител/администратор) ---- */
  const mmss = ms => { const t = Math.round(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  function summarize(row) {
    const d = row.data || {}, g = d[KEYS[0]] || {}, q = d[KEYS[1]] || {};
    const hist = (g.history || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const timed = hist.filter(h => h.decideMs > 0).map(h => h.decideMs);
    const k = Math.min(5, Math.floor(timed.length / 2));
    const first = k ? avg(timed.slice(0, k)) : 0, last = k ? avg(timed.slice(-k)) : 0;
    const banks = {};
    Object.entries(q).forEach(([bank, items]) => { const v = Object.values(items || {}); banks[bank] = { done: v.length, ok: v.filter(x => x.last).length, attempts: v.reduce((a, x) => a + (x.attempts || 0), 0) }; });
    const per = {};
    hist.forEach(h => { const p = per[h.id] || (per[h.id] = { title: h.title || ('Кръстовище ' + h.id), times: [], tries: 0, errors: 0 }); p.tries++; p.errors += h.errors || 0; if (h.decideMs > 0) p.times.push(h.decideMs); });
    const dates = hist.map(h => h.date).concat(...Object.values(q).map(items => Object.values(items || {}).map(x => x.date))).filter(Boolean).sort();
    return { hist, timed, first, last, k, banks, per, unique: Object.keys(per).length, avgT: avg(timed), best: timed.length ? Math.min(...timed) : 0, lastActive: dates[dates.length - 1] || row.updated_at };
  }
  const BANK = { categories: 'Категории', priority: 'Предимство', 'priority-questions': 'Предимство', 'category-questions': 'Категории' };
  const trend = s => !s.k ? '<span class="muted">малко данни</span>' : s.last < s.first ? `<span class="acc-good">▼ ${mmss(s.first - s.last)} по-бързо</span>` : s.last > s.first ? `<span class="acc-bad">▲ ${mmss(s.last - s.first)} по-бавно</span>` : 'без промяна';
  async function drawStudents() {
    if (!A.students) {
      dlg.innerHTML = `<h3>📊 Напредък на курсистите</h3><p class="small muted">Зареждам…</p>`;
      const [p, g] = await Promise.all([sb.from('profiles').select('id,display_name,role,created_at'), sb.from('progress').select('user_id,data,updated_at')]);
      if (p.error || g.error) return say('Не се зареди: ' + (p.error || g.error).message);
      const prog = new Map((g.data || []).map(r => [r.user_id, r]));
      A.students = (p.data || []).map(u => ({ ...u, s: summarize(prog.get(u.id) || { data: {}, updated_at: u.created_at }) }))
        .sort((a, b) => String(b.s.lastActive || '').localeCompare(String(a.s.lastActive || '')));
      if (A.view !== 'students') return;
    }
    dlg.innerHTML = `<h3>📊 Напредък на курсистите</h3>${msg()}
      <p class="small muted">Време = колко бързо курсистът решава кой минава пръв. Тенденцията сравнява първите и последните до 5 решени кръстовища.</p>
      <div class="acc-users">${A.students.map(u => `<button class="btn acc-stu" data-acc="student" data-id="${u.id}"><b>${esc(u.display_name || '—')}</b> ${u.role !== 'student' ? '<span class="acc-pill">' + ROLE[u.role] + '</span>' : ''}
        <small>Кръстовища: ${u.s.hist.length} решени (${u.s.unique} различни) · средно ${u.s.timed.length ? mmss(u.s.avgT) : '—'} · ${trend(u.s)}</small>
        <small>Тестове: ${Object.entries(u.s.banks).map(([b, v]) => `${BANK[b] || b} ${v.done} въпроса (${v.ok} верни)`).join(' · ') || 'няма'} · последно: ${u.s.lastActive ? new Date(u.s.lastActive).toLocaleDateString('bg-BG') : '—'}</small></button>`).join('')}</div>
      <div class="actions"><button class="btn ghost" data-acc="refresh-students">Обнови</button><button class="btn ghost" data-acc="back">Назад</button></div>`;
  }
  function drawStudent() {
    const u = (A.students || []).find(x => x.id === A.student); if (!u) { A.view = 'students'; return draw(); }
    const s = u.s;
    const rows = Object.entries(s.per).sort((a, b) => (+a[0] || 0) - (+b[0] || 0)).map(([, p]) => `<tr><td>${esc(p.title)}</td><td class="n">${p.tries}</td><td class="n">${p.times.length ? mmss(p.times[0]) : '—'}</td><td class="n">${p.times.length ? mmss(p.times[p.times.length - 1]) : '—'}</td><td class="n">${p.times.length ? mmss(Math.min(...p.times)) : '—'}</td><td class="n">${p.errors}</td></tr>`).join('');
    const recent = s.hist.slice(-15).reverse().map(h => `<li>${new Date(h.date).toLocaleString('bg-BG')} – ${esc(h.title || 'Кръстовище ' + h.id)}: ${h.decideMs > 0 ? mmss(h.decideMs) : '—'}, ${h.errors || 0} грешни проверки</li>`).join('');
    dlg.innerHTML = `<h3>${esc(u.display_name || '—')}</h3>
      <div class="pt-stats-grid"><div><b>${s.hist.length}</b><span>решени кръстовища</span></div><div><b>${s.timed.length ? mmss(s.avgT) : '—'}</b><span>средно за решение</span></div><div><b>${s.best ? mmss(s.best) : '—'}</b><span>най-бързо</span></div></div>
      <p class="small">Тенденция: ${trend(s)}${s.k ? ` (първите ${s.k}: ${mmss(s.first)}, последните ${s.k}: ${mmss(s.last)})` : ''}</p>
      <h3 style="font-size:15px">Тестове</h3>
      ${Object.keys(s.banks).length ? `<table class="acc-tbl"><tr><th>Раздел</th><th class="n">въпроси</th><th class="n">верни сега</th><th class="n">опити</th></tr>${Object.entries(s.banks).map(([b, v]) => `<tr><td>${BANK[b] || esc(b)}</td><td class="n">${v.done}</td><td class="n">${v.ok}</td><td class="n">${v.attempts}</td></tr>`).join('')}</table>` : '<p class="small muted">Още не е решавал тестове.</p>'}
      <h3 style="font-size:15px">По кръстовища</h3>
      ${rows ? `<table class="acc-tbl"><tr><th>Кръстовище</th><th class="n">пъти</th><th class="n">първо</th><th class="n">последно</th><th class="n">най-бързо</th><th class="n">грешки</th></tr>${rows}</table>` : '<p class="small muted">Още не е решавал кръстовища.</p>'}
      ${recent ? `<details><summary class="small">Последни опити</summary><ol class="acc-hist">${recent}</ol></details>` : ''}
      <div class="actions"><button class="btn ghost" data-acc="students">Назад</button></div>`;
  }

  /* ---- Роли (само администратор) ---- */
  async function drawRoles() {
    dlg.innerHTML = `<h3>Роли</h3>${msg()}<p class="small muted">Зареждам…</p>`;
    const { data, error } = await sb.from('profiles').select('id,display_name,role,created_at').order('created_at');
    if (error) return say('Не се заредиха: ' + error.message);
    dlg.innerHTML = `<h3>Роли</h3>${msg()}<p class="small">Учителите могат да коригират отговори. Само администратор сменя роли.</p>
      <div class="acc-users">${data.map(u => `<div><span>${esc(u.display_name || '—')}</span><select data-acc-role="${u.id}" ${u.id === A.user.id ? 'disabled' : ''}>${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}</div>
      <div class="actions"><button class="btn ghost" data-acc="back">Назад</button></div>`;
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
    for (const bank of new Set(Object.keys(a).concat(Object.keys(b)))) {
      out[bank] = Object.assign({}, b[bank]);
      for (const [id, r] of Object.entries(a[bank] || {})) {
        const o = out[bank][id];
        if (!o || String(r.date) > String(o.date)) out[bank][id] = r;
      }
    }
    return out;
  }
  let pushTimer = null, syncing = false;
  function schedulePush() { if (!A.user || syncing) return; clearTimeout(pushTimer); pushTimer = setTimeout(pushProgress, 1500); }
  async function pushProgress() {
    if (!A.user) return;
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
    const { data, error } = await sb.from('corrections').select('kind,item_id,value,note,author_name,created_at').order('created_at');
    if (error || !data) return;
    const changed = window.PRCorrections.store(data);
    if (changed && reloadIfChanged && !sessionStorage.getItem('pr-corr-reloaded')) {
      sessionStorage.setItem('pr-corr-reloaded', '1'); location.reload();
    } else if (changed) { A.questions = null; }
  }

  /* ---------- сесия ---------- */
  async function loadProfile() {
    let { data, error } = await sb.from('profiles').select('display_name,role,contact_email,notify_stats,notify_news').eq('id', A.user.id).maybeSingle();
    if (error) ({ data } = await sb.from('profiles').select('display_name,role').eq('id', A.user.id).maybeSingle());
    A.profile = data || { display_name: A.user.email.split('@')[0], role: 'student' };
    document.body.classList.toggle('is-staff', isStaff());
    paintButton();
    if (isStaff()) loadReports();
  }
  async function onSignedIn(user, fresh) {
    A.user = user; await loadProfile();
    const changed = await pullProgress();
    if (changed && fresh && !sessionStorage.getItem('pr-sync-reloaded')) { sessionStorage.setItem('pr-sync-reloaded', '1'); location.reload(); }
  }

  /* ---------- събития ---------- */
  btn.addEventListener('click', () => { A.msg = ''; A.view = 'main'; draw(); dlg.showModal(); });
  dlg.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-acc]'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const a = b.dataset.acc; A.msg = '';
    if (a === 'close') return dlg.close();
    if (a === 'to-register') { A.view = 'register'; return draw(); }
    if (a === 'to-login') { A.view = 'main'; return draw(); }
    if (a === 'to-reset') { A.view = 'reset'; return draw(); }
    if (a === 'to-staff') { A.view = 'staff'; return draw(); }
    if (a === 'fix') { A.view = 'fix'; A.kind = 'worksheet'; A.item = '1'; return draw(); }
    if (a === 'roles') { A.view = 'roles'; return draw(); }
    if (a === 'new-report') { A.view = 'report'; A.kind = 'worksheet'; A.item = String(window.PriorityTrainer?.currentId?.() || '1'); return draw(); }
    if (a === 'rkind-worksheet') { A.kind = 'worksheet'; A.item = '1'; return draw(); }
    if (a === 'rkind-question') { A.kind = 'question'; A.item = ''; return draw(); }
    if (a === 'inbox') { A.view = 'inbox'; draw(); await loadReports(); if (A.view === 'inbox') draw(); return; }
    if (a === 'students') { A.view = 'students'; return draw(); }
    if (a === 'contact') { A.view = 'contact'; return draw(); }
    if (a === 'refresh-students') { A.students = null; return draw(); }
    if (a === 'student') { A.view = 'student'; A.student = b.dataset.id; return draw(); }
    if (a === 'resolve-fixed' || a === 'resolve-rejected') return resolveReport(+b.dataset.id, a === 'resolve-fixed' ? 'fixed' : 'rejected');
    if (a === 'goto-fix') { const r = A.reports.find(x => x.id === +b.dataset.id); A.view = 'fix'; A.kind = r.kind; A.item = r.item_id; A.fromReport = r.id; return draw(); }
    if (a === 'back') { A.view = A.view === 'fix' && A.fromReport ? 'inbox' : 'main'; A.fromReport = null; return draw(); }
    if (a === 'kind-worksheet') { A.kind = 'worksheet'; A.item = '1'; return draw(); }
    if (a === 'kind-question') { A.kind = 'question'; A.item = ''; return draw(); }
    if (a === 'revert') return saveFix(true);
    if (a === 'logout') {
      await pushProgress(); await sb.auth.signOut();
      KEYS.forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem('pr-sync-reloaded');
      location.reload();
    }
  });
  dlg.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.id === 'acc-item' && A.kind === 'worksheet') { A.item = t.value; return draw(); }
    if (t.id === 'acc-ritem') { A.item = t.value; return; }
    if (t.dataset.accRole) {
      const { error } = await sb.rpc('set_role', { target: t.dataset.accRole, new_role: t.value });
      say(error ? 'Ролята не се смени: ' + error.message : 'Ролята е сменена.', !error);
    }
  });
  dlg.addEventListener('input', ev => { if (ev.target.id === 'acc-item' && A.kind === 'question') { A.item = ev.target.value; clearTimeout(A.t); A.t = setTimeout(() => { const pos = ev.target.selectionStart; draw(); const el = $('#acc-item'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }, 400); } });
  dlg.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target.dataset.accForm;
    if (f === 'fix') return saveFix(false);
    if (f === 'report') return sendReport();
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
  });

  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-report]'); if (!b || !isStaff()) return;
    ev.preventDefault(); ev.stopPropagation();
    const [kind, item] = b.dataset.report.split(':');
    A.msg = ''; A.view = 'report'; A.kind = kind; A.item = item; draw(); dlg.showModal();
  }, true);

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
