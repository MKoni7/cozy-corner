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
  const fx = (txt, n = 1) => {
    const stage = el.querySelector(".pet-stage"); if (!stage) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span"); s.className = "pet-fx"; s.textContent = txt;
      s.style.left = 25 + Math.random() * 50 + "%"; s.style.top = 20 + Math.random() * 30 + "%"; s.style.animationDelay = i * 0.12 + "s";
      stage.appendChild(s); setTimeout(() => s.remove(), 1500);
    }
  };

  function render() {
    let p = load();
    if (!p) {
      el.innerHTML = `<div class="pet-head"><span>🐾 Your pet</span></div><div class="egg"><span>🥚</span><div class="egg-msg">A little friend is waiting to be adopted!<button class="btn primary sm" id="adoptBtn">Meet them 💗</button></div></div>`;
      el.querySelector("#adoptBtn").onclick = openAdopt; return;
    }
    p = tick(p); store.set("cozy_pet", p, true); // decay is recalculated on every device, so don't sync it
    const m = mood(p), acc = accessory(p);
    el.innerHTML = `
      <div class="pet-head"><span>${esc(p.name)} <span style="color:var(--muted);font-weight:600">· day ${p.days || 1}</span></span><span class="lv">LV ${level(p)}</span></div>
      <div class="pet-main">
        <div class="pet-stage ${m === "sleep" ? "sleep" : ""}" title="Pet ${esc(p.name)}"><span class="pet-body">${petSVG(p.type)}${acc ? `<span class="pet-acc">${acc}</span>` : ""}</span>${m === "sleep" ? `<span class="pet-zz">z z</span>` : ""}</div>
        <div class="pet-side">
          <div class="pet-say">${esc(line(p))}</div>
          <div class="bar">🍓<i style="--v:${p.full}%;--c:#ffb38a"></i></div>
          <div class="bar">💗<i style="--v:${p.love}%;--c:#ff9ec4"></i></div>
          <div class="pet-btns" id="petBtns">${feeding
            ? `<div class="snacks">${SNACKS.map(s => `<button data-s="${s}">${s}</button>`).join("")}</div>`
            : `<button class="btn sm primary" data-a="feed">Feed</button><button class="btn sm sec" data-a="play">Play</button><button class="btn sm" data-a="pet">Pet</button>`}</div>
        </div>
      </div>`;
    el.querySelector(".pet-stage").onclick = () => act("pet");
    el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => act(b.dataset.a));
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { feeding = false; act("eat", b.dataset.s); });
  }
  function act(a, snack) {
    const p = tick(load()); if (!p) return;
    const before = level(p);
    if (a === "feed") { feeding = true; render(); return; }
    if (a === "eat") { p.full = clamp(p.full + 22); p.xp = (p.xp || 0) + 2; save(p); render(); fx(snack, 2); tone(520, .06, 0, "square", .03); tone(660, .06, .1, "square", .03); }
    if (a === "pet") { p.love = clamp(p.love + 6); p.xp = (p.xp || 0) + 1; save(p); sayIdx++; render(); fx(asleep() ? "💤" : "💗", 3); tone(880, .12, 0, "sine", .04); }
    if (a === "play") { p.love = clamp(p.love + 12); p.full = clamp(p.full - 4); p.xp = (p.xp || 0) + 3; save(p); sayIdx++; render(); fx("🧶"); fx("✨", 2); tone(700, .08, 0, "triangle", .05); tone(1050, .1, .08, "triangle", .05); }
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
