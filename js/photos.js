/* Photo helpers used by every photo picker:
   - drop a photo on a photo box, or paste one (Cmd/Ctrl+V) while a window is open,
     and it goes into that window's photo input as if it had been picked
   - cozyPhotoDate(file) reads the date the photo was taken (EXIF) as "YYYY-MM-DD" */
(() => {
  const imgInput = () => document.querySelector('#modal.open input[type=file][accept^="image"]');
  const firstImage = list => [...(list || [])].find(f => f.type.startsWith("image/"));
  const deliver = (input, file) => {
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  // drag & drop: anywhere on the open window counts, the photo box lights up
  let hover = null;
  const setHover = el => { if (hover === el) return; hover && hover.classList.remove("drag-over"); hover = el; el && el.classList.add("drag-over"); };
  document.addEventListener("dragover", e => {
    const input = imgInput(); if (!input || ![...e.dataTransfer.types].includes("Files")) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setHover(input.closest("label"));
  });
  document.addEventListener("dragleave", e => { if (!e.relatedTarget) setHover(null); });
  document.addEventListener("drop", e => {
    const input = imgInput(); setHover(null); if (!input) return;
    const f = firstImage(e.dataTransfer.files); if (!f) return;
    e.preventDefault(); deliver(input, f);
  });

  // paste: only takes over when the clipboard holds an image, so pasting text still works
  document.addEventListener("paste", e => {
    const input = imgInput(); if (!input) return;
    const f = firstImage([...(e.clipboardData?.items || [])].filter(i => i.kind === "file").map(i => i.getAsFile()));
    if (!f) return;
    e.preventDefault();
    deliver(input, new File([f], f.name && f.name !== "image.png" ? f.name : `pasted-${Date.now()}.${(f.type.split("/")[1] || "png")}`, { type: f.type }));
  });

  // EXIF "date taken". JPEG: proper TIFF walk (DateTimeOriginal, then DateTime).
  // HEIC/other: first EXIF-style timestamp in the header. Falls back to the file's
  // modified time only when it's clearly not "just now" (iOS stamps picks with now).
  const fmt = s => { const m = /^(\d{4}):(\d\d):(\d\d)/.exec(s || ""); return m && m[1] > "1990" ? `${m[1]}-${m[2]}-${m[3]}` : null; };
  function jpegDate(v) {
    if (v.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o + 4 < v.byteLength) {
      const mk = v.getUint16(o), len = v.getUint16(o + 2);
      if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = v.getUint16(t) === 0x4949;
        const u16 = p => v.getUint16(t + p, le), u32 = p => v.getUint32(t + p, le);
        const str = p => { let s = ""; for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(t + p + i)); return s; };
        const scan = ifd => { const out = {}; const n = u16(ifd); for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; out[u16(e)] = u32(e + 8); } return out; };
        const ifd0 = scan(u32(4));
        const exif = ifd0[0x8769] ? scan(ifd0[0x8769]) : {};
        return fmt(exif[0x9003] && str(exif[0x9003])) || fmt(exif[0x9004] && str(exif[0x9004])) || fmt(ifd0[0x0132] && str(ifd0[0x0132]));
      }
      if ((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
      o += 2 + len;
    }
    return null;
  }
  // valid "YYYY-MM-DD" strings from EXIF (2023:07:14 18:30:00) and XMP (DateTimeOriginal="2023-07-14T18:30") text
  const ok = (y, m, d) => y > "1990" && y <= String(new Date().getFullYear() + 1) && m >= "01" && m <= "12" && d >= "01" && d <= "31";
  function textDates(txt) {
    const out = [];
    for (const m of txt.matchAll(/(\d{4}):(\d\d):(\d\d) \d\d:\d\d:\d\d/g)) if (ok(m[1], m[2], m[3])) out.push(`${m[1]}-${m[2]}-${m[3]}`);
    for (const m of txt.matchAll(/(?:DateTimeOriginal|DateCreated|CreateDate)\W{1,4}(\d{4})-(\d\d)-(\d\d)/g)) if (ok(m[1], m[2], m[3])) out.push(`${m[1]}-${m[2]}-${m[3]}`);
    return out.sort()[0] || null; // earliest = taken (later ones are usually "edited")
  }
  window.cozyPhotoDate = async file => {
    try {
      const buf = await file.slice(0, 40 * 1024 * 1024).arrayBuffer(), v = new DataView(buf);
      let d = null;
      try { d = jpegDate(v); } catch (_) {}
      if (!d) d = textDates(new TextDecoder("latin1").decode(buf));
      if (!d && file.lastModified && Date.now() - file.lastModified > 36e5) {
        const t = new Date(file.lastModified); d = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
      }
      console.log("[cozy] photo date", file.name, file.type, file.size, "->", d);
      return d;
    } catch (_) { return null; }
  };
})();
