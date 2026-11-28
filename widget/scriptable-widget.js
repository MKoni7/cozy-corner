// Cozy Corner widget for the free "Scriptable" iPhone app.
// Shows today's daily note from Moh and the latest note on the board.
//
// Setup (once, on Mariam's iPhone):
// 1. Install "Scriptable" from the App Store.
// 2. Open Scriptable → tap + → paste this whole file → replace PASTE_TOKEN_HERE below.
//    (Get the token in Supabase → SQL Editor:  select token from private.widget_tokens;)
// 3. Name the script "Cozy Corner".
// 4. Long-press the home screen → + → Scriptable → pick the medium size → Add Widget.
// 5. Tap the new widget while wiggling → Script: "Cozy Corner" → When Interacting: "Open URL".

const TOKEN = "PASTE_TOKEN_HERE";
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

const pink = new Color("#e85d99"), ink = new Color("#4a3342"), muted = new Color("#846579");
const w = new ListWidget();
const bg = new LinearGradient();
bg.colors = [new Color("#ffe3ef"), new Color("#efe3ff")];
bg.locations = [0, 1];
w.backgroundGradient = bg;
w.setPadding(14, 14, 12, 14);

const title = w.addText("💌 Cozy Corner");
title.font = Font.boldRoundedSystemFont(12);
title.textColor = pink;
w.addSpacer(6);

if (data.daily) {
  const t = w.addText(data.daily);
  t.font = Font.mediumRoundedSystemFont(14);
  t.textColor = ink;
  t.minimumScaleFactor = 0.6;
  t.lineLimit = data.board ? 3 : 5;
} else {
  const t = w.addText("No new note yet today… but worddd 🩷");
  t.font = Font.mediumRoundedSystemFont(13);
  t.textColor = ink;
}

if (data.board) {
  w.addSpacer(6);
  const b = w.addText(`📌 ${data.board.from || "someone"}: ${data.board.body}`);
  b.font = Font.systemFont(11);
  b.textColor = muted;
  b.lineLimit = 2;
}

w.addSpacer();
w.url = SITE;
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
Script.setWidget(w);
if (config.runsInApp) await w.presentMedium();
Script.complete();
