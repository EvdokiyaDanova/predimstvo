/* Картинки и примери към обясненията (помощ, обиколка, информационни прозорци).
   Схемите се рисуват със същия чертожник като задачите (Render), а бутоните са
   копия на истинските, за да се разпознават веднага. */
(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));

  document.head.insertAdjacentHTML('beforeend', `<style>
    .how-steps{display:grid;gap:10px;margin:6px 0 10px}
    .how-step{display:grid;grid-template-columns:118px 1fr;gap:10px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--surface)}
    .how-step .num{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--sign-yellow,#f6c400);color:#111;font:800 13px var(--body);margin-right:6px}
    .how-step b{font-size:15px}.how-step p{margin:4px 0 0!important;font-size:13.5px;line-height:1.4}
    .how-fig{width:118px;height:118px;border-radius:10px;overflow:hidden;background:var(--grass,#c9d8c4);display:block}
    .how-fig svg{width:100%;height:100%;display:block}
    .how-fig.wide{width:100%;height:auto;max-width:300px;margin:6px auto}
    .how-chip{display:inline-flex;align-items:center;gap:4px;min-height:28px;padding:2px 10px;border:1.5px solid var(--line);border-radius:999px;background:var(--surface);color:var(--ink);font:700 13px var(--body);white-space:nowrap;vertical-align:middle}
    .how-chip.go{background:#15803d;border-color:#15803d;color:#fff}.how-chip.dark{background:var(--asphalt,#1d232b);border-color:#ffffff55;color:#fff}.how-chip.y{border-color:var(--sign-yellow,#f6c400)}
    .how-chip.g1{background:#16a34a;border-color:#16a34a;color:#fff}.how-chip.g2{background:#2563eb;border-color:#2563eb;color:#fff}.how-chip.g3{background:#ea580c;border-color:#ea580c;color:#fff}
    .how-path{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0}.how-path .arr{color:var(--muted);font-weight:800}
    .how-rows{display:grid;gap:8px;margin:6px 0 10px}
    .how-row{display:grid;grid-template-columns:minmax(0,46%) 1fr;gap:10px;align-items:center;font-size:13.5px;line-height:1.35}
    .how-row>:first-child{display:flex;flex-wrap:wrap;gap:4px}
    .how-legend{display:grid;gap:6px;margin:6px 0 10px}.how-legend div{display:flex;align-items:center;gap:10px;font-size:13.5px}.how-legend svg{flex:none}
    .how-quad{display:inline-grid;grid-template-columns:repeat(2,26px);gap:3px;vertical-align:middle;margin-right:6px}.how-quad span{display:grid;place-items:center;height:22px;border-radius:5px;background:color-mix(in srgb,var(--sign-blue,#2563eb) 18%,var(--surface));font:800 12px var(--body);color:var(--ink)}
    .how-pair{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:8px 0}
    .how-pair figure{margin:0;text-align:center;font-size:12.5px}
    .how-pair .ok{color:#15803d;font-weight:800}.how-pair .bad{color:#b91c1c;font-weight:800}
    @media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .how-pair .ok{color:#4ade80}:root:not([data-theme="light"]) .how-pair .bad{color:#fca5a5}}
    :root[data-theme="dark"] .how-pair .ok{color:#4ade80}:root[data-theme="dark"] .how-pair .bad{color:#fca5a5}
    .how-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin:8px 0}
    .how-tile{border:1px solid var(--line);border-radius:12px;background:var(--surface);padding:10px 6px;text-align:center}
    .how-tile .i{font-size:22px;display:block}.how-tile b{display:block;font:800 18px var(--display,inherit);overflow-wrap:anywhere;line-height:1.15}.how-tile small{display:block;font-size:12px;color:var(--muted);line-height:1.25}
    .how-phone{position:relative;width:236px;margin:22px auto 12px;border:3px solid var(--ink);border-radius:22px;padding:8px 6px 10px;background:var(--bg)}
    .how-phone .bar{display:flex;gap:4px;align-items:center;background:var(--asphalt,#1d232b);border-radius:8px;padding:5px}
    .how-phone .bar .how-chip{min-height:22px;font-size:10.5px;padding:1px 6px}
    .how-phone .tb{display:flex;gap:3px;align-items:center;margin-top:6px}.how-phone .tb .how-chip{min-height:22px;font-size:10px;padding:1px 6px}
    .how-phone .st{display:flex;gap:3px;margin-top:5px}.how-phone .st span{flex:1;font:700 9px var(--body);text-align:center;border-bottom:3px solid var(--line);padding-bottom:2px;color:var(--muted)}.how-phone .st span:first-child{border-color:var(--sign-yellow,#f6c400);color:var(--ink)}
    .how-phone .board{height:130px;margin-top:5px;border-radius:8px;overflow:hidden;background:var(--grass)}.how-phone .board svg{width:100%;height:100%}
    .how-phone .ctl{display:flex;gap:4px;margin-top:5px}.how-phone .ctl span{flex:1;height:20px;border-radius:6px;border:1.5px solid var(--line)}.how-phone .ctl span+span{background:#15803d;border-color:#15803d}
    .how-pin{position:absolute;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#e11d48;color:#fff;font:800 12px var(--body);box-shadow:0 0 0 2px #fff}
    .how-keys{display:grid;gap:8px;padding-left:0;list-style:none;margin:0}.how-keys li{display:grid;grid-template-columns:24px 1fr;gap:8px;align-items:start;font-size:14px;line-height:1.4}
    .how-keys li>i{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#e11d48;color:#fff;font:800 12px var(--body);font-style:normal}
    .how-tip{border-left:4px solid var(--sign-yellow,#f6c400);background:color-mix(in srgb,var(--sign-yellow,#f6c400) 12%,var(--surface));padding:8px 10px;border-radius:0 8px 8px 0;font-size:13.5px;margin:8px 0}
  </style>`);

  const chip = (t, cls) => `<span class="how-chip ${cls || ''}">${t}</span>`;
  const path = (...parts) => `<span class="how-path">${parts.map(p => Array.isArray(p) ? chip(p[0], p[1]) : chip(p)).join('<span class="arr" aria-hidden="true">→</span>')}</span>`;
  const R = () => window.Render;
  const bank = id => { const b = window.PriorityTrainer?.bank; const s = b && b.find(x => String(x.id) === String(id)); return s ? clone(s) : null; };
  const keyGroups = k => { const g = {}; String(k || '').split(/…|\.\.\./).forEach((x, i) => x.split(',').map(n => n.trim()).filter(Boolean).forEach(n => g[n] = i + 1)); return g; };
  function fig(sc, st, cls) { try { return sc && R() ? `<span class="how-fig ${cls || ''}" aria-hidden="true">${R().render(sc, st || {})}</span>` : ''; } catch (e) { return ''; } }

  // Пример за стъпка 2: схема със скрит знак (?) и синьо число на квадранта.
  function hiddenFig() {
    const sc = bank(1); if (!sc) return '';
    const i = sc.arms.findIndex(a => a.sign && a.sign !== 'B3'); if (i < 0) return fig(sc);
    sc.hidden = [i]; return fig(sc, { quadrants: true });
  }
  function groupFig() { const sc = bank(5); return sc ? fig(sc, { groupOf: keyGroups(sc.key), showPaths: true }) : ''; }

  function steps(cur) {
    const sc = cur ? clone(cur) : bank(1);
    return `<div class="how-steps">
      <div class="how-step">${fig(sc)}<div><b><span class="num">1</span>Кръстовище</b><p>Какво е кръстовището и как се регулира.</p><span class="how-path">${chip('Вид: Кръстообразно')}${chip('Регулиране: знаци')}</span></div></div>
      <div class="how-step">${hiddenFig()}<div><b><span class="num">2</span>Сигнализация</b><p>Познай скрития знак <b>?</b>. Синьото число е квадрантът, в който стои:</p><span class="how-quad" aria-label="Квадранти: 2 горе вляво, 1 горе вдясно, 3 долу вляво, 4 долу вдясно"><span>2</span><span>1</span><span>3</span><span>4</span></span></div></div>
      <div class="how-step">${groupFig()}<div><b><span class="num">3</span>Пускаме ППС</b><p>Подреди колите в групи – кой тръгва пръв. Пример:</p><span class="how-path">${chip('Група 1: 3', 'g1')}${chip('Група 2: 1, 2', 'g2')}</span></div></div>
    </div>`;
  }
  function legend() {
    const line = (stroke, dash) => `<svg width="46" height="14" viewBox="0 0 46 14"><path d="M2 7 H44" stroke="${stroke}" stroke-width="5" stroke-linecap="round" ${dash ? 'stroke-dasharray="7 6"' : ''}/></svg>`;
    return `<div class="how-legend">
      <div>${line('#16a34a')}<span><b>Зелена линия</b> – този има предимство</span></div>
      <div>${line('#dc2626', 1)}<span><b>Червена пунктирна</b> – този трябва да пропусне</span></div>
      <div><svg width="46" height="22" viewBox="0 0 46 22"><circle cx="23" cy="11" r="10" fill="#dc2626"/><text x="23" y="16" text-anchor="middle" fill="#fff" font-size="15" font-weight="800">!</text></svg><span>Мястото, където пътищата им се срещат</span></div>
    </div>`;
  }
  function phone() {
    const sc = bank(1), board = sc && R() ? (() => { try { return R().render(sc, {}); } catch (e) { return ''; } })() : '';
    return `<div class="how-phone" aria-hidden="true">
      <div class="bar">${chip('☰ Меню', 'dark')}${chip('Раздел ▾', 'dark y')}<span style="flex:1"></span>${chip('👤', '')}</div>
      <div class="tb">${chip('‹')}${chip('Кръстовище 1 ▾')}${chip('›')}<span style="flex:1"></span>${chip('ⓘ')}</div>
      <div class="st"><span>1. Кръстовище</span><span>2. Сигнализация</span><span>3. Пускаме</span></div>
      <div class="board">${board}</div>
      <div class="ctl"><span></span><span></span></div>
      <span class="how-pin" style="left:-12px;top:6px">1</span><span class="how-pin" style="left:78px;top:-12px">2</span><span class="how-pin" style="right:-12px;top:6px">5</span>
      <span class="how-pin" style="left:-12px;top:38px">3</span><span class="how-pin" style="left:-12px;top:62px">4</span>
    </div>`;
  }
  // Обиколка на екрана: телефон с номера + обяснение за всеки номер.
  function tour() {
    return phone() + `<ol class="how-keys">
      <li><i>1</i><span><b>☰ Меню</b> – всичко на едно място, с думи: раздели, тази задача, твоето обучение, профил.</span></li>
      <li><i>2</i><span><b>Раздел ▾</b> – показва къде си. Сменя <b>целия екран</b>: ${chip('🚦 Кръстовища')} ${chip('🪪 Изпит: категории')} ${chip('⚠️ Изпит: предимство')}</span></li>
      <li><i>3</i><span><b>Задачата</b> – ‹ › предишна и следваща; името отваря списъка. ${chip('ⓘ За задачата')} – теория и въпрос само за нея.</span></li>
      <li><i>4</i><span><b>Стъпките</b> – решаваш задачата една стъпка след друга.</span></li>
      <li><i>5</i><span><b>Профил</b> – вход, име, имейл за известия.</span></li>
    </ol>`;
  }
  function buttons() {
    return `<div class="how-rows">
      <div class="how-row"><span>${chip('‹')}${chip('›')}</span><span>Предишна / следваща задача</span></div>
      <div class="how-row"><span>${chip('Кръстовище 1 ▾')}</span><span>Всички задачи и „Случайна ситуация“</span></div>
      <div class="how-row"><span>${chip('ⓘ За задачата')}</span><span>Теория и въпрос към учителя – само за тази задача</span></div>
      <div class="how-row"><span>${chip('Пропусни →')}</span><span>Направо към подреждането</span></div>
      <div class="how-row"><span>${chip('▶ Пусни групата', 'go')}</span><span>Колите от групата тръгват, ако е безопасно</span></div>
    </div>`;
  }
  function signChoice() {
    const r = R(); if (!r?.signSVG) return '';
    const s = t => `<figure><svg width="48" height="48" viewBox="-26 -26 52 52" aria-hidden="true">${r.signSVG(t, 0, 0, 40)}</svg><figcaption>${t === 'B1' ? 'Б1' : t === 'B2' ? 'Б2 (STOP)' : 'Б3'}</figcaption></figure>`;
    return `<div class="how-pair"><figure><svg width="44" height="44" viewBox="-22 -22 44 44"><circle r="18" fill="none" stroke="#2563eb" stroke-width="3" stroke-dasharray="5 4"/><text y="8" text-anchor="middle" font-size="22" font-weight="800" fill="#2563eb">?</text></svg><figcaption>скрит знак</figcaption></figure><span class="arr">→</span>${s('B1')}${s('B2')}${s('B3')}</div>`;
  }
  // Пример за „безизходица“: четири коли на равнозначно кръстовище – всяка има някого отдясно.
  function deadlock() {
    const arms = [0, 90, 180, 270].map(a => ({ a }));
    const cars = [0, 1, 2, 3].map(i => ({ n: String(i + 1), arm: i, to: (i + 2) % 4, lane: 0, kind: 'car' }));
    return fig({ control: 'equal', arms, cars }, { showPaths: true }, 'wide');
  }
  function sameGroup() {
    return `<div class="how-pair"><figure>${path(['1, 2', 'g1'], ['3', 'g2'])}<figcaption class="ok">✓ верно</figcaption></figure><span>=</span><figure>${path(['2, 1', 'g1'], ['3', 'g2'])}<figcaption class="ok">✓ същото</figcaption></figure></div>`;
  }
  function fewerGroups() {
    return `<div class="how-pair"><figure>${path(['3', 'g1'], ['1', 'g2'], ['2', 'g3'])}<figcaption class="bad">✗ 3 групи – 2 чака без нужда</figcaption></figure><figure>${path(['3', 'g1'], ['1, 2', 'g2'])}<figcaption class="ok">✓ 2 групи</figcaption></figure></div>`;
  }
  function tiles(list) { return `<div class="how-tiles">${list.map(([i, b, s]) => `<div class="how-tile"><span class="i" aria-hidden="true">${i}</span><b>${b}</b><small>${s}</small></div>`).join('')}</div>`; }

  window.PRHow = { chip, path, steps, legend, tour, buttons, signChoice, deadlock, sameGroup, fewerGroups, tiles, fig, esc };
})();
