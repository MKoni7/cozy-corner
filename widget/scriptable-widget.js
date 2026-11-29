// Cozy Corner widget for the free "Scriptable" iPhone app.
// Shows today's daily note from Moh, Mariam's to-do list, her pet and the latest board note.
//
// Pick what it shows: long-press the widget → Edit Widget → Parameter, and type
//   both   → note + to-dos side by side (the default if left empty)
//   note   → just the daily note (bigger)
//   todos  → just the to-do list
// Works in small, medium and large sizes (small shows one thing: note, or to-dos if "todos").
//
// Setup (once, on Mariam's iPhone):
// 1. Install "Scriptable" from the App Store.
// 2. Open Scriptable → tap + → paste this whole file → replace PASTE_TOKEN_HERE below.
//    (Get the token in Supabase → SQL Editor:  select token from private.widget_tokens;)
// 3. Name the script "Cozy Corner".
// 4. Long-press the home screen → + → Scriptable → pick the medium size → Add Widget.
// 5. Tap the new widget while wiggling → Script: "Cozy Corner" → When Interacting: "Open URL"
//    → Parameter: both / note / todos (see above).

const TOKEN = "bddddb84d85f4501830712430809206dad8dd02435fc476a887e854c27e31479";
const API = "https://buesvmkfgktyytsqbrgu.supabase.co/rest/v1/rpc/widget_feed";
const KEY = "sb_publishable_TN9jsFSDrwmYzghysGT3uQ_EmSfu_fA";
const SITE = "https://mkoni7.github.io/cozy-corner/";

let data = {};
try {
  const req = new Request(API);
  req.method = "POST";
  req.headers = { apikey: KEY, "Content-Type": "application/json" };
  req.body = JSON.stringify({ t: TOKEN });
  data = (await req.loadJSON()) || {};
} catch (e) { data = {}; }

const C = {
  pink: new Color("#e85d99"), ink: new Color("#4a3342"), muted: new Color("#9a7a8e"),
  card: new Color("#ffffff", 0.72), pill: new Color("#ffffff", 0.55), lav: new Color("#8a6bd1")
};
const PETS = { bunny: "🐰", kitty: "🐱", panda: "🐼", puppy: "🐶", hamster: "🐹", chick: "🐥", axolotl: "🦎", fox: "🦊" };
const fam = config.widgetFamily || "medium";
const param = String(args.widgetParameter || "").trim().toLowerCase();
let mode = param.startsWith("todo") ? "todos" : param.startsWith("note") ? "note" : "both";
if (fam === "small" && mode === "both") mode = "note";

const todos = Array.isArray(data.todos) ? data.todos.filter(t => t && t.text) : [];
const open = todos.filter(t => !t.done), done = todos.filter(t => t.done);
const pet = data.pet && data.pet.name ? data.pet : null;
const petLine = pet ? `${PETS[pet.type] || "🐾"} ${pet.name} · Lv ${1 + Math.floor((Number(pet.xp) || 0) / 30)}` : "";

const w = new ListWidget();
const bg = new LinearGradient();
bg.colors = [new Color("#ffd6e8"), new Color("#ffe9f2"), new Color("#e9dcff")];
bg.locations = [0, 0.45, 1];
bg.startPoint = new Point(0, 0); bg.endPoint = new Point(1, 1);
w.backgroundGradient = bg;
w.setPadding(10, 11, 10, 11);

const txt = (stack, s, font, color, lines) => {
  const t = stack.addText(s); t.font = font; t.textColor = color;
  if (lines) t.lineLimit = lines;
  return t;
};
const card = (parent, pad = 8) => {
  const c = parent.addStack(); c.layoutVertically();
  c.backgroundColor = C.card; c.cornerRadius = 14; c.setPadding(pad, pad + 1, pad, pad + 1);
  return c;
};
const label = (stack, s, right) => {
  const r = stack.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  txt(r, s, Font.heavyRoundedSystemFont(10), C.pink);
  if (right) { r.addSpacer(); txt(r, right, Font.boldRoundedSystemFont(10), C.muted); }
  stack.addSpacer(3);
};

// header: title on the left, the pet (or the date) in a little pill on the right
const h = w.addStack(); h.layoutHorizontally(); h.centerAlignContent();
txt(h, "💌 Cozy Corner", Font.heavyRoundedSystemFont(fam === "small" ? 11 : 12), C.pink);
if (fam !== "small") txt(h, "  ✨", Font.systemFont(10), C.pink);
h.addSpacer();
const pill = h.addStack(); pill.backgroundColor = C.pill; pill.cornerRadius = 8; pill.setPadding(2, 7, 2, 7);
const today = new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
txt(pill, fam === "small" ? (pet ? `${PETS[pet.type] || "🐾"} ${pet.name}` : today) : (petLine || today),
  Font.boldRoundedSystemFont(10), C.ink, 1);
w.addSpacer(6);

function noteCard(parent, big) {
  const c = card(parent);
  label(c, "☀️ TODAY'S NOTE");
  const t = txt(c, data.daily || "No new note yet today… but soon 🩷",
    Font.semiboldRoundedSystemFont(big ? 15 : 13), C.ink, big ? (fam === "large" ? 9 : 5) : (fam === "large" ? 6 : 5));
  t.minimumScaleFactor = 0.55;
  c.addSpacer();
  return c;
}
function todoCard(parent, max) {
  const c = card(parent);
  label(c, "📝 TO-DO", todos.length ? `${done.length}/${todos.length} 💗` : "");
  if (!todos.length) txt(c, "All clear! Go be cute 🌸", Font.mediumRoundedSystemFont(12), C.muted, 2);
  const show = open.concat(done).slice(0, max);
  show.forEach((t, i) => {
    const r = c.addStack(); r.layoutHorizontally(); r.centerAlignContent();
    txt(r, t.done ? "💗" : "♡", Font.boldRoundedSystemFont(11), t.done ? C.pink : C.lav);
    r.addSpacer(4);
    txt(r, t.text, Font.mediumRoundedSystemFont(12), t.done ? C.muted : C.ink, 1);
    if (i < show.length - 1) c.addSpacer(2);
  });
  const more = todos.length - show.length;
  if (more > 0) { c.addSpacer(2); txt(c, `+ ${more} more`, Font.boldRoundedSystemFont(10), C.muted); }
  c.addSpacer();
  return c;
}
function boardLine(parent) {
  if (!data.board) return;
  const b = parent.addStack(); b.backgroundColor = C.pill; b.cornerRadius = 9; b.setPadding(3, 8, 3, 8);
  txt(b, `📌 ${data.board.from || "someone"}: ${data.board.body}`, Font.mediumRoundedSystemFont(10.5), C.ink, 1);
  b.addSpacer();
}

const rows = fam === "large" ? 7 : fam === "small" ? 4 : 4;
if (mode === "both" && fam === "large") {
  noteCard(w, false); w.addSpacer(6); todoCard(w, rows); w.addSpacer(6); boardLine(w);
} else if (mode === "both") {
  const row = w.addStack(); row.layoutHorizontally();
  noteCard(row, false); row.addSpacer(6); todoCard(row, rows);
} else if (mode === "todos") {
  todoCard(w, fam === "large" ? 10 : rows);
  if (fam === "large") { w.addSpacer(6); boardLine(w); }
} else {
  noteCard(w, true);
  if (fam !== "small") { w.addSpacer(6); boardLine(w); }
}

w.url = SITE;
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
Script.setWidget(w);
if (config.runsInApp) await w.presentMedium();
Script.complete();
