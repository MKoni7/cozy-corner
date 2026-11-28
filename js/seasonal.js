/* Seasonal themes + her birthday surprise. Preview any theme with ?preview=birthday|christmas|lunar|valentine|newyear|halloween */
(() => {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const md = `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const LUNAR_NEW_YEAR = { 2027: "02-06", 2028: "01-26", 2029: "02-13", 2030: "02-03", 2031: "01-23", 2032: "02-11" };
  const near = (target, days) => target && Math.abs((new Date(y, m - 1, d) - new Date(`${y}-${target}T00:00`)) / 864e5) <= days;
  let theme = null;
  if (md === CONFIG.birthday) theme = "birthday";
  else if (near(LUNAR_NEW_YEAR[y], 2)) theme = "lunar";
  else if (md === "02-14") theme = "valentine";
  else if (m === 12 && d <= 26) theme = "christmas";
  else if (md === "12-31" || md === "01-01") theme = "newyear";
  else if (m === 10 && d >= 25) theme = "halloween";
  const preview = new URLSearchParams(location.search).get("preview");
  if (preview) theme = preview;
  window.COZY_THEME = theme;
  if (!theme) return;

  const layer = (chars, n, rise, color) => {
    const L = document.createElement("div"); L.className = "season-layer" + (rise ? " rise" : "");
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.textContent = chars[i % chars.length];
      s.style.left = Math.random() * 100 + "%";
      s.style.fontSize = 10 + Math.random() * 16 + "px";
      s.style.animationDuration = (rise ? 9 : 7) + Math.random() * 8 + "s";
      s.style.animationDelay = -Math.random() * 15 + "s";
      if (color) { s.style.color = color; s.style.textShadow = "0 0 4px rgba(255,255,255,.8)"; }
      s.style.opacity = .55 + Math.random() * .45;
      L.appendChild(s);
    }
    document.body.prepend(L);
  };
  const banner = (html, cls = "") => {
    const b = document.createElement("div"); b.className = "season-banner " + cls; b.innerHTML = html;
    const top = document.querySelector(".top"); top.parentNode.insertBefore(b, top.nextSibling);
    return b;
  };
  const confetti = () => {
    let cv = document.getElementById("confetti");
    if (!cv) { cv = document.createElement("canvas"); cv.id = "confetti"; document.body.appendChild(cv); }
    const g = cv.getContext("2d"); cv.width = innerWidth; cv.height = innerHeight;
    const cols = ["#ff9ec4", "#e85d99", "#ffd84d", "#9be8bc", "#a9dcff", "#d8c8f5"];
    const P = Array.from({ length: 180 }, () => ({ x: cv.width / 2 + (Math.random() - .5) * 120, y: cv.height * .35, vx: (Math.random() - .5) * 14, vy: -6 - Math.random() * 10, r: 4 + Math.random() * 5, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - .5) * .3 }));
    const t0 = performance.now();
    const step = t => {
      g.clearRect(0, 0, cv.width, cv.height);
      P.forEach(p => { p.vy += .28; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore(); });
      if (t - t0 < 4000) requestAnimationFrame(step); else g.clearRect(0, 0, cv.width, cv.height);
    };
    requestAnimationFrame(step);
    if (typeof sparkleSound === "function") sparkleSound();
  };
  const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  const her = (CONFIG.herName || "beautiful").toUpperCase();

  if (theme === "birthday") {
    const age = y - 2005;
    banner(`🎂 HAPPY ${ord(age).toUpperCase()} BIRTHDAY, ${her}! 🎉<br><span style="font-size:.5rem">tap me for confetti</span>`).onclick = confetti;
    layer(["🎈", "🎉", "✨", "🎁", "💗", "🎈"], 22, true);
    window.COZY_THEME_ACC = "🥳";
    CONFIG.greetOverride = "Happy birthday";
    setTimeout(confetti, 900);
  } else if (theme === "christmas") {
    layer(["❄", "❅", "❆", "✦"], 45, false, "#ffffff");
    if (d >= 24 || preview) banner(`🎄 MERRY CHRISTMAS, ${her}! 🎁`);
    window.COZY_THEME_ACC = "🎄";
  } else if (theme === "lunar") {
    const l = document.createElement("div"); l.className = "lanterns"; l.innerHTML = "<span>🏮</span>".repeat(6); document.body.appendChild(l);
    banner("🧧 新年快乐 · HAPPY LUNAR NEW YEAR! 🧧", "lunar");
    layer(["🧧", "✨", "🏮", "🎆"], 14);
    window.COZY_THEME_ACC = "🧧";
  } else if (theme === "valentine") {
    layer(["💗", "💕", "💖", "🩷", "💘"], 26, true);
    banner("💘 HAPPY VALENTINE'S DAY · WORDDD 💘").onclick = confetti;
    window.COZY_THEME_ACC = "💘";
  } else if (theme === "newyear") {
    layer(["✨", "🎆", "🎇", "⭐"], 22, true);
    banner(`🎆 HAPPY NEW YEAR, ${her}! 🎆`).onclick = confetti;
    window.COZY_THEME_ACC = "🎉";
  } else if (theme === "halloween") {
    layer(["🦇", "🎃", "👻", "🍬"], 12);
    window.COZY_THEME_ACC = "🎃";
  }
  window.cozyConfetti = confetti;
})();
