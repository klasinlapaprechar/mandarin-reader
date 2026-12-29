// Mandarin reader: 48 lessons, 7 days each. Days 1-3 reading, 4-5 flashcards, 6-7 new context.
// PACK holds lessons/*.txt, packed by build.py (bzip2, then 13 bits in 2 characters).
const PACK = "@@PACK@@";
const ABC = "@@ABC@@";
const unpack = text => {   // a small bzip2 reader for one block
  const at = {}, src = []; for (let i = 0; i < ABC.length; i++) at[ABC[i]] = i;
  let acc = 0, have = 0; for (let i = 0; i < text.length; i += 2) { acc = (acc << 13) | (at[text[i]] * 91 + at[text[i + 1]]); have += 13; while (have >= 8) { have -= 8; src.push((acc >> have) & 255); } acc &= (1 << have) - 1; }
  let pos = 0, buf = 0, n = 0;
  const bits = k => { while (n < k) { buf = ((buf & 0xffff) << 8) | src[pos++]; n += 8; } n -= k; const v = (buf >> n) & ((1 << k) - 1); buf &= (1 << n) - 1; return v; };
  for (let i = 0; i < 14; i++) bits(8);   // file head, block magic and checksum
  bits(1); const origin = bits(12) * 4096 + bits(12), used = [], map = bits(16);
  for (let i = 0; i < 16; i++) if (map & (32768 >> i)) { const row = bits(16); for (let j = 0; j < 16; j++) if (row & (32768 >> j)) used.push(i * 16 + j); }
  const groups = bits(3), picks = bits(15), order = [...Array(groups).keys()], choose = [], tables = [], size = used.length + 2;
  for (let i = 0; i < picks; i++) { let j = 0; while (bits(1)) j++; const v = order.splice(j, 1)[0]; order.unshift(v); choose.push(v); }
  for (let g = 0; g < groups; g++) {
    const lens = []; let len = bits(5);
    for (let i = 0; i < size; i++) { while (bits(1)) len += bits(1) ? -1 : 1; lens.push(len); }
    const count = Array(22).fill(0), syms = []; for (const l of lens) count[l]++;
    for (let l = 1; l < 21; l++) lens.forEach((x, s) => { if (x === l) syms.push(s); });
    tables.push({ count, syms });
  }
  const tt = []; let table, left = 0, pick = 0, run = 0, step = 1;
  const read = () => { if (!left) { left = 50; table = tables[choose[pick++]]; } left--; let code = 0, first = 0, index = 0; for (let l = 1; ; l++) { code |= bits(1); const c = table.count[l]; if (code - first < c) return table.syms[index + code - first]; index += c; first = (first + c) << 1; code <<= 1; } };
  for (;;) {
    const s = read(); if (s < 2) { run += step << s; step <<= 1; continue; }
    if (run) { for (; run; run--) tt.push(used[0]); } step = 1;
    if (s === size - 1) break;
    const v = used.splice(s - 1, 1)[0]; used.unshift(v); tt.push(v);
  }
  const start = Array(256).fill(0), next = new Int32Array(tt.length); for (const b of tt) start[b]++;
  let sum = 0; for (let i = 0; i < 256; i++) { const c = start[i]; start[i] = sum; sum += c; }
  tt.forEach((b, i) => { next[start[b]++] = i; });
  let p = next[origin], out = "", same = 0, last = -1, code = 0, more = 0;
  const byte = b => { if (b < 128) out += String.fromCharCode(b); else if (b < 192) { code = (code << 6) | (b & 63); if (!--more) out += String.fromCharCode(code); } else { more = b < 224 ? 1 : 2; code = b & (b < 224 ? 31 : 15); } };
  for (let i = 0; i < tt.length; i++) { const b = tt[p]; p = next[p]; if (same === 4) { for (let j = 0; j < b; j++) byte(last); same = 0; last = -1; continue; } same = b === last ? same + 1 : 1; last = b; byte(b); }
  return out;
};
// A lesson: { zh, en, pages, reads: [{ zh, en, words: [index] }], uses: [{ zh, en, word }], words: [{ zh, py, en, read }] }
const LESSONS = unpack(PACK).split("\n#").map(block => {
  const [head, ...rows] = block.replace("#", "").split("\n"), [zh, en, pages] = head.split("|"), L = { zh, en, pages, reads: [], uses: [], words: [] };
  const marked = s => [...s.matchAll(/\[(.+?)\]/g)].map(m => m[1]);
  for (const row of rows) {
    const [s, e, py, gloss] = row.split("|");
    if (!py) { L.uses.push({ zh: s, en: e, word: L.words.findIndex(w => w.zh === marked(s)[0]) }); continue; }
    const p = py.split(";"), g = gloss.split(/;(?! )/), first = L.words.length;
    marked(s).forEach((w, i) => L.words.push({ zh: w, py: p[i], en: g[i], read: L.reads.length }));
    L.reads.push({ zh: s, en: e, words: p.map((_, i) => first + i) });
  }
  return L;
});

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity" };
const GROUND = P("#8F1520", "#4E0B12"), INK = P("#FFFFFF", "#FFFFFF"), GOLD = P("#FFDC93", "#FFDC93");
const WELL = P("#741019", "#6A1720"), GRAY = P("#FFFFFFD1", "#FFFFFFC7");
const t = (words, font, weight = "regular", props) => Text(String(words), { font, weight, color: INK, lineLimit: 1, ...props });
const second = (words, font, props) => t(words, font, "regular", { color: GRAY, ...props });
const key = (words, action, look, ink) => Button({ action }, HStack({ clip: "capsule", padding: { horizontal: 8 }, ...WIDE, ...look }, t(words, 15, "semibold", { color: ink })));
const main = (words, action, look) => key(words, action, { background: INK, ...look }, GROUND);
const quiet = (words, action, look) => key(words, action, { border: { color: { color: INK, opacity: 0.25 }, width: 1 }, ...look }, INK);
const round = (icon, label, action, args, { hidden, ...look } = {}) => Button({ action, args, hidden }, Icon(icon, { label, font: 17, color: GRAY, width: 32, height: 32, ...look }));
const root = { containerBackground: { linear: [GROUND, GROUND] }, color: INK, tint: GOLD, lineGap: 3, padding: 4, ...FULL };
const KIND = ["Reading", "Reading", "Reading", "Flashcards", "Flashcards", "New context", "New context"];
const TASK = ["", "", "", "Chinese to English", "English to Chinese", "Fill the gap", "Say it in Chinese"];

// A day is a queue of cards, each "type:lesson:index". R a sentence to read, W word to meaning, E meaning to word, C a gap, S a sentence to say.
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const queueOf = (l, d, weak) => {
  const L = LESSONS[l - 1], all = L.words.map((_, k) => k), low = k => (weak.includes(l + ":" + k) ? 0 : 1);
  if (d <= 3) { const reads = [0, 1, 2].map(i => (d - 1) * 3 + i); return [...reads.map(r => "R:" + l + ":" + r), ...all.filter(k => reads.includes(L.words[k].read)).map(k => "W:" + l + ":" + k)]; }
  if (d === 4) return [...all.map(k => "W:" + l + ":" + k), ...weak.filter(w => +w.split(":")[0] !== l).slice(0, 4).map(w => "W:" + w)];   // 4 weak words of earlier lessons come back
  if (d === 5) return all.sort((a, b) => low(a) - low(b) || a - b).map(k => "E:" + l + ":" + k);
  return range(L.uses.length, i => (d === 6 ? "C:" : "S:") + l + ":" + i);
};
const queue = s => s.q ?? queueOf(s.l, s.d, s.weak);
const cardOf = ref => { const [type, l, i] = ref.split(":"), L = LESSONS[l - 1], use = type === "C" || type === "S" ? L.uses[i] : null, k = use ? use.word : +i, word = type === "R" ? null : L.words[k]; return { type, L, use, word, key: l + ":" + k, read: L.reads[type === "R" ? i : word.read] }; };
const open = (s, l, d) => { Object.assign(s, { l, d, i: 0, open: false, q: null, prev: null }); };
const maskOf = (s, l) => s.done[l] ?? 0;
const daysDone = (s, l) => range(7, d => (maskOf(s, l) >> d) & 1).reduce((a, b) => a + b, 0);
const nextDay = s => (s.d < 7 ? [s.l, s.d + 1] : [s.l < LESSONS.length ? s.l + 1 : 1, 1]);
const step = (s, again) => {
  const q = [...queue(s)], c = cardOf(q[s.i]); s.prev = { i: s.i, weak: [...s.weak], mask: maskOf(s, s.l), n: q.length };
  if (c.type !== "R") {
    if (again) { if (q.length < 60) q.push(q[s.i]); s.weak = [...s.weak.filter(w => w !== c.key), c.key].slice(-80); }
    else if (s.d > 4 || c.key.split(":")[0] !== String(s.l)) s.weak = s.weak.filter(w => w !== c.key);
  }
  s.q = q; s.i++; s.open = false;
  if (s.i >= q.length) s.done = { ...s.done, [s.l]: maskOf(s, s.l) | (1 << (s.d - 1)) };
};

// Chinese is broken by hand, so that a new word stays whole and can have its own weight and color.
const linesOf = (s, font, width, gap) => {
  const per = Math.floor((width > 200 ? width - 8 : width) / font), units = [], lines = [[]]; let used = 0, head = "";
  for (const m of s.matchAll(/\[(.+?)\]|([“《（]?[^\[\]“《（]?[，。！？、：；”》）]*)/gu)) {
    if (!m[0]) continue;
    if (/^[“《（]$/.test(m[0])) { head = m[0]; continue; }
    if (m[1]) units.push([m[1], true, "", head]);
    else if (/^[，。！？、：；”》）]+$/.test(m[2]) && units.length) units[units.length - 1][2] += m[2];
    else units.push([head + m[2], false, "", ""]);
    head = "";
  }
  for (const [text, fresh, tail, open] of units) {
    const n = [...(open + text + tail)].length; if (used + n > per && used) { lines.push([]); used = 0; }
    const line = lines[lines.length - 1], end = line[line.length - 1]; used += n;
    if (open) line.push([open, false]);
    if (!fresh && end && !end[1]) end[0] += text; else line.push([fresh && gap ? "＿".repeat([...text].length) : text, fresh]);
    if (tail) line.push([tail, false]);
  }
  return lines;
};
const chinese = (s, font, width, { gap } = {}) => VStack({ align: "leading", spacing: 3, label: gap ? s.replace(/\[.+?\]/g, " … ") : plain(s), ...LEFT }, linesOf(s, font, width, gap).map(line => HStack({ spacing: 0 }, line.map(([text, fresh]) => Text(text, { font, weight: fresh ? "bold" : "regular", color: fresh ? GOLD : INK, lineLimit: 1, fixedSize: true })))));
const big = (s, width) => (linesOf(s, 28, width).length < 3 ? 28 : 20);
const brief = en => en.split(/[;,(]/)[0].trim() || en;
const plain = s => s.replace(/[\[\]]/g, "");

const buttons = (ctx, small) => {
  const s = ctx.state, q = queue(s), tall = { height: small ? 36 : 40 };
  if (s.i >= q.length) { const [l, d] = nextDay(s); return [main(d > 1 ? "Start day " + d : l > 1 ? "Start lesson " + l : "Start again", "startNext", tall)]; }
  const { type } = cardOf(q[s.i]);
  if (!s.open) return [main(type === "R" || type === "W" ? "Show meaning" : type === "C" ? "Show word" : "Show Chinese", "show", tall)];
  if (type === "R") return [main("Next", "good", tall)];
  return [quiet("Again", "again", { ...tall, padding: { horizontal: 4 } }), main("Got it", "good", { ...tall, padding: { horizontal: 4 } })];
};
const undo = (s, o) => round("arrow-bend-up-left", "Back one card", "back", undefined, { hidden: !s.prev && !s.open, ...o });

// The card itself, in 3 sizes: s 122 wide, m and l 302 or more
const wordRows = (ws, shown, font = 15) => {
  const zh = Math.max(...ws.map(w => [...w.zh].length)) * font + 4, py = Math.ceil(Math.max(...ws.map(w => w.py.length)) * font * 0.6) + 10;
  if (font > 13 && ws.some(w => zh + py + 16 + brief(w.en).length * 6.6 > 290)) return wordRows(ws, shown, 13);
  return ws.map(w => HStack({ spacing: 8, align: "baseline", ...LEFT }, t(w.zh, font, "bold", { color: GOLD, width: zh, frameAlign: "leading" }), t(w.py, font, "regular", { width: py, frameAlign: "leading" }), second(zh + py + w.en.length * 6.6 > 276 ? brief(w.en) : w.en, 13, { hidden: !shown, ...LEFT })));
};
const small = (c, shown, width) => {
  const col = { align: "leading", spacing: 4, ...FULL, frameAlign: "topLeading" };
  if (c.type === "R" && !shown) return VStack(col, chinese(c.read.zh, 17, width));
  if (c.type === "R") { const ws = c.read.words.map(k => c.L.words[k]); return VStack({ ...col, spacing: ws.length > 2 ? 6 : 8 }, ws.map(w => ws.length > 2 ? HStack({ spacing: 6 }, t(w.zh, 13, "bold", { color: GOLD, fixedSize: true }), second(brief(w.en), 13, { lineLimit: 2, lineGap: 0 })) : VStack({ align: "leading", spacing: 2 }, HStack({ spacing: 6 }, t(w.zh, [...w.zh].length * 15 + w.py.length * 6.6 > 104 ? 13 : 15, "bold", { color: GOLD, fixedSize: true }), [...w.zh].length * 13 + w.py.length * 7.8 > 112 ? null : t(w.py, 13)), second(brief(w.en), 13)))); }
  if (c.type === "C" && !shown) return VStack(col, chinese(c.use.zh, 17, width, { gap: true }));
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, c.use.en.length > 40 ? 13 : 15, "semibold", { lineLimit: 5, lineGap: 0 }));
  if (c.use) return VStack(col, chinese(c.use.zh, 17, width));
  if (c.type === "E" && !shown) return VStack(col, second("In Chinese?", 15), t(brief(c.word.en), 15, "bold", { lineLimit: 2 }));
  const n = [...c.word.zh].length, long = brief(c.word.en).length > 16;
  return VStack({ ...col, spacing: 2 }, t(c.word.zh, long ? 20 : n > 3 ? 28 : 34, "bold", { color: GOLD, accentable: true }), t(c.word.py, 13, "regular", { hidden: !shown, minScale: 0.8 }), second(brief(c.word.en), 13, { hidden: !shown, lineLimit: long ? 2 : 1 }));
};
const medium = (c, shown, width) => {
  const col = { align: "leading", spacing: 6, ...FULL, frameAlign: "topLeading" };
  if (c.type === "R") { const three = c.read.words.length > 2; return VStack({ ...col, spacing: three ? 4 : 8 }, chinese(c.read.zh, plain(c.read.zh).length > 17 ? 15 : 17, width), VStack({ align: "leading", spacing: three ? 0 : 6, ...LEFT }, wordRows(c.read.words.map(k => c.L.words[k]), shown, three ? 13 : 15))); }
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, 17, "semibold", { lineLimit: 3, ...LEFT }));
  if (c.use) return VStack(col, chinese(c.use.zh, plain(c.use.zh).length > 17 ? 15 : 17, width, { gap: !shown }), shown ? wordRows([c.word], true) : second(c.use.en, 13, { lineLimit: 2, ...LEFT }));
  if (c.type === "E" && !shown) return VStack(col, t(c.word.en, c.word.en.length > 24 ? 17 : 20, "bold", { lineLimit: 2, ...LEFT }), chinese(c.read.zh, 15, width, { gap: true }));
  return VStack(col, HStack({ spacing: 12 }, t(c.word.zh, 34, "bold", { color: GOLD, accentable: true, fixedSize: true }), VStack({ align: "leading", spacing: 2, hidden: !shown, ...LEFT }, t(c.word.py, 15, "semibold"), second([...c.word.zh].length * 34 + c.word.en.length * 6.6 > 280 ? brief(c.word.en) : c.word.en, 13))), chinese(c.read.zh, 15, width));
};
const large = (c, shown, width) => {
  const col = { align: "leading", spacing: 8, ...FULL, frameAlign: "topLeading" };
  if (c.type === "R") return VStack(col, chinese(c.read.zh, c.read.words.length > 2 ? 20 : big(c.read.zh, width), width), VStack({ align: "leading", spacing: 4, ...LEFT }, wordRows(c.read.words.map(k => c.L.words[k]), shown)), second(c.read.en, 13, { lineLimit: 2, lineGap: 0, hidden: !shown, ...LEFT }));
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, 20, "bold", { lineLimit: 3, ...LEFT }), second("Use " + brief(c.word.en) + " in it", 15));
  if (c.use) return VStack(col, chinese(c.use.zh, big(c.use.zh, width), width, { gap: !shown }), second(c.use.en, 15, { lineLimit: 2, ...LEFT }), VStack({ hidden: !shown, ...LEFT }, wordRows([c.word], true)));
  if (c.type === "E" && !shown) return VStack({ ...col, spacing: 14 }, VStack({ align: "leading", spacing: 4 }, second("In Chinese?", 15), t(c.word.en, 28, "bold", { lineLimit: 2, ...LEFT })), chinese(c.read.zh, 17, width, { gap: true }));
  return VStack({ ...col, spacing: 14 }, t(c.word.zh, 48, "bold", { color: GOLD, accentable: true }), chinese(c.read.zh, 17, width), VStack({ align: "leading", spacing: 4, hidden: !shown, ...LEFT }, t(c.word.py, 17, "semibold"), second(c.word.en, 15)));
};
const finished = (ctx, size) => {
  const s = ctx.state, [l, d] = nextDay(s), end = s.d === 7, weak = s.weak.length;
  return VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "topLeading" }, HStack({ spacing: 8 }, t(end ? "Lesson " + s.l + " done" : "Day " + s.d + " done", size, "bold", { accentable: true, minScale: 0.8 })),
    second(end && l === 1 ? "All 48 are done" : "Next: " + KIND[d - 1].toLowerCase(), 15, { lineLimit: 2 }), size > 17 && weak ? second(weak + (weak === 1 ? " word" : " words") + " to review", 15) : null,
    size > 30 ? VStack({ align: "leading", spacing: 4, padding: { top: 8 }, ...LEFT }, weak ? wordRows(s.weak.slice(-2).map(w => cardOf("W:" + w).word), true) : t(l + " · " + LESSONS[l - 1].zh, 17, "semibold", { minScale: 0.8 })) : null);
};
const body = (ctx, width, draw, size) => { const s = ctx.state, q = queue(s); return s.i >= q.length ? finished(ctx, size) : draw(cardOf(q[s.i]), s.open, width); };
const place = s => { const n = queue(s).length; return Math.min(s.i + 1, n) + " of " + n; };

const strip = (s, width) => {   // 7 day keys in 3 groups: read, cards, use
  const w = Math.floor((width - 48) / 7), tile = d => {
    const done = (maskOf(s, s.l) >> (d - 1)) & 1, now = s.d === d;
    return Button({ action: "openDay", args: { d }, label: "Day " + d + ", " + KIND[d - 1] + (done ? ", done" : "") + (now ? ", open now" : "") },
      ZStack({ width: w, height: 40, background: now ? INK : done ? GOLD : WELL, cornerRadius: 10 }, done ? Icon("check", { font: 17, weight: "bold", color: GROUND }) : t(d, 15, now ? "bold" : "regular", { color: now ? GROUND : INK })));
  };
  return HStack({ spacing: 12 }, [[1, 2, 3], [4, 5], [6, 7]].map(g => HStack({ spacing: 6 }, g.map(tile))));
};
const week = s => HStack({ spacing: 12, height: 6, label: daysDone(s, s.l) + " of 7 days done" }, [[1, 2, 3], [4, 5], [6, 7]].map(g => HStack({ spacing: 6 }, g.map(d => Capsule({ height: 6, maxWidth: "infinity", fill: (maskOf(s, s.l) >> (d - 1)) & 1 ? GOLD : { color: INK, opacity: s.d === d ? 0.7 : 0.2 } })))));
const top = s => { const L = LESSONS[s.l - 1]; return HStack({ spacing: 0, height: 32 }, VStack({ align: "leading", spacing: 1, ...LEFT }, t(s.l + " · " + L.zh, 17, "semibold", { minScale: 0.7 })), round("caret-left", "Lesson before", "moveLesson", { by: -1 }, { hidden: s.l === 1 }), HStack({ width: 8 }), round("caret-right", "Next lesson", "moveLesson", { by: 1 }, { hidden: s.l === LESSONS.length })); };
const dayLine = s => HStack({ spacing: 8 }, second(KIND[s.d - 1] + " " + place(s), 13, LEFT), second(s.d < 4 ? "Book p. " + LESSONS[s.l - 1].pages.replace("-", "–") : TASK[s.d - 1], 13, { fixedSize: true }));
const course = (s, width) => {   // all 48 lessons at a glance
  const full = LESSONS.filter((_, i) => daysDone(s, i + 1) === 7).length;
  return VStack({ align: "leading", spacing: 8, ...LEFT }, HStack(t("Lessons", 15, "semibold", LEFT), second(full + " of " + LESSONS.length + " done", 13, { fixedSize: true })),
    Dots({ data: LESSONS.map((_, i) => daysDone(s, i + 1) / 7), columns: 12, gap: 0.3, shape: "rounded", color: GOLD, today: s.l - 1, width, height: Math.floor(width / 12 * 4), label: full + " of 48 lessons done, now lesson " + s.l }),
    second("Now: " + LESSONS[s.l - 1].en, 13, { minScale: 0.8, ...LEFT }));
};
const bar = ctx => HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, undo(ctx.state, { height: 40, width: 40 }), buttons(ctx));

widget = {
  layout: 2,
  initialState: { l: 1, d: 1, i: 0, open: false, q: null, weak: [], done: {}, prev: null },
  leftOut: { small: ["back", "openDay", "moveLesson"], medium: ["openDay", "moveLesson"] },
  actions: {
    show(ctx) { ctx.state.open = true; },
    good(ctx) { if (ctx.state.i < queue(ctx.state).length) step(ctx.state, false); },
    again(ctx) { if (ctx.state.i < queue(ctx.state).length) step(ctx.state, true); },
    back(ctx) { const s = ctx.state; if (s.open) { s.open = false; return; } if (!s.prev) return; Object.assign(s, { i: s.prev.i, weak: s.prev.weak, q: queue(s).slice(0, s.prev.n), done: { ...s.done, [s.l]: s.prev.mask }, prev: null }); },
    startNext(ctx) { open(ctx.state, ...nextDay(ctx.state)); },
    openDay(ctx, { d }) { open(ctx.state, ctx.state.l, d); },
    moveLesson(ctx, { by }) { const s = ctx.state, l = Math.min(Math.max(s.l + by, 1), LESSONS.length); open(s, l, range(7, i => i + 1).find(d => !((maskOf(s, l) >> (d - 1)) & 1)) ?? 1); },
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, col = { ...root, align: "leading", spacing: 0 };
    const wide = f === "extraWide", room = ctx.width - 40;
    if (f === "small") return VStack(col, body(ctx, room, small, 17), HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, buttons(ctx, true)));
    if (f === "medium") return VStack(col, HStack({ spacing: 8, height: 32 }, ZStack({ width: 32, height: 32, background: INK, cornerRadius: 10 }, t(s.d, 15, "bold", { color: GROUND, label: "Day " + s.d })), VStack({ align: "leading", spacing: 2, ...LEFT }, t("Lesson " + s.l, 13, "semibold"), second((s.d < 4 ? "Read " : s.d < 6 ? "Cards " : "Use ") + place(s).replace(" of ", "/"), 13)), undo(s), HStack({ spacing: 8, width: 132, margin: { trailing: -4 } }, buttons(ctx, true))), HStack({ height: 7 }), body(ctx, room, medium, 20), HStack({ height: 4 }), week(s));
    if (wide) { const w = Math.floor((room - 32) / 2); return HStack({ ...root, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 12, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, top(s), strip(s, w), Spacer({ minLength: 0 }), course(s, w)), VStack({ align: "leading", spacing: 12, width: w, maxHeight: "infinity" }, HStack({ height: 32 }, dayLine(s)), body(ctx, w, large, 34), bar(ctx))); }
    return VStack(col, top(s), HStack({ height: 6 }), strip(s, room), HStack({ height: 8 }), dayLine(s), HStack({ height: 8 }), body(ctx, room, large, 34), HStack({ height: 8 }), bar(ctx), f === "extraLarge" ? VStack({ padding: { top: 20 } }, course(s, room)) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: daysDone(ctx.state, ctx.state.l), min: 0, max: 7, valueLabel: daysDone(ctx.state, ctx.state.l) + "/7", label: "Days", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" }, Text("Lesson " + ctx.state.l + " · Day " + ctx.state.d, { font: 15, weight: "semibold", lineLimit: 1 }), Text(KIND[ctx.state.d - 1] + " " + place(ctx.state), { font: 15, lineLimit: 1, minScale: 0.8 }), Progress({ value: Math.min(ctx.state.i, queue(ctx.state).length), total: queue(ctx.state).length })),
    inline: ctx => Text("Chinese L" + ctx.state.l + " day " + ctx.state.d + ": " + place(ctx.state).replace(" of ", "/")),
  },
};
