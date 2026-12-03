/* Pixel pet: adopt, feed, pet, play. Stats drift down over time so she comes back. */
(() => {
  const el = document.getElementById("petBox"); if (!el || !window.PETS) return;
  const SNACKS = ["🍓", "🥟", "🍙", "🧁", "🥕", "🍡"];
  const NAMES = ["Mochi", "Boba", "Dumpling", "Bao", "Momo", "Taro", "Sesame", "Peach", "Tofu", "Lychee"];
  const clamp = v => Math.max(0, Math.min(100, v));
  const load = () => { const p = store.get("cozy_pet", null); if (p && p.type === "frog") p.type = "fox"; return p; }; // Froggy was replaced by Fox
  const save = p => store.set("cozy_pet", p);
  const level = p => 1 + Math.floor((p.xp || 0) / 30);
  // night time = asleep, unless she woke them up (this device only)
  // once woken, they stay up while she keeps playing; after IDLE_MS with no interaction they doze off again
  const WAKE_KEY = "cozy_pet_wake", IDLE_MS = 5 * 60e3;
  const wakeUntil = () => { try { return +localStorage.getItem(WAKE_KEY) || 0; } catch { return 0; } };
  const night = () => { const h = new Date().getHours(); return h >= 23 || h < 7; };
  const asleep = () => night() && Date.now() > wakeUntil();
  const stayAwake = () => { if (night() && !asleep()) try { localStorage.setItem(WAKE_KEY, Date.now() + IDLE_MS); } catch {} };
  let nudges = 0, nudgeT = 0;
  const accessory = p => window.COZY_THEME_ACC || (level(p) >= 8 ? "👑" : level(p) >= 5 ? "🌸" : level(p) >= 3 ? "🎀" : "");
  let feeding = false, sayIdx = 0, lastLine = "";
  const petSize = p => Math.min(69, 42 + (level(p) - 1) * 3); // grows a little wider every level up to 10 (and taller once it has a body)
  const GLOW = { 2: "rosy cheeks", 3: "a little bow 🎀", 4: "a little body with legs, and sparkly eyes ✨", 5: "a flower 🌸", 6: "a heart mark 💗", 7: "arms, longer legs and a soft glow", 8: "a crown 👑", 9: "twinkles ✨", 10: "a golden outline 🌟" };
  function levelUp(p, delay = 400) {
    const L = level(p), n = esc(p.name), acc = accessory(p);
    const what = L <= 10 ? `${n} grew a little bigger and got ${GLOW[L] || "even cuter"}!` : `${n} is fully grown and glowing 🌟 Keep spoiling them!`;
    sparkleSound();
    setTimeout(() => openModal("🎉 Level up!", `<div class="lvup"><span class="lvup-pet" style="--ps:${Math.round(petSize(p) * 1.5)}px">${petSVG(p.type, { level: L })}${acc ? `<span class="pet-acc">${acc}</span>` : ""}</span></div><p><b>Level ${L}!</b> ${what}</p>${L < 10 ? `<p class="lvup-next">Next at level ${L + 1}: ${GLOW[L + 1]}</p>` : ""}`), delay);
  }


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
    const n = p.name, her = CONFIG.greetName || CONFIG.herName || "you", snack = SNACKS[Math.floor(Math.random() * SNACKS.length)];
    const L = {
      sleep: [`${n} is fast asleep… shh 💤`, `zzz… dreaming of ${snack}`, `*tiny snore* 💤`, `mmm… ${her}… 😴`, `zzz… 🌙`, `*sleepy wiggle* 💤`],
      hungry: [`${n} is hungry! Feed me? 🍓`, `*tummy rumble* 🥺`, `snack pleaseee? ${snack}`, `I could eat a whole ${snack}`, `feed me and I'll love you forever 🥺`, `is it snack time yet? 🍙`, `my tummy says hi 🫃`],
      lonely: [`${n} missed you so much 🥺`, `Pet me pleaseee 🩷`, `where did you go? 🥺`, `stay with me a bit? 💗`, `I was waiting for you 🐾`, `hug? 🫂`, `don't leave again ok? 🥺`],
      love: [`${n} loves you worddd 🩷`, `happiest when you're here! 💕`, `${n} says: worddddd 💗`, `you're my favourite person 💕`, `I love you to the moon 🌙`, `best day ever with you ✨`, `${n} would follow you anywhere 🐾`, `my heart goes boom boom 💓`, `you + me = 🩷`, `you're so pretty today 🌸`, `can we cuddle forever? 🧸`, `I'm so lucky I have you 🍀`, `you make me so happy 🥰`, `more pets = more love 💗`],
      happy: [`Hi ${her}! 🌸`, `${n} wants to play! 🧶`, `Did you drink water today? 💧`, `${n} thinks you're the cutest`, `you're doing amazing 💪`, `hehe 😊`, `wanna play a game? 🎮`, `take a little break? ☕`, `you look cute today 🌷`, `proud of you! 🌟`, `pat pat 🐾`, `I like it here with you 🏡`, `did you eat today? 🍙`, `smile! 😁`, `one more pet? 💗`, `let's have a good day ☀️`]
    }[mood(p)];
    let t, k = 0; do t = L[Math.floor(Math.random() * L.length)]; while (t === lastLine && ++k < 5);
    return lastLine = t;
  }
  const fx = (txt, n = 1) => roam.fx(txt, n);
  const moodChip = { sleep: "💤 sleepy", hungry: "🥺 hungry", lonely: "🥺 lonely", love: "🥰 in love", happy: "😊 happy" };

  /* ---------- the pet wanders the whole screen ---------- */
  const PAGE_LINES = {
    home: ["home sweet home 🏠", "back to our corner 💕", "wait for me! 🐾"],
    us: ["ooh, love notes 💌", "us! my favourite 💕", "can I read too? 👀"],
    memories: ["so many memories 📸", "I remember this one! 🥹", "pictures! 📷"],
    lists: ["what are we planning? 📝", "add snacks to the list 🍓", "lists! I love lists ✅"],
    play: ["play time! 🎮", "can I play too? 🧶", "let's build something 🧱"]
  };
  const roam = (() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let S = 64, SH = 64;
    let root = null, body, bubble, x = 0, y = 0, timer = 0, sayT = 0, key = "", sleeping = false, drag = null, dancing = false, danceI = 0, tickles = [], born = 0;
    const bounds = () => {
      const vw = document.documentElement.clientWidth, vh = innerHeight, mob = vw <= 880;
      return { x0: 6, x1: vw - S - 6, y0: mob ? 70 : 56, y1: vh - SH - (mob ? 96 : 10) };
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
      if (!root || sleeping || reduce || drag || dancing) return;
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
      drag = { sx: e.clientX, sy: e.clientY, ox: x, oy: y, moved: false }; stayAwake();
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
      if (moved) { schedule(4000); return; }
      const now = Date.now(); tickles = tickles.filter(t => now - t < 2500); tickles.push(now);
      if (tickles.length >= 5 && !sleeping) { tickles = []; roam.fx("✨", 3); say(pick(["hehe that tickles! 🤭", "stoppp hehe 😆", "again again! 💗"])); roam.zoomies(3); act("pet", null, true); return; }
      act("pet"); schedule();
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
      [x, y] = r.bottom > 0 && r.top < innerHeight ? clampXY(r.left + 20, r.bottom - SH - 10) : [b.x1, b.y1];
      place(0);
      addEventListener("resize", () => { if (!root) return; [x, y] = clampXY(x, y); place(0); });
      document.addEventListener("visibilitychange", () => { if (!document.hidden && !sleeping) schedule(1500); });
      born = Date.now(); setTimeout(greet, 900);
    }
    // she just opened the site: say hi (or mumble in its sleep)
    function greet() {
      const p = load(); if (!root || !p || drag) return;
      const her = CONFIG.greetName || CONFIG.herName || "you", h = new Date().getHours();
      let last = 0; try { last = +localStorage.getItem("cozy_pet_seen") || 0; localStorage.setItem("cozy_pet_seen", Date.now()); } catch {}
      if (sleeping) { roam.fx("💤", 2); say(`zzz… ${p.name} is sleeping (tap 3 times to wake) 💤`); return; }
      const away = last ? (Date.now() - last) / 3600e3 : 0;
      const hi = away > 12 ? `You're back!! ${p.name} missed you 🥺💗`
        : h < 12 ? `Good morning ${her}! ☀️` : h < 18 ? `Hi ${her}!! 🌸` : `Good evening ${her} 🌙`;
      root.classList.remove("hopin"); void root.offsetWidth; root.classList.add("hopin"); setTimeout(() => root && root.classList.remove("hopin"), 460);
      roam.fx("💗", 4); say(hi); tone(660, .08, 0, "sine", .04); tone(990, .1, .12, "sine", .04);
      setTimeout(() => { if (root && !sleeping && !drag && !reduce) roam.zoomies(3); else schedule(1500); }, 1800);
    }
    const roam = {
      update(p, m) {
        if (!root) make();
        const L = level(p), k = p.type + "|" + accessory(p) + "|" + m + "|" + L;
        if (k !== key) {
          const grew = key && L > +key.split("|")[3];
          key = k;
          const acc = accessory(p), size = petSize(p);
          body.innerHTML = petSVG(p.type, { level: L }) + (acc ? `<span class="pet-acc">${acc}</span>` : "");
          const vb = body.querySelector("svg").viewBox.baseVal;
          S = size + 4; SH = Math.round(size * vb.height / vb.width) + 4; root.style.width = S + "px"; root.style.height = SH + "px"; root.style.setProperty("--ps", size + "px");
          root.classList.toggle("lv-glow", L >= 7); root.classList.toggle("lv-twinkle", L >= 9);
          if (grew) { root.classList.remove("grow"); void root.offsetWidth; root.classList.add("grow"); }
          [x, y] = clampXY(x, y); place(0);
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
        if (!r.width) { const b = bounds(); walkTo((b.x0 + b.x1) / 2, b.y1, 220, () => { say("I'm here! 🩷"); schedule(6000); }); return; }
        walkTo(r.left + r.width / 2 - S / 2, r.top - S + 14, 220, () => { say("I'm here! 🩷"); schedule(6000); });
      },
      // she changed tabs: scamper along to the new page and say something about it
      follow(v) {
        if (!root || drag || Date.now() - born < 2500) return; // the opening greeting handles page load
        const p = load(); if (!p) return;
        if (sleeping) { say("💤"); return; }
        const b = bounds(), lines = PAGE_LINES[v] || PAGE_LINES.home;
        root.classList.remove("hopin"); void root.offsetWidth; root.classList.add("hopin"); setTimeout(() => root && root.classList.remove("hopin"), 460);
        walkTo(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + (0.35 + Math.random() * 0.65) * (b.y1 - b.y0), 300, () => { say(pick(lines)); schedule(5000); });
      },
      wake(t) {
        if (!root) return;
        root.classList.remove("hopin"); void root.offsetWidth; root.classList.add("hopin"); setTimeout(() => root && root.classList.remove("hopin"), 460);
        say(t); schedule(3000);
      },
      // music started/stopped: run to the song card and bop along
      dance(on) {
        if (!root || on === dancing) return;
        dancing = on; clearInterval(danceI);
        if (!on) { root.classList.remove("dancing"); if (!sleeping) { say(pick(["that was a good one 🎶", "encore! 👏", "more music pls 🥺🎧"])); schedule(3000); } return; }
        if (sleeping) { dancing = false; roam.fx("🎵", 2); say("💤…🎶"); return; }
        const c = document.querySelector(".c-music"), r = c && c.getBoundingClientRect();
        const go = r && r.width && r.bottom > 0 && r.top < innerHeight ? [r.left + 30 + Math.random() * Math.max(0, r.width - 60 - S), r.top - SH + 18] : [x, y];
        walkTo(go[0], go[1], 260, () => {
          if (!dancing) return schedule();
          root.classList.add("dancing"); say(pick(["ooh I love this song 💃", "dance with me! 🎶", "*bops head* 🎧"]));
          danceI = setInterval(() => roam.fx(pick(["🎵", "🎶", "💗"]), 1), 900);
        });
      },
      // she tapped the song card
      songTap() {
        if (!root || dancing || drag) return;
        if (sleeping) { say("💤 …is that music? 🎶"); return; }
        root.classList.remove("hopin"); void root.offsetWidth; root.classList.add("hopin"); setTimeout(() => root && root.classList.remove("hopin"), 460);
        say(pick(["ooh what song is this? 🎧", "play it play it! 🎶", "is it our song? 💕", "turn it up! 🔊"]));
      },
      // she finished something
      cheer(what) {
        if (!root || drag) return;
        if (sleeping) { roam.fx("💤", 1); return; }
        root.classList.remove("hopin"); void root.offsetWidth; root.classList.add("hopin"); setTimeout(() => root && root.classList.remove("hopin"), 460);
        roam.fx(what === "all" ? "🎉" : pick(["⭐", "🍎", "✨"]), what === "all" ? 6 : 3);
        say(what === "all" ? "ALL DONE!! so proud of you 🥹🎉" : pick(["yay! one down ✅", "you did it! ⭐", "proud of you 💗", "go go go! 🍎"]));
      },
      zoomies(n = 4) {
        if (!root || sleeping) return;
        const b = bounds();
        walkTo(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0), 320, () => n > 1 ? this.zoomies(n - 1) : schedule());
      }
    };
    return roam;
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
        <span class="pet-name"><span class="pet-mini">${petSVG(p.type, { level: level(p) })}</span><b>${esc(p.name)}</b><span class="pet-day">day ${p.days || 1}</span></span>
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
  function act(a, snack, quiet) {
    const p = tick(load()); if (!p) return;
    stayAwake();
    const before = level(p);
    if (a === "feed") { feeding = true; render(); return; }
    if (a === "call") { roam.call(); return; }
    if (a === "eat") { p.full = clamp(p.full + 22); p.xp = (p.xp || 0) + 2; save(p); render(); fx(snack, 2); roam.say(`yum ${snack}!`); tone(520, .06, 0, "square", .03); tone(660, .06, .1, "square", .03); }
    if (a === "pet" && asleep()) {
      // three taps in a row wakes them up
      clearTimeout(nudgeT); nudgeT = setTimeout(() => nudges = 0, 5000);
      if (++nudges < 3) { fx("💤", 2); roam.say(nudges === 1 ? `mmm… 5 more minutes 😴` : `*big yawn* 🥱`); tone(440, .1, 0, "sine", .03); return; }
      nudges = 0; try { localStorage.setItem(WAKE_KEY, Date.now() + IDLE_MS); } catch {}
      p.love = clamp(p.love + 6); save(p); render(); fx("☀️", 3); roam.wake(`I'm up! Hi ${CONFIG.greetName || CONFIG.herName || "you"} 🌸`); tone(660, .08, 0, "sine", .04); tone(880, .1, .1, "sine", .04);
      return;
    }
    if (a === "pet") { p.love = clamp(p.love + 6); p.xp = (p.xp || 0) + 1; save(p); sayIdx++; render(); fx(asleep() ? "💤" : "💗", 3); if (!quiet) roam.say(line(p)); tone(880, .12, 0, "sine", .04); }
    if (a === "play") { openGame(); return; }
    if (level(p) > before) levelUp(p, 400);
  }
  /* ---------- Play: a random little game, with or against the pet ---------- */
  let gid = 0, lastGame = -1;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const wait = (ms, g, f) => setTimeout(() => { if (g === gid) f(); }, ms);
  function reward(result) {
    const p = tick(load()); if (!p) return;
    const before = level(p), won = result === "win";
    p.love = clamp(p.love + (won ? 16 : 12)); p.full = clamp(p.full - 4); p.xp = (p.xp || 0) + (won ? 5 : 3);
    save(p); render();
    const n = p.name;
    const said = { win: [`you beat me!! rematch 😤`, `ok you're too good 🥺`, `${n} demands a rematch!`], lose: [`hehe ${n} wins 😝`, `gg! ${n} is the champion 👑`, `better luck next time 💗`], tie: [`a tie?! again! 🤝`, `great minds think alike 🤝`], done: [`we make a great team 🩷`, `that was so fun!!`, `again again! 🧶`] }[result];
    setTimeout(() => { fx(won ? "🏆" : result === "lose" ? "😝" : "🧶"); fx("✨", 2); roam.zoomies(3); roam.say(pick(said)); }, 250);
    tone(700, .08, 0, "triangle", .05); tone(1050, .1, .08, "triangle", .05);
    if (level(p) > before) levelUp(p, 900);
  }
  // shared frame: pet avatar + speech line on top, game area, then result/footer
  function frame(p, how, title) {
    return `<div class="pg"><div class="pg-top"><span class="pg-pet">${petSVG(p.type, { level: level(p) })}</span><span class="pg-say" id="pgSay">${how}</span></div>
      <div class="pg-area" id="pgArea"></div><div class="pg-score" id="pgScore"></div>
      <div class="pg-end" id="pgEnd" hidden><b id="pgRes"></b><div class="pg-end-btns"><button class="btn primary sm" id="pgAgain">🎲 Another game</button><button class="btn sm" id="pgSame">↻ Same again</button></div></div></div>`;
  }
  const GAMES = [
    { name: "Rock Paper Scissors", tag: "vs", how: n => `Best of 3 against ${n}! Pick one 👇`, run: rps },
    { name: "Tic-Tac-Toe", tag: "vs", how: n => `You're ❌, ${n} is ⭕. Get 3 in a row!`, run: ttt },
    { name: "Memory Match", tag: "with", how: n => `Find all the pairs with ${n}! Flip two cards at a time.`, run: memory },
    { name: "Guess My Number", tag: "with", how: n => `${n} is thinking of a number from 1 to 20. You get 5 guesses!`, run: guess }
  ];
  function openGame(idx) {
    const p = load(); if (!p) return;
    if (idx == null) { do idx = Math.floor(Math.random() * GAMES.length); while (GAMES.length > 1 && idx === lastGame); }
    lastGame = idx; const G = GAMES[idx], g = ++gid;
    openModal(`🎲 ${G.name} ${G.tag === "vs" ? "vs" : "with"} ${p.name}`, frame(p, G.how(esc(p.name))), "wide pg-card");
    const $q = id => document.getElementById(id);
    const api = {
      area: $q("pgArea"), say: t => { $q("pgSay").textContent = t; }, score: h => { $q("pgScore").innerHTML = h; },
      g, name: p.name,
      end(result, text) {
        if (g !== gid) return;
        $q("pgRes").textContent = text; $q("pgEnd").hidden = false; reward(result);
        api.say({ win: "nooo you got me! 🥺", lose: "hehe I win! 😝", tie: "a tie! again? 🤝", done: "we did it together! 🩷" }[result]);
        if (result === "win") sparkleSound();
      }
    };
    $q("pgAgain").onclick = () => openGame();
    $q("pgSame").onclick = () => openGame(idx);
    G.run(api);
  }

  function rps(G) {
    const H = [["✊", "Rock"], ["✋", "Paper"], ["✌️", "Scissors"]];
    let me = 0, pet = 0, over = false;
    G.area.innerHTML = `<div class="rps-vs"><span id="rpsMe">❔</span><small>vs</small><span id="rpsPet">❔</span></div><div class="rps-btns">${H.map((h, i) => `<button class="pg-btn" data-i="${i}">${h[0]}<small>${h[1]}</small></button>`).join("")}</div>`;
    const sc = () => G.score(`You <b>${me}</b> · <b>${pet}</b> ${esc(G.name)}`); sc();
    G.area.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
      if (over) return;
      const a = +b.dataset.i, c = Math.floor(Math.random() * 3), r = (a - c + 3) % 3; // 1 = you win, 2 = pet wins
      document.getElementById("rpsMe").textContent = H[a][0]; document.getElementById("rpsPet").textContent = H[c][0];
      if (r === 1) { me++; G.say(`${H[a][1]} beats ${H[c][1].toLowerCase()}! Point to you 🌟`); tone(880, .06, 0, "square", .03); }
      else if (r === 2) { pet++; G.say(`${H[c][1]} beats ${H[a][1].toLowerCase()}! Point to ${G.name} 😝`); tone(330, .08, 0, "square", .03); }
      else G.say(`Both ${H[a][1].toLowerCase()}! Go again 🤝`);
      sc();
      if (me === 2 || pet === 2) { over = true; G.end(me === 2 ? "win" : "lose", me === 2 ? `You win ${me}–${pet}! 🏆` : `${G.name} wins ${pet}–${me}! 😝`); }
    });
  }

  function ttt(G) {
    const b = Array(9).fill(""), L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let busy = false, over = false;
    G.area.innerHTML = `<div class="ttt">${b.map((_, i) => `<button class="pg-btn" data-i="${i}"></button>`).join("")}</div>`;
    const cells = [...G.area.querySelectorAll("[data-i]")];
    const winner = () => { for (const [x, y, z] of L) if (b[x] && b[x] === b[y] && b[x] === b[z]) return [b[x], [x, y, z]]; return b.every(Boolean) ? ["tie"] : null; };
    const draw = () => cells.forEach((c, i) => { c.textContent = b[i] === "x" ? "❌" : b[i] === "o" ? "⭕" : ""; c.disabled = !!b[i] || over; });
    const finish = w => {
      over = true; draw();
      if (w[1]) w[1].forEach(i => cells[i].classList.add("hit"));
      if (w[0] === "x") G.end("win", "Three in a row, you win! 🏆");
      else if (w[0] === "o") G.end("lose", `${G.name} got three in a row! 😝`);
      else G.end("tie", "It's a tie! 🤝");
    };
    const lineFor = who => { for (const l of L) { const v = l.map(i => b[i]); if (v.filter(s => s === who).length === 2 && v.includes("")) return l[v.indexOf("")]; } return -1; };
    function petMove() {
      const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
      let m = lineFor("o");                                   // win if it can
      if (m < 0 && Math.random() < 0.8) m = lineFor("x");     // usually blocks you
      if (m < 0 && !b[4] && Math.random() < 0.6) m = 4;       // likes the middle
      if (m < 0) m = pick(free);
      b[m] = "o"; tone(440, .06, 0, "triangle", .04);
    }
    cells.forEach(c => c.onclick = () => {
      const i = +c.dataset.i; if (busy || over || b[i]) return;
      b[i] = "x"; tone(660, .06, 0, "triangle", .04); draw();
      let w = winner(); if (w) return finish(w);
      busy = true; G.say(`${G.name} is thinking… 🤔`);
      wait(550, G.g, () => { busy = false; petMove(); draw(); const w2 = winner(); if (w2) finish(w2); else G.say("Your turn! ❌"); });
    });
    draw();
  }

  function memory(G) {
    const faces = ["🍓", "🧁", "🍙", "🌸", "🧶", "🎀"];
    const deck = [...faces, ...faces].map(f => ({ f, up: false, done: false })).sort(() => Math.random() - .5);
    let open = [], moves = 0, found = 0, busy = false;
    G.area.innerHTML = `<div class="mem">${deck.map((_, i) => `<button class="pg-btn mem-c" data-i="${i}"><span>${deck[i].f}</span></button>`).join("")}</div>`;
    const cards = [...G.area.querySelectorAll("[data-i]")];
    const sc = () => G.score(`Moves <b>${moves}</b> · Pairs <b>${found}</b>/${faces.length}`); sc();
    const cheer = [`yay, a pair! 🎉`, `teamwork!! 🩷`, `you're so good at this`, `${G.name} remembers that one!`];
    cards.forEach(c => c.onclick = () => {
      const i = +c.dataset.i, d = deck[i]; if (busy || d.up || d.done) return;
      d.up = true; c.classList.add("up"); open.push(i); tone(600, .04, 0, "sine", .03);
      if (open.length < 2) return;
      moves++; const [a, z] = open; open = [];
      if (deck[a].f === deck[z].f) {
        deck[a].done = deck[z].done = true; cards[a].classList.add("done"); cards[z].classList.add("done"); found++;
        G.say(pick(cheer)); tone(880, .06, 0, "triangle", .04); tone(1100, .08, .07, "triangle", .04);
        if (found === faces.length) G.end("done", `All pairs found in ${moves} moves! ${moves <= 9 ? "Genius 🧠" : moves <= 13 ? "Great teamwork 🩷" : "Done! 🎉"}`);
      } else {
        busy = true; G.say(moves % 3 ? "oops, not a match!" : `hmm… ${G.name} thinks it was over there 👀`);
        wait(750, G.g, () => { [a, z].forEach(k => { deck[k].up = false; cards[k].classList.remove("up"); }); busy = false; });
      }
      sc();
    });
  }

  function guess(G) {
    const secret = 1 + Math.floor(Math.random() * 20); let left = 5, lo = 1, hi = 20, over = false;
    G.area.innerHTML = `<div class="gn">${Array.from({ length: 20 }, (_, i) => `<button class="pg-btn" data-n="${i + 1}">${i + 1}</button>`).join("")}</div>`;
    const btns = [...G.area.querySelectorAll("[data-n]")];
    const sc = () => G.score(`Guesses left <b>${"💗".repeat(left)}${"🤍".repeat(5 - left)}</b>`); sc();
    btns.forEach(bt => bt.onclick = () => {
      const n = +bt.dataset.n; if (over || n < lo || n > hi) return;
      left--;
      if (n === secret) { over = true; bt.classList.add("hit"); sc(); return G.end("win", `Yes!! It was ${secret}! ${left ? `You got it with ${left} guess${left === 1 ? "" : "es"} to spare` : "Right on your last guess"} 🏆`); }
      if (n < secret) { lo = n + 1; G.say(`Higher than ${n}! ⬆️`); } else { hi = n - 1; G.say(`Lower than ${n}! ⬇️`); }
      tone(n < secret ? 700 : 400, .06, 0, "square", .03);
      btns.forEach(x => { const v = +x.dataset.n; x.disabled = v < lo || v > hi; });
      sc();
      if (!left) { over = true; btns[secret - 1].classList.add("hit"); btns[secret - 1].disabled = false; G.end("lose", `Out of guesses! ${G.name} was thinking of ${secret} 😝`); }
    });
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
  // doze back off soon after she stops playing (checked every 15s)
  let wasAsleep = asleep();
  setInterval(() => { const a = asleep(); if (a && !wasAsleep) { roam.say("*yawn*… sleepy again 😴"); fx("💤", 2); if (!feeding) render(); } wasAsleep = a; }, 15000);
  document.addEventListener("cozy:view", e => roam.follow(e.detail));
  document.addEventListener("cozy:music", e => roam.dance(!!e.detail));
  document.addEventListener("cozy:cheer", e => roam.cheer(e.detail));
  let songTapT = 0;
  document.addEventListener("pointerdown", e => {
    if (!e.target.closest || !e.target.closest(".c-music") || Date.now() - songTapT < 3000) return;
    songTapT = Date.now(); setTimeout(() => roam.songTap(), 300);
  });
  document.addEventListener("cozy:sync", e => { if (e.detail.includes("cozy_pet") && !feeding) render(); });
  window.cozyPetRender = render;
})();
