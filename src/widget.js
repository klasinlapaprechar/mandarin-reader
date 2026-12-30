// Mandarin reader: 48 lessons. The calendar picks the lesson and the work of the day: reading, then flashcards, then new context.
// PACK holds the lessons, packed by build.py (bzip2, then 13 bits in 2 characters).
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
// A lesson: { n, zh, en, pages, cuts, reads: [{ text, en, words }], uses: [{ zh, en, word }], words: [{ zh, py, en, at, len, read }] }
const BASE = @@BASE@@, ALL = @@ALL@@;   // a long book is built as several widgets: this one begins after lesson BASE of ALL
const LESSONS = unpack(PACK).split("\n#").map((block, l) => {
  const [head, ...rows] = block.replace("#", "").split("\n"), [zh, en, pages] = head.split("|"), L = { n: BASE + l + 1, zh, en, pages, cuts: [], reads: [], uses: [], words: [] };
  for (const row of rows) {
    if (row[0] === ">") { const [s, e, py, g] = row.slice(1).split("|"), w = s.match(/\[(.+?)\]/)[1]; L.uses.push({ zh: s, en: e, word: py ? { zh: w, py, en: g } : L.words.find(x => x.zh.replace("…", "") === w) }); continue; }
    const [text, ...ws] = row.split("\t"), read = { text, en: ws[ws.length - 1]?.[0] === "=" ? ws.pop().slice(1) : "" };
    read.words = ws.map(x => { const [z, py, g, m] = x.split("|"), bare = z.replace("…", ""), spot = /^\d+$/.test(m); return { zh: z, py, en: g, at: spot ? +m : text.indexOf(m || bare), len: (spot ? bare : m || bare).length, read }; });
    L.words.push(...read.words); L.reads.push(read);
  }
  L.cuts = [0, 1, 2].map(k => Math.round(L.reads.length * k / 3));   // where the 3 reading steps begin
  return L;
});
const tag = (r, ws) => [...r.text].map((c, i) => { const on = k => ws.some(w => k >= w.at && k < w.at + w.len); return (on(i) && !on(i - 1) ? "[" : "") + c + (on(i) && !on(i + 1) ? "]" : ""); }).join("");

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
  const s = ctx.state, set = settingsOf(ctx), course = set.option + "/" + set.date, picked = s.picked?.course === course ? s.picked : null;   // new settings undo the pick
  const from = Math.min(Math.max((picked?.n ?? (parseInt(set.option) || BASE + 1)) - BASE, 1), LESSONS.length), n = Math.min(Math.max(Math.round(set.number) || 7, 1), 7), now = dayNumber(ctx.now);
  const date = set.date ? new Date(set.date + "T00:00") : null, start = picked ? picked.day : date && !isNaN(date) ? dayNumber(+date) : s.first?.day ?? now;
  const last = (LESSONS.length + 1 - from) * n - 1, past = Math.min(Math.max(now - start, 0), last), l = from + Math.floor(past / n), day = past % n;
  const before = SPLIT[n].slice(0, day).reduce((a, b) => a + b, 0), types = [...new Set(STEPS.slice(before, before + SPLIT[n][day]))], L = LESSONS[l - 1];
  const cards = types.flatMap(type => range(type === "R" ? L.reads.length : type === "C" || type === "S" ? L.uses.length : L.words.length, i => type + ":" + l + ":" + i));
  const key = l + "/" + day + "/" + n, mine = s.pos?.key === key ? s.pos : { i: L.cuts[before] ?? 0, open: false };   // reading opens at the lines of the day
  const i = Math.min(mine.i, cards.length - 1);
  const menu = s.menu?.family === ctx.family && s.menu.day === now ? s.menu.at : -1;   // the lesson menu is open, at the page of this lesson
  return { l, L, now, course, menu, over: now - start > last, key, cards, i, open: mine.open, card: cardOf(cards[i]), shut: !!s.cover && cards[i][0] === "R" && cardOf(cards[i]).read.words.length > 0, wait: start > now ? start : 0, next: l < LESSONS.length ? start + (l - from + 1) * n : 0 };
};
const go = (ctx, i, open = false) => { const v = view(ctx), n = v.cards.length; ctx.state.pos = { key: v.key, i: (i(v) + n) % n, open }; };
const place = v => { const type = v.card.type, same = v.cards.filter(c => c[0] === type); return same.indexOf(v.cards[v.i]) + 1 + " of " + same.length; };
const cardOf = ref => { const [type, l, i] = ref.split(":"), L = LESSONS[l - 1], use = type === "C" || type === "S" ? L.uses[i] : null, word = type === "R" ? null : use ? use.word : L.words[i]; return { type, i: +i, L, use, word, read: type === "R" ? L.reads[i] : word.read }; };

// Chinese is broken by hand, so that a new word stays whole and can have its own weight and color.
const wide = s => [...s].reduce((n, c) => n + (/[A-Z]/.test(c) ? 0.8 : c < "\u2000" ? 0.56 : 1), 0);
const tw = (s, f) => [...s].reduce((n, c) => n + (c >= "\u2e80" ? 1 : /[mwMW…]/.test(c) ? 0.92 : /[ilíìīǐjtfrI.,;:'() ]/.test(c) ? 0.36 : /[A-Z]/.test(c) ? 0.72 : 0.59), 0) * f;   // about how wide a text is
const linesOf = (s, font, width, gap) => {
  const per = (width > 200 ? width - 8 : width) / font, lines = [[]]; let used = 0, head = "", units = [];
  for (const [m, word] of s.matchAll(/\[(.+?)\]|[A-Za-z0-9.\-–]+ ?|[^]/gu)) {
    const end = units[units.length - 1];
    if (/^[“《（]$/.test(m)) head += m;
    else if (/^[，。！？、：；”》）…—]$/.test(m) && end) end.tail += m;
    else { const cs = word ? [...word] : [m], max = Math.floor(per); for (let i = 0; i < cs.length; i += max) units.push({ head: i ? "" : head, text: cs.slice(i, i + max).join(""), fresh: !!word, tail: "" }); head = ""; }
  }
  units = units.flatMap(u => { const cs = [...u.text], k = cs.length >> 1; return k && wide(u.head + u.text + u.tail) > per ? [{ ...u, text: cs.slice(0, k + 1).join(""), tail: "" }, { ...u, head: "", text: cs.slice(k + 1).join("") }] : [u]; });
  for (const { head, text, fresh, tail } of units) {
    const n = wide(head + text + tail); if (used + n > per + 0.01 && used) { lines.push([]); used = 0; }
    const line = lines[lines.length - 1]; used += n;
    const put = (x, on) => { const end = line[line.length - 1]; if (!x) return; if (end && !on && !end[1]) end[0] += x; else line.push([x, on]); };
    put(head, false); put(fresh && gap ? "＿".repeat([...text].length) : text, fresh); put(tail, false);
  }
  return lines;
};
const chinese = (s, font, width, { gap } = {}) => VStack({ align: "leading", spacing: 3, label: gap ? s.replace(/\[.+?\]/g, " … ") : plain(s), ...LEFT }, linesOf(s, font, width, gap).map(line => HStack({ spacing: 0 }, line.map(([text, fresh]) => Text(text, { font, weight: fresh ? "bold" : "regular", color: fresh ? GOLD : INK, lineLimit: 1, fixedSize: true })))));
const big = (s, width) => (linesOf(s, 28, width).length < 3 ? 28 : 20);
const sized = (s, width, sizes) => sizes.find(f => wide(s) * f <= width - 6) ?? sizes[sizes.length - 1];
const fit = (en, n) => [en, core(en), core(en).replace(/ \(.*\)$/, "")].find(x => x.length <= n) ?? brief(en);
const core = en => { en = en.replace(/^“[^”]*”[;\- ]*/, ""); while (/^(same as )?[一-鿿…]+(; | and [一-鿿]+; )/.test(en)) en = en.replace(/^[^;]*; /, ""); return en; };   // without a literal gloss or a Chinese synonym in front
const brief = s => { const en = core(s); return en.split(/[;,(]/)[0].trim() || (en.match(/^\([^)]*\)[^;,(]*/)?.[0] ?? en).trim(); };
const ask = en => core(en).replace(/ \([^一-鿿)]*[一-鿿][^]*$/, "").split("; ").filter(x => !/[一-鿿]/.test(x)).join("; ") || core(en);   // the question of a card gives no Chinese away
const plain = s => s.replace(/[\[\]]/g, "");

const round = (action, icon, label, height, args) => Button({ action, args }, HStack({ clip: "capsule", width: height === 32 ? 36 : 44, height, border: { color: { color: INK, opacity: 0.25 }, width: 1 } }, Icon(icon, { label, font: 17, weight: "semibold", color: INK })));
// 2 buttons: back, and on. A card with a hidden side shows it first.
const buttons = (v, size) => {
  const { type } = v.card, hidden = !v.open && (type !== "R" || size === "small" && v.card.read.words.length > 0), tall = { height: { small: 36, medium: 32, large: 40 }[size] };
  const words = !hidden ? "Next" + (size === "small" ? "" : " " + ITEM[type]) : size === "small" ? "Show" : type === "R" || type === "W" ? "Show meaning" : type === "C" ? "Show word" : "Show Chinese";
  return [round("back", "caret-left", "Back 1 " + ITEM[type], tall.height), type === "R" && size !== "small" ? round("cover", v.shut ? "eye" : "eye-slash", v.shut ? "Uncover pinyin and English" : "Cover pinyin and English", tall.height) : null, main(words, hidden ? "show" : "next", tall)];
};

// The card itself, in 3 sizes: s 122 wide, m and l 302 or more
const zhs = (w, f) => wide(w.zh) * f + 4, pys = (w, f) => Math.ceil(tw(w.py, f)) + 11, long = (w, f) => zhs(w, f) + pys(w, f) + 16 + tw(brief(w.en), 13) > 298;
const rowsOf = ws => ws.reduce((n, w) => n + (tw(brief(w.en), 13) > 290 ? 3 : long(w, 13) ? 2 : 1), 0);
const wordRows = (ws, shown, font = 15) => {
  if (font > 13 && ws.some(w => long(w, font))) font = 13;
  const near = ws.filter(w => !long(w, font)); let zh = Math.max(...near.map(w => zhs(w, font))), py = Math.max(...near.map(w => pys(w, font)));
  if (near.some(w => zh + py + 16 + tw(brief(w.en), 13) > 298)) zh = py = 0;   // no shared columns when one of them is too long for it
  const flap = { background: WELL, cornerRadius: 5, ...LEFT }, side = (...cells) => shown ? cells : HStack({ spacing: 8, align: "baseline", ...flap }, cells);   // covered: a flap where the pinyin and English are
  return ws.map(w => {
    const l = long(w, font), a = zh || zhs(w, font), b = py || pys(w, font), en = l ? 290 : 298 - a - b - 16, says = [w.en, core(w.en), core(w.en).replace(/ \(.*\)$/, ""), core(w.en).split(" (")[0]].find(x => x && tw(x, 13) < en) ?? brief(w.en);
    if (l) return VStack({ align: "leading", spacing: 0, ...LEFT }, HStack({ spacing: 8, align: "baseline", ...LEFT }, t(w.zh, font, "bold", { color: GOLD, fixedSize: true }), side(t(w.py, font, "regular", { fixedSize: true, hidden: !shown }))), VStack({ spacing: 0, ...(shown ? LEFT : flap) }, second(says, 13, { hidden: !shown, lineLimit: 2, lineGap: 0, ...LEFT })));
    return HStack({ spacing: 8, align: "baseline", ...LEFT }, t(w.zh, font, "bold", { color: GOLD, width: a, frameAlign: "leading" }), side(t(w.py, font, "regular", { width: b, frameAlign: "leading", hidden: !shown }), second(says, 13, { hidden: !shown, ...LEFT })));
  });
};
const small = (c, shown, width) => {
  const col = { align: "leading", spacing: 4, ...FULL, frameAlign: "topLeading" }, need = (x, room) => Math.ceil(tw(x, 13) / room * 1.22 - 0.2) || 1;
  if (c.type === "R" && !shown) return VStack(col, chinese(tag(c.read, c.read.words), 17, width));
  if (c.type === "R") {   // the words of the line, with their pinyin if there is room: 5 lines in all
    const ws = c.read.words, room = w => 116 - wide(w.zh) * 13, stack = ws.reduce((n, w) => n + 1 + need(brief(w.en), 120), 0) < 6 || ws.length < 2;
    return VStack({ ...col, spacing: ws.length > 2 ? 3 : 6 }, ws.map(w => { const en = brief(w.en), both = wide(w.zh) * 13 + 8 + tw(w.py, 13) < 120;
      return stack ? VStack({ align: "leading", spacing: 1 }, HStack({ spacing: 6 }, t(w.zh, 13, "bold", { color: GOLD, fixedSize: true }), both ? t(w.py, 13, "regular", { fixedSize: true }) : null), second(en, 13, { lineLimit: Math.min(need(en, 120) + 1, 5), lineGap: 0, minScale: 0.75 }))
        : HStack({ spacing: 6, align: "top" }, t(w.zh, 13, "bold", { color: GOLD, fixedSize: true }), second(en, 13, { lineLimit: need(en, room(w)) + 1, lineGap: 0, minScale: 0.75 })); }));
  }
  if (c.type === "C" && !shown) return VStack(col, chinese(c.use.zh, 17, width, { gap: true }));
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, c.use.en.length > 40 ? 13 : 15, "semibold", { lineLimit: 5, lineGap: 0 }));
  if (c.use) return VStack(col, chinese(c.use.zh, 17, width));
  if (c.type === "E" && !shown) { const q = ask(c.word.en), en = need(q, 114) < 5 ? q : brief(q), n = need(en, 114); return VStack(col, n > 4 ? null : second("In Chinese?", 13), t(en, n > 2 ? 13 : 15, "bold", { lineLimit: 5, lineGap: 0, minScale: n > 3 ? 0.75 : 1 })); }
  const en = brief(c.word.en), n = need(en, 118), py = tw(c.word.py, 13) > 108;
  return VStack({ ...col, spacing: n > 3 ? 0 : 2 }, t(c.word.zh, sized(c.word.zh, 122, n > 2 || n > 1 && py ? [17, 15, 13] : n > 1 || py ? [20, 17, 15, 13] : [34, 28, 20, 17, 15, 13]), "bold", { color: GOLD, accentable: true }), n > 3 && py ? null : t(c.word.py, 13, "regular", { hidden: !shown, lineLimit: py ? 2 : 1, lineGap: 0, minScale: 0.85 }), second(en, 13, { hidden: !shown, lineLimit: n + 1, lineGap: 0, minScale: n > 2 ? 0.75 : 1 }));
};
const medium = (c, shown, width) => {
  const col = { align: "leading", spacing: 6, ...FULL, frameAlign: "topLeading" };
  if (c.type === "R") { const ws = c.read.words, three = rowsOf(ws) > 2; return VStack({ ...col, spacing: three ? 0 : 4, frameAlign: "leading" }, chinese(tag(c.read, ws), wide(c.read.text) > 14 || three ? 17 : 20, width), VStack({ align: "leading", spacing: three ? 0 : 4, ...LEFT }, wordRows(ws, shown, three ? 13 : 15))); }
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, 17, "semibold", { lineLimit: 3, ...LEFT }));
  if (c.use) return VStack(col, chinese(c.use.zh, plain(c.use.zh).length > 17 ? 15 : 17, width, { gap: !shown }), shown ? wordRows([c.word], true) : second(c.use.en, 13, { lineLimit: 2, ...LEFT }));
  const line = gap => chinese(tag(c.read, [c.word]), 15, width, { gap }), w = c.word, side = 290 - wide(w.zh) * 34;
  if (c.type === "E" && !shown) { const en = fit(ask(w.en), 82); return VStack(col, t(en, en.length > 56 ? 13 : en.length > 24 ? 15 : 20, "bold", { lineLimit: 2, ...LEFT }), line(true)); }
  if (side > 90 && tw(w.py, 15) * 1.08 < side - 8 && tw(w.en, 13) < side - 14) return VStack({ ...col, spacing: 3 }, HStack({ spacing: 12, padding: { top: 4 } }, t(w.zh, 34, "bold", { color: GOLD, accentable: true, fixedSize: true }), VStack({ align: "leading", spacing: 2, hidden: !shown, ...LEFT }, t(w.py, 15, "semibold"), second(w.en, 13))), line());
  const f = [20, 17].find(f => wide(w.zh) * f + tw(w.py, 15) * 1.06 + 14 < 296), en = fit(w.en, 82);
  return VStack({ ...col, spacing: 2 }, HStack({ spacing: 10, align: "baseline", ...LEFT }, t(w.zh, f ?? 17, "bold", { color: GOLD, accentable: true, fixedSize: true }), t(w.py, f ? 15 : 13, "semibold", { hidden: !shown, minScale: 0.7 })), second(en, 13, { lineLimit: 2, lineGap: 0, hidden: !shown, ...LEFT }), tw(en, 13) < 285 || f < 20 && en.length < 90 ? line() : null);
};
const large = (c, shown, width) => {
  const col = { align: "leading", spacing: 12, ...FULL, frameAlign: "leading" };
  if (c.type === "R") {   // the line with its translation or, with none, between the line before and the line after it
    const near = k => { let i = c.i; do i += k; while (c.L.reads[i]?.text === c.read.text); return second(c.L.reads[i]?.text ?? " ", 15, { hidden: !c.L.reads[i], ...LEFT }); };
    const now = chinese(tag(c.read, c.read.words), big(tag(c.read, c.read.words), width), width), foot = VStack({ align: "leading", spacing: rowsOf(c.read.words) > 2 ? 2 : 4, padding: { top: 4 }, ...LEFT }, wordRows(c.read.words, shown));
    return c.read.en ? VStack({ ...col, spacing: rowsOf(c.read.words) + (tw(c.read.en, 15) > 280 ? 2 : 1) > 3 ? 8 : 12 }, now, foot, VStack({ spacing: 0, ...LEFT, ...(shown ? {} : { background: WELL, cornerRadius: 5 }) }, second(c.read.en, 15, { lineLimit: 2, hidden: !shown, ...LEFT }))) : VStack({ ...col, spacing: rowsOf(c.read.words) > 2 ? 7 : 12 }, near(-1), now, near(1), foot);
  }
  if (c.type === "S" && !shown) return VStack(col, t(c.use.en, 20, "bold", { lineLimit: 3, ...LEFT }), second("With the word for: " + brief(c.word.en), 15, { lineLimit: 2, ...LEFT }));
  if (c.use) return VStack(col, chinese(c.use.zh, big(c.use.zh, width), width, { gap: !shown }), second(c.use.en, 15, { lineLimit: 2, ...LEFT }), VStack({ hidden: !shown, ...LEFT }, wordRows([c.word], true)));
  const w = c.word, line = gap => chinese(tag(c.read, [w]), 17, width, { gap });
  if (c.type === "E" && !shown) return VStack({ ...col, spacing: 14 }, VStack({ align: "leading", spacing: 4 }, second("In Chinese?", 15), t(ask(w.en), ask(w.en).length > 80 ? 17 : ask(w.en).length > 40 ? 20 : 28, "bold", { lineLimit: 5, ...LEFT })), line(true));
  return VStack({ ...col, spacing: 14 }, t(w.zh, sized(w.zh, width, [48, 34, 28, 20]), "bold", { color: GOLD, accentable: true }), line(), VStack({ align: "leading", spacing: 4, hidden: !shown, ...LEFT }, t(w.py, 17, "semibold"), second(w.en, w.en.length > 95 ? 13 : 15, { lineLimit: 5, ...LEFT })));
};
const AFTER = BASE + LESSONS.length < ALL ? "Next: lesson " + (BASE + LESSONS.length + 1) : "Course finished";
const tile = v => ZStack({ width: 32, height: 32, background: INK, cornerRadius: 10 }, t(v.L.n, 15, "bold", { color: GROUND, label: "Lesson " + v.L.n }));
// The bar: up to 9 parts, and a tap on one goes to its first line. A widget takes taps but no slides. The tap area is 32 high, the bar 6
const track = (v, under = 2) => {
  const n = v.cards.length, parts = Math.min(n, 9), w = (v.width + 3) / parts, start = p => Math.round(p * n / parts);
  return HStack({ spacing: 0, height: 32, margin: { bottom: under > 8 ? -under : 0, trailing: -3 } }, range(parts, p => {
    const a = start(p), full = Math.min((v.i + 1 - a) / (start(p + 1) - a), 1);
    return Button({ action: "jump", args: { i: a }, label: (full <= 0 ? "Go to " : full < 1 || v.i < start(p + 1) && v.i >= a ? "At " + place(v) + ", go to " : "Back to ") + ITEM[v.card.type] + " " + (a + 1) }, ZStack({ align: "bottomLeading", width: w, height: 32, padding: { bottom: under } }, Capsule({ width: w - 3, height: 6, fill: { color: INK, opacity: 0.2 } }), full > 0 ? Capsule({ width: Math.max(full * (w - 3), 6), height: 6, fill: GOLD }) : null));
  }));
};
const lesson = (v, ...label) => Button({ action: "menu", label: "Lesson " + v.L.n + ", " + v.L.zh + ". Choose another lesson" }, HStack(...label));
const down = text => HStack({ spacing: 3 }, text, Icon("caret-down", { font: 11, weight: "bold", color: INK }));
const top = (ctx, v) => lesson(v, { spacing: 12, height: 36, ...LEFT }, tile(v), VStack({ align: "leading", spacing: 2, ...LEFT }, down(t(v.L.zh, 17, "semibold", { minScale: 0.7 })),
  HStack({ spacing: 8 }, second(v.over ? AFTER : v.wait ? "Starts " + sayDate(ctx, v.wait, true) : KIND[v.card.type] + ", " + ITEM[v.card.type] + " " + place(v), 13, LEFT), v.card.type === "R" ? second("Book p. " + v.L.pages, 13, { fixedSize: true }) : null)));
const course = (ctx, v, width) => VStack({ align: "leading", spacing: 8, ...LEFT }, HStack(t("Lesson " + v.L.n + " of " + ALL, 15, "semibold", LEFT), v.next ? second("Next: " + sayDate(ctx, v.next), 13, { fixedSize: true }) : null),
  Dots({ data: range(ALL, i => (i < v.L.n ? 1 : 0)), columns: 12, gap: 0.3, shape: "rounded", color: GOLD, today: v.L.n - 1, width, height: Math.floor(width / 12 * 4), label: "Lesson " + v.L.n + " of " + ALL }), second(v.L.en, 13, { minScale: 0.8, ...LEFT }));

// The menu: every lesson is a key, 14 numbers or 12 titles on a page
const menuOf = (v, width, few) => {
  const per = few ? 14 : 12, cols = few ? 7 : 2, w = Math.floor((width - 8 * (cols - 1)) / cols), pages = Math.ceil(LESSONS.length / per), page = Math.floor(v.menu / per), h = few ? 32 : 36;
  const turn = (icon, label, d) => round("page", icon, label, h, { at: (page + d + pages) % pages * per });
  const cell = L => { const on = L.n === v.L.n, ink = on ? GROUND : INK; return Button({ action: "pick", args: { n: L.n }, label: "Lesson " + L.n + ", " + L.zh }, HStack({ spacing: 6, width: w, height: few ? 36 : 38, cornerRadius: 10, ...(on ? { background: INK } : { border: { color: { color: INK, opacity: 0.25 }, width: 1 } }), ...(few ? {} : { padding: { horizontal: 8 } }) },
    t(L.n, few ? 15 : 13, "bold", { color: on ? GROUND : GOLD, ...(few ? {} : { width: 18, frameAlign: "leading" }) }), few ? null : t(L.zh.replace("，", "，\n"), 13, "regular", { color: ink, lineLimit: 2, lineGap: 0, ...(wide(L.zh) > 14 ? { minScale: 0.8 } : {}), ...LEFT }))); };
  return VStack({ align: "leading", spacing: few ? 7 : 14, ...FULL, frameAlign: "topLeading" }, HStack({ spacing: 8, height: h, ...LEFT }, t("Choose a lesson", few ? 15 : 17, "semibold", LEFT), turn("caret-left", "Earlier lessons", -1), turn("caret-right", "Later lessons", 1), round("close", "x", "Close", h)),
    VStack({ align: "leading", spacing: 8 }, range(few ? 2 : 6, r => HStack({ spacing: 8 }, LESSONS.slice(page * per, page * per + per).slice(r * cols, r * cols + cols).map(cell)))));
};

widget = {
  layout: 2,
  initialState: { pos: null, first: null, cover: false, picked: null, menu: null },
  perSettings: ["first"],
  settings: {
    date: { title: "Start date", type: "date", default: null },
    option: { title: "Start lesson", type: "list", choices: LESSONS.map((L, i) => L.n + " · " + L.zh), default: LESSONS[0].n + " · " + LESSONS[0].zh, reload: true },
    number: { title: "Days per lesson", type: "number", min: 1, max: 7, step: 1, default: 7, reload: true },
  },
  refreshMinutes: 720,
  // With no start date the course begins on the day that it is first shown
  load(ctx) { const { option, number } = settingsOf(ctx), course = option + "/" + number; if (ctx.state.first?.course !== course) ctx.state.first = { course, day: dayNumber(ctx.now) }; },
  timeline(ctx) { const d = new Date(ctx.now); return [1, 2, 3].map(k => ({ at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime() + 1000, state: {} })); },   // the schedule moves on at midnight
  leftOut: { small: ["jump", "cover", "menu", "close", "page", "pick"], medium: ["show"], large: ["show"], extraLarge: ["show"] },   // reading shows its meaning at once there
  actions: {
    show(ctx) { go(ctx, v => v.i, true); },
    next(ctx) { go(ctx, v => v.i + 1); },
    back(ctx) { go(ctx, v => v.i - 1); },
    menu(ctx) { const v = view(ctx); ctx.state.menu = v.menu < 0 ? { family: ctx.family, day: v.now, at: v.l - 1 } : null; },
    close(ctx) { ctx.state.menu = null; },
    page(ctx, { at }) { if (ctx.state.menu) ctx.state.menu = { ...ctx.state.menu, at }; },
    pick(ctx, { n }) { const v = view(ctx); if (n !== v.L.n || v.over || v.wait) { ctx.state.picked = { course: v.course, n, day: v.now }; ctx.state.pos = null; } ctx.state.menu = null; },   // it starts today
    jump(ctx, { i }) { go(ctx, () => i); },
    cover(ctx) { const { shut } = view(ctx); go(ctx, v => v.i); ctx.state.cover = !shut; },   // cover or uncover the pinyin and English of the reading
  },
  render(ctx) {
    const f = ctx.family, room = ctx.width - 40, v = view(ctx), c = v.card, col = { ...root, align: "leading", spacing: 0 }, shown = c.type === "R" ? !v.shut : v.open, out = { horizontal: -4, bottom: -4 };
    v.width = room;
    if (f === "small") return VStack(col, v.wait && !v.open ? second("Starts " + sayDate(ctx, v.wait, true), 13, { minScale: 0.8, padding: { bottom: 4 } }) : null, small(c, v.open, room), HStack({ spacing: 8, margin: out }, buttons(v, "small")));
    if (v.menu >= 0 && f === "medium") return VStack(col, menuOf(v, room, true));
    if (f === "medium") return VStack(col, HStack({ spacing: 8, height: 32 }, lesson(v, { spacing: 8, height: 32, ...LEFT }, tile(v), VStack({ align: "leading", spacing: 2, ...LEFT }, down(t("Lesson " + v.L.n, 13, "semibold")), second(v.over ? "Finished" : v.wait ? "From " + sayDate(ctx, v.wait) : ITEM[c.type][0].toUpperCase() + ITEM[c.type].slice(1) + " " + place(v).replace(" of ", "/"), 13, v.wait ? { minScale: 0.7 } : {}))), HStack({ spacing: 8, width: 172, margin: { trailing: -4 } }, buttons(v, "medium"))), HStack({ height: 1 }), medium(c, shown, room), track(v, 12));
    if (f === "extraWide") { const w = v.width = Math.floor((room - 32) / 2); return HStack({ ...root, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 12, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, top(ctx, v), Spacer({ minLength: 0 }), course(ctx, v, w)), VStack({ align: "leading", spacing: 0, width: w, maxHeight: "infinity" }, ...(v.menu >= 0 ? [menuOf(v, w)] : [large(c, shown, w), track(v), HStack({ height: 8 }), HStack({ spacing: 8, margin: out }, buttons(v, "large"))]))); }
    return VStack(col, v.menu >= 0 ? menuOf(v, room) : [top(ctx, v), HStack({ height: 8 }), large(c, shown, room), track(v), HStack({ height: 8 }), HStack({ spacing: 8, margin: out }, buttons(v, "large"))], f === "extraLarge" ? VStack({ padding: { top: 20 } }, course(ctx, v, room)) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: v.L.n, min: 0, max: ALL, valueLabel: String(v.L.n), label: "Lesson", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" }, Text("Chinese lesson " + v.L.n, { font: 15, weight: "semibold", lineLimit: 1 }), Text(v.over ? AFTER : v.wait ? "Starts " + sayDate(ctx, v.wait, true) : KIND[v.card.type] + ", " + place(v), { font: 15, lineLimit: 1, minScale: 0.8 }), Progress({ value: v.i + 1, total: v.cards.length })); },
    inline: ctx => { const v = view(ctx); return Text(v.wait ? "Chinese from " + sayDate(ctx, v.wait) : "Chinese L" + v.L.n + ": " + KIND[v.card.type].toLowerCase()); },
  },
};
