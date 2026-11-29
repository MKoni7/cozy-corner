/* Pixel pet: adopt, feed, pet, play. Stats drift down over time so she comes back. */
(() => {
  const el = document.getElementById("petBox"); if (!el || !window.PETS) return;
  const SNACKS = ["🍓", "🥟", "🍙", "🧁", "🥕", "🍡"];
  const NAMES = ["Mochi", "Boba", "Dumpling", "Bao", "Momo", "Taro", "Sesame", "Peach", "Tofu", "Lychee"];
  const clamp = v => Math.max(0, Math.min(100, v));
  const load = () => store.get("cozy_pet", null);
  const save = p => store.set("cozy_pet", p);
  const level = p => 1 + Math.floor((p.xp || 0) / 30);
  const asleep = () => { const h = new Date().getHours(); return h >= 23 || h < 7; };
  const accessory = p => window.COZY_THEME_ACC || (level(p) >= 8 ? "👑" : level(p) >= 5 ? "🌸" : level(p) >= 3 ? "🎀" : "");
  let feeding = false, sayIdx = 0;

  function tick(p) {
    const now = Date.now(), h = Math.max(0, (now - (p.t || now)) / 3600e3);
    p.full = clamp(p.full - h * 4); p.love = clamp(p.love - h * 2.5); p.t = now;
    if (p.lastDay !== dayNum()) { p.lastDay = dayNum(); p.days = (p.days || 0) + 1; p.love = clamp(p.love + 10); }
    return p;
  }
  function mood(p) {
    if (asleep()) return "sleep";
    if (p.full < 30) return "hungry";
    if (p.love < 30) return "lonely";
    if (p.love > 75 && p.full > 60) return "love";
    return "happy";
  }
  function line(p) {
    const n = p.name, her = CONFIG.herName || "you";
    const L = {
      sleep: [`${n} is fast asleep… shh 💤`, `zzz… ${n} is dreaming of ${SNACKS[sayIdx % SNACKS.length]}`],
      hungry: [`${n} is hungry! Feed me? 🍓`, `*tummy rumble* 🥺`],
      lonely: [`${n} missed you so much 🥺`, `Pet me pleaseee 🩷`],
      love: [`${n} loves you worddd 🩷`, `${n} is the happiest when you're here!`, `${n} says: worddddd 💗`],
      happy: [`Hi ${her}! 🌸`, `${n} wants to play! 🧶`, `Did you drink water today? 💧`, `${n} thinks you're the cutest`]
    }[mood(p)];
    return L[sayIdx % L.length];
  }
  const fx = (txt, n = 1) => roam.fx(txt, n);
  const moodChip = { sleep: "💤 sleepy", hungry: "🥺 hungry", lonely: "🥺 lonely", love: "🥰 in love", happy: "😊 happy" };

  /* ---------- the pet wanders the whole screen ---------- */
  const roam = (() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const S = 64;
    let root = null, body, bubble, x = 0, y = 0, timer = 0, sayT = 0, key = "", sleeping = false, drag = null;
    const bounds = () => {
      const vw = document.documentElement.clientWidth, vh = innerHeight, mob = vw <= 880;
      return { x0: 6, x1: vw - S - 6, y0: mob ? 70 : 56, y1: vh - S - (mob ? 96 : 10) };
    };
    const clampXY = (tx, ty) => { const b = bounds(); return [Math.min(Math.max(tx, b.x0), b.x1), Math.min(Math.max(ty, b.y0), b.y1)]; };
    const place = ms => { root.style.transitionDuration = ms + "ms"; root.style.transform = `translate(${x}px, ${y}px)`; };
    const here = () => { const r = root.getBoundingClientRect(); x = r.left; y = r.top; };
    function walkTo(tx, ty, speed = 70, then) {
      if (!root) return;
      clearTimeout(timer); here(); place(0);
      [tx, ty] = clampXY(tx, ty);
      const ms = Math.max(250, Math.hypot(tx - x, ty - y) / speed * 1000);
      root.classList.toggle("left", tx < x);
      x = tx; y = ty;
      requestAnimationFrame(() => { root.classList.add("walking"); place(ms); });
      timer = setTimeout(() => { root.classList.remove("walking"); then ? then() : schedule(); }, ms + 20);
    }
    function schedule(delay) {
      clearTimeout(timer);
      if (!root || sleeping || reduce || drag) return;
      timer = setTimeout(wander, delay ?? 2500 + Math.random() * 5500);
    }
    function wander() {
      if (document.hidden) return schedule(5000);
      const b = bounds();
      walkTo(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0));
      if (Math.random() < 0.3) { const p = load(); if (p) { sayIdx++; say(line(p)); } }
    }
    let edging = false;
    function edge() {
      if (!root || !bubble.classList.contains("on")) { edging = false; return; }
      edging = true;
      const vw = document.documentElement.clientWidth, r = root.getBoundingClientRect();
      const half = (bubble.offsetWidth - r.width) / 2 + 6;
      bubble.classList.toggle("l", r.left < half); bubble.classList.toggle("r", r.right > vw - half);
      requestAnimationFrame(edge);
    }
    function say(t) {
      if (!root || !t) return;
      bubble.textContent = t;
      bubble.classList.add("on"); if (!edging) edge();
      clearTimeout(sayT); sayT = setTimeout(() => bubble.classList.remove("on"), 3400);
    }
    function onDown(e) {
      if (e.button > 0) return;
      here(); place(0);
      drag = { sx: e.clientX, sy: e.clientY, ox: x, oy: y, moved: false };
      root.setPointerCapture(e.pointerId); clearTimeout(timer); root.classList.remove("walking");
    }
    function onMove(e) {
      if (!drag) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved) { drag.moved = true; root.classList.add("dragging"); say("wheee! 🎈"); }
      [x, y] = clampXY(drag.ox + dx, drag.oy + dy); place(0);
    }
    function onUp() {
      if (!drag) return;
      const moved = drag.moved; drag = null; root.classList.remove("dragging");
      if (moved) schedule(4000); else { act("pet"); schedule(); }
    }
    function make() {
      root = document.createElement("div");
      root.className = "pet-roam"; root.setAttribute("role", "button"); root.title = "Pet me! (or drag me around)";
      root.innerHTML = `<span class="pet-bubble"></span><span class="pet-body"></span><span class="pet-zz">z z</span>`;
      body = root.querySelector(".pet-body"); bubble = root.querySelector(".pet-bubble");
      root.addEventListener("pointerdown", onDown); root.addEventListener("pointermove", onMove);
      root.addEventListener("pointerup", onUp); root.addEventListener("pointercancel", onUp);
      document.body.appendChild(root);
      // first appearance: hop out of the pet card
      const r = el.getBoundingClientRect(), b = bounds();
      [x, y] = r.bottom > 0 && r.top < innerHeight ? clampXY(r.left + 20, r.bottom - S - 10) : [b.x1, b.y1];
      place(0);
      addEventListener("resize", () => { if (!root) return; [x, y] = clampXY(x, y); place(0); });
      document.addEventListener("visibilitychange", () => { if (!document.hidden && !sleeping) schedule(1500); });
      schedule(1500);
    }
    return {
      update(p, m) {
        if (!root) make();
        const k = p.type + "|" + accessory(p) + "|" + m;
        if (k !== key) {
          key = k;
          const acc = accessory(p);
          body.innerHTML = petSVG(p.type) + (acc ? `<span class="pet-acc">${acc}</span>` : "");
          root.classList.toggle("sleep", m === "sleep");
          root.setAttribute("aria-label", p.name);
        }
        if (m === "sleep" && !sleeping) { sleeping = true; const b = bounds(); walkTo(b.x1, b.y1, 45, () => {}); }
        else if (m !== "sleep" && sleeping) { sleeping = false; schedule(800); }
      },
      remove() { if (root) { root.remove(); root = null; key = ""; clearTimeout(timer); } },
      say,
      fx(txt, n = 1) {
        if (!root) return;
        for (let i = 0; i < n; i++) {
          const s = document.createElement("span"); s.className = "pet-fx"; s.textContent = txt;
          s.style.left = 10 + Math.random() * 60 + "%"; s.style.top = -10 + Math.random() * 30 + "%"; s.style.animationDelay = i * 0.12 + "s";
          root.appendChild(s); setTimeout(() => s.remove(), 1500);
        }
      },
      call() {
        const r = el.getBoundingClientRect();
        walkTo(r.left + r.width / 2 - S / 2, r.top - S + 14, 220, () => { say("I'm here! 🩷"); schedule(6000); });
      },
      zoomies(n = 4) {
        if (!root || sleeping) return;
        const b = bounds();
        walkTo(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0), 320, () => n > 1 ? this.zoomies(n - 1) : schedule());
      }
    };
  })();

  function render() {
    let p = load();
    if (!p) {
      roam.remove();
      el.innerHTML = `<div class="pet-head"><span>🐾 Your pet</span></div><div class="egg"><span>🥚</span><div class="egg-msg">A little friend is waiting to be adopted!<button class="btn primary sm" id="adoptBtn">Meet them 💗</button></div></div>`;
      el.querySelector("#adoptBtn").onclick = openAdopt; return;
    }
    p = tick(p); store.set("cozy_pet", p, true); // decay is recalculated on every device, so don't sync it
    const m = mood(p);
    el.innerHTML = `
      <div class="pet-head">
        <span class="pet-name"><span class="pet-mini">${petSVG(p.type)}</span><b>${esc(p.name)}</b><span class="pet-day">day ${p.days || 1}</span></span>
        <span class="pet-head-r"><span class="pet-mood">${moodChip[m]}</span><span class="lv">LV ${level(p)}</span></span>
      </div>
      <div class="pet-bars">
        <div class="bar" title="Full: ${Math.round(p.full)}%">🍓<i style="--v:${p.full}%;--c:#ffb38a"></i></div>
        <div class="bar" title="Love: ${Math.round(p.love)}%">💗<i style="--v:${p.love}%;--c:#ff9ec4"></i></div>
      </div>
      <div class="pet-btns">${feeding
        ? `<div class="snacks">${SNACKS.map(s => `<button data-s="${s}" title="Feed ${s}">${s}</button>`).join("")}</div>`
        : `<button class="btn sm primary" data-a="feed">🍓 Feed</button><button class="btn sm sec" data-a="play">🧶 Play</button><button class="btn sm" data-a="pet">💗 Pet</button><button class="btn sm" data-a="call" title="Call ${esc(p.name)} over">🏠</button>`}</div>`;
    el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => act(b.dataset.a));
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { feeding = false; act("eat", b.dataset.s); });
    roam.update(p, m);
  }
  function act(a, snack) {
    const p = tick(load()); if (!p) return;
    const before = level(p);
    if (a === "feed") { feeding = true; render(); return; }
    if (a === "call") { roam.call(); return; }
    if (a === "eat") { p.full = clamp(p.full + 22); p.xp = (p.xp || 0) + 2; save(p); render(); fx(snack, 2); roam.say(`yum ${snack}!`); tone(520, .06, 0, "square", .03); tone(660, .06, .1, "square", .03); }
    if (a === "pet") { p.love = clamp(p.love + 6); p.xp = (p.xp || 0) + 1; save(p); sayIdx++; render(); fx(asleep() ? "💤" : "💗", 3); roam.say(line(p)); tone(880, .12, 0, "sine", .04); }
    if (a === "play") { p.love = clamp(p.love + 12); p.full = clamp(p.full - 4); p.xp = (p.xp || 0) + 3; save(p); sayIdx++; render(); fx("🧶"); fx("✨", 2); roam.zoomies(); tone(700, .08, 0, "triangle", .05); tone(1050, .1, .08, "triangle", .05); }
    if (level(p) > before) { sparkleSound(); setTimeout(() => openModal("🎉 Level up!", `<div style="font-size:3rem">${accessory(p) || "⭐"}</div><p>${esc(p.name)} reached level ${level(p)}!${level(p) === 3 ? " They earned a little bow 🎀" : level(p) === 5 ? " They earned a flower 🌸" : level(p) === 8 ? " They earned a crown 👑" : ""}</p>`), 400); }
  }
  function openAdopt() {
    const keys = Object.keys(PETS);
    let sel = CONFIG.petPick && PETS[CONFIG.petPick] ? CONFIG.petPick : null;
    openModal("🐾 Adopt a friend", `
      <p>Pick the little friend who'll live on your Cozy Corner 🩷</p>
      <div class="adopt-grid" id="adoptGrid">${keys.map(k => `<button data-k="${k}" class="${k === sel ? "sel" : ""}">${petSVG(k)}${PETS[k].name}</button>`).join("")}</div>
      <input class="adopt-name" id="petName" maxlength="16" placeholder="Name them… (${NAMES[Math.floor(Math.random() * NAMES.length)]}?)">
      <button class="btn primary" id="adoptGo" ${sel ? "" : "disabled"}>Adopt 💗</button>`, "wide");
    document.querySelectorAll("#adoptGrid button").forEach(b => b.onclick = () => {
      sel = b.dataset.k; document.querySelectorAll("#adoptGrid button").forEach(x => x.classList.toggle("sel", x === b));
      document.getElementById("adoptGo").disabled = false; tone(900, .05, 0, "square", .02);
    });
    document.getElementById("adoptGo").onclick = () => {
      if (!sel) return;
      const name = document.getElementById("petName").value.trim() || document.getElementById("petName").placeholder.match(/… \((.+)\?\)/)[1];
      save({ type: sel, name, full: 80, love: 85, xp: 0, t: Date.now(), born: dayNum(), lastDay: dayNum(), days: 1 });
      closeModal(); sparkleSound(); render();
      setTimeout(() => fx("💗", 4), 100);
    };
  }
  document.addEventListener("cozy:care", () => { const p = load(); if (!p) return; tick(p); p.love = clamp(p.love + 5); p.xp = (p.xp || 0) + 1; save(p); render(); });
  render();
  setInterval(() => { if (!feeding) render(); }, 60000);
  document.addEventListener("cozy:sync", e => { if (e.detail.includes("cozy_pet") && !feeding) render(); });
  window.cozyPetRender = render;
})();
