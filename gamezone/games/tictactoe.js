/*
 * Tic Tac Toe game module for GameZone.
 * Two players alternate: ctx.players[0] = X, ctx.players[1] = O.
 */
(function () {
  "use strict";

  const STYLE_ID = "gz-tictactoe-style";
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".gz-tictactoe-wrap{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;max-width:320px;margin:0 auto;font-family:inherit;}",
      ".gz-tictactoe-status{font-size:1rem;font-weight:600;text-align:center;min-height:1.4em;}",
      ".gz-tictactoe-board{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%;}",
      ".gz-tictactoe-cell{aspect-ratio:1/1;min-width:0;font-size:2rem;font-weight:700;border:2px solid #888;border-radius:8px;background:#fff;color:#222;cursor:pointer;padding:0;}",
      ".gz-tictactoe-cell:focus-visible{outline:3px solid #2563eb;outline-offset:2px;}",
      ".gz-tictactoe-cell:disabled{cursor:default;}",
      ".gz-tictactoe-cell[data-mark=X]{color:#2563eb;}",
      ".gz-tictactoe-cell[data-mark=O]{color:#dc2626;}",
      ".gz-tictactoe-cell.gz-tictactoe-win{background:#fde68a;border-color:#d97706;}",
      ".gz-tictactoe-score{font-size:0.9rem;text-align:center;}",
      ".gz-tictactoe-reset{min-height:44px;padding:8px 16px;font-size:0.95rem;border:2px solid #444;border-radius:8px;background:#f3f4f6;color:#111;cursor:pointer;}",
      ".gz-tictactoe-reset:focus-visible{outline:3px solid #2563eb;outline-offset:2px;}",
      "@media (max-width:375px){.gz-tictactoe-cell{font-size:1.6rem;}}",
    ].join("\n");
    document.head.appendChild(style);
  }

  function winnerLine(board) {
    for (const line of LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) return line;
    }
    return null;
  }

  GameZone.register({
    id: "tictactoe",
    title: "Tic Tac Toe",
    description: "Classic 3x3. Get three in a row.",
    minPlayers: 2,
    maxPlayers: 2,
    mount(root, ctx) {
      injectStyle();
      const players = ctx.players;
      const names = { X: players[0].name, O: players[1].name };
      const score = { X: 0, O: 0, draws: 0 };
      let board = Array(9).fill("");
      let turn = "X";
      let over = false;

      root.innerHTML = "";
      const wrap = document.createElement("div");
      wrap.className = "gz-tictactoe-wrap";

      const status = document.createElement("p");
      status.className = "gz-tictactoe-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");

      const boardEl = document.createElement("div");
      boardEl.className = "gz-tictactoe-board";
      boardEl.setAttribute("role", "group");
      boardEl.setAttribute("aria-label", "Tic Tac Toe board");

      const scoreEl = document.createElement("p");
      scoreEl.className = "gz-tictactoe-score";

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "gz-tictactoe-reset";
      resetBtn.textContent = "Reset";

      const cells = [];
      for (let i = 0; i < 9; i++) {
        const row = Math.floor(i / 3) + 1;
        const col = (i % 3) + 1;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gz-tictactoe-cell";
        btn.dataset.index = String(i);
        btn.addEventListener("click", () => play(i));
        boardEl.appendChild(btn);
        cells.push(btn);
        btn.dataset.row = String(row);
        btn.dataset.col = String(col);
      }

      function label(i) {
        const mark = board[i];
        const state = mark ? mark : "empty";
        return "Row " + cells[i].dataset.row + " Column " + cells[i].dataset.col + ", " + state;
      }

      function render() {
        cells.forEach((btn, i) => {
          btn.textContent = board[i];
          btn.dataset.mark = board[i];
          btn.setAttribute("aria-label", label(i));
          btn.disabled = over || !!board[i];
          btn.classList.remove("gz-tictactoe-win");
        });
        scoreEl.textContent =
          names.X + " (X): " + score.X + "  |  " + names.O + " (O): " + score.O +
          "  |  Draws: " + score.draws;
      }

      function highlight(line) {
        line.forEach((i) => cells[i].classList.add("gz-tictactoe-win"));
      }

      function finish(text) {
        over = true;
        status.textContent = text;
        render();
        ctx.finish(text);
      }

      function play(i) {
        if (over || board[i]) return;
        board[i] = turn;
        const line = winnerLine(board);
        if (line) {
          score[turn] += 1;
          finish(names[turn] + " (" + turn + ") wins!");
          highlight(line);
          return;
        }
        if (board.every((m) => m)) {
          score.draws += 1;
          finish("It's a draw.");
          return;
        }
        turn = turn === "X" ? "O" : "X";
        status.textContent = names[turn] + " (" + turn + ") to move";
        render();
      }

      function reset() {
        board = Array(9).fill("");
        turn = "X";
        over = false;
        status.textContent = names.X + " (X) to move";
        render();
        cells[0].focus();
      }

      resetBtn.addEventListener("click", reset);

      wrap.append(status, boardEl, scoreEl, resetBtn);
      root.appendChild(wrap);
      reset();
      cells[0].focus();

      return function cleanup() {
        root.innerHTML = "";
      };
    },
  });
})();