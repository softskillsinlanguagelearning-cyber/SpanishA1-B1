// =====================================================================
// THE YEAR: from A1 to B1 in 364 daily lessons
// calendar, daily lesson, red and green words, tricky ones
// =====================================================================
const YEAR_DAYS = WEEKS.length * 7;
const YKEY = "skills_hs_year";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LEVEL_INFO = { A1: "First steps", A2: "Getting by", B1: "Independent" };

// ---------- dates (all counted in whole local days) ----------
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const parseD = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const absDay = s => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const todayStr = () => ymd(new Date());
const todayAbs = () => absDay(todayStr());

// ---------- what is saved ----------
function blankYear() {
  return { start: todayStr(), perDay: 5, words: {}, fresh: {}, done: {}, prog: {}, tricky: {}, notes: {}, log: {} };
}
let Y = Object.assign(blankYear(), store.get(YKEY, {}));
const saveY = () => store.set(YKEY, Y);
if (!store.get(YKEY, null)) saveY(); // day 1 = the day the app is opened for the first time
function resetYear() { Y = blankYear(); saveY(); }

const dateOf = i => { const d = parseD(Y.start); d.setDate(d.getDate() + i); return d; };
const dateLabel = i => { const d = dateOf(i); return WDAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]; };
const realIndex = () => todayAbs() - absDay(Y.start);
const todayIndex = () => Math.max(0, Math.min(YEAR_DAYS - 1, realIndex()));
const weekOf = i => WEEKS[Math.floor(i / 7)];
const firstOpenDay = () => { for (let i = 0; i < YEAR_DAYS; i++) if (!Y.done[i]) return i; return -1; };
function logFor(i) { return Y.log[i] || (Y.log[i] = []); }
function logMistake(i, es, en) { if (i == null) return; const L = logFor(i); if (L.length < 12 && !L.some(x => x[0] === es)) L.push([es, en || ""]); }
let curDay = null; // the lesson day that is open now (for the notebook list)

// =====================================================================
// WORDS
// =====================================================================
const WORDS = {}, DUP_WORDS = [];
WORD_GROUPS.forEach(g => {
  g.keys = [];
  g.items.forEach(w => {
    const k = plain(w.ve.replace(/\//g, "")).replace(/ /g, "-");
    if (WORDS[k]) { DUP_WORDS.push(g.name + ": " + w.en + " = " + w.ve + "  <>  " + WORDS[k].en); return; }
    WORDS[k] = { k, en: w.en, ve: w.ve, es: w.es, lvl: g.lvl, gid: g.id }; g.keys.push(k);
  });
});
const WORD_ORDER = WORD_GROUPS.flatMap(g => g.keys);
const wText = w => ES() && w.es ? w.es : w.ve;
const noNote = s => s.replace(/\s*\([^)]*\)/g, "").trim();
const feminine = m => /o$/.test(m) ? m.slice(0, -1) + "a" : m + "a";
const expand = s => s.replace(/([\p{L}]+)\/a(?![\p{L}])/gu, (m, b) => b + ", " + feminine(b));
const wSay = w => expand(noNote(wText(w)));
// everything that counts as right: both countries, masculine or feminine, with or without the article
const ART = /^(el|la|los|las|un|una)\s+/;
function wForms(w) {
  const out = [];
  [w.ve, w.es].filter(Boolean).forEach(s => {
    s = noNote(s);
    const both = s.replace(/([\p{L}]+)\/a(?![\p{L}])/gu, "$1"), fem = s.replace(/([\p{L}]+)\/a(?![\p{L}])/gu, (m, b) => feminine(b));
    uniq([both, fem]).forEach(x => { out.push(x); if (x.includes(",")) x.split(",").forEach(y => out.push(y.trim())); });
  });
  return uniq(out);
}
const tidy = s => s.toLowerCase().replace(/[¿¡.,!?;:«»"“”…()]/g, " ").replace(/\s+/g, " ").trim();
function slip1(a, b) { // one letter different, missing, extra or swapped
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const r = (x, y) => a.slice(i + x) === b.slice(i + y);
  return r(1, 1) || r(1, 0) || r(0, 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && r(2, 2));
}
// returns [right?, note]
function checkWord(typed, w) {
  const t = tidy(typed), p = plain(typed);
  if (!p) return [false, ""];
  const forms = wForms(w);
  for (const f of forms) {
    if (tidy(f) === t) return [true, ""];
    if (plain(f) === p) return [true, "Mind the accent: " + f];
  }
  for (const f of forms) if (ART.test(plain(f)) && !ART.test(p) && plain(f).replace(ART, "") === p) return [true, "Learn it with its little word: " + f];
  for (const f of forms) if (ART.test(plain(f)) && ART.test(p) && plain(f).replace(ART, "") === p.replace(ART, "")) return [false, "The word is right, but check el / la."];
  for (const f of forms) { const q = plain(f); if (q.length >= 7 && q.slice(-2) === p.slice(-2) && slip1(p, q)) return [true, "Almost perfect. You write: " + f]; }
  return [false, ""];
}

// s: "r" red = to learn, "g" green = I know it. l: the daily lessons have started it, b: box, d: next review day, o: last day it was right
const wst = k => Y.words[k] || null;
const isGreen = k => !!(Y.words[k] && Y.words[k].s === "g");
const isRed = k => !!(Y.words[k] && Y.words[k].s === "r");
const keysOf = f => WORD_ORDER.filter(f);
const greenCount = () => { let n = 0; for (const k in Y.words) if (Y.words[k].s === "g" && WORDS[k]) n++; return n; };
const redKeys = () => keysOf(isRed);
const waitingKeys = () => keysOf(k => isRed(k) && !Y.words[k].l);
const learningKeys = () => keysOf(k => isRed(k) && Y.words[k].l);
// p = the day the word was last practised (right or wrong); it survives when you move a word between red and green
function mark(k, c) {
  const w = Y.words[k], keep = w && w.p ? { p: w.p } : null;
  if (c === "g") Y.words[k] = Object.assign({ s: "g" }, keep);
  else if (!w || w.s !== "r") Y.words[k] = Object.assign({ s: "r" }, keep);
  if (c === "g") delete Y.tricky["w:" + k];
  saveY();
}
const groupSorted = g => g.keys.every(k => Y.words[k]);
const nextGroup = () => WORD_GROUPS.find(g => !groupSorted(g)) || null;
const BOX_DAYS = [0, 1, 2, 4, 30];
// right on three different days: the word turns green by itself
function wordRight(k) {
  const w = Y.words[k], t = todayAbs(); if (!w) return false;
  trickyRight("w:" + k); w.p = t;
  if (w.s === "g") { w.d = t + 120; saveY(); return false; }
  if (w.o === t) { saveY(); return false; }
  w.l = 1; w.o = t; w.b = (w.b || 1) + 1; w.d = t + BOX_DAYS[Math.min(4, w.b)];
  if (w.b >= 4) { w.s = "g"; saveY(); return true; }
  saveY(); return false;
}
function wordWrong(k) {
  const w = Y.words[k] || (Y.words[k] = {});
  w.s = "r"; w.l = 1; w.b = 1; w.d = todayAbs() + 1; w.p = todayAbs(); saveY();
  addTricky("w:" + k); logMistake(curDay, wSay(WORDS[k]), WORDS[k].en);
}
function dueWords(max) {
  const t = todayAbs();
  const red = learningKeys().filter(k => (Y.words[k].d || 0) <= t && Y.words[k].o !== t).sort((a, b) => (Y.words[a].d || 0) - (Y.words[b].d || 0));
  const old = keysOf(k => isGreen(k) && Y.words[k].d && Y.words[k].d <= t).slice(0, 3); // learned a month ago: still there?
  return shuffle(red.slice(0, max || 15).concat(old));
}
// green words to practise: the ones you haven't practised for the longest time first (never practised = first of all)
const lastPractised = k => { const w = Y.words[k]; return (w && (w.p || w.o)) || 0; };
const oldestGreen = n => shuffle(keysOf(isGreen)).sort((a, b) => lastPractised(a) - lastPractised(b)).slice(0, n);

// an example sentence for a word, taken from the course itself
let EXAMPLES = null;
function exampleFor(w) {
  if (!EXAMPLES) {
    EXAMPLES = [];
    WEEKS.forEach(W => W.ch.forEach(c => { const p = c.split("|"); EXAMPLES.push([noNote(fillGap(p[0], p[1])), p[3]]); }));
    UNITS.forEach(u => u.P.forEach(p => EXAMPLES.push([T(p.ve), p.en])));
    EXAMPLES = EXAMPLES.filter(x => !/→|=/.test(x[0])).map(x => [x[0], x[1], " " + plain(x[0]) + " "]).sort((a, b) => a[0].length - b[0].length);
  }
  const cores = wForms(w).map(f => plain(f).replace(ART, "")).filter(c => c.length > 2);
  return EXAMPLES.find(x => cores.some(c => x[2].includes(" " + c + " "))) || null;
}

// =====================================================================
// TRICKY ONES: what you got wrong comes back until you get it right twice
// ids: "w:key" a word, "g:week:ch|gp:number" grammar of the year, "u:unit:number" grammar of a holiday unit
// =====================================================================
function addTricky(id) { const t = Y.tricky[id] || (Y.tricky[id] = { n: 0 }); t.n++; t.ok = 0; saveY(); }
function trickyRight(id) { const t = Y.tricky[id]; if (!t) return false; t.ok = (t.ok || 0) + 1; if (t.ok >= 2) { delete Y.tricky[id]; saveY(); return true; } saveY(); return false; }
function trickyItem(id) {
  const [a, b, c, d] = id.split(":");
  if (a === "g") { const W = WEEKS[+b - 1]; return W && W[c] && W[c][+d] ? (c === "ch" ? chItem(W, +d) : gpItem(W, +d)) : null; }
  if (a === "u") {
    const u = UNITS[+b - 1], g = u && u.gq.items[+c]; if (!g) return null;
    return { tid: id, label: "🦊 Tricky one", q: T(g.q), qs: T(g.en), after: T(g.q.replace("___", g.a)), opts: shuffle([g.a].concat(g.wrong)).map(w => opt(T(w), w === g.a)) };
  }
  return null;
}
function trickyIds() {
  return Object.keys(Y.tricky).filter(id => { const ok = id[0] === "w" ? !!WORDS[id.slice(2)] : !!trickyItem(id); if (!ok) delete Y.tricky[id]; return ok; });
}

// =====================================================================
// EXERCISES
// =====================================================================
function fillGap(q, a) { return /^[¿¡]?___/.test(q) ? q.replace("___", a[0].toUpperCase() + a.slice(1)) : q.replace("___", a); }
const spoken = s => noNote(s).replace(/«|»/g, "").replace(/→/g, ".").replace(/=/g, ":").replace(/\s+([,.])/g, "$1");
const weekLabel = W => W.t;
function chItem(W, i) {
  const [q, a, wrong, en] = W.ch[i].split("|");
  return { tid: "g:" + W.n + ":ch:" + i, label: weekLabel(W), q, qs: en, after: spoken(fillGap(q, a)), full: noNote(fillGap(q, a)), en, opts: shuffle([a].concat(wrong.split(","))).map(x => opt(x, x === a)) };
}
function gpItem(W, i) {
  const [q, a, en] = W.gp[i].split("|"), answers = a.split("/");
  return { kind: "type", tid: "g:" + W.n + ":gp:" + i, label: weekLabel(W), q, qs: en, answers, after: spoken(fillGap(q, answers[0])), full: noNote(fillGap(q, answers[0])), en };
}
const allCh = W => W.ch.map((x, i) => chItem(W, i));
const allGp = W => W.gp.map((x, i) => gpItem(W, i));
// sentences of a week, complete
const sentences = W => W.ch.map(c => { const p = c.split("|"); return { es: noNote(fillGap(p[0], p[1])), en: p[3] }; }).filter(s => !/→|___|=|—/.test(s.es));
function earlier(i, kind, n) { // a mix from earlier weeks, the recent ones more often
  const w = Math.floor(i / 7); if (!w) return [];
  const pool = [];
  for (let k = 0; k < n * 3; k++) { const j = Math.random() < .65 ? Math.max(0, w - 1 - Math.floor(Math.random() * 4)) : Math.floor(Math.random() * w); pool.push([WEEKS[j], Math.floor(Math.random() * WEEKS[j][kind].length)]); }
  const seen = new Set(), out = [];
  pool.forEach(([W, x]) => { const id = W.n + ":" + x; if (!seen.has(id) && out.length < n) { seen.add(id); out.push(kind === "ch" ? chItem(W, x) : gpItem(W, x)); } });
  return out;
}

// accent keys under every writing field
function accentRow(inp) {
  return el("div", { class: "accents" }, ["¿", "á", "é", "í", "ó", "ú", "ü"].map(c => el("button", { class: "tile", type: "button", onclick: () => {
    const s = inp.selectionStart == null ? inp.value.length : inp.selectionStart, e = inp.selectionEnd == null ? s : inp.selectionEnd;
    inp.value = inp.value.slice(0, s) + c + inp.value.slice(e); inp.focus(); inp.setSelectionRange(s + 1, s + 1);
  } }, c)));
}
const textInput = label => el("input", { class: "answerin", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", lang: "es", "aria-label": label });
const nextBtn = (label, fn) => { const b = el("button", { class: "bigbtn red", style: "width:100%;margin:14px 0 0" }, label || "Next ➜"); b.onclick = () => { if (b.disabled) return; b.disabled = true; fn(); }; return b; };

function typeItem(body, it) {
  return new Promise(res => {
    const inp = textInput("Your answer"), ex = el("div"), check = el("button", { class: "bigbtn green", style: "width:100%;margin:14px 0 0" }, "Check ✓");
    body.append(el("div", { class: "prompt" }, el("div", { class: "kind" }, it.label), el("div", { class: "q" }, it.q), el("div", { class: "qs" }, it.qs)), inp, accentRow(inp), check, ex);
    let tries = 0, over = false;
    const doCheck = async () => {
      if (over || !inp.value.trim()) { inp.focus(); return; }
      const hit = it.answers.find(a => plain(a) === plain(inp.value) || plain(fillGap(noNote(it.q), a)) === plain(inp.value));
      if (hit) {
        over = true; check.remove(); inp.disabled = true; inp.classList.add("good"); sfx("good"); toast(pick(GOOD()), "good", 900);
        const accent = plain(inp.value) === plain(hit) && tidy(inp.value) !== tidy(hit);
        ex.append(el("div", { class: "explain" }, "✅ " + it.full, accent ? el("div", { class: "small" }, "Mind the accent: " + hit) : null));
        Speech.say(it.after); await Speech.idle();
        if (accent) ex.append(nextBtn(null, () => res(tries ? 50 : 100))); else { await sleep(500); res(tries ? 50 : 100); }
      } else if (++tries < 2) { sfx("bad"); inp.classList.add("bad"); setTimeout(() => inp.classList.remove("bad"), 600); toast(pick(BAD()) + " One more try.", "bad", 1800); inp.select(); }
      else {
        over = true; sfx("bad"); check.remove(); inp.disabled = true;
        ex.append(el("div", { class: "explain" }, "➡️ " + it.full), nextBtn(null, () => res(0))); Speech.say(it.after); scrollEnd();
      }
    };
    check.onclick = doCheck; inp.onkeydown = e => { if (e.key === "Enter") doCheck(); };
    setTimeout(() => inp.focus({ preventScroll: true }), 80);
  });
}
// runs a list of exercises; mistakes become tricky ones
async function runItems(body, items, ctx) {
  let pts = 0;
  for (let i = 0; i < items.length; i++) {
    if (!ctx.alive()) return null;
    ctx.sub(i, items.length); body.innerHTML = "";
    const it = items[i];
    const p = await (it.kind === "build" ? buildItem(body, it) : it.kind === "type" ? typeItem(body, it) : choiceItem(body, it));
    if (!ctx.alive()) return null;
    pts += p;
    if (it.tid) { if (p === 100) { if (trickyRight(it.tid)) toast("🏆 One tricky one less!", "good", 1500); } else { addTricky(it.tid); logMistake(curDay, it.full || it.after || "", it.en || it.qs); } }
  }
  return pts;
}

// ---------- a word: English → Spanish ----------
// say it or write it; if you don't know, choose. Returns "ok", "chose" or "miss"
function askWord(body, k) {
  return new Promise(res => {
    const w = WORDS[k], SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const zone = el("div"), ex = el("div"), inp = textInput("Write it in Spanish");
    body.append(el("div", { class: "prompt" }, el("div", { class: "kind" }, "In Spanish?"), el("div", { class: "q big" }, w.en)), zone, ex);
    let tries = 0, over = false, rec = null;
    const end = (level, note) => {
      if (over) return; over = true; try { rec && rec.abort(); } catch (e) {}
      zone.innerHTML = "";
      const eg = exampleFor(w);
      ex.append(el("div", { class: "explain" }, el("b", null, (level === "ok" ? "✅ " : "➡️ ") + wText(w)), " = " + w.en, note ? el("div", { class: "small" }, note) : null,
        eg ? el("div", { class: "eg" }, eg[0], el("div", { class: "small" }, eg[1])) : null), el("div", { class: "smallbtns" }, el("button", { class: "say slow", onclick: () => Speech.play(wSay(w)) }, "🔊 Again")), nextBtn(null, () => res(level)));
      if (level === "ok") { sfx("good"); toast(pick(GOOD()), "good", 900); } else if (level === "miss") sfx("bad");
      Speech.say(wSay(w)); scrollEnd();
      const nb = ex.querySelector(".bigbtn"); setTimeout(() => nb && nb.focus({ preventScroll: true }), 150);
    };
    const tryIt = s => {
      const [ok, note] = checkWord(s, w);
      if (ok) return end("ok", note);
      if (++tries >= 2) return options();
      sfx("bad"); inp.classList.add("bad"); setTimeout(() => inp.classList.remove("bad"), 600); toast(note || "Not yet. One more try 🙂", "bad", 2200); inp.select();
    };
    const check = el("button", { class: "bigbtn green", style: "width:100%;margin:12px 0 0", onclick: () => inp.value.trim() ? tryIt(inp.value) : inp.focus() }, "Check ✓");
    inp.onkeydown = e => { if (e.key === "Enter" && inp.value.trim()) { e.preventDefault(); tryIt(inp.value); } };
    zone.append(inp, accentRow(inp), check);
    if (SR) {
      const mic = el("button", { class: "bigbtn blue", style: "width:100%;margin:10px 0 0" }, "🎤 Say it instead");
      mic.onclick = () => {
        if (rec) return; Speech.stop();
        rec = new SR(); rec.lang = ES() ? "es-ES" : "es-VE"; rec.maxAlternatives = 5; rec.interimResults = false; mic.textContent = "👂 Listening…";
        rec.onresult = e => { if (over) return; const alts = [...e.results[0]].map(a => a.transcript), hit = alts.find(a => checkWord(a, w)[0]); inp.value = hit || alts[0]; tryIt(hit || alts[0]); };
        rec.onerror = () => { toast("I didn't catch that. You can also write it.", "bad", 2000); };
        rec.onend = () => { rec = null; mic.textContent = "🎤 Say it instead"; };
        try { rec.start(); } catch (e) { rec = null; mic.textContent = "🎤 Say it instead"; }
      };
      zone.append(mic);
    }
    zone.append(el("button", { class: "linkbtn", onclick: () => options() }, "🤷 I don't know, show me some options"));
    function options() {
      if (over) return; zone.innerHTML = "";
      const g = WORD_GROUPS.find(x => x.id === w.gid).keys.filter(x => x !== k), grid = el("div", { class: "opts list" });
      shuffle([k].concat(shuffle(g).slice(0, 3))).forEach(x => { const b = el("button", { class: "opt" }, wText(WORDS[x])); b.onclick = () => end(x === k ? "chose" : "miss"); grid.append(b); });
      zone.append(grid, el("button", { class: "linkbtn", onclick: () => end("miss") }, "Still no idea 🙈"));
    }
    setTimeout(() => inp.focus({ preventScroll: true }), 80);
  });
}
async function runWords(body, keys, ctx) {
  for (let i = 0; i < keys.length; i++) {
    if (!ctx.alive()) return; ctx.sub(i, keys.length); body.innerHTML = "";
    const k = keys[i], r = await askWord(body, k);
    if (!ctx.alive()) return;
    if (r === "ok") { if (wordRight(k)) { toast("🟢 " + wText(WORDS[k]) + ": you know this one now!", "good", 2000); } }
    else if (r === "chose") { const w = Y.words[k]; if (w) { w.d = todayAbs() + 1; w.l = 1; w.p = todayAbs(); saveY(); } }
    else wordWrong(k);
  }
}

// =====================================================================
// LESSON STEPS.  Each one: async (body, ctx) => {}
// =====================================================================
const bold = s => { const out = []; s.split(/\*\*(.+?)\*\*/g).forEach((p, i) => { if (p) out.push(i % 2 ? el("b", null, p) : p); }); return out; };
function ruleCard(W) {
  const card = el("div", { class: "rule" }, el("span", { class: "tag" + (W.lvl === "B1" ? "" : " y") }, W.lvl), el("h3", null, W.t), el("p", { class: "es" }, W.es));
  card.append(el("ul", null, W.rule.map(r => el("li", null, bold(r)))));
  if (W.tbl) card.append(el("div", { class: "tblwrap" }, el("table", { class: "tbl" }, W.tbl.map((r, i) => el("tr", null, r.map((c, j) => el(i ? "td" : "th", i && j ? { class: "c", onclick: () => Speech.play(c) } : null, c)))))));
  const eg = sentences(W).slice(0, 3);
  if (eg.length) card.append(el("div", { class: "ttl" }, "Examples"), ...eg.map(s => phraseRow({ ve: s.es, en: s.en, es: null })));
  if (W.sp) card.append(el("p", { class: "spnote" }, W.sp));
  return card;
}
const waitNext = (body, label) => new Promise(res => { body.append(nextBtn(label, res)); });

async function stepRule(body, ctx) { body.append(ruleCard(ctx.W)); await waitNext(body, "Got it ➜"); }
async function stepSort(body, ctx) {
  const g = Y["sort" + ctx.day] ? WORD_GROUPS.find(x => x.id === Y["sort" + ctx.day]) : nextGroup();
  if (!g) return;
  await new Promise(res => sortBoard(body, g, res));
}
async function stepReview(body, ctx) { await runWords(body, dueWords(15), ctx); }
async function stepNew(body, ctx) {
  let keys = (Y.fresh[ctx.day] || []).filter(k => WORDS[k]);
  if (!keys.length) { keys = waitingKeys().slice(0, Y.perDay); if (keys.length) { Y.fresh[ctx.day] = keys; saveY(); } }
  if (!keys.length) return;
  for (let i = 0; i < keys.length; i++) {
    if (!ctx.alive()) return; ctx.sub(i, keys.length * 2); body.innerHTML = "";
    const w = WORDS[keys[i]], eg = exampleFor(w), other = ES() ? w.ve : w.es;
    body.append(el("div", { class: "prompt newword" }, el("div", { class: "kind" }, "New word " + (i + 1) + " of " + keys.length), el("div", { class: "qs" }, w.en), el("div", { class: "q big" }, wText(w)), sayBtns(wSay(w)),
      eg ? el("div", { class: "eg" }, eg[0], el("div", { class: "small" }, eg[1])) : null, w.es ? el("p", { class: "spnote" }, (ES() ? "South America: " : "Spain: ") + other) : null));
    Speech.say(wSay(w));
    await waitNext(body, "I've said it aloud ➜"); Speech.stop();
  }
  const order = shuffle(keys);
  for (let i = 0; i < order.length; i++) {
    if (!ctx.alive()) return; ctx.sub(keys.length + i, keys.length * 2); body.innerHTML = "";
    const w = WORDS[order[i]], pool = uniq(keys.concat(shuffle(WORD_GROUPS.find(g => g.id === w.gid).keys))).filter(k => k !== w.k).slice(0, 3);
    await choiceItem(body, { label: "Which one is it?", q: w.en, list: true, after: wSay(w), opts: shuffle([w.k].concat(pool)).map(k => opt(wText(WORDS[k]), k === w.k)) });
  }
  keys.forEach(k => { const w = Y.words[k]; if (w && w.s === "r" && !w.l) { w.l = 1; w.b = 1; w.d = todayAbs() + 1; } }); saveY();
}
async function practiseTricky(body, ctx, n) {
  const ids = shuffle(trickyIds()).slice(0, n), words = ids.filter(x => x[0] === "w").map(x => x.slice(2)), items = ids.filter(x => x[0] !== "w").map(trickyItem).filter(Boolean);
  await runItems(body, items, ctx); if (ctx.alive()) await runWords(body, words, ctx);
}
const stepTricky = (body, ctx) => practiseTricky(body, ctx, 5);
const stepChoose = async (body, ctx) => { await runItems(body, shuffle(allCh(ctx.W)).slice(0, 7), ctx); };
const stepGaps = async (body, ctx) => { await runItems(body, shuffle(allGp(ctx.W)).slice(0, 6), ctx); };
const stepMix = async (body, ctx) => { await runItems(body, shuffle(earlier(ctx.day, "ch", 4).concat(shuffle(allCh(ctx.W)).slice(0, 3))), ctx); };
const stepMixGaps = async (body, ctx) => { await runItems(body, shuffle(earlier(ctx.day, "gp", 4).concat(shuffle(allGp(ctx.W)).slice(0, 3))), ctx); };
const stepCheck = async (body, ctx) => { await runItems(body, shuffle(allCh(ctx.W)).slice(0, 4).concat(shuffle(allGp(ctx.W)).slice(0, 3), earlier(ctx.day, "ch", 3), earlier(ctx.day, "gp", 2)), ctx); };
const stepBuild = async (body, ctx) => {
  const ok = sentences(ctx.W).filter(s => { const n = tokens(s.es).length; return n >= 3 && n <= 10; });
  await runItems(body, shuffle(ok).slice(0, 5).map(s => ({ kind: "build", label: "Build the sentence", q: s.en, target: s.es })), ctx);
};
// listen to a sentence and find its meaning
const stepListen = async (body, ctx) => {
  const S = sentences(ctx.W), pool = S.concat(ctx.week > 0 ? sentences(WEEKS[ctx.week - 1]) : sentences(WEEKS[1]));
  await runItems(body, shuffle(S).slice(0, 5).map(s => ({ label: "Listen", em: "🎧", q: "What does it mean?", say: s.es, list: true, explain: s.es, opts: fillOpts(s.en, pool.map(x => x.en), 3).map(e => opt(e, e === s.en)) })), ctx);
};
function engineStep(type, L, act) { // a game of the holiday units inside the daily lesson
  return (body, ctx) => new Promise(res => ENGINES[type](body, act || {}, L, { progress: r => ctx.sub(r * 100, 100), hud: () => {}, finish: () => res(), alive: ctx.alive }));
}
const convOf = W => W.conv ? CONVS[W.conv] : null;
function chatsOf(W) { const out = W.u.map(n => ({ chat: UNITS[n - 1].chat })); if (convOf(W)) out.push({ chat: convOf(W) }); return out; }
const stepChat = n => (body, ctx) => { const c = chatsOf(ctx.W); return engineStep("chat", c[Math.min(n, c.length - 1)])(body, ctx); };
const stepSpeak = (body, ctx) => engineStep("speak", { P: sentences(ctx.W).map(s => ({ ve: s.es, en: s.en, es: null })) })(body, ctx);
const stepUnit = (body, ctx) => { const L = UNITS[ctx.W.u[0] - 1]; return runItems(body, mkMeaning(L).slice(0, 3).concat(mkListen(L).slice(0, 4)), ctx); };
// a text: first read it, later in the week only listen to it
const stepText = hidden => async (body, ctx) => {
  const R = hidden && ctx.W.read2 ? ctx.W.read2 : ctx.W.read, again = hidden && !ctx.W.read2;
  const text = el("div", { class: "story" }, el("h3", null, R.t), R.x.split("\n").map(p => el("p", null, p)));
  const help = el("details", { class: "gloss" }, el("summary", null, "🔎 Word help"), el("div", null, R.g.split(";").map(x => { const [a, b] = x.split("="); return el("span", null, el("b", null, a), " = " + b); })));
  const say = R.x.replace(/[—«»]/g, " ");
  const tools = el("div", { class: "smallbtns" }, el("button", { class: "say", onclick: () => Speech.play(say) }, "🔊 Listen"), el("button", { class: "say slow", onclick: () => Speech.play(say, { slow: true }) }, "🐢 Slowly"), el("button", { class: "say slow", onclick: () => Speech.stop() }, "■ Stop"));
  body.append(el("div", { class: "prompt" }, el("div", { class: "kind" }, hidden ? "Listen" : "Read"), el("div", { class: "qs" }, hidden ? (again ? "You read “" + R.t + "” this week. Now only listen. Can you follow it without the text?" : "Listen to a new text: “" + R.t + "”.") : "Read the text, then say what is true."), tools));
  if (!hidden) body.append(text, help); else body.append(help);
  const qs = el("div", { class: "tf" }); body.append(el("div", { class: "ttl" }, "True or false?"), qs);
  await new Promise(res => {
    let left = R.q.length, right = 0;
    R.q.forEach(([s, v]) => {
      const row = el("div", { class: "tfrow" }, el("span", null, s));
      const ans = b => { row.querySelectorAll("button").forEach(x => x.disabled = true); const ok = !!v === b; if (ok) right++; row.classList.add(ok ? "good" : "bad"); row.append(el("i", null, v ? "✓ true" : "✗ false")); sfx(ok ? "good" : "bad");
        if (!--left) { if (hidden) { body.insertBefore(text, help); } qs.append(el("div", { class: "explain" }, right + " out of " + R.q.length + (right === R.q.length ? ". " + pick(GOOD()) : ". Look at the text once more.")), nextBtn(null, () => { Speech.stop(); res(); })); scrollEnd(); } };
      row.append(el("button", { class: "tile", onclick: () => ans(true) }, "True"), el("button", { class: "tile", onclick: () => ans(false) }, "False"));
      qs.append(row);
    });
  });
};
async function stepTask(body, ctx) {
  const ta = el("textarea", { class: "note", lang: "es", rows: "7", placeholder: "Write here, or just say it aloud…", "aria-label": "Your text" }); ta.value = Y.notes[ctx.W.n] || "";
  ta.oninput = () => { Y.notes[ctx.W.n] = ta.value.slice(0, 4000); saveY(); };
  body.append(el("div", { class: "prompt" }, el("div", { class: "em" }, "🗣️"), el("div", { class: "kind" }, "Your turn"), el("div", { class: "qs", style: "font-size:17px;color:var(--text)" }, ctx.W.say)), ta, accentRow(ta),
    el("div", { class: "smallbtns" }, el("button", { class: "say", onclick: () => ta.value.trim() && Speech.play(ta.value) }, "🔊 Read mine to me")),
    el("p", { class: "spnote" }, "Your text is saved on this device. Show it to your teacher or a Spanish-speaking friend."));
  await waitNext(body, "Done ✓"); Speech.stop();
}

// what happens on which day of the week
function stepsFor(day) {
  const d = day % 7, W = weekOf(day), S = [];
  const waiting = waitingKeys().length, savedSort = Y["sort" + day];
  if (savedSort || (waiting < Y.perDay * 2 && !(Y.fresh[day] || []).length && nextGroup())) S.push(["sort", "🧺", "Choose words", stepSort]);
  S.push(["review", "🔁", "Your words", stepReview, () => dueWords(15).length > 0]);
  S.push(["new", "🌱", "New words", stepNew, () => (Y.fresh[day] || []).length > 0 || waitingKeys().length > 0]);
  const two = chatsOf(W).length > 1;
  const plan = [
    [["rule", "📘", "Grammar of the week", stepRule], ["choose", "🎯", "Choose", stepChoose], ["listen", "🎧", "Listen", stepListen]],
    [["rule", "📘", "Grammar again", stepRule], ["gaps", "✏️", "Fill in", stepGaps], ["read", "📖", "Read: " + W.read.t, stepText(false)]],
    [["chat", "💬", "Conversation", stepChat(0)], ["mix", "🎯", "Mix with earlier weeks", stepMix]],
    [["rule", "📘", "Grammar again", stepRule], ["build", "🧩", "Build sentences", stepBuild], ["hear", "🎧", "Listen to a story", stepText(true)]],
    [["mixgaps", "✏️", "Mix: fill in", stepMixGaps], ["speak", "🎤", "Say it", stepSpeak]],
    [two ? ["chat2", "💬", "Conversation", stepChat(1)] : W.u.length ? ["unit", "🧳", "Holiday phrases", stepUnit] : ["build2", "🧩", "Build sentences", stepBuild], ["choose", "🎯", "Choose", stepChoose]],
    [["check", "🏁", "Check of the week", stepCheck], ["task", "🗣️", "Your turn", stepTask]]
  ][d];
  S.push(["tricky", "🦊", "Tricky ones", stepTricky, () => trickyIds().length > 0]);
  return S.concat(plan).map(([id, icon, name, run, when]) => ({ id, icon, name, run, when }));
}

// =====================================================================
// SCREENS
// =====================================================================
const TABS = [["", "🏠", "Today"], ["calendar", "📅", "Calendar"], ["words", "🧺", "Words"], ["tricky", "🦊", "Tricky ones"], ["holiday", "🧳", "Holiday"]];
const page = () => location.hash.replace(/^#\/?/, "").split("/");
function navBar() {
  const p = page()[0], n = Object.keys(Y.tricky).length;
  return el("nav", { class: "tabs", "aria-label": "Main menu" }, TABS.map(([id, ic, name]) => el("button", { class: p === id || (p === "sort" && id === "words") ? "on" : "", "aria-current": p === id ? "page" : null, onclick: () => nav(id) },
    el("span", { class: "ti" }, ic, id === "tricky" && n ? el("i", null, n > 99 ? "99+" : String(n)) : null), el("span", null, name))));
}
function nav(p) { if (location.hash.replace(/^#\/?/, "") === p) route(); else location.hash = "#/" + p; }
function route() {
  const [p, a] = page();
  if (p === "calendar") go(calendarScreen);
  else if (p === "lesson" && +a >= 0 && +a < YEAR_DAYS) go(r => lessonScreen(r, +a));
  else if (p === "words") go(r => wordsScreen(r, a));
  else if (p === "sort" && WORD_GROUPS.some(g => g.id === a)) go(r => sortScreen(r, WORD_GROUPS.find(g => g.id === a)));
  else if (p === "tricky") go(trickyScreen);
  else if (p === "holiday") go(holidayScreen);
  else if (p === "book") go(r => bookScreen(r));
  else if (p === "settings") go(settingsScreen);
  else go(homeScreen);
}

// ---------- today ----------
function homeScreen(root) {
  topbar(root); curDay = null;
  const real = realIndex(), i = todayIndex(), W = weekOf(i), done = Y.done[i], nDone = Object.keys(Y.done).length;
  root.append(el("div", { class: "hero" }, el("h1", null, "Spanish for real"), el("p", null, "From A1 to B1 in one year, a little every day"), el("div", { class: "chips" }, el("span", { class: "motto" }, "💛 Connection over perfection"))));
  const card = el("section", { class: "today" }, el("img", { src: "logo.webp", alt: "" }), el("div", null,
    el("div", { class: "rt" }, real < 0 ? "Your first lesson" : real >= YEAR_DAYS ? "Your last lesson" : "Today · day " + (i + 1) + " of " + YEAR_DAYS),
    el("h2", null, dateLabel(i)), el("p", null, el("span", { class: "tag" + (W.lvl === "B1" ? "" : " y") }, W.lvl), " Week " + W.n + ": ", el("b", null, W.t))));
  card.append(el("button", { class: "bigbtn red", onclick: () => nav("lesson/" + i) }, done ? "✓ Done! Do it again?" : (Y.prog[i] || []).length ? "Carry on ▶" : "¡Vamos! Start ▶"));
  const missed = []; for (let k = 0; k < i; k++) if (!Y.done[k]) missed.push(k);
  if (missed.length) card.append(el("button", { class: "linkbtn", onclick: () => nav("lesson/" + missed[0]) }, missed.length === 1 ? "You missed one day. Catch up with day " + (missed[0] + 1) : "You missed " + missed.length + " days. Catch up with day " + (missed[0] + 1)));
  else if (done && i + 1 < YEAR_DAYS) card.append(el("button", { class: "linkbtn", onclick: () => nav("lesson/" + (i + 1)) }, "I want more: go on to " + dateLabel(i + 1) + " →"));
  root.append(card);
  // the road to B1
  const road = el("div", { class: "road" });
  ["A1", "A2", "B1"].forEach(l => { const ws = WEEKS.filter(w => w.lvl === l), tot = ws.length * 7; let d = 0; ws.forEach(w => { for (let k = 0; k < 7; k++) if (Y.done[(w.n - 1) * 7 + k]) d++; });
    road.append(el("div", { style: "flex:" + ws.length }, el("b", null, l), el("div", { class: "prog" }, el("div", { style: "width:" + Math.round(d / tot * 100) + "%" })), el("small", null, d + " / " + tot + " days"))); });
  root.append(el("section", { class: "box" }, el("h3", null, "Your road to B1"), road));
  root.append(el("div", { class: "stats" }, [["🟢", greenCount(), "words I know", "words/green"], ["🔴", redKeys().length, "words to learn", "words/red"], ["🦊", trickyIds().length, "tricky ones", "tricky"], ["📅", nDone, nDone === 1 ? "day done" : "days done", "calendar"]]
    .map(([ic, n, t, p]) => el("button", { onclick: () => nav(p) }, el("b", null, ic + " " + n), el("span", null, t)))));
  const ng = nextGroup();
  const acts = el("div", { class: "acts" });
  if (ng) acts.append(linkCard("🧺", "Choose your words", "Next: " + ng.name + " (" + ng.lvl + ")", () => nav("sort/" + ng.id)));
  W.u.forEach(n => { const u = UNITS[n - 1]; acts.append(linkCard(CHAPTERS[u.ch][2], "This week's holiday unit: " + CHAPTERS[u.ch][0], u.sit, () => { location.hash = "#/holiday"; setTimeout(() => go(r => levelScreen(r, u)), 30); })); });
  acts.append(linkCard("🎯", "Guess the word", "A description in Spanish, you write the word", () => nav("words/guess")));
  acts.append(linkCard("📘", "All the grammar, A1 to B1", "Look up any rule", () => nav("book")));
  root.append(acts, el("div", { class: "foot" }, "SKILLS · Spanish for real"));
}
const linkCard = (ic, t, s, fn) => el("button", { class: "act", onclick: fn }, el("div", { class: "ic" }, ic), el("div", null, el("div", { class: "nm" }, t), el("div", { class: "meta" }, s)));

// ---------- calendar ----------
function calendarScreen(root) {
  topbar(root);
  const t = realIndex(), p = el("div", { class: "panel" }, el("h2", null, "📅 Your year"), el("p", { class: "lead" }, "One lesson a day, about 15 minutes. You can jump ahead or catch up on a day you missed."));
  const jump = el("div", { class: "jump" });
  p.append(jump);
  let last = "";
  WEEKS.forEach((W, w) => {
    if (W.lvl !== last) {
      last = W.lvl; const ws = WEEKS.filter(x => x.lvl === last);
      const id = "lvl-" + last; jump.append(el("button", { onclick: () => document.getElementById(id).scrollIntoView({ behavior: "smooth", block: "start" }) }, last));
      p.append(el("div", { class: "lvlhead", id }, el("b", null, last), " " + LEVEL_INFO[last] + " · weeks " + ws[0].n + " to " + ws[ws.length - 1].n));
    }
    const row = el("div", { class: "days" });
    for (let k = 0; k < 7; k++) {
      const i = w * 7 + k, d = dateOf(i), done = Y.done[i], half = !done && (Y.prog[i] || []).length;
      row.append(el("button", { class: "day" + (done ? " done" : "") + (i === t ? " today" : ""), "aria-label": "Day " + (i + 1) + ", " + dateLabel(i) + (done ? ", done" : ""), onclick: () => nav("lesson/" + i) },
        el("small", null, WD[d.getDay()]), el("b", null, String(d.getDate())), el("small", null, MON[d.getMonth()]), done ? el("i", null, "✓") : half ? el("i", { class: "half" }, "½") : null));
    }
    p.append(el("div", { class: "week" }, el("h3", null, "Week " + W.n + " ", el("small", null, W.t)), row));
  });
  if (t >= 0 && t < YEAR_DAYS) jump.prepend(el("button", { class: "now", onclick: () => toToday("smooth") }, "Today"));
  root.append(p);
  const toToday = b => { const x = root.querySelector(".day.today"); if (x) x.scrollIntoView({ block: "center", behavior: b }); };
  if (t > 13) setTimeout(() => toToday("auto"), 0);
}

// ---------- the lesson ----------
function lessonScreen(root, day) {
  curDay = day;
  const W = weekOf(day), steps = stepsFor(day), bar = el("div", { class: "steps" }), hud = el("div", { class: "prog thin" }, el("div")), body = el("div", { class: "body" });
  root.append(el("div", { class: "shell" }, el("div", { class: "shellbar" }, el("button", { class: "iconbtn", "aria-label": "Close", onclick: () => nav("calendar") }, "✕"), bar), hud, body));
  let alive = true; cleanup = () => { alive = false; };
  const base = cleanup;
  const ctx = { day, week: Math.floor(day / 7), W, alive: () => alive, sub: (i, n) => { hud.firstChild.style.width = Math.round(i / Math.max(1, n) * 100) + "%"; } };
  const prog = Y.done[day] ? [] : (Y.prog[day] || []);
  let idx = prog.length ? steps.findIndex(s => !prog.includes(s.id)) : 0; if (idx < 0) idx = steps.length;
  const draw = () => { bar.innerHTML = ""; steps.forEach((s, k) => bar.append(el("span", { class: k < idx ? "done" : k === idx ? "now" : "", title: s.name }, s.icon))); };
  draw();
  const shown = steps.filter(s => !s.when || s.when());
  body.append(el("div", { class: "introcard" }, el("img", { src: "logo.webp", alt: "", class: "hello" }), el("div", { class: "rt" }, "Day " + (day + 1) + " · week " + W.n + " · " + W.lvl), el("h3", null, dateLabel(day)),
    el("p", null, idx > 0 && idx < steps.length ? "Welcome back! You carry on where you stopped." : "Today:"), el("ul", { class: "plan" }, shown.map(s => el("li", { class: prog.includes(s.id) ? "done" : "" }, s.icon + " " + s.name + (s.id === "rule" ? ": " + W.t : "")))),
    nextBtn(idx > 0 ? "Carry on ▶" : "¡Vamos! Start ▶", run),
    idx > 0 ? el("button", { class: "linkbtn", onclick: () => { delete Y.prog[day]; saveY(); route(); } }, "Start this day again") : null));
  async function run() {
    for (; idx < steps.length; idx++) {
      const s = steps[idx]; draw(); ctx.sub(0, 1); cleanup = base; body.innerHTML = ""; window.scrollTo(0, 0);
      if (!s.when || s.when()) { try { await s.run(body, ctx); } catch (e) { console.error(e); } }
      if (!alive) return;
      Speech.stop();
      if (!Y.done[day]) { const p = Y.prog[day] || (Y.prog[day] = []); if (!p.includes(s.id)) p.push(s.id); saveY(); }
    }
    finish();
  }
  function finish() {
    draw(); ctx.sub(1, 1); body.innerHTML = ""; cleanup = base; window.scrollTo(0, 0);
    Y.done[day] = todayStr(); delete Y.prog[day]; saveY(); confetti(); sfx("win");
    const list = (Y.fresh[day] || []).filter(k => WORDS[k]).map(k => ["🌱", wText(WORDS[k]), WORDS[k].en]).concat(logFor(day).map(x => ["🦊", x[0], x[1]]));
    const card = el("div", { class: "introcard" }, el("div", { class: "big" }, "🎉"), el("h3", null, day + 1 === YEAR_DAYS ? "¡Felicitaciones! You finished the year!" : pick(["¡Hecho! Well done!", "¡Muy bien! Another day, another step.", "¡Excelente! Your Spanish is growing."])), el("p", null, "Day " + (day + 1) + " is done. " + Object.keys(Y.done).length + " of " + YEAR_DAYS + " days so far."));
    if (list.length) card.append(el("div", { class: "notebook" }, el("b", null, "📓 Copy these into your notebook"), el("ol", null, list.slice(0, 12).map(x => el("li", null, x[0] + " ", el("b", null, x[1]), x[2] ? " = " + x[2] : "")))));
    if (day % 7 === 6) { const v = VEES[Math.floor(day / 7) % VEES.length]; card.append(el("p", { class: "spnote" }, "🌎 Good to know: “" + v[2] + "” is ", el("b", null, v[0]), " in Venezuela and ", el("b", null, v[1]), " in Spain.")); }
    body.append(card, nextBtn("Home 🏠", () => nav("")));
    if (day + 1 < YEAR_DAYS) body.append(el("button", { class: "linkbtn", onclick: () => nav("lesson/" + (day + 1)) }, "I want more: " + dateLabel(day + 1) + " →"));
  }
}

// ---------- choosing words: green = I know it, red = I want to learn it ----------
function sortBoard(body, g, onDone) {
  if (curDay != null && !Y["sort" + curDay]) { Y["sort" + curDay] = g.id; saveY(); }
  const tally = el("div", { class: "tally" }), list = el("div", { class: "marks" }), done = el("button", { class: "bigbtn red", style: "width:100%;margin:8px 0 0" }, "Done ✓");
  body.append(el("div", { class: "prompt" }, el("div", { class: "em" }, g.icon), el("div", { class: "kind" }, g.lvl), el("div", { class: "q" }, g.name), el("div", { class: "qs" }, "Say each word in Spanish. Do you know it? 🟢 Don't you? 🔴 Then you see the answer, and you can still change your mind.")), list, tally, done);
  const refresh = () => {
    const n = g.keys.filter(isGreen).length, r = g.keys.filter(isRed).length, left = g.keys.length - n - r;
    tally.innerHTML = ""; tally.append("🟢 " + n + "   🔴 " + r, left ? "   ⚪ " + left + " left" : "");
    if (left) tally.append(el("div", { class: "smallbtns" }, el("button", { class: "mini", onclick: () => rest("g") }, "Mark the rest 🟢"), el("button", { class: "mini", onclick: () => rest("r") }, "Mark the rest 🔴")));
    done.disabled = left > 0;
  };
  const rows = {};
  const rest = c => { g.keys.filter(k => !Y.words[k]).forEach(k => { mark(k, c); rows[k](); }); refresh(); };
  g.keys.forEach(k => {
    const w = WORDS[k], es = el("span", { class: "mes" }), row = el("div", { class: "mrow" });
    const G = el("button", { class: "mk g", "aria-label": "I know: " + w.en, onclick: () => set("g") }, "✓"), R = el("button", { class: "mk r", "aria-label": "I want to learn: " + w.en, onclick: () => set("r") }, "✗");
    const paint = rows[k] = () => { row.classList.toggle("green", isGreen(k)); row.classList.toggle("red", isRed(k)); es.textContent = Y.words[k] ? wText(w) : ""; G.setAttribute("aria-pressed", isGreen(k)); R.setAttribute("aria-pressed", isRed(k)); };
    const set = c => { mark(k, c); paint(); refresh(); Speech.play(wSay(w)); };
    row.append(el("button", { class: "men", "aria-label": "Show and hear: " + w.en, onclick: () => { es.textContent = wText(w); Speech.play(wSay(w)); } }, el("b", null, w.en), es), G, R);
    paint(); list.append(row);
  });
  refresh();
  done.onclick = () => { if (!done.disabled) { done.disabled = true; Speech.stop(); onDone(); } };
}
function sortScreen(root, g) {
  topbar(root); curDay = null;
  const p = el("div", { class: "panel" }, el("button", { class: "linkbtn left", onclick: () => nav("words") }, "← All word groups")); root.append(p);
  sortBoard(p, g, () => { const n = nextGroup(); sfx("win"); toast("🧺 " + g.name + " is sorted!", "good", 1800); nav(n ? "sort/" + n.id : "words"); });
}
function wordsScreen(root, tab) {
  topbar(root); curDay = null; tab = tab || "choose";
  const red = redKeys(), p = el("div", { class: "panel" }, el("h2", null, "🧺 My words"));
  p.append(el("div", { class: "seg" }, [["choose", "Choose"], ["red", "🔴 " + red.length], ["green", "🟢 " + greenCount()], ["cards", "🃏 Cards"], ["guess", "🎯 Guess"]].map(([id, t]) => el("button", { class: id === tab ? "on" : "", onclick: () => nav(id === "choose" ? "words" : "words/" + id) }, t))));
  root.append(p);
  if (tab === "choose") {
    p.append(el("p", { class: "lead" }, "Go through a group and mark every word: 🟢 I know it, 🔴 I want to learn it. The red ones come into your daily lessons, " + Y.perDay + " new ones a day."));
    const n = nextGroup(); if (n) p.append(el("button", { class: "bigbtn red", style: "width:100%;margin:0 0 14px", onclick: () => nav("sort/" + n.id) }, "▶ Next: " + n.name));
    ["A1", "A2", "B1"].forEach(l => {
      const gs = WORD_GROUPS.filter(g => g.lvl === l);
      p.append(el("div", { class: "lvlhead" }, el("b", null, l), " " + gs.reduce((s, g) => s + g.keys.length, 0) + " words"));
      gs.forEach(g => { const a = g.keys.filter(isGreen).length, b = g.keys.filter(isRed).length, t = g.keys.length;
        p.append(el("button", { class: "grow", onclick: () => nav("sort/" + g.id) }, el("span", { class: "gi" }, g.icon), el("span", { class: "gn" }, el("b", null, g.name), el("span", { class: "gbar" }, el("i", { class: "g", style: "width:" + a / t * 100 + "%" }), el("i", { class: "r", style: "width:" + b / t * 100 + "%" }))), el("small", null, a + b ? "🟢 " + a + " 🔴 " + b : t + " words"))); });
    });
  } else if (tab === "cards") cardsTab(p, red);
  else if (tab === "guess") guessTab(p);
  else {
    const keys = tab === "red" ? learningKeys().concat(waitingKeys()) : keysOf(isGreen);
    p.append(el("p", { class: "lead" }, tab === "red" ? "Get a word right on three different days and it turns green by itself. You can also move it yourself." : "Words you know. Not sure about one? Make it red and it comes back in your lessons."));
    if (tab === "red" && learningKeys().length) p.append(el("button", { class: "bigbtn red", style: "width:100%;margin:0 0 14px", onclick: () => practiseScreen("🔁 Practise your words", (b, c) => runWords(b, shuffle(learningKeys()).slice(0, 10), c), "words/red") }, "🔁 Practise 10 words now"));
    if (tab === "green" && keys.length) p.append(el("button", { class: "bigbtn green", style: "width:100%;margin:0 0 6px", onclick: () => practiseScreen("🔁 Practise words you know", (b, c) => runWords(b, oldestGreen(10), c), "words/green") }, "🔁 Practise 10 words now"),
      el("p", { class: "spnote", style: "margin:0 0 14px;text-align:center" }, "The words you haven't practised for the longest time come first."));
    if (!keys.length) p.append(el("p", { class: "empty" }, tab === "red" ? "No red words yet. Go to Choose and mark some!" : "No green words yet."));
    let shown = 0; const list = el("div", { class: "marks" }), more = el("button", { class: "bigbtn ghost", style: "width:100%;margin:10px 0" }, "Show more");
    const add = () => { keys.slice(shown, shown + 60).forEach(k => {
      const w = WORDS[k], s = Y.words[k], row = el("div", { class: "mrow " + (s.s === "g" ? "green" : "red") });
      row.append(el("button", { class: "men", "aria-label": "Hear " + w.en, onclick: () => Speech.play(wSay(w)) }, el("b", null, w.en), el("span", { class: "mes" }, wText(w)), s.s === "r" && s.l ? el("span", { class: "boxes", title: "right on " + ((s.b || 1) - 1) + " of 3 days" }, "●".repeat((s.b || 1) - 1) + "○".repeat(4 - (s.b || 1))) : null),
        el("button", { class: "mk " + (s.s === "g" ? "r" : "g"), "aria-label": (s.s === "g" ? "Make red: " : "Make green: ") + w.en, onclick: () => { mark(k, s.s === "g" ? "r" : "g"); row.remove(); toast((s.s === "g" ? "🔴 " : "🟢 ") + w.en, "good", 1000); } }, s.s === "g" ? "✗" : "✓"));
      list.append(row); }); shown += 60; more.style.display = shown < keys.length ? "" : "none"; };
    more.onclick = add; add(); p.append(list, more);
  }
}
function cardsTab(p, keys) {
  if (!keys.length) { p.append(el("p", { class: "empty" }, "The cards use your red words. Mark some words red first!")); return; }
  let deck = shuffle(learningKeys()).concat(shuffle(waitingKeys())).slice(0, 30);
  const area = el("div"); p.append(el("p", { class: "lead" }, "Read the English, say the Spanish, then turn the card over."), area);
  (function show() {
    area.innerHTML = "";
    if (!deck.length) { area.append(el("p", { class: "empty" }, "🎉 All done!"), el("button", { class: "bigbtn red", style: "width:100%;margin:0", onclick: route }, "Again")); return; }
    const k = deck[0], w = WORDS[k], card = el("div", { class: "card", role: "button", tabindex: "0" }, el("div", { class: "face front" }, el("div", { class: "big" }, w.en), el("div", { class: "hint" }, "Tap to turn over · " + deck.length + " left")), el("div", { class: "face back" }, el("div", { class: "big" }, wText(w))));
    const flip = () => { card.classList.toggle("flip"); if (card.classList.contains("flip")) Speech.play(wSay(w)); };
    card.onclick = flip; card.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } };
    area.append(el("div", { class: "flash" }, card), el("div", { class: "row2" }, el("button", { class: "bigbtn ghost", onclick: () => { deck.push(deck.shift()); show(); } }, "🔴 Not yet"), el("button", { class: "bigbtn green", onclick: () => { mark(k, "g"); deck.shift(); sfx("good"); show(); } }, "🟢 I know it")));
  })();
}
// a free round outside the daily lesson
function practiseScreen(title, fn, back) {
  go(root => {
    curDay = null;
    const hud = el("div", { class: "prog" }, el("div")), body = el("div", { class: "body" });
    root.append(el("div", { class: "shell" }, el("div", { class: "shellbar" }, el("button", { class: "iconbtn", "aria-label": "Close", onclick: () => nav(back) }, "✕"), hud), body));
    let alive = true; cleanup = () => { alive = false; };
    fn(body, { alive: () => alive, sub: (i, n) => { hud.firstChild.style.width = i / Math.max(1, n) * 100 + "%"; } }).then(() => {
      if (!alive) return; body.innerHTML = ""; confetti(); sfx("win");
      body.append(el("div", { class: "introcard" }, el("div", { class: "big" }, "🎉"), el("h3", null, pick(GOOD()))), nextBtn("Back", () => nav(back)));
    });
  });
}

// ---------- Guess the word: a description in Spanish, you write the word. No English at all. ----------
const wordKey = s => plain(s.replace(/\//g, "")).replace(/ /g, "-");
const GUESS_BY_KEY = {}; Object.keys(GUESS).forEach(s => { GUESS_BY_KEY[wordKey(s)] = GUESS[s]; });
// practised = it has been in your lessons or in a practice round (red or green)
const practised = k => { const w = Y.words[k]; return !!(w && (w.l || w.o || w.p)); };
const guessKeys = () => keysOf(k => GUESS_BY_KEY[k] && practised(k));
function guessTab(p) {
  const keys = guessKeys();
  p.append(el("p", { class: "lead" }, "You read and hear a description in Spanish, and you write the word. Only words you have already practised. No English."));
  if (keys.length < 4) {
    p.append(el("p", { class: "empty" }, keys.length ? "So far you have practised " + keys.length + " of the words in this game. After a few more lessons you can play!" : "Practise some words in your daily lessons first, then come back and play!"));
    return;
  }
  p.append(el("p", { class: "lead" }, "🎯 " + keys.length + " of your words are ready."),
    el("button", { class: "bigbtn red", style: "width:100%;margin:0", onclick: () => practiseScreen("🎯 Guess the word", (b, c) => runGuess(b, shuffle(keys).slice(0, 10), c), "words/guess") }, "▶ Play 10 words"));
}
function askGuess(body, k) {
  return new Promise(res => {
    const w = WORDS[k], text = GUESS_BY_KEY[k], inp = textInput("Escribe la palabra"), hint = el("div", { class: "explain", style: "display:none" }), ex = el("div");
    const check = el("button", { class: "bigbtn green", style: "width:100%;margin:12px 0 0" }, "Check ✓");
    const help = el("button", { class: "linkbtn" }, "💡 Pista");
    body.append(el("div", { class: "prompt" }, el("div", { class: "kind" }, "¿Qué palabra es?"), el("div", { class: "q" }, text), sayBtns(text)), hint, inp, accentRow(inp), check, help, ex);
    Speech.say(text);
    // the hint, in Spanish only: the first letter and how many letters (the article stays: la c _ _ _)
    const answer = noNote(wText(w)).replace(/([\p{L}]+)\/a(?![\p{L}])/gu, "$1").split(",")[0].trim();
    let tries = 0, hinted = false, over = false;
    const showHint = () => {
      if (hinted) return; hinted = true; help.remove(); hint.style.display = "";
      hint.append(el("b", null, "Pista: "), answer.split(" ").map(x => /^(el|la|los|las|un|una)$/i.test(x) ? x : x[0] + " _".repeat(x.length - 1)).join("    "));
    };
    const end = ok => {
      if (over) return; over = true; check.remove(); help.remove(); inp.disabled = true;
      ex.append(el("div", { class: "explain" }, el("b", null, (ok ? "✅ " : "➡️ ") + wText(w))), nextBtn(null, () => res(ok && !hinted ? "ok" : ok ? "hint" : "miss")));
      sfx(ok ? "good" : "bad"); if (ok) toast(pick(GOOD()), "good", 900);
      Speech.say(wSay(w)); scrollEnd();
    };
    const tryIt = () => {
      if (over) return; if (!inp.value.trim()) { inp.focus(); return; }
      if (checkWord(inp.value, w)[0]) return end(true);
      tries++; sfx("bad"); inp.classList.add("bad"); setTimeout(() => inp.classList.remove("bad"), 600);
      if (tries === 1) { showHint(); toast("¡Casi! Mira la pista.", "bad", 1800); inp.select(); } else end(false);
    };
    check.onclick = tryIt; inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); tryIt(); } };
    help.onclick = showHint;
    setTimeout(() => inp.focus({ preventScroll: true }), 80);
  });
}
async function runGuess(body, keys, ctx) {
  for (let i = 0; i < keys.length; i++) {
    if (!ctx.alive()) return; ctx.sub(i, keys.length); body.innerHTML = "";
    const k = keys[i], r = await askGuess(body, k);
    if (!ctx.alive()) return;
    if (r === "ok") wordRight(k); else { const w = Y.words[k]; if (w) { w.p = todayAbs(); saveY(); } if (r === "miss") addTricky("w:" + k); }
  }
}

// ---------- tricky ones ----------
function trickyScreen(root) {
  topbar(root); curDay = null;
  const ids = trickyIds().sort((a, b) => Y.tricky[b].n - Y.tricky[a].n), p = el("div", { class: "panel" }, el("h2", null, "🦊 Tricky ones"), el("p", { class: "lead" }, "Everything that fooled you once. A few come back in every lesson. Get one right twice and it's gone!"));
  root.append(p);
  if (!ids.length) { p.append(el("p", { class: "empty" }, "None at the moment! 🎉 When you make a mistake in a lesson, it lands here.")); return; }
  p.append(el("button", { class: "bigbtn red", style: "width:100%;margin:0 0 14px", onclick: () => practiseScreen("Tricky", (b, c) => practiseTricky(b, c, 10), "tricky") }, "🦊 Practise " + Math.min(10, ids.length) + " now"));
  const section = (t, list, rowOf) => { if (list.length) p.append(el("div", { class: "ttl" }, t + " (" + list.length + ")"), el("div", { class: "marks" }, list.slice(0, 80).map(rowOf))); };
  const dots = id => el("span", { class: "boxes", title: "right " + (Y.tricky[id].ok || 0) + " of 2 times" }, (Y.tricky[id].ok ? "●○" : "○○"));
  section("Words", ids.filter(x => x[0] === "w"), id => { const w = WORDS[id.slice(2)]; return el("div", { class: "mrow" }, el("button", { class: "men", onclick: () => Speech.play(wSay(w)) }, el("b", null, w.en), el("span", { class: "mes" }, wText(w))), dots(id)); });
  section("Grammar", ids.filter(x => x[0] !== "w"), id => { const it = trickyItem(id), full = it.full || it.after; return el("div", { class: "mrow" }, el("button", { class: "men", onclick: () => Speech.play(it.after) }, el("b", null, full), el("span", { class: "mes" }, it.qs)), dots(id)); });
}

// ---------- grammar reference and settings ----------
function grammarList(panel) {
  panel.append(el("div", { class: "tip" }, "All 52 grammar topics in the order of the year. The levels follow the official Spanish curriculum (Instituto Cervantes), the one behind the DELE exams."));
  let last = "";
  WEEKS.forEach(W => {
    if (W.lvl !== last) { last = W.lvl; panel.append(el("div", { class: "lvlhead" }, el("b", null, last), " " + LEVEL_INFO[last])); }
    const d = el("details", { class: "gitem" }, el("summary", null, el("b", null, W.n + ". " + W.t), el("small", null, W.es)));
    d.addEventListener("toggle", () => { if (d.open && d.children.length === 1) d.append(ruleCard(W), el("button", { class: "bigbtn red", style: "width:100%;margin:10px 0", onclick: () => practiseScreen(W.t, (b, c) => runItems(b, shuffle(allCh(W).concat(allGp(W))).slice(0, 10), c), "book") }, "✏️ Practise this")); });
    panel.append(d);
  });
}
function yearSettings(panel) {
  const inp = el("input", { type: "date", value: Y.start, "aria-label": "First day of your year" });
  inp.onchange = () => { if (/^\d{4}-\d\d-\d\d$/.test(inp.value)) { Y.start = inp.value; saveY(); toast("📅 Day 1 is now " + dateLabel(0), "good", 2200); } };
  panel.append(el("div", { class: "setrow" }, el("div", { class: "lab" }, "Day 1 of my year"), inp, el("div", { class: "hint" }, "The calendar moves with it. The days you have done stay done.")));
  const row = el("div", { class: "choice" }); [3, 5, 8].forEach(n => row.append(el("button", { class: Y.perDay === n ? "on" : "", onclick: () => { Y.perDay = n; saveY(); go(settingsScreen); } }, String(n))));
  panel.append(el("div", { class: "setrow" }, el("div", { class: "lab" }, "New words a day"), row, el("div", { class: "hint" }, "With 5 a day you get through all " + WORD_ORDER.length + " words within the year.")));
  const file = el("input", { type: "file", accept: ".json,application/json", style: "display:none" });
  file.onchange = () => { const f = file.files[0]; if (!f) return; f.text().then(t => { const d = JSON.parse(t); if (!d.year || !d.year.words || !d.year.done) throw 0; if (!confirm("Replace the progress on this device with the backup?")) return;
    Y = Object.assign(blankYear(), d.year); saveY(); progress = d.progress || {}; saveProgress(); settings = Object.assign(settings, d.settings || {}); saveSettings(); applyTheme(); nav(""); }).catch(() => toast("That isn't a backup of this app.", "bad", 2500)); };
  panel.append(el("div", { class: "setrow" }, el("div", { class: "lab" }, "Move to another phone or computer"), el("div", { class: "choice" },
    el("button", { onclick: () => { const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify({ year: Y, progress, settings })], { type: "application/json" })), download: "spanish-for-real-" + todayStr() + ".json" }); document.body.append(a); a.click(); a.remove(); } }, "💾 Save a backup"),
    el("button", { onclick: () => file.click() }, "📂 Open a backup")), file, el("div", { class: "hint" }, "Your progress is kept on this device only. Save a backup now and then.")));
}

// ---------- go! ----------
window.addEventListener("hashchange", route);
route();
