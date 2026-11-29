/* Pixel pets — 16-wide grids; a head (18 rows) that grows a body at level 4 and arms + longer legs at level 7.
   o outline · b body · p pink (cheeks/inner ears) · h eye shine · e eye · m mouth
   k markings · w white patch · y beak · g gills
   body: u belly · a arms · l legs · t tail (each falls back to the body colour) */
(function () {
  const FACE = [
    "....oooooooo....",
    "..oobbbbbbbboo..",
    ".obbbbbbbbbbbbo.",
    ".obbbbbbbbbbbbo.",
    "obbbbbbbbbbbbbbo",
    "obbhebbbbbbhebbo",
    "obbeebbbbbbeebbo",
    "obbeebbbbbbeebbo",
    "obppbbbmmbbbppbo",
    ".obbbbbbbbbbbbo.",
    "..oobbbbbbbboo..",
    "...obboooobbo...",
    "....oo....oo...."
  ];
  const blank = "................";
  const make = (top, faceEdits = {}) => {
    const rows = [...top];
    while (rows.length < 5) rows.unshift(blank);
    const face = FACE.map((r, i) => faceEdits[i + 5] || r);
    if (faceEdits.row5) face[0] = faceEdits.row5;
    return [...rows, ...face];
  };
  const OUT = "#4a2c3d", INK = "#3b2533";

  const PETS = {
    bunny: {
      name: "Bunny", emoji: "🐰",
      pal: { b: "#ffffff", p: "#ffb3d1", k: "#ffd6e7", u: "#ffe6f0", t: "#ffffff" },
      tail: ["oo.", "tto", "oo."],
      grid: make([
        "....oo....oo....",
        "...obbo..obbo...",
        "...obpo..obpo...",
        "...obpo..obpo...",
        "...obpo..obpo..."
      ], { row5: "...obboooobbo..." })
    },
    kitty: {
      name: "Kitty", emoji: "🐱",
      pal: { b: "#ffe0c2", p: "#ffa8c8", k: "#f5b27f", u: "#fff4ea", t: "#f5b27f" },
      tail: ["..o", ".ot", "oto", "to.", "o.."],
      grid: make([
        blank, blank,
        "..o..........o..",
        "..oo........oo..",
        "..obo......obo.."
      ], { row5: "..obpoooooopbo..", 6: ".obbbbbbbbbbbbo.", 7: ".obbbbbkkbbbbbo.", 8: ".obbbbkbbkbbbbo." })
    },
    panda: {
      name: "Panda", emoji: "🐼",
      pal: { b: "#ffffff", p: "#ffc2d9", k: "#3b2a35", h: "#ffffff", u: "#ffffff", a: "#3b2a35", l: "#3b2a35", t: "#3b2a35" },
      tail: ["oo", "to", "oo"],
      grid: make([
        blank, blank, blank,
        "..oo........oo..",
        ".okko......okko."
      ], { row5: ".okkooooooookko.", 9: "obkkbbbbbbbbkkbo", 10: "obkhkbbbbbbkhkbo", 11: "obkhkbbbbbbkhkbo", 12: "obkkkbbbbbbkkkbo", 13: "obpbbbbmmbbbbpbo" })
    },
    puppy: {
      name: "Puppy", emoji: "🐶",
      pal: { b: "#fff3e0", p: "#ff9ebd", k: "#d49a6a", u: "#ffffff", t: "#d49a6a" },
      tail: ["..o", ".ot", "oto", "to.", "o.."],
      grid: make([
        blank, blank, blank, blank,
        "...ooo....ooo..."
      ], { row5: "..okkkooookkko..", 6: ".okkkbbbbbbkkko.", 7: ".okkbbbbbbbbkko.", 8: ".okbbbbbbbbbbko.", 14: ".obbbbbppbbbbbo." })
    },
    hamster: {
      name: "Hamster", emoji: "🐹",
      pal: { b: "#ffc48a", p: "#ff9ebd", w: "#fffaf3", u: "#fffaf3" },
      grid: make([
        blank, blank, blank, blank,
        "...oo......oo..."
      ], { row5: "..oppoooooooppo.", 13: "obppwwwmmwwwppbo", 14: ".obbwwwwwwwwbbo.", 15: "..oobwwwwwwboo.." })
    },
    chick: {
      name: "Chick", emoji: "🐥",
      pal: { b: "#fff09a", p: "#ffb3c7", y: "#ff9f43", u: "#fffbd6", a: "#ffe066", l: "#ff9f43" },
      grid: make([
        blank, blank, blank,
        ".......oo.......",
        "......obbo......"
      ], { 13: "obppbbbyybbbppbo", 14: ".obbbbbyybbbbbo.", 16: "...oyyooooyyo..." })
    },
    axolotl: {
      name: "Axolotl", emoji: "🦎",
      pal: { b: "#ffc9de", p: "#ff8fb8", g: "#e85d99", u: "#ffe6ef", t: "#ffb0cd" },
      tail: ["oo.", "tto", "tto", "oo."],
      grid: make([
        blank, blank, blank, blank,
        "g..............g"
      ], { row5: ".g..oooooooo..g.", 6: "ggoobbbbbbbboogg", 7: "gobbbbbbbbbbbbog", 8: "gobbbbbbbbbbbbog", 13: "obppbmbbbbmbppbo", 14: ".obbbbmmmmbbbbo." })
    },
    fox: {
      name: "Fox", emoji: "🦊",
      pal: { b: "#ff9a4d", p: "#ffb3c7", k: "#6b3a2a", w: "#fff6ee", u: "#fff6ee", l: "#6b3a2a", a: "#ff9a4d", t: "#ff9a4d" },
      grid: make([
        blank,
        "..o..........o..",
        "..oo........oo..",
        "..oko......oko..",
        "..okbo....obko.."
      ], { row5: "..obboooooobbo..", 13: "obpwwwwmmwwwwpbo", 14: ".obwwwwwwwwwwbo.", 15: "..oowwwwwwwwoo.." }),
      tail: ["oo.", "wwo", "tto", "tto", "oo."]
    }
  };

  // Bodies replace the two little feet rows under the head. Legs come in three frames: standing, left step, right step.
  const BODY = {
    kid: {
      rows: ["...obbuuuubbo...", "...obuuuuuubo...", "...obbuuuubbo..."],
      legs: [
        ["...ollo..ollo...", "...oooo..oooo..."],
        ["...ollo..oooo...", "...oooo........."],
        ["...oooo..ollo...", ".........oooo..."]
      ],
      tailAt: 0
    },
    grown: {
      rows: ["...obbuuuubbo...", "..obbuuuuuubbo..", ".oaobuuuuuuboao.", ".oaobuuuuuuboao.", ".ooobbuuuubbooo.", "...obbbbbbbbo..."],
      legs: [
        ["...ollo..ollo...", "...ollo..ollo...", "...oooo..oooo..."],
        ["...ollo..ollo...", "...ollo..oooo...", "...oooo........."],
        ["...ollo..ollo...", "...oooo..ollo...", ".........oooo..."]
      ],
      tailAt: 4
    }
  };
  const stageOf = lv => lv >= 7 ? "grown" : lv >= 4 ? "kid" : "baby";

  // Render a pet as crisp SVG. Eyes go in their own group so they can blink; leg frames go in .pet-legs groups.
  // opts.level adds a small glow-up per level: 2 rosy cheeks, 4 body + sparkly eyes, 6 heart mark, 7 arms + longer legs, 10 golden outline.
  function petSVG(type, opts = {}) {
    const pet = PETS[type]; if (!pet) return "";
    const lv = opts.level || 1, stage = stageOf(lv);
    const pal = Object.assign({ o: OUT, e: INK, h: "#ffffff", m: INK, w: "#ffffff" }, pet.pal);
    ["u", "a", "l", "t"].forEach(c => { if (!pal[c]) pal[c] = pal.b; });
    if (lv >= 10) pal.o = "#b07d1c";
    const W = 16;
    const R = (x, y, f, w = 1, op) => `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${f}"${op ? ` opacity="${op}"` : ""}/>`;
    let grid = pet.grid, legFrames = null;
    if (stage !== "baby") {
      const B = BODY[stage], top = grid.length - 2;
      grid = [...grid.slice(0, top), ...B.rows.map(r => r.split(""))].map(r => Array.isArray(r) ? r : r.split(""));
      if (pet.tail) pet.tail.forEach((tr, dy) => [...tr].forEach((c, dx) => { const y = top + B.tailAt + dy, x = 13 + dx; if (c !== "." && grid[y] && grid[y][x] === ".") grid[y][x] = c; }));
      // the tail can hang beside the legs, so leg rows carry it too
      legFrames = B.legs.map(f => f.map((r, i) => {
        const row = r.split(""), dy = B.rows.length - B.tailAt + i;
        if (pet.tail && pet.tail[dy]) [...pet.tail[dy]].forEach((c, dx) => { if (c !== "." && row[13 + dx] === ".") row[13 + dx] = c; });
        return row.join("");
      }));
      grid = grid.map(r => r.join(""));
    }
    const H = grid.length + (legFrames ? legFrames[0].length : 0);
    let body = "", eyes = "", extra = "";
    const eyePx = [];
    const paint = (row, y, sink) => {
      let x = 0, out = "";
      while (x < W) {
        const c = row[x];
        if (c === "." || !pal[c]) { x++; continue; }
        let run = 1;
        while (x + run < W && row[x + run] === c) run++;
        const rect = R(x, y, pal[c], run);
        if (sink) out += rect;
        else if (c === "e" || c === "h") eyes += rect; else body += rect;
        if (!sink && c === "e") for (let i = 0; i < run; i++) eyePx.push([x + i, y]);
        if (!sink && c === "p" && y >= 12 && y <= 15 && lv >= 2) extra += R(x, y, "#ff5f97", run, .5); // blush
        x += run;
      }
      return out;
    };
    grid.forEach((row, y) => paint(row, y));
    if (lv >= 4) { // a second shine in the bottom corner of each eye
      [[0, 8], [8, 16]].forEach(([a, b]) => {
        const px = eyePx.filter(([x]) => x >= a && x < b); if (!px.length) return;
        const my = Math.max(...px.map(q => q[1])), row = px.filter(q => q[1] === my);
        const [ex] = a === 0 ? row.reduce((m, q) => q[0] > m[0] ? q : m) : row.reduce((m, q) => q[0] < m[0] ? q : m);
        eyes += R(ex, my, "#ffffff", 1, .9);
      });
    }
    if (lv >= 6) extra += R(10, 7, "#ff5c93") + R(12, 7, "#ff5c93") + R(10, 8, "#ff5c93", 3) + R(11, 9, "#ff5c93"); // little heart mark
    const legs = legFrames ? legFrames.map((f, i) => `<g class="pet-legs f${i}">${f.map((r, j) => paint(r, grid.length + j, true)).join("")}</g>`).join("") : "";
    const cls = opts.cls || "";
    return `<svg class="pet-svg ${cls}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" aria-label="${pet.name}">${body}${extra}${legs}<g class="pet-eyes">${eyes}</g></svg>`;
  }

  window.PETS = PETS;
  window.petSVG = petSVG;
})();
