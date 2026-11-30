/*
 * Sudoku game module for GameZone (classic script, self-registers).
 * Puzzle: random solved board (backtracking, shuffled digits) minus 45 cells.
 * Win: every cell filled and no row/column/box conflicts -> ctx.finish(...).
 */
(function () {
  "use strict";

  const STYLE_ID = "gz-sudoku-style";
  const CSS = `
.gz-sudoku-wrap{font-family:system-ui,sans-serif;max-width:420px;margin:0 auto;color:#1d2433;box-sizing:border-box}
.gz-sudoku-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
.gz-sudoku-timer{font-variant-numeric:tabular-nums;font-weight:600}
.gz-sudoku-grid{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));width:100%;aspect-ratio:1;border:3px solid #1d2433;box-sizing:border-box;background:#fff}
.gz-sudoku-cell{min-width:36px;min-height:36px;padding:0;margin:0;font:inherit;font-size:clamp(16px,4.5vw,22px);border:1px solid #b8c0cc;border-radius:0;background:#fff;color:#1d4ed8;cursor:pointer}
.gz-sudoku-br{border-right:3px solid #1d2433}
.gz-sudoku-bb{border-bottom:3px solid #1d2433}
.gz-sudoku-given{color:#111;font-weight:700;background:#f1f5f9}
.gz-sudoku-conflict{background:#fee2e2;color:#b91c1c}
.gz-sudoku-selected{outline:3px solid #f59e0b;outline-offset:-3px}
.gz-sudoku-btn{min-height:40px;min-width:36px;padding:0 10px;border:1px solid #1d2433;border-radius:6px;background:#fff;color:#1d2433;font:inherit;cursor:pointer}
.gz-sudoku-btn:hover{background:#eef2ff}
.gz-sudoku-cell:focus-visible,.gz-sudoku-btn:focus-visible{outline:2px solid #2563eb;outline-offset:2px;position:relative;z-index:1}
.gz-sudoku-pad{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:10px}
.gz-sudoku-msg{min-height:1.4em;margin-top:8px;font-size:14px}
.gz-sudoku-msg-error{color:#b91c1c}
.gz-sudoku-msg-ok{color:#15803d;font-weight:600}
`;

  function injectStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.appendChild(style);
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  function canPlace(b, i, d) {
    const r = Math.floor(i / 9), c = i % 9;
    for (let k = 0; k < 9; k++) {
      if (b[r * 9 + k] === d || b[k * 9 + c] === d) return false;
    }
    const br = r - (r % 3), bc = c - (c % 3);
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        if (b[(br + y) * 9 + bc + x] === d) return false;
      }
    }
    return true;
  }

  function fillBoard(b, i) {
    if (i === 81) return true;
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (canPlace(b, i, d)) {
        b[i] = d;
        if (fillBoard(b, i + 1)) return true;
        b[i] = 0;
      }
    }
    return false;
  }

  function makePuzzle() {
    const solution = new Array(81).fill(0);
    fillBoard(solution, 0);
    const puzzle = solution.slice();
    shuffle(Array.from({ length: 81 }, (_, i) => i))
      .slice(0, 45)
      .forEach((i) => { puzzle[i] = 0; });
    return puzzle;
  }

  // True when cell i holds a value that repeats in its row, column or box.
  function hasConflict(vals, i) {
    const v = vals[i];
    if (!v) return false;
    const r = Math.floor(i / 9), c = i % 9;
    const br = r - (r % 3), bc = c - (c % 3);
    for (let j = 0; j < 81; j++) {
      if (j === i || vals[j] !== v) continue;
      const rr = Math.floor(j / 9), cc = j % 9;
      if (rr === r || cc === c || (rr - (rr % 3) === br && cc - (cc % 3) === bc)) {
        return true;
      }
    }
    return false;
  }

  function fmtTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  GameZone.register({
    id: "sudoku",
    title: "Sudoku",
    description: "Fill the 9x9 grid so every row, column and box has 1-9.",
    minPlayers: 1,
    maxPlayers: 1,
    mount(root, ctx) {
      const doc = root.ownerDocument;
      injectStyle(doc);

      const player = (ctx.players && ctx.players[0] && ctx.players[0].name) || "Player";
      const given = makePuzzle();
      const isGiven = given.map((v) => v !== 0);
      const vals = given.slice();
      const cells = [];
      let selected = -1;
      let finished = false;
      const start = Date.now();

      const wrap = doc.createElement("div");
      wrap.className = "gz-sudoku-wrap";

      const top = doc.createElement("div");
      top.className = "gz-sudoku-top";
      const timerEl = doc.createElement("span");
      timerEl.className = "gz-sudoku-timer";
      timerEl.setAttribute("role", "timer");
      timerEl.textContent = "00:00";
      const checkBtn = doc.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "gz-sudoku-btn";
      checkBtn.textContent = "Check";
      top.append(timerEl, checkBtn);

      const grid = doc.createElement("div");
      grid.className = "gz-sudoku-grid";
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", "Sudoku board");

      const msg = doc.createElement("div");
      msg.className = "gz-sudoku-msg";
      msg.setAttribute("role", "status");
      msg.setAttribute("aria-live", "polite");

      const pad = doc.createElement("div");
      pad.className = "gz-sudoku-pad";
      pad.setAttribute("role", "group");
      pad.setAttribute("aria-label", "Number pad");

      for (let i = 0; i < 81; i++) {
        const r = Math.floor(i / 9), c = i % 9;
        const cell = doc.createElement("button");
        cell.type = "button";
        cell.setAttribute("aria-label", "Row " + (r + 1) + " Column " + (c + 1));
        cell.dataset.index = String(i);
        cell.addEventListener("click", () => {
          selected = i;
          render();
          cell.focus();
        });
        cells.push(cell);
        grid.appendChild(cell);
      }

      for (let n = 1; n <= 9; n++) {
        const b = doc.createElement("button");
        b.type = "button";
        b.className = "gz-sudoku-btn";
        b.textContent = String(n);
        b.setAttribute("aria-label", "Enter " + n);
        b.addEventListener("click", () => setValue(n));
        pad.appendChild(b);
      }
      const erase = doc.createElement("button");
      erase.type = "button";
      erase.className = "gz-sudoku-btn";
      erase.textContent = "Erase";
      erase.setAttribute("aria-label", "Erase");
      erase.addEventListener("click", () => setValue(0));
      pad.appendChild(erase);

      wrap.append(top, grid, msg, pad);
      root.appendChild(wrap);

      const timerId = setInterval(tick, 1000);

      function elapsed() {
        return Math.floor((Date.now() - start) / 1000);
      }

      function tick() {
        timerEl.textContent = fmtTime(elapsed());
      }

      function setMsg(text, kind) {
        msg.textContent = text;
        msg.className = "gz-sudoku-msg" + (kind ? " gz-sudoku-msg-" + kind : "");
      }

      function render() {
        for (let i = 0; i < 81; i++) {
          const cls = ["gz-sudoku-cell"];
          if (i % 9 === 2 || i % 9 === 5) cls.push("gz-sudoku-br");
          if (Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5) cls.push("gz-sudoku-bb");
          if (isGiven[i]) cls.push("gz-sudoku-given");
          if (hasConflict(vals, i)) cls.push("gz-sudoku-conflict");
          if (i === selected) cls.push("gz-sudoku-selected");
          cells[i].className = cls.join(" ");
          cells[i].textContent = vals[i] ? String(vals[i]) : "";
        }
      }

      function isComplete() {
        for (let i = 0; i < 81; i++) {
          if (!vals[i] || hasConflict(vals, i)) return false;
        }
        return true;
      }

      function finishGame() {
        finished = true;
        clearInterval(timerId);
        const t = fmtTime(elapsed());
        timerEl.textContent = t;
        setMsg("Solved!", "ok");
        ctx.finish(player + " solved it in " + t);
      }

      function setValue(d) {
        if (finished) return;
        if (selected < 0) {
          setMsg("Select a cell first.", "error");
          return;
        }
        if (isGiven[selected]) {
          setMsg("That cell is part of the puzzle.", "error");
          return;
        }
        vals[selected] = d;
        setMsg("");
        render();
        if (d && isComplete()) finishGame();
      }

      function move(dr, dc) {
        if (selected < 0) selected = 0;
        const r = Math.min(8, Math.max(0, Math.floor(selected / 9) + dr));
        const c = Math.min(8, Math.max(0, (selected % 9) + dc));
        selected = r * 9 + c;
        render();
        cells[selected].focus();
      }

      const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      function onKey(e) {
        if (/^[1-9]$/.test(e.key)) {
          e.preventDefault();
          setValue(Number(e.key));
        } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
          e.preventDefault();
          setValue(0);
        } else if (ARROWS[e.key]) {
          e.preventDefault();
          move(ARROWS[e.key][0], ARROWS[e.key][1]);
        }
      }

      checkBtn.addEventListener("click", () => {
        if (finished) return;
        const empty = vals.filter((v) => !v).length;
        const conflicts = cells.filter((_, i) => vals[i] && hasConflict(vals, i)).length;
        if (empty || conflicts) {
          setMsg(empty + " empty, " + conflicts + " conflicting cell(s).", "error");
        } else {
          finishGame();
        }
      });

      wrap.addEventListener("keydown", onKey);
      render();

      return function cleanup() {
        finished = true;
        clearInterval(timerId);
        wrap.removeEventListener("keydown", onKey);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      };
    },
  });
})();