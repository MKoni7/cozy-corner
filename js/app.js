/* App shell: tab navigation, LEGO card placement, home-screen install, offline cache. */
(() => {
  const views = [...document.querySelectorAll(".view")];
  const mq = matchMedia("(max-width: 880px)");
  const lego = document.querySelector(".c-lego");
  const homeGrid = document.querySelector('.view[data-view="home"]');
  const playSlot = document.getElementById("legoSlot");

  // On phones the LEGO card lives in the Play tab; on laptops it stays on the dashboard.
  const placeLego = () => {
    if (!lego || !playSlot) return;
    if (mq.matches) { if (lego.parentElement !== playSlot) playSlot.appendChild(lego); }
    else if (lego.parentElement !== homeGrid) homeGrid.appendChild(lego);
  };

  const go = v => {
    if (!views.some(x => x.dataset.view === v)) v = "home";
    views.forEach(x => x.classList.toggle("active", x.dataset.view === v));
    document.querySelectorAll("[data-go]").forEach(b => b.classList.toggle("active", b.dataset.go === v));
    placeLego();
    if (mq.matches) window.scrollTo({ top: 0 });
    document.dispatchEvent(new CustomEvent("cozy:view", { detail: v }));
  };
  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
  mq.addEventListener("change", placeLego);
  window.cozyGo = go;
  window.cozyView = () => (views.find(x => x.classList.contains("active")) || {}).dataset?.view;
  go(new URLSearchParams(location.search).get("tab") || "home");

  // Offline support + faster loads once installed
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}));

  // iPhone: gentle "Add to Home Screen" hint in Safari
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (isIOS && !standalone && !store.get("cozy_hint_off", false)) {
    setTimeout(() => {
      const h = document.createElement("div");
      h.className = "install-hint";
      h.innerHTML = `<span style="font-size:1.6rem">🩷</span><div>Make this an app! Tap <b>Share ⬆︎</b> then <b>“Add to Home Screen”</b>.</div><button aria-label="Dismiss">✕</button>`;
      h.querySelector("button").onclick = () => { store.set("cozy_hint_off", true); h.remove(); };
      document.body.appendChild(h);
    }, 2500);
  }
})();
