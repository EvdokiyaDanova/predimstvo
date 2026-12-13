/* Генератор на случайни ситуации */
(function (root) {
  const E = root.Engine;
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const chance = p => Math.random() < p;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function layout(kind) {
    const r = pick([0, 90, 180, 270]);
    if (kind === 'cross') return { config: 'Кръстообразно', arms: [0, 90, 180, 270].map(a => ({ a })) };
    if (kind === 'T') { const drop = rnd(4); return { config: 'Т-образно', arms: [0, 90, 180, 270].filter((_, i) => i !== drop).map(a => ({ a })) }; }
    if (kind === 'Y') return { config: 'У-образно', arms: [270, 40, 140].map(a => ({ a: (a + r) % 360 })) };
    if (kind === 'X') return { config: 'Х-образно', arms: [0, 55, 180, 235].map(a => ({ a: (a + r) % 360 })) };
  }
  const opp = (arms, i) => arms.findIndex(x => Math.abs(Math.abs(E.angDiff(arms[i].a, x.a)) - 180) < 25);

  function chooseMain(arms, bentP) {
    const pairs = [];
    for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) pairs.push([i, j]);
    const straight = pairs.filter(([i, j]) => Math.abs(Math.abs(E.angDiff(arms[i].a, arms[j].a)) - 180) < 25);
    const bent = pairs.filter(p => !straight.includes(p));
    if (straight.length && (!bent.length || !chance(bentP))) return pick(straight);
    return pick(bent);
  }

  function applySigns(sc) {
    const bent = E.mainBent(sc);
    sc.arms.forEach((arm, i) => {
      arm.sign = sc.main.includes(i) ? 'B3' : (chance(0.3) ? 'B2' : 'B1');
      if (bent) arm.plate = sc.main.slice();
    });
  }

  function addCars(sc, count, opts) {
    const arms = sc.arms;
    const per = arms.map(() => []);
    let tries = 0;
    const wanted = [];
    while (wanted.length < count && tries++ < 200) {
      let a = rnd(arms.length);
      if (opts.prefer && opts.prefer.length && chance(0.75)) a = pick(opts.prefer);
      if (arms[a].noCars) continue;
      if (per[a].length >= 3) continue;
      let exits = arms.map((_, i) => i).filter(i => i !== a && !arms[i].noExit);
      if (opts.uturn && chance(0.08)) exits = [a];
      const to = pick(exits);
      const mv = E.turnOf(sc, { arm: a, to });
      if (per[a].some(c => E.turnOf(sc, c) === mv)) continue;
      const c = { arm: a, to, kind: 'car' };
      per[a].push(c); wanted.push(c);
    }
    const RANK = { U: 3, L: 2, S: 1, R: 0 };
    per.forEach((list, a) => {
      list.sort((x, y) => RANK[E.turnOf(sc, y)] - RANK[E.turnOf(sc, x)]);
      const shift = sc.tramArms && sc.tramArms.includes(a) ? 1 : 0;
      list.forEach((c, k) => { c.lane = k; if (shift) c.lat = k + 1.5; });
    });
    // коли, които излизат през клон с трамвайни релси
    wanted.forEach(c => { if (sc.tramArms && sc.tramArms.includes(c.to)) c.outLat = -1.5; });
    sc.cars = sc.cars.concat(wanted);
  }

  function addTram(sc) {
    // трамвай направо по един от правите пътища
    const cand = sc.arms.map((_, i) => i).filter(i => opp(sc.arms, i) >= 0);
    if (!cand.length) return;
    const a = pick(cand), b = opp(sc.arms, a);
    sc.tramArms = [a, b];
    const t1 = { arm: a, to: b, lane: 0, lat: 0.5, outLat: -0.5, kind: 'tram' };
    sc.cars.push(t1);
    if (chance(0.4)) sc.cars.push({ arm: b, to: a, lane: 0, lat: 0.5, outLat: -0.5, kind: 'tram' });
  }

  function number(sc) {
    const order = shuffle(sc.arms.map((_, i) => i));
    let k = 1;
    for (const a of order) sc.cars.filter(c => c.arm === a).sort((x, y) => (x.lat ?? x.lane) - (y.lat ?? y.lane)).forEach(c => { c.n = String(k++); });
  }

  // Велоалея вдясно от лентите на един прав клон; велосипедистът продължава направо (по желание).
  function addBike(sc) {
    const cand = sc.arms.map((_, i) => i).filter(i => opp(sc.arms, i) >= 0 && !(sc.tramArms || []).includes(i) && !(sc.tramArms || []).includes(opp(sc.arms, i))
      && (sc.control !== 'lights' || sc.arms[i].light.main === 'green'));
    if (!cand.length) return false;
    const k = pick(cand), o = opp(sc.arms, k);
    const lanes = Math.max(1, ...sc.cars.filter(c => c.arm === k).map(c => (c.lane || 0) + 1), ...sc.cars.filter(c => c.to === o).map(c => -(c.outLat != null ? c.outLat : -0.5) + 0.5));
    sc.arms[k].bike = lanes; sc.arms[o].bikeOut = lanes;
    sc.cars.push({ n: 'В', arm: k, to: o, lane: lanes, lat: lanes + 0.45, outLat: -(lanes + 0.45), kind: 'bicycle' });
    return true;
  }
  // Пешеходни пътеки на всички клонове и 1–2 пешеходци, които пресичат; при светофар – само през клон с червено.
  function addPeds(sc, diff) {
    const R = root.Render; if (!R) return false;
    sc.zebra = sc.arms.map((_, i) => i);
    const used = i => sc.cars.some(c => c.arm === i || c.to === i);
    let cand = sc.arms.map((_, i) => i).filter(i => used(i) && (sc.control !== 'lights' || sc.arms[i].light.main !== 'green'));
    if (!cand.length) return false;
    cand = shuffle(cand).slice(0, diff === 'easy' ? 1 : 1 + rnd(2));
    const { arms: G, R0 } = R.geom(sc), d = R0 + 4 + R.ZW / 2;
    sc.walkers = cand.map((k, j) => { const a = sc.arms[k].a, s1 = R.P(a, d, G[k].inW + 0.45), s2 = R.P(a, d, -G[k].outW - 0.45), fwd = chance(0.5);
      return { n: 'П' + (cand.length > 1 ? j + 1 : ''), kind: 'pedestrian', cross: k, arm: k, p: fwd ? s1 : s2, end: fwd ? s2 : s1 }; });
    return true;
  }

  function genOrder(diff, allow, opts) {
    opts = opts || {};
    for (let attempt = 0; attempt < 400; attempt++) {
      const kinds = diff === 'easy' ? ['cross', 'cross', 'T'] : diff === 'mid' ? ['cross', 'cross', 'T', 'T'] : ['cross', 'cross', 'T', 'Y', 'X'];
      const L = layout(pick(kinds));
      const ctrls = allow.filter(c => !(c === 'lights' && L.config !== 'Кръстообразно'));
      const control = pick(ctrls.length ? ctrls : ['signs']);
      const sc = { config: L.config, arms: L.arms, cars: [], control };
      let flash = false;
      if (control === 'signs' || control === 'flash') {
        sc.control = 'signs';
        flash = control === 'flash';
        sc.main = chooseMain(sc.arms, diff === 'easy' ? 0.15 : 0.4);
        applySigns(sc);
        if (flash) sc.arms.forEach(a => { a.light = { main: 'flash' }; });
      }
      if (control === 'lights') {
        const a = rnd(sc.arms.length), b = opp(sc.arms, a);
        sc.arms.forEach((arm, i) => { arm.light = { main: (i === a || i === b) ? 'green' : 'red' }; });
        if (diff !== 'easy' && chance(0.45)) {
          const reds = sc.arms.map((x, i) => i).filter(i => sc.arms[i].light.main === 'red');
          if (reds.length) sc.arms[pick(reds)].light.extraR = true;
        }
      }
      const tram = sc.config === 'Кръстообразно' && diff !== 'easy' && chance(diff === 'hard' ? 0.45 : 0.2);
      if (tram) addTram(sc);
      const cnt = diff === 'easy' ? 3 + rnd(2) : diff === 'mid' ? 5 + rnd(3) : 7 + rnd(4);
      const prefer = sc.control === 'lights' ? sc.arms.map((x, i) => i).filter(i => sc.arms[i].light.main === 'green' || sc.arms[i].light.extraR) : null;
      addCars(sc, cnt - sc.cars.length, { uturn: diff === 'hard', prefer });
      if (sc.control === 'lights') sc.cars.forEach(c => { if (c.kind === 'tram') c.tramGo = sc.arms[c.arm].light.main === 'green'; });
      number(sc);
      if (opts.bike && !addBike(sc)) continue;
      if (opts.ped && !addPeds(sc, diff)) continue;
      sc.reg = sc.control === 'equal' ? 'Нерегулирано (равнозначни пътища)' : sc.control === 'lights' ? 'Със светофар' : flash ? 'Светофарът мига жълто → със знаци' : 'Със знаци';
      const an = E.analyze(sc);
      if (an.deadlock || an.unresolved.length) continue;
      const parts = an.part.filter(Boolean).length;
      if (parts < 2 || an.minGroups < 2) continue;
      if (diff !== 'easy' && an.minGroups < 3 && chance(0.6)) continue;
      return sc;
    }
    return null;
  }

  function genSigns(diff) {
    const L = layout(pick(['cross', 'cross', 'T']));
    const sc = { config: L.config, arms: L.arms, cars: [], control: 'signs' };
    sc.main = chooseMain(sc.arms, diff === 'easy' ? 0.2 : 0.5);
    applySigns(sc);
    const idx = shuffle(sc.arms.map((_, i) => i));
    const hideN = Math.min(sc.arms.length - 1, diff === 'easy' ? 1 : diff === 'mid' ? 2 : sc.arms.length - 1);
    sc.hidden = idx.slice(0, Math.max(1, hideN));
    if (chance(0.6)) { addCars(sc, 3 + rnd(3), {}); number(sc); }
    return sc;
  }

  function genType() {
    const k = pick(['cross', 'cross', 'T', 'T', 'Y', 'X', 'round']);
    if (k === 'round') {
      const sc = { config: 'Кръгово', round: true, arms: [0, 90, 180, 270].map(a => ({ a, sign: 'B1' })), cars: [], control: 'signs', main: [], reg: 'Със знаци' };
      return sc;
    }
    const L = layout(k);
    const control = pick(['equal', 'signs', 'signs', 'lights']);
    const sc = { config: L.config, arms: L.arms, cars: [], control: control === 'lights' && k !== 'cross' ? 'signs' : control };
    if (sc.control === 'signs') { sc.main = chooseMain(sc.arms, 0.4); applySigns(sc); }
    if (sc.control === 'lights') { const a = rnd(4), b = opp(sc.arms, a); sc.arms.forEach((arm, i) => { arm.light = { main: (i === a || i === b) ? 'green' : 'red' }; }); }
    sc.reg = sc.control === 'equal' ? 'Нерегулирано (равнозначни пътища)' : sc.control === 'lights' ? 'Със светофар' : 'Със знаци';
    addCars(sc, 2 + rnd(3), {}); number(sc);
    return sc;
  }

  root.Gen = { genOrder, genSigns, genType, pick, shuffle, rnd, chance };
})(typeof window !== 'undefined' ? window : globalThis);
