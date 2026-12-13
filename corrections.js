/* Корекции на отговорите от учител/администратор.
 * Зарежда се веднага след схемите (WORKSHEETS) и прилага последните известни
 * корекции синхронно от кеша, преди приложението да тръгне. account.js тегли
 * свежите корекции от Supabase и при промяна презарежда страницата веднъж. */
(function (root) {
  'use strict';
  const CACHE = 'pr-corrections-v1';
  let list = [];
  try { list = JSON.parse(localStorage.getItem(CACHE) || '[]'); } catch (e) { list = []; }

  // Последната корекция за всеки елемент (по-новите са по-напред).
  function latest(rows) {
    const out = new Map();
    rows.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .forEach(r => { const k = r.kind + ':' + r.item_id; if (!out.has(k)) out.set(k, r); });
    return out;
  }
  const keyGroups = s => String(s).split(/…|\.\.\./).map(x => x.split(',').map(n => n.trim()).filter(Boolean)).filter(g => g.length);

  function applyWorksheets(rows) {
    const map = latest(rows);
    (root.WORKSHEETS || []).forEach(w => {
      if (w._origKey === undefined) w._origKey = w.key;
      const r = map.get('worksheet:' + w.id);
      if (r && r.value && r.value.key) {
        w.key = r.value.key;
        // Ключ с номера на участници става правило за проверка; текстов ключ остава само за показване.
        const g = keyGroups(r.value.key), names = new Set((w.cars || []).concat(w.walkers || []).map(c => c.n));
        if (g.length && g.flat().every(n => names.has(n))) { w.expected = g; w.expectedLoose = true; }
        w.correction = { note: r.note, by: r.author_name, at: r.created_at };
        w.note = (r.note ? r.note + ' ' : '') + '(Коригирано от ' + (r.author_name || 'учител') + '.)';
      }
    });
  }
  function applyQuestions(data) {
    const map = latest(list);
    ['categories', 'priority'].forEach(k => (data[k] || []).forEach(q => {
      if (q._origCorrect === undefined) q._origCorrect = q.correct.slice();
      if (q._origOptions === undefined) q._origOptions = q.options.slice();
      const r = map.get('question:' + q.id);
      // Учителят може да добави верен отговор, който липсва в изпитния въпрос.
      q.options = q._origOptions.concat(r && r.value && Array.isArray(r.value.added) ? r.value.added.filter(Boolean).map(String) : []);
      if (r && r.value && Array.isArray(r.value.correct) && r.value.correct.length) {
        q.correct = r.value.correct.filter(i => i >= 0 && i < q.options.length);
        q.correction = { note: r.note, by: r.author_name, at: r.created_at };
      } else { q.correct = q._origCorrect.slice(); q.correction = null; }
    }));
    return data;
  }
  function store(rows) {
    const before = JSON.stringify(list);
    list = rows;
    try { localStorage.setItem(CACHE, JSON.stringify(rows)); } catch (e) { }
    return before !== JSON.stringify(rows);
  }

  applyWorksheets(list);
  root.PRCorrections = { applyQuestions, store, latest, keyGroups, get list() { return list; } };
})(window);
