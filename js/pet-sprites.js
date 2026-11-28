/* Pixel pets — 16×17 grids.
   o outline · b body · p pink (cheeks/inner ears) · h eye shine · e eye · m mouth
   k markings · w white patch · y beak · g gills */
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
      pal: { b: "#ffffff", p: "#ffb3d1", k: "#ffd6e7" },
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
      pal: { b: "#ffe0c2", p: "#ffa8c8", k: "#f5b27f" },
      grid: make([
        blank, blank,
        "..o..........o..",
        "..oo........oo..",
        "..obo......obo.."
      ], { row5: "..obpoooooopbo..", 6: ".obbbbbbbbbbbbo.", 7: ".obbbbbkkbbbbbo.", 8: ".obbbbkbbkbbbbo." })
    },
    panda: {
      name: "Panda", emoji: "🐼",
      pal: { b: "#ffffff", p: "#ffc2d9", k: "#3b2a35", h: "#ffffff" },
      grid: make([
        blank, blank, blank,
        "..oo........oo..",
        ".okko......okko."
      ], { row5: ".okkooooooookko.", 9: "obkkbbbbbbbbkkbo", 10: "obkhkbbbbbbkhkbo", 11: "obkhkbbbbbbkhkbo", 12: "obkkkbbbbbbkkkbo", 13: "obpbbbbmmbbbbpbo" })
    },
    puppy: {
      name: "Puppy", emoji: "🐶",
      pal: { b: "#fff3e0", p: "#ff9ebd", k: "#d49a6a" },
      grid: make([
        blank, blank, blank, blank,
        "...ooo....ooo..."
      ], { row5: "..okkkooookkko..", 6: ".okkkbbbbbbkkko.", 7: ".okkbbbbbbbbkko.", 8: ".okbbbbbbbbbbko.", 14: ".obbbbbppbbbbbo." })
    },
    hamster: {
      name: "Hamster", emoji: "🐹",
      pal: { b: "#ffc48a", p: "#ff9ebd", w: "#fffaf3" },
      grid: make([
        blank, blank, blank, blank,
        "...oo......oo..."
      ], { row5: "..oppoooooooppo.", 13: "obppwwwmmwwwppbo", 14: ".obbwwwwwwwwbbo.", 15: "..oobwwwwwwboo.." })
    },
    chick: {
      name: "Chick", emoji: "🐥",
      pal: { b: "#fff09a", p: "#ffb3c7", y: "#ff9f43" },
      grid: make([
        blank, blank, blank,
        ".......oo.......",
        "......obbo......"
      ], { 13: "obppbbbyybbbppbo", 14: ".obbbbbyybbbbbo.", 16: "...oyyooooyyo..." })
    },
    axolotl: {
      name: "Axolotl", emoji: "🦎",
      pal: { b: "#ffc9de", p: "#ff8fb8", g: "#e85d99" },
      grid: make([
        blank, blank, blank, blank,
        "g..............g"
      ], { row5: ".g..oooooooo..g.", 6: "ggoobbbbbbbboogg", 7: "gobbbbbbbbbbbbog", 8: "gobbbbbbbbbbbbog", 13: "obppbmbbbbmbppbo", 14: ".obbbbmmmmbbbbo." })
    },
    frog: {
      name: "Froggy", emoji: "🐸",
      pal: { b: "#b4e8a8", p: "#ffa8c0" },
      grid: make([
        blank,
        blank,
        "..oooo....oooo..",
        ".obbbbo..obbbbo.",
        ".obhebo..obhebo."
      ], { row5: ".obeeboooobeebo.", 10: "obbbbbbbbbbbbbbo", 11: "obbbbbbbbbbbbbbo", 12: "obbbbbbbbbbbbbbo", 13: "obppbmbbbbmbppbo", 14: ".obbbbmmmmbbbbo." })
    }
  };

  // Render a pet as crisp SVG. Eyes go in their own group so they can blink.
  function petSVG(type, opts = {}) {
    const pet = PETS[type]; if (!pet) return "";
    const pal = Object.assign({ o: OUT, e: INK, h: "#ffffff", m: INK, w: "#ffffff" }, pet.pal);
    const grid = pet.grid, H = grid.length, W = 16;
    let body = "", eyes = "";
    grid.forEach((row, y) => {
      let x = 0;
      while (x < W) {
        const c = row[x];
        if (c === "." || !pal[c]) { x++; continue; }
        let run = 1;
        while (x + run < W && row[x + run] === c) run++;
        const rect = `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${pal[c]}"/>`;
        if ((c === "e" || c === "h") && !(type === "panda" && c === "h" && false)) eyes += rect; else body += rect;
        x += run;
      }
    });
    const cls = opts.cls || "";
    return `<svg class="pet-svg ${cls}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" aria-label="${pet.name}">${body}<g class="pet-eyes">${eyes}</g></svg>`;
  }

  window.PETS = PETS;
  window.petSVG = petSVG;
})();
