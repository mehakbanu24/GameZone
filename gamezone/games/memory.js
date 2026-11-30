/*
 * Memory Match: 4x4 grid of 8 letter pairs, turn-based.
 * A match keeps the turn and scores +1; a mismatch flips back after 900ms and passes the turn.
 */
(function () {
  "use strict";

  const STYLE_ID = "gz-memory-style";
  const SYMBOLS = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const FLIP_DELAY = 900;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".gz-memory-wrap{display:flex;flex-direction:column;gap:12px;max-width:340px;margin:0 auto;box-sizing:border-box;}",
      ".gz-memory-status{margin:0;font-size:1rem;font-weight:600;}",
      ".gz-memory-scores{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 12px;font-size:0.9rem;}",
      ".gz-memory-scores li.gz-memory-current{font-weight:700;text-decoration:underline;}",
      ".gz-memory-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;}",
      ".gz-memory-card{position:relative;width:100%;min-width:0;aspect-ratio:1/1;margin:0;padding:0;border:2px solid #4a5568;border-radius:8px;background:#2d3748;color:#fff;font-size:1.4rem;font-weight:700;cursor:pointer;}",
      ".gz-memory-card:focus-visible{outline:3px solid #f6e05e;outline-offset:2px;}",
      ".gz-memory-card.gz-memory-open{background:#fff;color:#1a202c;}",
      ".gz-memory-card.gz-memory-matched{background:#276749;border-color:#68d391;color:#fff;cursor:default;}",
      "@media (max-width:360px){.gz-memory-card{font-size:1.1rem;}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function el(tag, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function ordinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  GameZone.register({
    id: "memory",
    title: "Memory Match",
    description: "Flip cards and find matching pairs.",
    minPlayers: 1,
    maxPlayers: 4,
    mount(root, ctx) {
      injectStyle();

      const players = ctx.players;
      const cards = shuffle(SYMBOLS.concat(SYMBOLS)).map(function (sym) {
        return { sym: sym, open: false, matched: false };
      });
      const scores = players.map(function () { return 0; });

      let turn = 0;
      let openIdx = [];
      let locked = false;
      let matchedCount = 0;
      let finished = false;
      let disposed = false;
      let timer = null;

      const wrap = el("div", "gz-memory-wrap");
      wrap.setAttribute("data-testid", "gz-memory-board");
      const status = el("p", "gz-memory-status");
      status.setAttribute("role", "status");
      const list = el("ul", "gz-memory-scores");
      const grid = el("div", "gz-memory-grid");
      wrap.appendChild(status);
      wrap.appendChild(list);
      wrap.appendChild(grid);
      root.appendChild(wrap);

      const buttons = cards.map(function (_, i) {
        const b = el("button", "gz-memory-card");
        b.type = "button";
        b.setAttribute("data-testid", "gz-memory-card-" + i);
        b.addEventListener("click", function () { onPick(i); });
        grid.appendChild(b);
        return b;
      });

      function renderCard(i) {
        const c = cards[i];
        const b = buttons[i];
        const faceUp = c.open || c.matched;
        let state = "face down";
        if (c.matched) state = c.sym + ", matched";
        else if (c.open) state = c.sym;
        b.textContent = faceUp ? c.sym : "";
        b.setAttribute("aria-label", "Card " + (i + 1) + ", " + state);
        b.setAttribute("aria-disabled", c.matched ? "true" : "false");
        b.classList.toggle("gz-memory-open", c.open);
        b.classList.toggle("gz-memory-matched", c.matched);
      }

      function renderInfo() {
        status.textContent = finished
          ? "Game over"
          : "Turn: " + players[turn].name + " | Pairs found: " + matchedCount + "/" + SYMBOLS.length;
        list.textContent = "";
        players.forEach(function (p, i) {
          const li = el("li");
          if (i === turn && !finished) li.classList.add("gz-memory-current");
          li.textContent = p.name + ": " + scores[i];
          list.appendChild(li);
        });
      }

      function finishGame() {
        finished = true;
        renderInfo();
        const order = players.map(function (p, i) {
          return { name: p.name, score: scores[i] };
        });
        order.sort(function (x, y) { return y.score - x.score; });
        const lines = order.map(function (p) {
          const place = 1 + order.filter(function (q) { return q.score > p.score; }).length;
          return ordinal(place) + ": " + p.name + " (" + p.score + (p.score === 1 ? " pair)" : " pairs)");
        });
        ctx.finish(lines.join("; "));
      }

      function onPick(i) {
        if (disposed || finished || locked) return;
        const c = cards[i];
        if (c.open || c.matched) return;

        c.open = true;
        renderCard(i);
        openIdx.push(i);
        if (openIdx.length < 2) return;

        locked = true;
        const a = openIdx[0];
        const b = openIdx[1];

        if (cards[a].sym === cards[b].sym) {
          cards[a].open = false;
          cards[b].open = false;
          cards[a].matched = true;
          cards[b].matched = true;
          matchedCount++;
          scores[turn]++;
          openIdx = [];
          locked = false;
          renderCard(a);
          renderCard(b);
          if (matchedCount === SYMBOLS.length) {
            finishGame();
          } else {
            renderInfo();
          }
          return;
        }

        renderInfo();
        timer = setTimeout(function () {
          timer = null;
          if (disposed) return;
          cards[a].open = false;
          cards[b].open = false;
          renderCard(a);
          renderCard(b);
          openIdx = [];
          locked = false;
          turn = (turn + 1) % players.length;
          renderInfo();
        }, FLIP_DELAY);
      }

      renderInfo();

      return function cleanup() {
        disposed = true;
        if (timer) clearTimeout(timer);
        timer = null;
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      };
    },
  });
})();