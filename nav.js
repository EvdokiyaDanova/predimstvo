/* Навигация: бутон „Меню“ горе вляво и превключвател на раздела.
   Нива: 1) Раздел – сменя целия екран (Кръстовища / изпитни въпроси);
         2) Тази задача – действия само за задачата на екрана;
         3) Курсист / Учител / Администратор – според профила;
         4) Профил.
   Долната лента (.tabbar) остава скрита и служи само за превключване на разделите. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MODES = {
    priority: { ico: '🚦', name: 'Кръстовища', sub: 'Подреди кой минава пръв – задачи от курса и случайни ситуации' },
    categories: { ico: '🪪', name: 'Изпит: категории', sub: 'Изпитни въпроси за категориите и правоспособността' },
    'priority-questions': { ico: '⚠️', name: 'Изпит: предимство', sub: 'Изпитни въпроси за знаци, светофари и предимство' }
  };
  const ROLE = { student: 'Курсист', teacher: 'Учител', admin: 'Администратор' };

  document.head.insertAdjacentHTML('beforeend', `<style>
    .tabbar{display:none!important}
    main{padding-bottom:24px}
    .acc-return{bottom:calc(env(safe-area-inset-bottom,0px) + 16px)!important}
    .top{gap:8px!important}.top>.b3,.top>.cat{display:none!important}
    .top h1{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    .nav-btn{display:inline-flex;align-items:center;gap:6px;min-height:44px;border:1.5px solid #ffffff59;background:transparent;color:#fff;border-radius:10px;padding:2px 10px;font:700 14px var(--body);cursor:pointer;white-space:nowrap}
    .nav-btn:hover,.nav-btn:focus-visible{background:#ffffff1f;border-color:#fff}
    .nav-btn .bars{font-size:18px;line-height:1}
    .nav-btn .dot{background:var(--sign-red,#c22);color:#fff;border-radius:999px;font-size:11px;padding:1px 6px;margin-left:2px}
    .nav-mode{flex:1 1 auto;max-width:260px;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:0;line-height:1.15;padding:3px 10px;border-color:var(--sign-yellow,#f6c400)}
    .nav-mode small{font:600 10px var(--body);text-transform:uppercase;letter-spacing:.06em;color:#ffffffb3}
    .nav-mode b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis}
    @media(max-width:360px){.nav-menu .t{display:none}}@media(max-width:400px){.nav-mode b{font-size:13px}}
    .nav-drawer{position:fixed;inset:0 auto 0 0;margin:0;height:100dvh;max-height:100dvh;width:min(380px,90vw);max-width:none;border:0;border-radius:0 16px 16px 0;padding:0;background:var(--bg);color:var(--ink);box-shadow:8px 0 30px #0006;overflow:auto;overscroll-behavior:contain}
    .nav-drawer::backdrop{background:#0008}
    .nav-drawer.task{inset:auto 0 0 0;height:auto;max-height:85dvh;width:auto;max-width:560px;margin:0 auto;border-radius:16px 16px 0 0}
    .nav-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;padding-top:calc(12px + env(safe-area-inset-top,0px));background:var(--asphalt,#1d232b);color:#fff}
    .nav-drawer.task .nav-head{padding-top:12px}
    .nav-head b{flex:1;font:700 16px var(--display,inherit)}.nav-head small{display:block;font:600 12px var(--body);color:#ffffffb3}
    .nav-x{min-width:44px;min-height:44px;border:0;border-radius:10px;background:#ffffff26;color:#fff;font-size:18px;cursor:pointer}
    .nav-x:hover{background:#ffffff40}
    .nav-sec{margin:14px 12px 0;border:1px solid var(--line);border-radius:14px;background:var(--surface);overflow:hidden}
    .nav-sec:last-child{margin-bottom:calc(16px + env(safe-area-inset-bottom,0px))}
    .nav-sec>h2{display:flex;align-items:center;gap:8px;margin:0;padding:10px 14px 4px;font:800 12px var(--body);text-transform:uppercase;letter-spacing:.07em;color:var(--muted)}
    .nav-sec>p{margin:0;padding:0 14px 8px;font-size:12.5px;color:var(--muted)}
    .nav-sec.role-teacher{border-left:5px solid #2f7de1}.nav-sec.role-admin{border-left:5px solid #b4469b}.nav-sec.role-student{border-left:5px solid #15803d}.nav-sec.mode{border-left:5px solid var(--sign-yellow,#f6c400)}.nav-sec.task{border-left:5px solid var(--muted)}
    .nav-pill{font-size:11px;letter-spacing:.04em;padding:2px 8px;border-radius:999px;color:#fff;background:#1d5fb8}.role-admin .nav-pill{background:#93307d}.role-student .nav-pill{background:#11692f}.nav-pill.guest{background:#555d66}
    .nav-item{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:8px 14px;border:0;border-top:1px solid var(--line);background:transparent;color:var(--ink);font:600 15px/1.3 var(--body);text-align:left;cursor:pointer}
    .nav-item:hover,.nav-item:focus-visible{background:color-mix(in srgb,var(--sign-yellow,#f6c400) 14%,var(--surface))}
    .nav-item .ico{width:28px;text-align:center;font-size:20px;flex:none}
    .nav-item .txt{flex:1;min-width:0}.nav-item small{display:block;font-weight:400;font-size:12.5px;color:var(--muted);margin-top:1px}
    .nav-item .chev{color:var(--muted);font-size:20px}
    .nav-item[aria-current="page"]{background:color-mix(in srgb,var(--sign-yellow,#f6c400) 22%,var(--surface))}
    .nav-item .here{font:700 11px var(--body);background:var(--sign-yellow,#f6c400);color:#111;border-radius:999px;padding:2px 8px;white-space:nowrap}
    .nav-item .cnt{font:700 12px var(--body);background:var(--sign-red,#c22);color:#fff;border-radius:999px;padding:2px 8px}
    .nav-item.danger{color:var(--sign-red,#c22)}
    @media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .nav-item.danger{color:#ff9b9b}}:root[data-theme="dark"] .nav-item.danger{color:#ff9b9b}
    .nav-menu .t{display:flex;flex-direction:column;line-height:1.1}.nav-menu .t small{font:600 10px var(--body);text-transform:uppercase;letter-spacing:.06em;color:#ffffffb3}
    @media(max-width:520px){body.nav-in .acc-btn .acc-name{display:none!important}body.nav-in .acc-btn{padding:4px!important}.acc-btn{max-width:30vw!important}.acc-btn .acc-badge,.acc-btn .acc-name small{display:none!important}.acc-btn .acc-name{overflow:hidden;text-overflow:ellipsis}}
    .pt-task-btn{font-weight:700!important;white-space:nowrap;margin-left:auto}@media(max-width:400px){.pt-task-btn .long{display:none}}
    .pt-toolbar .chip,.quiz-main-bar .chip,.quiz-meta .chip{min-height:44px}
    .acc-btn{min-height:44px;min-width:44px;justify-content:center}
    @media(max-width:420px){.nav-menu .t small{display:none}}
  </style>`);

  const header = $('header.top');
  const menuBtn = document.createElement('button');
  menuBtn.type = 'button'; menuBtn.className = 'nav-btn nav-menu'; menuBtn.setAttribute('aria-haspopup', 'dialog');
  const modeBtn = document.createElement('button');
  modeBtn.type = 'button'; modeBtn.className = 'nav-btn nav-mode'; modeBtn.setAttribute('aria-haspopup', 'dialog');
  header.prepend(menuBtn, modeBtn);
  const dlg = document.createElement('dialog');
  dlg.className = 'nav-drawer'; dlg.setAttribute('aria-label', 'Меню'); document.body.append(dlg);

  const tab = () => document.querySelector('.tabbar [aria-current="page"]')?.dataset.tab || 'priority';
  const acc = () => window.PRAccount?.info?.() || { configured: false, user: false, role: null, notices: 0 };

  // Задачата на екрана: заглавие и тема за теорията.
  function task() {
    const t = tab();
    if (t === 'priority') {
      const P = window.PriorityTrainer; if (!P) return null;
      return { kind: 'worksheet', id: String(P.currentId()), title: P.currentTitle(), topic: P.topic(), noun: 'задача' };
    }
    const q = window.PRQuiz?.info?.(); if (!q) return null;
    if (q.exam === 'run') return { exam: true, title: 'Пробен изпит', noun: 'изпит' };
    if (!q.q) return null;
    return { kind: 'question', id: String(q.q.id), title: 'Въпрос № ' + q.q.id, topic: q.topic, noun: 'въпрос' };
  }
  function progress() {
    const t = tab();
    if (t === 'priority') return window.PriorityTrainer?.progress?.() || '';
    const q = window.PRQuiz?.info?.(); return q ? q.done + '/' + q.total : '';
  }

  const item = (attrs, ico, title, sub, extra) => `<button class="nav-item" ${attrs}><span class="ico" aria-hidden="true">${ico}</span><span class="txt">${title}${sub ? `<small>${sub}</small>` : ''}</span>${extra || '<span class="chev" aria-hidden="true">›</span>'}</button>`;
  const cnt = n => n ? `<span class="cnt" aria-label="${n} нови">${n}</span>` : '';
  const sec = (cls, title, note, body) => `<section class="nav-sec ${cls}">${kind === 'full' ? `<h2>${title}</h2>` : ''}${note ? `<p>${note}</p>` : ''}${body}</section>`;

  function modeSec() {
    const cur = tab();
    return sec('mode', '🔀 Какво упражняваш', 'Сменя целия екран.', Object.entries(MODES).map(([k, m]) =>
      item(`data-nav-mode="${k}" ${k === cur ? 'aria-current="page"' : ''}`, m.ico, m.name, m.sub, k === cur ? '<span class="here">Сега си тук</span>' : '')).join(''));
  }
  function taskSec(a) {
    const t = task(); if (!t) return '';
    if (t.exam) return sec('task', '📝 Пробен изпит', 'Докато тече изпитът, помощта е изключена – като на истинския.', '');
    const staff = a.role === 'teacher' || a.role === 'admin';
    let body = item(`data-theory="${esc(t.topic)}"`, '📖', 'Теория по темата', 'Правилата със схеми, които важат за ' + (t.noun === 'задача' ? 'тази стъпка' : 'този въпрос'));
    if (!staff) body += item(`data-ask="${t.kind}:${esc(t.id)}"`, '💬', 'Питай учителя за ' + (t.noun === 'задача' ? 'тази задача' : 'този въпрос'), a.user ? 'Учителят вижда ' + (t.noun === 'задача' ? 'схемата' : 'въпроса') + ' и ти отговаря тук' : 'Трябва да влезеш в профила си');
    if (staff) body += item(`data-report="${t.kind}:${esc(t.id)}"`, '✎', 'Поправи отговора', 'Смени верния отговор или подай сигнал за грешка');
    if (a.role === 'teacher') body += item('data-nav-acc="notes" data-nav-mode-arg="q" data-nav-item="1"', '✉️', 'Пиши на администратора за ' + (t.noun === 'задача' ? 'тази задача' : 'този въпрос'), 'Въпрос с ' + (t.noun === 'задача' ? 'схемата' : 'въпроса') + ' и снимка по желание');
    if (t.kind === 'worksheet') body += item('data-nav-do="help"', '❓', 'Как се решава', 'Трите стъпки и какво значат бутоните');
    return sec('task', '📍 ' + (t.noun === 'въпрос' ? 'Този въпрос' : 'Тази задача') + ': ' + esc(t.title), 'Отнася се само за ' + (t.noun === 'въпрос' ? 'въпроса' : t.noun === 'изпит' ? 'изпита' : 'задачата') + ' на екрана.', body);
  }
  function roleSec(a) {
    const pill = r => `<span class="nav-pill">${ROLE[r]}</span>`;
    if (a.role === 'admin') {
      return sec('role-admin', '🛠 Администратор ' + pill('admin'), 'Видимо само за администратора.',
        item('data-nav-acc="queue"', '📥', 'За преглед', a.notices ? esc(a.parts.join(' · ')) : 'Всичко е прегледано ✓', cnt(a.notices))
        + item('data-nav-acc="students"', '👥', 'Курсисти', 'Напредък и пробни изпити')
        + item('data-nav-acc="roles"', '🔑', 'Роли', 'Кой е курсист, учител или администратор')
        + item('data-nav-acc="history"', '📜', 'История на корекциите', 'Кой, кога и какво е поправил'));
    }
    if (a.role === 'teacher') {
      return sec('role-teacher', '🎓 Учител ' + pill('teacher'), 'Видимо само за учителите.',
        item('data-nav-acc="asks"', '💬', 'Въпроси от курсисти', a.asks ? a.asks + (a.asks === 1 ? ' чака отговор' : ' чакат отговор') : 'Няма чакащи ✓', cnt(a.asks))
        + item('data-nav-acc="students"', '👥', 'Курсисти', 'Списък и напредък')
        + item('data-nav-acc="notes" data-nav-mode-arg="q"', '❓', 'Въпроси към администратора', a.qNew ? 'Има нов отговор' : 'Питай за нещо в приложението', cnt(a.qNew))
        + item('data-nav-acc="notes" data-nav-mode-arg="p"', '💡', 'Предложения към администратора', a.pNew ? 'Има нов отговор' : 'Нова функция или промяна на изгледа', cnt(a.pNew))
        + item('data-nav-acc="myreports"', '⚑', 'Моите сигнали за грешки', a.myOpen ? a.myOpen + ' чакат администратора' : 'Изпратените сигнали')
        + item('data-nav-acc="history"', '📜', 'История на корекциите', 'Кой, кога и какво е поправил'));
    }
    const run = window.PRQuiz?.info?.()?.exam === 'run' && tab() !== 'priority';
    return sec('role-student', '🚗 Моето обучение ' + (a.user ? pill('student') : '<span class="nav-pill guest">Гост</span>'), '',
      item('data-nav-do="stats"', '📊', 'Моят напредък', 'В „' + MODES[tab()].name + '“: ' + esc(progress()))
      + (a.user ? item('data-nav-acc="myasks"', '💬', 'Моите въпроси към учителя', a.myAnswers ? 'Имаш нов отговор' : 'Всички въпроси и отговори', cnt(a.myAnswers)) : '')
      + (run ? '' : item('data-theory="order"', '📚', 'Цялата теория', 'Всички правила за предимство със схеми'))
      + item('data-nav-do="tour"', '🧭', 'Как е подредено приложението', 'Кое меню за какво е'));
  }
  function profileSec(a) {
    if (!a.configured) return sec('', '👤 Профил', 'Профилите не са включени. Резултатите се пазят на това устройство.', '');
    if (!a.user) return sec('', '👤 Профил', 'Без профил резултатите остават само на това устройство.',
      item('data-nav-acc="login"', '🔓', 'Вход или нов профил', 'За курсисти – с имейл. Учители – със служебно име.'));
    const staff = a.role === 'teacher' || a.role === 'admin';
    return sec('', '👤 Профил', '',
      item('data-nav-acc="main"', '🪪', esc(a.name && a.name !== ROLE[a.role] ? a.name : 'Моят профил'), ROLE[a.role] + ' · име и имейл за известия')
      + item('data-nav-acc="logout"', '🚪', 'Изход от профила', '', '').replace('class="nav-item"', 'class="nav-item danger"'));
  }

  let kind = 'full';
  function draw() {
    const a = acc();
    const head = kind === 'task' ? `<b>За ${task()?.noun === 'въпрос' ? 'въпроса' : 'задачата'}<small>${esc(task()?.title || '')}</small></b>`
      : kind === 'mode' ? '<b>Смени раздела<small>Всеки раздел е отделен вид упражнения</small></b>'
      : '<b>Предимство на кръстовище<small>Тренажор · категория B</small></b>';
    let body = '';
    if (kind === 'mode') body = modeSec();
    else if (kind === 'task') body = taskSec(a) || sec('task', 'Няма отворена задача', '', '');
    else body = modeSec() + taskSec(a) + roleSec(a) + profileSec(a);
    dlg.classList.toggle('task', kind !== 'full');
    dlg.setAttribute('aria-label', kind === 'task' ? 'За задачата' : kind === 'mode' ? 'Смени раздела' : 'Меню');
    dlg.innerHTML = `<div class="nav-head">${head}<button class="nav-x" data-nav-close aria-label="Затвори" title="Затвори">✕</button></div>${body}`;
  }
  function open(k) { kind = k; draw(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; dlg.querySelector('[aria-current="page"],.nav-item')?.focus({ preventScroll: true }); }

  function paint() {
    const a = acc(), m = MODES[tab()] || MODES.priority;
    document.body.classList.toggle('nav-in', !!a.user);
    menuBtn.innerHTML = `<span class="bars" aria-hidden="true">☰</span><span class="t">${a.user ? `<small>${ROLE[a.role] || ''}</small>` : ''}Меню</span>${a.notices ? `<span class="dot">${a.notices}</span>` : ''}`;
    menuBtn.setAttribute('aria-label', 'Меню' + (a.user ? ' (' + (ROLE[a.role] || '') + ')' : '') + (a.notices ? ', ' + a.notices + ' нови известия' : ''));
    modeBtn.innerHTML = `<small>Раздел</small><b>${m.ico} ${m.name} ▾</b>`;
    modeBtn.setAttribute('aria-label', 'Раздел: ' + m.name + '. Смени раздела');
    if (dlg.open) draw();
  }

  menuBtn.addEventListener('click', () => open('full'));
  modeBtn.addEventListener('click', () => open('mode'));
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  // Теория / въпрос / поправка се обработват от своите модули – менюто само се затваря.
  window.addEventListener('click', e => { if (dlg.open && dlg.contains(e.target) && e.target.closest('[data-theory],[data-ask],[data-report]')) dlg.close(); }, true);
  document.addEventListener('click', e => {
    const tb = e.target.closest('[data-nav-task]'); if (tb) { e.preventDefault(); return open('task'); }
    if (!dlg.contains(e.target)) return;
    const b = e.target.closest('[data-nav-close],[data-nav-mode],[data-nav-acc],[data-nav-do]'); if (!b) return;
    dlg.close();
    if (b.dataset.navMode && b.dataset.navMode !== tab() && window.PRQuiz?.info?.()?.exam === 'run') { window.PRQuiz.back(); return; }
    if (b.dataset.navMode) { window.__navSwitch = true; try { $('.tabbar [data-tab="' + b.dataset.navMode + '"]')?.click(); } finally { window.__navSwitch = false; } return; }
    if (b.dataset.navAcc) return window.PRAccount?.go?.(b.dataset.navAcc, b.dataset.navModeArg, !!b.dataset.navItem);
    const d = b.dataset.navDo;
    if (d === 'help') window.PriorityTrainer?.help?.();
    if (d === 'stats') { if (tab() === 'priority') window.PriorityTrainer?.stats?.(); else window.PRQuiz?.stats?.(); }
    if (d === 'tour') tour();
  });
  // Обиколка: какво е всяко място на екрана.
  const tourDlg = document.createElement('dialog'); tourDlg.className = 'pt-dlg'; document.body.append(tourDlg);
  function tour() {
    tourDlg.innerHTML = `<div class="nav-head" style="margin:-16px -16px 12px;border-radius:16px 16px 0 0;padding-top:12px"><b>Как е подредено приложението</b><button class="nav-x" data-tour-x aria-label="Затвори">✕</button></div>
      <ol class="pt-help-list" style="display:flex;flex-direction:column;gap:10px;padding-left:20px">
        <li><b>☰ Меню</b> (горе вляво) – всичко на едно място: раздели, тази задача, твоето обучение и профила.</li>
        <li><b>Раздел ▾</b> (до менюто) – показва къде си и сменя <b>целия екран</b>: Кръстовища, Изпит: категории или Изпит: предимство.</li>
        <li><b>Лентата със задачата</b> – ‹ › минава към предишна и следваща задача, а името отваря списъка със задачи. <b>ⓘ За задачата</b> дава теория и въпрос към учителя само за нея.</li>
        <li><b>Стъпките</b> (1. Кръстовище, 2. Сигнализация, 3. Пускаме ППС) – решаваш задачата стъпка по стъпка.</li>
        <li><b>Профилът</b> (горе вдясно) – вход, име и известия. Учителите и администраторът имат свой раздел в менюто.</li>
      </ol><div class="actions"><button class="btn primary" data-tour-x>Разбрах</button></div>`;
    tourDlg.showModal();
  }
  tourDlg.addEventListener('click', e => { if (e.target.closest('[data-tour-x]') || e.target === tourDlg) tourDlg.close(); });

  // Смяна на раздела (и от стрелката „Назад“) – обновява надписа горе.
  new MutationObserver(paint).observe($('.tabbar'), { subtree: true, attributes: true, attributeFilter: ['aria-current'], childList: true });
  window.PRNav = { refresh: paint, open };
  paint();
})();
