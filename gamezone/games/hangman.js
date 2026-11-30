/*
 * Hangman - pass-and-play word guessing. Players take turns guessing one
 * letter each (round-robin over ctx.players). Correct letter = +1 point for
 * the guesser. Six wrong guesses complete the figure and the game is lost.
 */
(function () {
  "use strict";

  var WORDS = [
    "apple", "river", "planet", "garden", "window", "silver", "rocket", "forest",
    "bridge", "candle", "dinner", "guitar", "hammer", "island", "jacket", "kitten",
    "ladder", "magnet", "needle", "orange", "pencil", "quartz", "rabbit", "saddle",
    "tomato", "umbrella", "violin", "wagon", "yellow", "zipper", "blanket", "cabbage",
    "diamond", "eleven", "feather", "glacier", "harvest", "insect", "journey", "kettle",
    "lantern", "meadow", "network", "pillow", "science", "thunder", "unicorn", "village",
    "whisper", "mountain", "computer", "elephant", "hospital", "treasure"
  ];

  var STYLE_ID = "gz-hangman-style";
  var CSS = [
    ".gz-hangman{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;justify-content:center;font-family:inherit;color:inherit;max-width:100%;box-sizing:border-box;padding:8px;}",
    ".gz-hangman-figure{flex:0 0 140px;max-width:140px;}",
    ".gz-hangman-svg{width:100%;height:auto;display:block;}",
    ".gz-hangman-svg line,.gz-hangman-svg circle{stroke:currentColor;stroke-width:4;stroke-linecap:round;fill:none;}",
    ".gz-hangman-part{visibility:hidden;}",
    ".gz-hangman-part.on{visibility:visible;}",
    ".gz-hangman-info{flex:1 1 220px;min-width:0;max-width:100%;}",
    ".gz-hangman-word{font-size:1.8rem;font-weight:700;letter-spacing:.2em;margin:4px 0 8px;word-break:break-all;font-family:monospace;}",
    ".gz-hangman-turn{margin:4px 0;font-weight:600;}",
    ".gz-hangman-wrong{margin:4px 0;font-size:.9rem;}",
    ".gz-hangman-keys{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;}",
    ".gz-hangman-key{flex:0 0 auto;min-width:36px;min-height:36px;padding:4px 6px;font:inherit;font-weight:600;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;cursor:pointer;}",
    ".gz-hangman-key:focus-visible{outline:3px solid #f5a623;outline-offset:2px;}",
    ".gz-hangman-key:disabled{opacity:.35;cursor:not-allowed;text-decoration:line-through;}",
    ".gz-hangman-scores{list-style:none;padding:0;margin:8px 0;font-size:.95rem;}",
    ".gz-hangman-scores li{margin:2px 0;}",
    ".gz-hangman-status{min-height:1.4em;margin:6px 0;font-style:italic;}",
    "@media (max-width:420px){.gz-hangman-figure{flex-basis:100%;max-width:120px;margin:0 auto;}.gz-hangman-word{font-size:1.4rem;}}"
  ].join("\n");

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  var SVG_NS = "http://www.w3.org/2000/svg";

  function svgEl(tag, attrs, cls) {
    var el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (cls) el.setAttribute("class", cls);
    return el;
  }

  function buildFigure() {
    var svg = svgEl("svg", { viewBox: "0 0 140 150", role: "img", "aria-label": "Hangman figure", "class": "gz-hangman-svg" });
    // Gallows (always visible)
    svg.appendChild(svgEl("line", { x1: 10, y1: 144, x2: 80, y2: 144 }));
    svg.appendChild(svgEl("line", { x1: 30, y1: 144, x2: 30, y2: 10 }));
    svg.appendChild(svgEl("line", { x1: 30, y1: 10, x2: 100, y2: 10 }));
    svg.appendChild(svgEl("line", { x1: 100, y1: 10, x2: 100, y2: 38 }));
    // Six wrong-guess parts, revealed one by one
    var parts = [
      svgEl("circle", { cx: 100, cy: 50, r: 12 }, "gz-hangman-part gz-hangman-p1"),
      svgEl("line", { x1: 100, y1: 62, x2: 100, y2: 100 }, "gz-hangman-part gz-hangman-p2"),
      svgEl("line", { x1: 100, y1: 72, x2: 84, y2: 88 }, "gz-hangman-part gz-hangman-p3"),
      svgEl("line", { x1: 100, y1: 72, x2: 116, y2: 88 }, "gz-hangman-part gz-hangman-p4"),
      svgEl("line", { x1: 100, y1: 100, x2: 86, y2: 124 }, "gz-hangman-part gz-hangman-p5"),
      svgEl("line", { x1: 100, y1: 100, x2: 114, y2: 124 }, "gz-hangman-part gz-hangman-p6")
    ];
    parts.forEach(function (p) { svg.appendChild(p); });
    return { svg: svg, parts: parts };
  }

  GameZone.register({
    id: "hangman",
    title: "Hangman",
    description: "Guess the hidden word before the figure is complete.",
    minPlayers: 2,
    maxPlayers: 4,
    mount: function (root, ctx) {
      injectStyle();
      var MAX_WRONG = 6;
      var players = ctx.players.slice();
      var word = WORDS[Math.floor(Math.random() * WORDS.length)].toUpperCase();
      var guessed = {};
      var wrong = 0;
      var turn = 0;
      var scores = {};
      var done = false;
      var status = "";
      players.forEach(function (p) { scores[p.id] = 0; });

      root.innerHTML = "";
      var wrap = document.createElement("div");
      wrap.className = "gz-hangman";
      var figure = document.createElement("div");
      figure.className = "gz-hangman-figure";
      var fig = buildFigure();
      figure.appendChild(fig.svg);
      var info = document.createElement("div");
      info.className = "gz-hangman-info";
      var wordEl = document.createElement("p");
      wordEl.className = "gz-hangman-word";
      wordEl.setAttribute("data-testid", "gz-hangman-word");
      var turnEl = document.createElement("p");
      turnEl.className = "gz-hangman-turn";
      var wrongEl = document.createElement("p");
      wrongEl.className = "gz-hangman-wrong";
      var keys = document.createElement("div");
      keys.className = "gz-hangman-keys";
      var scoresEl = document.createElement("ul");
      scoresEl.className = "gz-hangman-scores";
      var statusEl = document.createElement("p");
      statusEl.className = "gz-hangman-status";
      statusEl.setAttribute("role", "status");
      info.appendChild(wordEl);
      info.appendChild(turnEl);
      info.appendChild(wrongEl);
      info.appendChild(keys);
      info.appendChild(scoresEl);
      info.appendChild(statusEl);
      wrap.appendChild(figure);
      wrap.appendChild(info);
      root.appendChild(wrap);

      var letterButtons = {};
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(function (letter) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gz-hangman-key";
        btn.textContent = letter;
        btn.setAttribute("aria-label", "Guess letter " + letter);
        btn.setAttribute("data-letter", letter);
        letterButtons[letter] = btn;
        keys.appendChild(btn);
      });

      function isSolved() {
        return word.split("").every(function (c) { return guessed[c]; });
      }

      function ranking() {
        return players.slice()
          .sort(function (a, b) { return scores[b.id] - scores[a.id]; })
          .map(function (p, i) { return (i + 1) + ". " + p.name + " (" + scores[p.id] + " pts)"; })
          .join(", ");
      }

      function render() {
        var masked = word.split("").map(function (c) {
          return (done || guessed[c]) ? c : "_";
        }).join(" ");
        wordEl.textContent = masked;
        var current = players[turn];
        turnEl.textContent = done ? "Game over" : "Turn: " + (current ? current.name : "");
        wrongEl.textContent = "Wrong guesses: " + wrong + " / " + MAX_WRONG +
          " | Guessed: " + (Object.keys(guessed).sort().join(" ") || "none");
        fig.parts.forEach(function (p, i) {
          p.classList.toggle("on", (done && wrong >= MAX_WRONG) || wrong > i);
        });
        Object.keys(letterButtons).forEach(function (l) {
          letterButtons[l].disabled = done || !!guessed[l];
        });
        scoresEl.textContent = "";
        players.forEach(function (p) {
          var li = document.createElement("li");
          li.textContent = p.name + ": " + scores[p.id];
          scoresEl.appendChild(li);
        });
        statusEl.textContent = status;
      }

      function finish(summary) {
        done = true;
        render();
        ctx.finish(summary);
      }

      function guess(letter) {
        if (done || guessed[letter]) return;
        var p = players[turn];
        guessed[letter] = true;
        if (word.indexOf(letter) >= 0) {
          scores[p.id] += 1;
          status = p.name + " found " + letter + "! +1 point.";
        } else {
          wrong += 1;
          status = p.name + " missed " + letter + ".";
        }
        turn = (turn + 1) % players.length;

        if (isSolved()) {
          finish("The word was " + word + ". Ranking: " + ranking());
        } else if (wrong >= MAX_WRONG) {
          finish("The word was " + word + ". Nobody got it.");
        } else {
          render();
        }
      }

      function onClick(event) {
        var btn = event.target.closest ? event.target.closest("button[data-letter]") : null;
        if (!btn || btn.disabled) return;
        guess(btn.getAttribute("data-letter"));
      }

      keys.addEventListener("click", onClick);
      render();

      return function cleanup() {
        done = true;
        keys.removeEventListener("click", onClick);
        root.innerHTML = "";
      };
    }
  });
})();