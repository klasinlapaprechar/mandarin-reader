// Mandarin reader: 48 lessons. The calendar picks the lesson and the work of the day: reading, then flashcards, then new context.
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
const root = { containerBackground: { linear: [GROUND, GROUND] }, color: INK, tint: GOLD, lineGap: 3, padding: 4, ...FULL };
// The person's settings, in Edit Widget
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([name, s]) => [name, s.default]));
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const dayNumber = ms => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000; };
const sayDate = (ctx, day, year) => new Intl.DateTimeFormat(ctx.locale, { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(day * 86400000));
// A lesson has 7 steps: 3 of reading (R), words to meaning (W), meaning to words (E), a gap to fill (C), a sentence to say (S).
// SPLIT[n] says how many steps each of n days takes.
const STEPS = "RRRWECS", SPLIT = [, [7], [3, 4], [3, 2, 2], [2, 1, 2, 2], [1, 1, 1, 2, 2], [1, 1, 1, 1, 1, 2], [1, 1, 1, 1, 1, 1, 1]];
const KIND = { R: "Reading", W: "Flashcards", E: "Flashcards", C: "New context", S: "New context" };
const ITEM = { R: "line", W: "card", E: "card", C: "line", S: "line" };

// What the calendar says for today, and which card of it is open
const view = ctx => {
  const s = ctx.state, set = settingsOf(ctx), from = parseInt(set.option) || 1, n = Math.min(Math.max(Math.round(set.number) || 7, 1), 7), now = dayNumber(ctx.now);
  const date = set.date ? new Date(set.date + "T00:00") : null, start = date && !isNaN(date) ? dayNumber(+date) : s.first?.day ?? now;
  const past = Math.min(Math.max(now - start, 0), (LESSONS.length + 1 - from) * n - 1), l = from + Math.floor(past / n), day = past % n;
  const before = SPLIT[n].slice(0, day).reduce((a, b) => a + b, 0), types = [...new Set(STEPS.slice(before, before + SPLIT[n][day]))], L = LESSONS[l - 1];
  const cards = types.flatMap(type => range(type === "R" ? L.reads.length : type === "C" || type === "S" ? L.uses.length : L.words.length, i => type + ":" + l + ":" + i));
  const key = l + "/" + day + "/" + n, mine = s.pos?.key === key ? s.pos : { i: before < 3 ? before * 3 : 0, open: false };   // reading opens at the lines of the day
  const i = Math.min(mine.i, cards.length - 1);
  return { l, L, key, cards, i, open: mine.open, card: cardOf(cards[i]), wait: start > now ? start : 0, next: l < LESSONS.length ? start + (l - from + 1) * n : 0 };
};
const go = (ctx, i, open = false) => { const v = view(ctx), n = v.cards.length; ctx.state.pos = { key: v.key, i: (i(v) + n) % n, open }; };
const place = v => { const type = v.card.type, same = v.cards.filter(c => c[0] === type); return same.indexOf(v.cards[v.i]) + 1 + " of " + same.length; };
const cardOf = ref => { const [type, l, i] = ref.split(":"), L = LESSONS[l - 1], use = type === "C" || type === "S" ? L.uses[i] : null, k = use ? use.word : +i, word = type === "R" ? null : L.words[k]; return { type, L, use, word, key: l + ":" + k, read: L.reads[type === "R" ? i : word.read] }; };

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

// 2 buttons: back, and on. A card with a hidden side shows it first.
const buttons = (v, size) => {
  const { type } = v.card, hidden = !v.open && (type !== "R" || size === "small"), tall = { height: { small: 36, medium: 32, large: 40 }[size] };
  const words = !hidden ? "Next" + (size === "small" ? "" : " " + ITEM[type]) : size === "small" ? "Show" : type === "R" || type === "W" ? "Show meaning" : type === "C" ? "Show word" : "Show Chinese";
  return [Button({ action: "back" }, HStack({ clip: "capsule", width: size === "medium" ? 40 : 44, border: { color: { color: INK, opacity: 0.25 }, width: 1 }, ...tall }, Icon("caret-left", { label: "Back 1 " + ITEM[type], font: 17, weight: "semibold", color: INK }))), main(words, hidden ? "show" : "next", tall)];
};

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
  if (c.type === "R") { const three = c.read.words.length > 2, n = plain(c.read.zh).length; return VStack({ ...col, spacing: three ? 4 : 6 }, chinese(c.read.zh, n > 17 ? 15 : n > 14 || three ? 17 : 20, width), VStack({ align: "leading", spacing: three ? 0 : 5, ...LEFT }, wordRows(c.read.words.map(k => c.L.words[k]), shown, three ? 13 : 15))); }
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, 17, "semibold", { lineLimit: 3, ...LEFT }));
  if (c.use) return VStack(col, chinese(c.use.zh, plain(c.use.zh).length > 17 ? 15 : 17, width, { gap: !shown }), shown ? wordRows([c.word], true) : second(c.use.en, 13, { lineLimit: 2, ...LEFT }));
  if (c.type === "E" && !shown) return VStack(col, t(c.word.en, c.word.en.length > 24 ? 17 : 20, "bold", { lineLimit: 2, ...LEFT }), chinese(c.read.zh, 15, width, { gap: true }));
  return VStack(col, HStack({ spacing: 12 }, t(c.word.zh, 34, "bold", { color: GOLD, accentable: true, fixedSize: true }), VStack({ align: "leading", spacing: 2, hidden: !shown, ...LEFT }, t(c.word.py, 15, "semibold"), second([...c.word.zh].length * 34 + c.word.en.length * 6.6 > 280 ? brief(c.word.en) : c.word.en, 13))), chinese(c.read.zh, 15, width));
};
const large = (c, shown, width) => {
  const col = { align: "leading", spacing: 12, ...FULL, frameAlign: "leading" };
  if (c.type === "R") return VStack(col, chinese(c.read.zh, c.read.words.length > 2 ? 20 : big(c.read.zh, width), width), VStack({ align: "leading", spacing: 4, ...LEFT }, wordRows(c.read.words.map(k => c.L.words[k]), shown)), second(c.read.en, 13, { lineLimit: 2, lineGap: 0, hidden: !shown, ...LEFT }));
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, 20, "bold", { lineLimit: 3, ...LEFT }), second("With the word for: " + brief(c.word.en), 15));
  if (c.use) return VStack(col, chinese(c.use.zh, big(c.use.zh, width), width, { gap: !shown }), second(c.use.en, 15, { lineLimit: 2, ...LEFT }), VStack({ hidden: !shown, ...LEFT }, wordRows([c.word], true)));
  if (c.type === "E" && !shown) return VStack({ ...col, spacing: 14 }, VStack({ align: "leading", spacing: 4 }, second("In Chinese?", 15), t(c.word.en, 28, "bold", { lineLimit: 2, ...LEFT })), chinese(c.read.zh, 17, width, { gap: true }));
  return VStack({ ...col, spacing: 14 }, t(c.word.zh, 48, "bold", { color: GOLD, accentable: true }), chinese(c.read.zh, 17, width), VStack({ align: "leading", spacing: 4, hidden: !shown, ...LEFT }, t(c.word.py, 17, "semibold"), second(c.word.en, 15)));
};
const tile = v => ZStack({ width: 32, height: 32, background: INK, cornerRadius: 10 }, t(v.l, 15, "bold", { color: GROUND, label: "Lesson " + v.l }));
const track = v => ZStack({ align: "leading", ...WIDE, height: 6, label: place(v) }, Capsule({ height: 6, ...WIDE, fill: { color: INK, opacity: 0.2 } }), HStack({ spacing: 0 }, Capsule({ height: 6, fill: GOLD, width: Math.max(Math.round(v.width * (v.i + 1) / v.cards.length), 6) }), Spacer({ minLength: 0 })));
const top = (ctx, v) => HStack({ spacing: 12, height: 36 }, tile(v), VStack({ align: "leading", spacing: 2, ...LEFT }, t(v.L.zh, 17, "semibold", { minScale: 0.7 }),
  HStack({ spacing: 8 }, second(v.wait ? "Starts " + sayDate(ctx, v.wait, true) : KIND[v.card.type] + ", " + ITEM[v.card.type] + " " + place(v), 13, LEFT), v.card.type === "R" ? second("Book p. " + v.L.pages.replace("-", "–"), 13, { fixedSize: true }) : null)));
const course = (ctx, v, width) => VStack({ align: "leading", spacing: 8, ...LEFT }, HStack(t("Lesson " + v.l + " of " + LESSONS.length, 15, "semibold", LEFT), v.next ? second("Next: " + sayDate(ctx, v.next), 13, { fixedSize: true }) : null),
  Dots({ data: LESSONS.map((_, i) => (i < v.l ? 1 : 0)), columns: 12, gap: 0.3, shape: "rounded", color: GOLD, today: v.l - 1, width, height: Math.floor(width / 12 * 4), label: "Lesson " + v.l + " of " + LESSONS.length }), second(v.L.en, 13, { minScale: 0.8, ...LEFT }));

widget = {
  layout: 2,
  initialState: { pos: null, first: null },
  perSettings: ["first"],
  settings: {
    date: { title: "Start date", type: "date", default: null },
    option: { title: "Start lesson", type: "list", choices: LESSONS.map((L, i) => i + 1 + " · " + L.zh), default: "1 · " + LESSONS[0].zh, reload: true },
    number: { title: "Days per lesson", type: "number", min: 1, max: 7, step: 1, default: 7, reload: true },
  },
  refreshMinutes: 720,
  // With no start date the course begins on the day that it is first shown
  load(ctx) { const { option, number } = settingsOf(ctx), course = option + "/" + number; if (ctx.state.first?.course !== course) ctx.state.first = { course, day: dayNumber(ctx.now) }; },
  timeline(ctx) { const d = new Date(ctx.now); return [1, 2, 3].map(k => ({ at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime() + 1000, state: {} })); },   // the schedule moves on at midnight
  leftOut: { medium: ["show"], large: ["show"], extraLarge: ["show"] },   // reading shows its meaning at once there
  actions: {
    show(ctx) { go(ctx, v => v.i, true); },
    next(ctx) { go(ctx, v => v.i + 1); },
    back(ctx) { go(ctx, v => v.i - 1); },
  },
  render(ctx) {
    const f = ctx.family, room = ctx.width - 40, v = view(ctx), c = v.card, col = { ...root, align: "leading", spacing: 0 }, shown = v.open || c.type === "R", out = { horizontal: -4, bottom: -4 };
    v.width = room;
    if (f === "small") return VStack(col, v.wait && !v.open ? second("Starts " + sayDate(ctx, v.wait, true), 13, { minScale: 0.8, padding: { bottom: 4 } }) : null, small(c, v.open, room), HStack({ spacing: 8, margin: out }, buttons(v, "small")));
    if (f === "medium") return VStack(col, HStack({ spacing: 8, height: 32 }, tile(v), VStack({ align: "leading", spacing: 2, ...LEFT }, t("Lesson " + v.l, 13, "semibold"), second(v.wait ? "From " + sayDate(ctx, v.wait, true) : ITEM[c.type][0].toUpperCase() + ITEM[c.type].slice(1) + " " + place(v).replace(" of ", "/"), 13)), HStack({ spacing: 8, width: c.type === "R" ? 134 : 178, margin: { trailing: -4 } }, buttons(v, "medium"))), HStack({ height: 7 }), medium(c, shown, room), HStack({ height: 4 }), track(v));
    if (f === "extraWide") { const w = v.width = Math.floor((room - 32) / 2); return HStack({ ...root, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 12, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, top(ctx, v), Spacer({ minLength: 0 }), course(ctx, v, w)), VStack({ align: "leading", spacing: 0, width: w, maxHeight: "infinity" }, large(c, shown, w), track(v), HStack({ height: 12 }), HStack({ spacing: 8, margin: out }, buttons(v, "large")))); }
    return VStack(col, top(ctx, v), HStack({ height: 12 }), large(c, shown, room), HStack({ height: 8 }), track(v), HStack({ height: 10 }), HStack({ spacing: 8, margin: out }, buttons(v, "large")), f === "extraLarge" ? VStack({ padding: { top: 20 } }, course(ctx, v, room)) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: v.l, min: 0, max: LESSONS.length, valueLabel: String(v.l), label: "Lesson", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" }, Text("Chinese lesson " + v.l, { font: 15, weight: "semibold", lineLimit: 1 }), Text(v.wait ? "Starts " + sayDate(ctx, v.wait, true) : KIND[v.card.type] + ", " + place(v), { font: 15, lineLimit: 1, minScale: 0.8 }), Progress({ value: v.i + 1, total: v.cards.length })); },
    inline: ctx => { const v = view(ctx); return Text(v.wait ? "Chinese from " + sayDate(ctx, v.wait) : "Chinese L" + v.l + ": " + KIND[v.card.type].toLowerCase()); },
  },
};
