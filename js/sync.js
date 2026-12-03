/* Per-login sync: the pet, to-dos, notes, countdowns, check-ins and the rest follow you to
   every device you sign in on. Each login has its own copy (Moh's stays separate from Mariam's).
   localStorage stays the working copy, so everything still works offline; changes are pushed
   to Supabase (table user_state) and pulled back on sign-in, on focus and every 30 s.
   Conflicts: the newest change to each item wins.
   Shared keys (the pet) live in table shared_state instead: one copy for both logins, so
   whatever either of you does shows up for the other (live, via realtime). */
(() => {
  const KEYS = ["cozy_pet", "cozy_todos", "cozy_apples", "cozy_env", "cozy_checkin", "cozy_notes", "cozy_countdowns",
    "cozy_photo", "cozy_lego_v2", "cozy_guide", "cozy_song", "cozy_note_opened"];
  const SHARED = ["cozy_pet"]; // one copy for both of you (table shared_state)
  const isShared = k => SHARED.includes(k);
  const META = "cozy_sync_meta"; // { uid, t: { key: ms of last local change }, dirty: [keys not pushed yet] }
  let meta;
  try { meta = JSON.parse(localStorage.getItem(META)) || {}; } catch { meta = {}; }
  meta.t = meta.t || {}; meta.dirty = meta.dirty || [];
  const saveMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch {} };
  const raw = k => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch { return null; } };

  let sb = null, uid = null, timer = null, pushing = false, pulling = null, live = null;
  // Writes made while the page is first drawing (defaults, recalculated values) are not real
  // changes, so stamping starts only once the page has loaded.
  // A real tap or key press arms it straight away, so edits made before a slow load still sync.
  let armed = false;
  const arm = () => { armed = true; };
  if (document.readyState === "complete") setTimeout(arm, 0);
  else addEventListener("load", () => setTimeout(arm, 0));
  ["pointerdown", "keydown", "touchstart"].forEach(t => addEventListener(t, e => { if (e.isTrusted) arm(); }, { capture: true, once: true, passive: true }));

  window.cozySyncTouch = k => {
    if (!armed || !KEYS.includes(k)) return;
    meta.t[k] = Date.now();
    if (!meta.dirty.includes(k)) meta.dirty.push(k);
    saveMeta();
    clearTimeout(timer); timer = setTimeout(push, 800);
  };

  async function push() {
    clearTimeout(timer);
    if (!sb || !uid || pushing || !meta.dirty.length) return;
    pushing = true;
    const sent = meta.dirty.map(k => [k, meta.t[k] || Date.now()]);
    const own = sent.filter(([k]) => !isShared(k)).map(([k, t]) => ({ user_id: uid, key: k, value: raw(k), updated_at: new Date(t).toISOString() }));
    // a shared key is only sent once this device has taken the shared copy (so a device's old
    // separate pet can never overwrite the shared one)
    const shared = sent.filter(([k]) => isShared(k) && meta.sharedInit).map(([k, t]) => ({ key: k, value: raw(k), updated_at: new Date(t).toISOString() }));
    let ok = false;
    try {
      let error = null;
      if (own.length) ({ error } = await sb.from("user_state").upsert(own, { onConflict: "user_id,key" }));
      if (!error && shared.length) ({ error } = await sb.from("shared_state").upsert(shared, { onConflict: "key" }));
      if (!error) {
        ok = true;
        // keep anything that changed again while this push was in flight
        meta.dirty = meta.dirty.filter(k => { const s = sent.find(x => x[0] === k); return !s || (meta.t[k] || 0) !== s[1] || (isShared(k) && !meta.sharedInit); });
        sent.forEach(([k, t]) => { if (!meta.t[k]) meta.t[k] = t; });
        saveMeta();
      } else console.warn("[sync] push failed:", error.message);
    } catch (e) { console.warn("[sync] push failed:", e.message); }
    pushing = false;
    // more changes came in meanwhile: send them too (after a failure, the next pull retries)
    if (ok && meta.dirty.some(k => !isShared(k) || meta.sharedInit)) timer = setTimeout(push, 800);
  }

  async function doPull() {
    if (!sb || !uid) return;
    const me = uid;
    let data, error, sdata = null, serr = null;
    try { ({ data, error } = await sb.from("user_state").select("key,value,updated_at")); } catch (e) { error = e; }
    try { ({ data: sdata, error: serr } = await sb.from("shared_state").select("key,value,updated_at")); } catch (e) { serr = e; }
    if (error || me !== uid) { if (error) console.warn("[sync] pull failed:", error.message); return; }
    if (serr) console.warn("[sync] shared pull failed:", serr.message);
    // first shared pull on this device: the shared copy replaces whatever this device had
    // (waits while the shared copy is missing and this device has its own, so nothing gets overwritten)
    const firstShared = !serr && !meta.sharedInit &&
      SHARED.every(k => (sdata || []).some(r => r.key === k) || localStorage.getItem(k) == null);
    const changed = [], remote = new Set();
    const rows = (data || []).filter(r => !isShared(r.key)).concat(serr ? [] : (sdata || []).filter(r => isShared(r.key)));
    for (const r of rows) {
      if (!KEYS.includes(r.key)) continue;
      remote.add(r.key);
      const rt = Date.parse(r.updated_at), lt = meta.t[r.key] || 0;
      if (!(rt > lt) && !(firstShared && isShared(r.key))) continue; // ours is newer (or the same): keep it, push below if needed
      const s = JSON.stringify(r.value);
      if (localStorage.getItem(r.key) !== s) {
        try { r.value == null ? localStorage.removeItem(r.key) : localStorage.setItem(r.key, s); changed.push(r.key); } catch {}
      }
      meta.t[r.key] = rt;
      meta.dirty = meta.dirty.filter(k => k !== r.key);
    }
    if (firstShared) { meta.sharedInit = true; meta.dirty = meta.dirty.filter(k => !isShared(k)); }
    // first sync from this device: upload what it already has that the account doesn't
    // (never for shared keys: those only go up when someone actually changes them)
    for (const k of KEYS) {
      if (!isShared(k) && !remote.has(k) && localStorage.getItem(k) != null && !meta.dirty.includes(k)) {
        meta.dirty.push(k); if (!meta.t[k]) meta.t[k] = Date.now();
      }
    }
    saveMeta();
    if (changed.length) document.dispatchEvent(new CustomEvent("cozy:sync", { detail: changed }));
    await push();
  }
  const pull = () => pulling || (pulling = doPull().finally(() => { pulling = null; }));

  window.cozySync = {
    start(client, user) {
      sb = client;
      if (user.id !== uid) {
        uid = user.id;
        // a different login on this device: don't mix their things into this account
        if (meta.uid && meta.uid !== uid) {
          KEYS.forEach(k => { try { localStorage.removeItem(k); } catch {} });
          meta.t = {}; meta.dirty = []; meta.sharedInit = false;
          document.dispatchEvent(new CustomEvent("cozy:sync", { detail: KEYS.slice() }));
        }
        meta.uid = uid; saveMeta();
      }
      // live updates: when the other one feeds/pets the shared pet, pull it straight away
      if (!live) live = sb.channel("shared-state-live").on("postgres_changes", { event: "*", schema: "public", table: "shared_state" }, () => pull()).subscribe();
      return pull();
    },
    stop() { uid = null; clearTimeout(timer); if (live && sb) { sb.removeChannel(live); live = null; } },
    pull, push, keys: KEYS
  };

  document.addEventListener("visibilitychange", () => { document.visibilityState === "visible" ? pull() : push(); });
  addEventListener("focus", () => pull());
  addEventListener("pagehide", () => push());
  setInterval(() => { if (document.visibilityState === "visible") pull(); }, 30000);
})();
