/* Shared features backed by Supabase: login, daily notes, note board, love jar,
   memories, bucket/watch lists, LEGO wishlist. Only Moh & Mariam can log in. */
(() => {
  const C = CONFIG.supabase || {};
  const sb = window.supabase && C.url ? window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  let me = null, people = {}, roles = {}, boardChannel = null;
  window.cozySB = sb;

  const torDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(d);
  const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const niceDate = (iso, opts = { weekday: "short", month: "short", day: "numeric" }) => new Date(iso + "T12:00:00").toLocaleDateString(undefined, opts);
  const ago = ts => { const s = (Date.now() - new Date(ts)) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + "m ago"; if (s < 86400) return Math.floor(s / 3600) + "h ago"; if (s < 604800) return Math.floor(s / 86400) + "d ago"; return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
  const nameOf = id => people[id] || "someone";
  const other = () => (me && me.role === "him" ? "Mariam" : "Moh");
  const box = id => document.getElementById(id);
  const signinCard = (msg = "Log in to see this 🩷") => `<div class="signin-card"><div style="font-size:2rem">🔐</div><div>${msg}</div><button class="btn primary" data-login>Log in</button></div>`;
  const wireLogin = el => el && el.querySelectorAll("[data-login]").forEach(b => b.onclick = openLogin);
  const twoTap = (btn, label, fn) => { let armed = false, t; btn.onclick = () => { if (!armed) { armed = true; const old = btn.textContent; btn.textContent = label; t = setTimeout(() => { armed = false; btn.textContent = old; }, 2500); return; } clearTimeout(t); fn(); }; };

  /* ---------- auth ---------- */
  function openLogin() {
    if (!sb) return;
    const names = Object.keys(CONFIG.accounts);
    let who = names[0];
    openModal("🔐 Who's there?", `
      <div class="who">${names.map((n, i) => `<button data-n="${n}" class="${i === 0 ? "sel" : ""}">${n === "Mariam" ? "🩷" : "💙"} ${n}</button>`).join("")}</div>
      <input class="field" type="password" id="pw" placeholder="Password" autocomplete="current-password">
      <div class="err" id="loginErr"></div>
      <button class="btn primary" id="loginGo">Log in 💌</button>
      <p class="tz">You only need to do this once on each phone.</p>`);
    document.querySelectorAll(".who button").forEach(b => b.onclick = () => { who = b.dataset.n; document.querySelectorAll(".who button").forEach(x => x.classList.toggle("sel", x === b)); });
    const go = async () => {
      const pw = box("pw").value; if (!pw) return;
      box("loginGo").disabled = true; box("loginErr").textContent = "";
      const { error } = await sb.auth.signInWithPassword({ email: CONFIG.accounts[who], password: pw });
      box("loginGo") && (box("loginGo").disabled = false);
      if (error) { box("loginErr").textContent = "Hmm, that password didn't work 🥺"; return; }
      closeModal(); sparkleSound();
    };
    box("loginGo").onclick = go;
    box("pw").onkeydown = e => { if (e.key === "Enter") go(); };
    setTimeout(() => box("pw") && box("pw").focus(), 50);
  }
  function openAccount() {
    if (!me) return openLogin();
    openModal("💗 Hi " + me.name, `<p>You're logged in on this device as <b>${esc(me.name)}</b>.</p><button class="btn" id="logoutBtn">Log out</button>`);
    box("logoutBtn").onclick = async () => { await sb.auth.signOut(); closeModal(); };
  }
  document.querySelectorAll("[data-acct]").forEach(b => b.onclick = openAccount);

  async function onSession(session) {
    if (!session) { me = null; }
    else {
      const { data: profs } = await sb.from("profiles").select("*");
      people = Object.fromEntries((profs || []).map(p => [p.id, p.name]));
      roles = Object.fromEntries((profs || []).map(p => [p.id, p.role]));
      me = (profs || []).find(p => p.id === session.user.id) || { id: session.user.id, name: "You", role: "her" };
    }
    document.body.classList.toggle("signed-in", !!me);
    document.body.classList.toggle("is-him", !!me && me.role === "him");
    CONFIG.greetName = me && me.role === "him" ? me.name : null;
    if (typeof greet === "function") greet();
    document.querySelectorAll("[data-acct]").forEach(b => b.textContent = me ? (me.role === "him" ? "💙" : "🩷") : "🔐");
    subscribeBoard();
    if (window.cozySync) { if (session && me) window.cozySync.start(sb, session.user); else window.cozySync.stop(); }
    renderAll();
  }
  function renderAll() { renderToday(); renderBoard(); renderJar(); renderMemories(); renderLists(); renderSets(); }

  /* ---------- today's note ----------
     Both ways now: Moh writes notes for Mariam (for_role 'her') and Mariam writes notes for
     Moh (for_role 'him'). Each of you sees the other's note on its day; the database hides
     future notes from the person they're for. */
  const forMe = () => (me && me.role === "him" ? "him" : "her");
  const forThem = () => (forMe() === "him" ? "her" : "him");
  async function renderToday() {
    const el = box("todayNote"); if (!el) return;
    if (!sb) { el.innerHTML = `<div class="tn-kicker">💌 Today's note</div><div class="tn-sealed"><div class="tn-msg">Coming soon 🩷</div></div>`; return; }
    if (!me) {
      el.innerHTML = `<div class="tn-kicker">💌 Today's note</div><div class="tn-sealed" data-login><span class="tn-env">💌</span><div class="tn-msg">A note is waiting for you…<span class="btn sm primary">Log in to open</span></div></div>`;
      el.querySelector("[data-login]").onclick = openLogin; return;
    }
    const today = torDate();
    const { data } = await sb.from("daily_notes").select("body, show_on").eq("show_on", today).eq("for_role", forMe()).maybeSingle();
    const from = other();
    const links = `<div class="tn-links"><button id="tnPast">past notes</button><button class="btn sm primary tn-write" id="tnWrite">✍️ Write notes</button></div>`;
    if (!data) {
      el.innerHTML = `<div class="tn-kicker"><span>💌 Today's note</span>${links}</div><div class="tn-sealed quiet"><span class="tn-env">🌙</span><div class="tn-msg">No new note today…<br>but worddd 🩷</div></div>`;
    } else if (store.get("cozy_note_opened", "") !== today) {
      el.innerHTML = `<div class="tn-kicker"><span>💌 From ${esc(from)}</span>${links}</div><div class="tn-sealed" id="tnOpen"><span class="tn-env">💌</span><div class="tn-msg">You have a new note!<span class="btn sm primary">Tap to open</span></div></div>`;
      box("tnOpen").onclick = () => {
        store.set("cozy_note_opened", today); sparkleSound(); renderToday();
        openModal("💌 Today's note", `<p class="letter-body">${esc(data.body)}</p><p class="letter-sign">— ${esc(from)} ♥</p>`, "letter");
      };
    } else {
      el.innerHTML = `<div class="tn-kicker"><span>💌 From ${esc(from)}</span>${links}</div><div class="tn-body">${esc(data.body)}</div>`;
    }
    box("tnPast").onclick = openPastNotes;
    box("tnWrite").onclick = openWriter;
  }
  async function openPastNotes() {
    openModal("📜 Past notes from " + esc(other()), `<div class="past-notes" id="pastList">Loading…</div>`, "wide");
    const { data } = await sb.from("daily_notes").select("show_on, body").eq("for_role", forMe()).lte("show_on", torDate()).order("show_on", { ascending: false }).limit(120);
    const el = box("pastList"); if (!el) return;
    el.innerHTML = (data || []).length ? data.map(n => `<div><small>${niceDate(n.show_on, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</small><p>${esc(n.body)}</p></div>`).join("") : "<p class='tz'>No notes yet 🩷</p>";
  }
  async function openWriter() {
    const today = torDate(), role = forThem(), them = other();
    let sel = today;
    openModal("✍️ Notes for " + esc(them), `
      <p class="tz" style="margin-top:0">Each note unlocks on its day (Toronto time). ${esc(them)} can't see future ones — the database hides them.</p>
      <div class="days-head">${["S", "M", "T", "W", "T", "F", "S"].map(d => `<span>${d}</span>`).join("")}</div>
      <div class="days" id="dayGrid"></div>
      <label class="w-jump">Later date <input type="date" id="wDate" min="${today}" max="9999-12-31"></label>
      <div class="w-label" id="wLabel"></div>
      <textarea class="field" id="wBody" maxlength="1500" placeholder="Write something sweet… (worddd 🩷)" style="min-height:130px"></textarea>
      <div class="mrow"><button class="btn primary" id="wSave">Save note 💌</button><button class="btn" id="wDel">Delete</button></div>
      <div class="w-msg" id="wMsg"></div>`, "wide");
    let notes = {};
    const load = async () => {
      const { data } = await sb.from("daily_notes").select("show_on, body").eq("for_role", role).gte("show_on", today).order("show_on").limit(400);
      notes = Object.fromEntries((data || []).map(n => [n.show_on, n.body]));
      draw();
    };
    const draw = () => {
      const g = box("dayGrid"); if (!g) return;
      const lead = new Date(today + "T12:00:00").getDay();
      g.innerHTML = "<span></span>".repeat(lead) + Array.from({ length: 35 - lead }, (_, i) => addDays(today, i)).map(d => `<button data-d="${d}" class="${notes[d] ? "has" : ""} ${d === sel ? "sel" : ""} ${d === today ? "today" : ""}">${+d.slice(8) === 1 || d === today ? `<small>${niceDate(d, { month: "short" })}</small>` : ""}${+d.slice(8)}</button>`).join("");
      g.querySelectorAll("button").forEach(b => b.onclick = () => { sel = b.dataset.d; draw(); });
      const n = Object.keys(notes).length;
      box("wLabel").innerHTML = `<b>${niceDate(sel, { weekday: "long", month: "long", day: "numeric" })}</b>${notes[sel] ? ` <span class="ok">saved ✓</span>` : ""}<span class="cnt">${n} upcoming note${n === 1 ? "" : "s"}</span>`;
      box("wDate").value = sel;
      box("wBody").value = notes[sel] || "";
    };
    box("wDate").onchange = () => { const v = box("wDate").value; if (v && v >= today) { sel = v; draw(); } };
    let msgT; const msg = t => { box("wMsg").textContent = t; clearTimeout(msgT); msgT = setTimeout(() => box("wMsg") && (box("wMsg").textContent = ""), 2500); };
    box("wSave").onclick = async () => {
      const body = box("wBody").value.trim(); if (!body) return;
      const { error } = await sb.from("daily_notes").upsert({ show_on: sel, body, for_role: role }, { onConflict: "show_on,for_role" });
      msg(error ? "Couldn't save: " + error.message : "Saved 💌");
      if (!error) { notes[sel] = body; draw(); renderToday(); sparkleSound(); }
    };
    twoTap(box("wDel"), "Sure?", async () => {
      await sb.from("daily_notes").delete().eq("show_on", sel).eq("for_role", role); delete notes[sel]; draw(); renderToday();
    });
    load();
  }

  /* ---------- note board ---------- */
  const BCOL = { pink: "#ffd6e7", lav: "#e6dcfa", mint: "#d4f5e2", butter: "#fff4c2", sky: "#d9efff" };
  let bColor = "pink", boardRows = [];
  const quick = () => ["wor" + "d".repeat(1 + Math.floor(Math.random() * 6)) + " 🩷", "i love you 💗", "miss you 🥺", "good morning ☀️", "goodnight 🌙"];
  async function renderBoard() {
    const el = box("boardBox"); if (!el) return;
    if (!sb || !me) { el.innerHTML = signinCard("Log in to leave each other notes 💌"); wireLogin(el); return; }
    el.innerHTML = `
      <div class="composer">
        <textarea id="bText" maxlength="500" placeholder="Leave ${other()} a little note…"></textarea>
        <div class="comp-row">
          <div class="colors">${Object.entries(BCOL).map(([k, c]) => `<button data-c="${k}" class="${k === bColor ? "sel" : ""}" style="background:${c}" aria-label="${k}"></button>`).join("")}</div>
          <button class="btn primary sm" id="bSend" style="margin-left:auto">Stick it 📌</button>
        </div>
        <div class="chips" id="bChips"></div>
      </div>
      <div class="board" id="boardList"><div class="tz">Loading notes…</div></div>`;
    el.querySelectorAll(".colors button").forEach(b => b.onclick = () => { bColor = b.dataset.c; el.querySelectorAll(".colors button").forEach(x => x.classList.toggle("sel", x === b)); });
    const chips = box("bChips");
    chips.innerHTML = quick().map(q => `<button>${esc(q)}</button>`).join("");
    chips.querySelectorAll("button").forEach(b => b.onclick = () => sendNote(b.textContent));
    box("bSend").onclick = () => { const t = box("bText").value.trim(); if (t) sendNote(t); };
    loadBoard();
  }
  async function sendNote(body) {
    const { error } = await sb.from("board").insert({ body, color: bColor });
    if (!error) { const t = box("bText"); if (t) t.value = ""; tone(880, .1, 0, "triangle", .05); tone(1320, .15, .07, "triangle", .05); loadBoard(); }
  }
  async function loadBoard() {
    if (!me) return;
    const { data } = await sb.from("board").select("*").order("created_at", { ascending: false }).limit(150);
    const prevTop = boardRows[0] && boardRows[0].id;
    boardRows = data || [];
    const list = box("boardList");
    if (list) {
      list.innerHTML = boardRows.length ? "" : `<div class="tz">No notes yet — be the first 💌</div>`;
      boardRows.forEach(n => {
        const d = document.createElement("div");
        d.className = "sticky" + (prevTop && n.id > prevTop ? " new" : "");
        d.style.background = BCOL[n.color] || BCOL.pink;
        d.innerHTML = `<div class="b"></div><div class="meta"><span>— ${esc(nameOf(n.author))} · ${ago(n.created_at)}</span>${n.author === me.id ? `<button class="x" aria-label="Delete">×</button>` : ""}</div>`;
        d.querySelector(".b").textContent = n.body;
        const x = d.querySelector(".x"); if (x) twoTap(x, "delete?", async () => { await sb.from("board").delete().eq("id", n.id); loadBoard(); });
        list.appendChild(d);
      });
    }
    updateUnread();
  }
  function updateUnread() {
    if (!me) return;
    if (window.cozyView && window.cozyView() === "us") store.set("cozy_board_seen", new Date().toISOString());
    const seen = store.get("cozy_board_seen", "1970-01-01");
    const unread = boardRows.some(n => n.author !== me.id && n.created_at > seen);
    document.querySelectorAll('[data-go="us"] .ndot').forEach(d => d.classList.toggle("on", unread));
  }
  function subscribeBoard() {
    if (boardChannel) { sb.removeChannel(boardChannel); boardChannel = null; }
    if (!sb || !me) return;
    boardChannel = sb.channel("board-live").on("postgres_changes", { event: "*", schema: "public", table: "board" }, payload => {
      loadBoard();
      if (payload.eventType === "INSERT" && payload.new.author !== me.id) { tone(988, .12, 0, "sine", .05); tone(1319, .2, .1, "sine", .05); }
    }).subscribe();
  }

  /* ---------- love jar ---------- */
  let reasons = [], lastReason = -1;
  const jarSVG = n => {
    const spots = [[34, 92], [52, 98], [70, 90], [42, 80], [60, 78], [30, 70], [50, 66], [70, 70], [40, 56], [62, 54], [50, 44], [34, 46], [68, 42], [52, 86]];
    const cols = ["#ff9ec4", "#e85d99", "#ffb3d1", "#d8c8f5", "#ff6b81"];
    const hearts = spots.slice(0, Math.min(n, spots.length)).map(([x, y], i) => `<path transform="translate(${x} ${y}) scale(1.1) rotate(${(i * 37) % 40 - 20})" d="M0 3 C -9 -4 -4 -10 0 -5 C 4 -10 9 -4 0 3Z" fill="${cols[i % cols.length]}" stroke="#4a2c3d" stroke-width="1.2"/>`).join("");
    return `<svg class="jar" id="jarSvg" viewBox="0 0 100 120" role="button" aria-label="Pick a reason"><rect x="30" y="4" width="40" height="13" rx="3" fill="#d8c8f5" stroke="#4a2c3d" stroke-width="3"/><path d="M30 17 h40 v7 c13 6 17 16 17 30 v44 c0 11-8 17-19 17 H32 c-11 0-19-6-19-17 V54 c0-14 4-24 17-30z" fill="rgba(226,244,255,.75)" stroke="#4a2c3d" stroke-width="3"/>${hearts}<path d="M24 40 q-4 20 0 50" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/></svg>`;
  };
  async function renderJar() {
    const el = box("jarBox"); if (!el) return;
    if (!sb || !me) { el.innerHTML = signinCard("Log in to open the jar 💗"); wireLogin(el); return; }
    const { data } = await sb.from("reasons").select("*").order("created_at");
    reasons = data || [];
    const him = me.role === "him";
    el.innerHTML = `<div class="jar-wrap">${jarSVG(reasons.length)}<div>
        <b>${reasons.length} reason${reasons.length === 1 ? "" : "s"} I love you</b>
        <p class="tz" style="margin:4px 0 8px">${him ? "Write reasons below — she taps the jar to pull one out." : "Tap the jar whenever you need one 💗"}</p>
        <button class="btn primary sm" id="jarPick" ${reasons.length ? "" : "disabled"}>Pull one out 💌</button></div></div>
      ${him ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700;font-size:.82rem">✍️ Add & manage reasons</summary>
        <div class="add-row" style="margin-top:8px"><input id="rIn" maxlength="300" placeholder="Because you…"><button class="btn sm primary" id="rAdd">Add</button></div>
        <ul class="items" id="rList">${reasons.map(r => `<li><span></span><button class="x" data-id="${r.id}">×</button></li>`).join("")}</ul></details>` : ""}`;
    const pick = () => {
      if (!reasons.length) return;
      let i = Math.floor(Math.random() * reasons.length); if (reasons.length > 1 && i === lastReason) i = (i + 1) % reasons.length; lastReason = i;
      const j = box("jarSvg"); j.classList.remove("shake"); void j.getBoundingClientRect(); j.classList.add("shake"); sparkleSound();
      setTimeout(() => openModal("💗 A reason I love you", `<div class="reason-paper">${esc(reasons[i].body)}</div><button class="btn primary" id="again">Another one 💌</button>`), 350);
      setTimeout(() => { const a = box("again"); if (a) a.onclick = pick; }, 400);
    };
    box("jarSvg").onclick = pick; box("jarPick").onclick = pick;
    if (him) {
      el.querySelectorAll("#rList li").forEach((li, k) => { li.querySelector("span").textContent = reasons[k].body; twoTap(li.querySelector(".x"), "?", async () => { await sb.from("reasons").delete().eq("id", reasons[k].id); renderJar(); }); });
      const add = async () => { const v = box("rIn").value.trim(); if (!v) return; await sb.from("reasons").insert({ body: v }); await renderJar(); const d = box("jarBox").querySelector("details"); if (d) d.open = true; };
      box("rAdd").onclick = add; box("rIn").onkeydown = e => { if (e.key === "Enter") add(); };
    }
  }

  /* ---------- memories ---------- */
  let mems = [], memUrls = {}, comments = {}, memAt = 0;
  // photo links last an hour: if the page was left open, get fresh ones before they run out
  const memFresh = () => { if (memAt && Date.now() - memAt > 50 * 60000 && document.visibilityState === "visible" && (box("memBox") || box("memDay"))) renderMemories(); };
  document.addEventListener("visibilitychange", memFresh);
  setInterval(memFresh, 5 * 60000);
  async function renderMemories() {
    const el = box("memBox"); if (!el) return;
    if (!sb || !me) { el.innerHTML = signinCard("Log in to see our memories 📸"); wireLogin(el); renderMemDay(); return; }
    const [{ data }, { data: cms }] = await Promise.all([
      sb.from("memories").select("*").order("happened_on", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }),
      sb.from("memory_comments").select("*").order("created_at")
    ]);
    mems = data || [];
    comments = {};
    (cms || []).forEach(c => (comments[c.memory_id] = comments[c.memory_id] || []).push(c));
    const paths = mems.map(m => m.photo_path).filter(Boolean);
    memUrls = {}; memAt = Date.now();
    if (paths.length) {
      const { data: urls } = await sb.storage.from("memories").createSignedUrls(paths, 3600);
      (urls || []).forEach(u => { if (u.signedUrl) memUrls[u.path] = u.signedUrl; });
    }
    const t = new Date(), md = `${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const otd = mems.filter(m => m.happened_on && m.happened_on.slice(5) === md && +m.happened_on.slice(0, 4) < t.getFullYear());
    el.innerHTML = `
      <div class="mem-head"><span class="tz" style="margin:0">${mems.length} memor${mems.length === 1 ? "y" : "ies"} 💞</span><button class="btn primary sm" id="memAdd">＋ Add a memory</button></div>
      ${otd.length ? `<div class="otd" data-id="${otd[0].id}">🕰️ On this day, ${t.getFullYear() - +otd[0].happened_on.slice(0, 4)} year${t.getFullYear() - +otd[0].happened_on.slice(0, 4) === 1 ? "" : "s"} ago: ${esc(otd[0].title)}</div>` : ""}
      <div class="mem-grid">${mems.length ? "" : `<div class="tz">No memories yet — add your first one! 📸</div>`}</div>`;
    const grid = el.querySelector(".mem-grid");
    mems.forEach(m => {
      const d = document.createElement("div"); d.className = "pola";
      const url = memUrls[m.photo_path];
      d.innerHTML = `<div class="ph" ${url ? `style="background-image:url('${url}')"` : ""}>${url ? "" : "💗"}</div><div class="t"></div><div class="d">${m.happened_on ? niceDate(m.happened_on, { month: "short", day: "numeric", year: "numeric" }) : ""}</div>`;
      d.querySelector(".t").textContent = m.title;
      d.onclick = () => openMemory(m);
      grid.appendChild(d);
    });
    const o = el.querySelector(".otd"); if (o) o.onclick = () => openMemory(otd[0]);
    box("memAdd").onclick = addMemory;
    renderMemDay();
  }

  /* ---------- memory of the day ----------
     Same pick all day (Toronto date) on every device. Each run through the list is shuffled
     with that run's number as the seed, so every memory shows once before any repeats. */
  function memOfDay(day) {
    const list = [...mems].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id));
    const n = list.length; if (!n) return null;
    let seed = Math.floor(day / n) + 1;
    const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list[day % n];
  }
  let memDayKey = "";
  function renderMemDay() {
    const el = box("memDay"); if (!el) return;
    if (!sb || !me) { memDayKey = ""; el.innerHTML = `<div class="tz">Log in to see today's memory 📸</div>`; return; }
    const today = torDate(), day = Math.floor(Date.parse(today + "T00:00:00Z") / 864e5);
    const m = memOfDay(day);
    memDayKey = today + ":" + mems.length;
    if (!m) { el.innerHTML = `<div class="tz">No memories yet. Add one on the Memories tab 📸</div>`; return; }
    const url = memUrls[m.photo_path];
    el.innerHTML = `<div class="md-pola" role="button" tabindex="0"><div class="ph${url ? "" : " empty"}">${url ? "" : "💗"}</div><div class="t"></div><div class="d">${m.happened_on ? niceDate(m.happened_on, { month: "short", day: "numeric", year: "numeric" }) : ""}</div></div>`;
    el.querySelector(".t").textContent = m.title;
    const p = el.firstChild;
    if (url) { const img = new Image(); img.onload = () => { if (img.naturalHeight) p.style.setProperty("--r", (img.naturalWidth / img.naturalHeight).toFixed(4)); p.querySelector(".ph").style.backgroundImage = `url('${url}')`; }; img.src = url; }
    p.onclick = () => openMemory(m); p.onkeydown = e => { if (e.key === "Enter") openMemory(m); };
  }
  const STICKERS = ["🥹", "😍", "🥰", "🫶", "😂"];
  function openMemory(m) {
    const url = memUrls[m.photo_path];
    openModal("📸 " + m.title, `${url ? `<img class="mem-big" src="${url}" alt="">` : ""}
      <p class="mem-meta">${m.happened_on ? niceDate(m.happened_on, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) + " · " : ""}added by ${esc(nameOf(m.author))}</p>
      <p class="letter-body" id="memCap" style="text-align:left"></p>
      <div class="cm-wrap">
        <div class="cm-top"><div class="cm-title">💌 Little notes <span id="cmCount"></span></div><div class="cm-stickers">${STICKERS.map(s => `<button type="button" data-s="${s}">${s}</button>`).join("")}</div></div>
        <div class="cm-list" id="cmList"></div>
        <div class="cm-row"><input id="cmIn" maxlength="300" placeholder="Leave ${other()} a little note…" autocomplete="off"><button class="btn primary sm" id="cmSend">Send 💌</button></div>
        <div class="err" id="cmErr"></div>
      </div>
      <div class="mrow"><button class="btn sec sm" id="memEdit">✏️ Edit</button><button class="btn sm" id="memDel">Delete memory</button></div>`, "wide mem-view");
    box("memCap").textContent = m.caption || "";
    drawComments(m.id);
    const inp = box("cmIn");
    document.querySelectorAll(".cm-stickers button").forEach(b => b.onclick = () => { inp.value = (inp.value + b.dataset.s).slice(0, 300); inp.focus(); });
    const send = async () => {
      const body = inp.value.trim(); if (!body) return;
      box("cmSend").disabled = true; box("cmErr").textContent = "";
      const { data, error } = await sb.from("memory_comments").insert({ memory_id: m.id, body }).select().single();
      if (box("cmSend")) box("cmSend").disabled = false;
      if (error) { if (box("cmErr")) box("cmErr").textContent = "Couldn't send that 🥺 try again"; return; }
      (comments[m.id] = comments[m.id] || []).push(data);
      inp.value = ""; drawComments(m.id, true); sparkleSound();
      const h = document.createElement("span"); h.className = "cm-heart"; h.textContent = "💗";
      box("cmSend").parentNode.appendChild(h); setTimeout(() => h.remove(), 1000);
    };
    box("cmSend").onclick = send;
    inp.onkeydown = e => { if (e.key === "Enter") send(); };
    box("memEdit").onclick = () => memoryForm(m);
    twoTap(box("memDel"), "Sure? Tap again", async () => {
      if (m.photo_path) await sb.storage.from("memories").remove([m.photo_path]);
      await sb.from("memories").delete().eq("id", m.id); closeModal(); renderMemories();
    });
  }
  function drawComments(id, justSent) {
    const list = box("cmList"); if (!list) return;
    const cs = comments[id] || [];
    box("cmCount").textContent = cs.length ? cs.length : "";
    list.innerHTML = cs.length ? "" : `<div class="cm-empty">No notes yet. Say something sweet 🥹</div>`;
    cs.forEach((c, i) => {
      const mine = me && c.author === me.id;
      const d = document.createElement("div");
      d.className = `cm ${mine ? "mine" : ""} ${roles[c.author] === "him" ? "him" : "her"}${justSent && i === cs.length - 1 ? " new" : ""}`;
      d.innerHTML = `<div class="cm-meta">${roles[c.author] === "him" ? "💙" : "🩷"} ${esc(nameOf(c.author))} · ${ago(c.created_at)}${mine ? ` <button class="cm-x" type="button" title="Delete">×</button>` : ""}</div><div class="cm-body"></div>`;
      d.querySelector(".cm-body").textContent = c.body;
      const x = d.querySelector(".cm-x");
      if (x) twoTap(x, "delete?", async () => {
        const { error } = await sb.from("memory_comments").delete().eq("id", c.id);
        if (error) return;
        comments[id] = (comments[id] || []).filter(k => k.id !== c.id);
        drawComments(id);
      });
      list.appendChild(d);
    });
    list.scrollTop = list.scrollHeight;
  }
  const shrink = (file, max = 1600) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => { URL.revokeObjectURL(img.src); b ? res(b) : rej(new Error("photo")); }, "image/jpeg", 0.85);
    };
    img.onerror = () => rej(new Error("photo"));
    img.src = URL.createObjectURL(file);
  });
  function addMemory() { memoryForm(null); }
  // add (m = null) or edit an existing memory; photo can be kept, replaced or removed
  function memoryForm(m) {
    let file = null, dropPhoto = false;
    const oldUrl = m && memUrls[m.photo_path];
    openModal(m ? "✏️ Edit memory" : "📸 New memory", `
      <label class="drop-zone" id="memDrop" ${oldUrl ? `style="background-image:url('${oldUrl}')"` : ""}>${oldUrl ? "" : "📷 Tap, drop or paste a photo"}<input type="file" accept="image/*" id="memFile" hidden></label>
      ${oldUrl ? `<button class="linkish" id="memNoPhoto" type="button">Remove photo</button>` : ""}
      <input class="field" id="memTitle" maxlength="80" placeholder="Title (e.g. Sunset at Our Spot)">
      <input class="field" type="date" id="memDate" max="9999-12-31" value="${m ? m.happened_on || "" : torDate()}">
      <textarea class="field" id="memText" maxlength="500" placeholder="What happened? 💭"></textarea>
      <div class="err" id="memErr"></div>
      <button class="btn primary" id="memSave">${m ? "Save changes 💞" : "Save memory 💞"}</button>`, "wide");
    if (m) { box("memTitle").value = m.title; box("memText").value = m.caption || ""; }
    const zone = box("memDrop"), label = t => { if (zone.firstChild && zone.firstChild.nodeType === 3) zone.firstChild.textContent = t; else zone.insertBefore(document.createTextNode(t), zone.firstChild); };
    if (box("memNoPhoto")) box("memNoPhoto").onclick = () => {
      file = null; dropPhoto = true; zone.style.backgroundImage = ""; label("📷 Tap, drop or paste a photo"); box("memNoPhoto").remove();
    };
    box("memFile").onchange = e => {
      file = e.target.files[0]; if (!file) return; dropPhoto = false;
      zone.style.backgroundImage = `url(${URL.createObjectURL(file)})`; label("");
      const picked = file;
      if (window.cozyPhotoDate) cozyPhotoDate(picked).then(d => { const el = box("memDate"); if (d && el && file === picked) { el.value = d; el.classList.add("autofilled"); setTimeout(() => el.classList.remove("autofilled"), 1200); } });
    };
    box("memSave").onclick = async () => {
      const title = box("memTitle").value.trim(); if (!title) { box("memErr").textContent = "Give it a little title 🩷"; return; }
      box("memSave").disabled = true; box("memErr").textContent = "Saving…";
      try {
        let photo_path = m ? m.photo_path : null;
        if (file) {
          const blob = await shrink(file);
          photo_path = `${me.id}/${Date.now()}.jpg`;
          const { error } = await sb.storage.from("memories").upload(photo_path, blob, { contentType: "image/jpeg" });
          if (error) throw error;
        } else if (dropPhoto) photo_path = null;
        const row = { title, caption: box("memText").value.trim() || null, happened_on: box("memDate").value || null, photo_path };
        const { error } = m ? await sb.from("memories").update(row).eq("id", m.id) : await sb.from("memories").insert(row);
        if (error) throw error;
        if (m && m.photo_path && m.photo_path !== photo_path) await sb.storage.from("memories").remove([m.photo_path]);
        closeModal(); sparkleSound(); renderMemories();
      } catch (err) {
        const e = box("memErr"); if (e) e.textContent = "Couldn't save: " + (err.message || "try again");
        const s = box("memSave"); if (s) s.disabled = false;
      }
    };
  }

  /* ---------- bucket list & watchlist ---------- */
  let listTab = "bucket";
  async function renderLists() {
    const el = box("listBox"); if (!el) return;
    if (!sb || !me) { el.innerHTML = signinCard("Log in to see our lists 📝"); wireLogin(el); return; }
    const { data } = await sb.from("list_items").select("*").eq("list", listTab).order("created_at");
    const items = data || [], open = items.filter(i => !i.done), done = items.filter(i => i.done).sort((a, b) => (b.done_at || "").localeCompare(a.done_at || ""));
    el.innerHTML = `
      <div class="seg2"><button data-l="bucket" class="${listTab === "bucket" ? "active" : ""}">🌍 Bucket list</button><button data-l="watch" class="${listTab === "watch" ? "active" : ""}">🍿 Watchlist</button></div>
      <div class="add-row"><input id="liIn" maxlength="200" placeholder="${listTab === "bucket" ? "Something to do together…" : "A movie or show to watch…"}"><button class="btn primary sm" id="liAdd">Add</button></div>
      <ul class="items" id="liOpen"></ul>
      ${done.length ? `<div class="done-h" id="doneH">✅ Done together (${done.length}) ▾</div><ul class="items" id="liDone" ${store.get("cozy_done_open", false) ? "" : "hidden"}></ul>` : ""}`;
    const row = i => {
      const li = document.createElement("li"); if (i.done) li.className = "done";
      li.innerHTML = `<button class="ck" aria-label="Done">${i.done ? "✓" : ""}</button><span></span><small class="by">${i.done && i.done_at ? niceDate(i.done_at.slice(0, 10), { month: "short", day: "numeric" }) : esc(nameOf(i.author))}</small><button class="x" aria-label="Delete">×</button>`;
      li.querySelector("span").textContent = i.body;
      li.querySelector(".ck").onclick = async () => { await sb.from("list_items").update({ done: !i.done, done_at: i.done ? null : new Date().toISOString() }).eq("id", i.id); if (!i.done) { sparkleSound(); document.dispatchEvent(new CustomEvent("cozy:cheer", { detail: "one" })); } renderLists(); };
      twoTap(li.querySelector(".x"), "?", async () => { await sb.from("list_items").delete().eq("id", i.id); renderLists(); });
      return li;
    };
    open.forEach(i => box("liOpen").appendChild(row(i)));
    if (!open.length) box("liOpen").innerHTML = `<li style="justify-content:center;color:var(--muted)">Nothing here yet ✨</li>`;
    done.forEach(i => box("liDone").appendChild(row(i)));
    const dh = box("doneH"); if (dh) dh.onclick = () => { const l = box("liDone"); l.hidden = !l.hidden; store.set("cozy_done_open", !l.hidden); };
    el.querySelectorAll(".seg2 button").forEach(b => b.onclick = () => { listTab = b.dataset.l; renderLists(); });
    const add = async () => { const v = box("liIn").value.trim(); if (!v) return; await sb.from("list_items").insert({ list: listTab, body: v }); renderLists(); };
    box("liAdd").onclick = add; box("liIn").onkeydown = e => { if (e.key === "Enter") add(); };
  }

  /* ---------- LEGO wishlist & collection ---------- */
  let setTab = "want";
  const setImg = n => { if (!n) return null; const s = n.trim(); return `https://images.brickset.com/sets/images/${s.includes("-") ? s : s + "-1"}.jpg`; };
  async function renderSets() {
    const el = box("setBox"); if (!el) return;
    if (!sb || !me) { el.innerHTML = signinCard("Log in to see the LEGO shelf 🧱"); wireLogin(el); return; }
    const { data } = await sb.from("lego_sets").select("*").eq("status", setTab).order("created_at", { ascending: false });
    const sets = data || [];
    el.innerHTML = `
      <div class="seg2"><button data-s="want" class="${setTab === "want" ? "active" : ""}">🎁 Wishlist</button><button data-s="have" class="${setTab === "have" ? "active" : ""}">🧱 Collection</button></div>
      ${setTab === "want" && me.role === "him" ? `<p class="tz" style="text-align:left;margin-top:0">🤫 Psst — gift ideas for Mariam.</p>` : ""}
      <div class="add-row"><input id="sNum" maxlength="20" placeholder="Set #" style="flex:0 0 96px"><input id="sName" maxlength="120" placeholder="${setTab === "want" ? "A set you'd love…" : "A set you've built…"}"><button class="btn primary sm" id="sAdd">Add</button></div>
      <div class="sets" id="setGrid">${sets.length ? "" : `<div class="tz">${setTab === "want" ? "Add sets you're dreaming about 🎁" : "Log the sets you've built 🧱"}</div>`}</div>`;
    sets.forEach(s => {
      const d = document.createElement("div"); d.className = "set";
      const img = setImg(s.set_num);
      d.innerHTML = `<div class="img">${img ? `<img src="${img}" alt="" loading="lazy">` : "🧱"}</div><b></b><small>${s.set_num ? "#" + esc(s.set_num) : ""}</small><div class="row2">${s.status === "want" ? `<button class="btn sm mint" data-got>Got it! 🎉</button>` : ""}<button class="btn sm" data-x>×</button></div>`;
      d.querySelector("b").textContent = s.name;
      const im = d.querySelector("img"); if (im) im.onerror = () => { im.parentElement.textContent = "🧱"; };
      const got = d.querySelector("[data-got]"); if (got) got.onclick = async () => { await sb.from("lego_sets").update({ status: "have" }).eq("id", s.id); sparkleSound(); renderSets(); };
      twoTap(d.querySelector("[data-x]"), "?", async () => { await sb.from("lego_sets").delete().eq("id", s.id); renderSets(); });
      box("setGrid").appendChild(d);
    });
    el.querySelectorAll(".seg2 button").forEach(b => b.onclick = () => { setTab = b.dataset.s; renderSets(); });
    const add = async () => { const name = box("sName").value.trim(); if (!name) return; await sb.from("lego_sets").insert({ name, set_num: box("sNum").value.trim() || null, status: setTab }); renderSets(); };
    box("sAdd").onclick = add; box("sName").onkeydown = e => { if (e.key === "Enter") add(); };
  }

  /* ---------- refresh when switching tabs ---------- */
  document.addEventListener("cozy:view", e => {
    if (!me) return;
    const v = e.detail;
    if (v === "us") { loadBoard(); renderJar(); }
    if (v === "memories") renderMemories();
    if (v === "lists") renderLists();
    if (v === "play") renderSets();
    if (v === "home") { renderToday(); if (memDayKey && !memDayKey.startsWith(torDate())) renderMemDay(); }
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && me) { renderToday(); loadBoard(); if (memDayKey && !memDayKey.startsWith(torDate())) renderMemDay(); } });

  if (sb) {
    sb.auth.onAuthStateChange((_evt, session) => { setTimeout(() => onSession(session), 0); });
  } else renderAll();
  window.cozyLogin = openLogin;
})();
