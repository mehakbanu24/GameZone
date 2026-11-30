(function () {
  "use strict";

  const TOTAL_ROUNDS = 5;
  const MOVES = ["rock", "paper", "scissors"];
  // BEATS[a] lists the moves that move "a" beats.
  const BEATS = { rock: ["scissors"], paper: ["rock"], scissors: ["paper"] };

  const STYLE_ID = "gz-rps-style";
  const CSS = `
.gz-rps-wrap { font-family: inherit; max-width: 360px; margin: 0 auto; color: inherit; }
.gz-rps-status { font-size: 16px; font-weight: 600; margin: 4px 0 12px; text-align: center; }
.gz-rps-moves { display: grid; grid-template-columns: 1fr; gap: 8px; }
.gz-rps-btn { min-height: 44px; padding: 8px 12px; font-size: 16px; border: 2px solid #334155;
  border-radius: 8px; background: #1e293b; color: #f8fafc; cursor: pointer; width: 100%; }
.gz-rps-btn:hover { background: #334155; }
.gz-rps-btn:focus-visible { outline: 3px solid #facc15; outline-offset: 2px; }
.gz-rps-table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 14px; }
.gz-rps-table th, .gz-rps-table td { border-bottom: 1px solid #334155; padding: 6px 4px; text-align: left; }
.gz-rps-table td.gz-rps-num, .gz-rps-table th.gz-rps-num { text-align: right; }
.gz-rps-note { font-size: 14px; margin: 8px 0; text-align: center; word-wrap: break-word; }
.gz-rps-panel { display: flex; flex-direction: column; gap: 10px; }
@media (max-width: 400px) { .gz-rps-status { font-size: 15px; } .gz-rps-btn { font-size: 15px; } }
`;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, className, onClick) {
    const b = el("button", "gz-rps-btn " + (className || ""), label);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.addEventListener("click", onClick);
    return b;
  }

  GameZone.register({
    id: "rps",
    title: "Rock Paper Scissors",
    description: "Best of 5 rounds. Pick your move in turn.",
    minPlayers: 2,
    maxPlayers: 4,
    mount(root, ctx) {
      injectStyle();
      const players = ctx.players;
      const scores = players.map(() => 0);
      let round = 1;
      let turn = 0;
      let picks = [];
      let destroyed = false;

      const wrap = el("div", "gz-rps-wrap");
      root.appendChild(wrap);

      function renderScoreTable() {
        const table = el("table", "gz-rps-table");
        table.setAttribute("aria-label", "Score table");
        const head = el("tr");
        head.appendChild(el("th", "", "Player"));
        head.appendChild(el("th", "gz-rps-num", "Score"));
        const thead = el("thead");
        thead.appendChild(head);
        table.appendChild(thead);
        const tbody = el("tbody");
        players.forEach((p, i) => {
          const tr = el("tr");
          tr.appendChild(el("td", "", p.name));
          tr.appendChild(el("td", "gz-rps-num", String(scores[i])));
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        return table;
      }

      function header() {
        return el("p", "gz-rps-note", "Round " + round + " of " + TOTAL_ROUNDS);
      }

      // Pass-and-play: show the pick buttons only to the current player.
      function renderPick() {
        wrap.textContent = "";
        const panel = el("div", "gz-rps-panel");
        panel.appendChild(header());
        panel.appendChild(el("p", "gz-rps-status", players[turn].name + ", make your move"));
        const moves = el("div", "gz-rps-moves");
        MOVES.forEach((m) => {
          const label = "Choose " + m;
          moves.appendChild(button(label, "", () => onPick(m)));
        });
        panel.appendChild(moves);
        panel.appendChild(renderScoreTable());
        wrap.appendChild(panel);
      }

      // Hides the choice just made; the next player must press Ready.
      function renderReady() {
        wrap.textContent = "";
        const next = players[turn];
        const panel = el("div", "gz-rps-panel");
        panel.appendChild(header());
        panel.appendChild(el("p", "gz-rps-status", "Pass to " + next.name));
        panel.appendChild(el("p", "gz-rps-note", "Make sure only " + next.name + " looks at the screen."));
        panel.appendChild(button("Ready", "", () => {
          renderPick();
        }));
        wrap.appendChild(panel);
      }

      function onPick(move) {
        if (destroyed) return;
        picks[turn] = move;
        turn += 1;
        if (turn < players.length) {
          renderReady();
        } else {
          renderReveal();
        }
      }

      function roundWins(i) {
        let wins = 0;
        players.forEach((_, j) => {
          if (j !== i && BEATS[picks[i]].indexOf(picks[j]) !== -1) wins += 1;
        });
        return wins;
      }

      function renderReveal() {
        const wins = players.map((_, i) => roundWins(i));
        wins.forEach((w, i) => { scores[i] += w; });
        wrap.textContent = "";
        const panel = el("div", "gz-rps-panel");
        panel.appendChild(header());
        panel.appendChild(el("p", "gz-rps-status", "Reveal"));

        const table = el("table", "gz-rps-table");
        table.setAttribute("aria-label", "Round results");
        const thead = el("thead");
        const hr = el("tr");
        hr.appendChild(el("th", "", "Player"));
        hr.appendChild(el("th", "", "Move"));
        hr.appendChild(el("th", "gz-rps-num", "Won"));
        thead.appendChild(hr);
        table.appendChild(thead);
        const tbody = el("tbody");
        players.forEach((p, i) => {
          const tr = el("tr");
          tr.appendChild(el("td", "", p.name));
          tr.appendChild(el("td", "", picks[i]));
          tr.appendChild(el("td", "gz-rps-num", "+" + wins[i]));
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        panel.appendChild(table);
        panel.appendChild(renderScoreTable());

        const isLast = round >= TOTAL_ROUNDS;
        panel.appendChild(button(isLast ? "See final result" : "Next round", "", () => {
          if (destroyed) return;
          if (isLast) {
            finish();
          } else {
            round += 1;
            turn = 0;
            picks = [];
            renderPick();
          }
        }));
        wrap.appendChild(panel);
      }

      function finish() {
        const ranking = players
          .map((p, i) => ({ name: p.name, score: scores[i] }))
          .sort((a, b) => b.score - a.score);
        const top = ranking[0].score;
        const winners = ranking.filter((r) => r.score === top).map((r) => r.name);
        const lines = ranking.map((r, i) => (i + 1) + ". " + r.name + " - " + r.score + " pts");
        const summary = (winners.length > 1
          ? "Tie for first: " + winners.join(", ")
          : "Winner: " + winners[0]) + ". Ranking: " + lines.join("; ");

        wrap.textContent = "";
        const panel = el("div", "gz-rps-panel");
        panel.appendChild(el("p", "gz-rps-status", "Final result"));
        panel.appendChild(el("p", "gz-rps-note", summary));
        panel.appendChild(renderScoreTable());
        wrap.appendChild(panel);
        ctx.finish(summary);
      }

      renderPick();

      return function cleanup() {
        destroyed = true;
        wrap.textContent = "";
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      };
    },
  });
})();