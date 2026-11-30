/*
 * Math Puzzle: turn-based arithmetic race against a 10-second clock per problem.
 * Players take turns round-robin over ctx.players for 10 rounds.
 * Difficulty rises every 3 rounds. +1 point per correct answer.
 */
(function () {
  "use strict";

  var STYLE_ID = "gz-mathpuzzle-style";
  var TOTAL_ROUNDS = 10;
  var TIME_MS = 10000;
  var TICK_MS = 100;
  var NEXT_DELAY_MS = 1200;
  var ORDINALS = ["1st", "2nd", "3rd", "4th"];
  var CSS = [
    ".gz-mathpuzzle-wrap{box-sizing:border-box;width:100%;max-width:360px;margin:0 auto;padding:12px;font-family:system-ui,sans-serif;color:#1d2330;text-align:center}",
    ".gz-mathpuzzle-turn{font-size:1.05rem;font-weight:600;margin:4px 0;overflow-wrap:anywhere}",
    ".gz-mathpuzzle-round{font-size:.85rem;color:#5b6475;margin:0 0 8px}",
    ".gz-mathpuzzle-problem{font-size:2rem;font-weight:700;margin:10px 0;min-height:2.4rem}",
    ".gz-mathpuzzle-track{height:12px;background:#e3e7ef;border-radius:6px;overflow:hidden}",
    ".gz-mathpuzzle-fill{height:100%;width:100%;background:#2f80ed;transition:width .1s linear}",
    ".gz-mathpuzzle-time{font-size:.85rem;color:#5b6475;margin:4px 0 10px}",
    ".gz-mathpuzzle-form{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}",
    ".gz-mathpuzzle-input{box-sizing:border-box;flex:1 1 140px;min-width:0;max-width:220px;font-size:1.1rem;padding:8px 10px;border:2px solid #b9c1d0;border-radius:8px}",
    ".gz-mathpuzzle-btn{font-size:1rem;padding:8px 16px;border:0;border-radius:8px;background:#2f80ed;color:#fff;cursor:pointer}",
    ".gz-mathpuzzle-btn:disabled{background:#9aa5b8;cursor:default}",
    ".gz-mathpuzzle-wrap button:focus-visible,.gz-mathpuzzle-input:focus-visible{outline:3px solid #f2c94c;outline-offset:2px}",
    ".gz-mathpuzzle-feedback{min-height:1.4em;margin:10px 0;font-weight:600}",
    ".gz-mathpuzzle-scores{list-style:none;padding:0;margin:8px 0 0;display:flex;flex-direction:column;gap:4px}",
    ".gz-mathpuzzle-score{padding:6px 10px;border-radius:6px;background:#f2f4f8;overflow-wrap:anywhere}",
    ".gz-mathpuzzle-score--active{background:#dcebff;font-weight:700}"
  ].join("\n");

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function rand(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  // Difficulty tiers: rounds 1-3, 4-6, 7-9, 10.
  function makeProblem(round) {
    var tier = Math.min(3, Math.floor(round / 3));
    var range = [10, 25, 50, 99][tier];
    var factorMax = [5, 9, 12, 15][tier];
    var ops = ["+", "-", "*", "/"];
    var op = ops[rand(0, ops.length - 1)];
    var a, b, answer;
    if (op === "+") {
      a = rand(1, range);
      b = rand(1, range);
      answer = a + b;
    } else if (op === "-") {
      a = rand(1, range);
      b = rand(1, a); // keeps results non-negative
      answer = a - b;
    } else if (op === "*") {
      a = rand(2, factorMax);
      b = rand(2, factorMax);
      answer = a * b;
    } else {
      // Integer division: build a = b * answer so the result is exact.
      b = rand(2, factorMax);
      answer = rand(2, factorMax);
      a = b * answer;
      op = "/";
    }
    var symbol = op === "*" ? "\u00D7" : op === "/" ? "\u00F7" : op;
    return { text: a + " " + symbol + " " + b + " = ?", answer: answer };
  }

  GameZone.register({
    id: "mathpuzzle",
    title: "Math Puzzle",
    description: "Solve arithmetic challenges against the clock. 10 rounds.",
    minPlayers: 1,
    maxPlayers: 4,
    mount: function (root, ctx) {
      injectStyle();
      var players = ctx.players;
      var n = players.length;
      var scores = players.map(function () { return 0; });
      var round = 0;
      var current = null;
      var deadline = 0;
      var tickTimer = null;
      var nextTimer = null;
      var done = false;

      var wrap = el("div", "gz-mathpuzzle-wrap");
      var turnEl = el("p", "gz-mathpuzzle-turn");
      var roundEl = el("p", "gz-mathpuzzle-round");
      var problemEl = el("div", "gz-mathpuzzle-problem");
      var track = el("div", "gz-mathpuzzle-track");
      var fill = el("div", "gz-mathpuzzle-fill");
      var timeEl = el("div", "gz-mathpuzzle-time");
      var form = el("form", "gz-mathpuzzle-form");
      var input = el("input", "gz-mathpuzzle-input");
      var submitBtn = el("button", "gz-mathpuzzle-btn", "Submit");
      var feedback = el("div", "gz-mathpuzzle-feedback");
      var scoreList = el("ul", "gz-mathpuzzle-scores");

      input.type = "number";
      input.inputMode = "numeric";
      input.step = "any";
      input.required = true;
      input.setAttribute("aria-label", "Your answer");
      submitBtn.type = "submit";
      feedback.setAttribute("aria-live", "polite");
      problemEl.setAttribute("aria-live", "polite");

      track.appendChild(fill);
      form.appendChild(input);
      form.appendChild(submitBtn);
      wrap.appendChild(turnEl);
      wrap.appendChild(roundEl);
      wrap.appendChild(problemEl);
      wrap.appendChild(track);
      wrap.appendChild(timeEl);
      wrap.appendChild(form);
      wrap.appendChild(feedback);
      wrap.appendChild(scoreList);
      root.appendChild(wrap);

      function stopTimers() {
        if (tickTimer !== null) clearInterval(tickTimer);
        if (nextTimer !== null) clearTimeout(nextTimer);
        tickTimer = null;
        nextTimer = null;
      }

      function renderScores() {
        var activeIndex = round < TOTAL_ROUNDS ? round % n : -1;
        scoreList.textContent = "";
        players.forEach(function (p, i) {
          var li = el("li", "gz-mathpuzzle-score" + (i === activeIndex ? " gz-mathpuzzle-score--active" : ""));
          li.textContent = p.name + ": " + scores[i];
          scoreList.appendChild(li);
        });
      }

      function update() {
        var left = Math.max(0, deadline - Date.now());
        fill.style.width = (left / TIME_MS * 100) + "%";
        timeEl.textContent = "Time left: " + Math.ceil(left / 1000) + "s";
        if (left <= 0) resolve(null);
      }

      function finish() {
        done = true;
        stopTimers();
        current = null;
        input.disabled = true;
        submitBtn.disabled = true;
        var ranking = players
          .map(function (p, i) { return { name: p.name, score: scores[i], index: i }; })
          .sort(function (x, y) { return y.score - x.score || x.index - y.index; });
        var summary = ranking
          .map(function (r, i) { return (ORDINALS[i] || (i + 1) + "th") + ": " + r.name + " (" + r.score + ")"; })
          .join("\n");
        turnEl.textContent = "Game over";
        roundEl.textContent = "All " + TOTAL_ROUNDS + " rounds complete";
        problemEl.textContent = "";
        timeEl.textContent = "";
        fill.style.width = "0%";
        renderScores();
        ctx.finish(summary);
      }

      function startRound() {
        nextTimer = null;
        if (done) return;
        if (round >= TOTAL_ROUNDS) return finish();
        var player = players[round % n];
        current = makeProblem(round);
        turnEl.textContent = "Turn: " + player.name;
        roundEl.textContent = "Round " + (round + 1) + " of " + TOTAL_ROUNDS;
        problemEl.textContent = current.text;
        feedback.textContent = "";
        input.value = "";
        input.disabled = false;
        submitBtn.disabled = false;
        renderScores();
        deadline = Date.now() + TIME_MS;
        update();
        tickTimer = setInterval(update, TICK_MS);
        input.focus();
      }

      // value: number from the player, or null on timeout.
      function resolve(value) {
        if (done || !current) return;
        stopTimers();
        var correct = value !== null && value === current.answer;
        var idx = round % n;
        if (correct) scores[idx] += 1;
        if (value === null) {
          feedback.textContent = "Time's up! Answer was " + current.answer;
        } else if (correct) {
          feedback.textContent = "Correct!";
        } else {
          feedback.textContent = "Wrong. Answer was " + current.answer;
        }
        current = null;
        input.disabled = true;
        submitBtn.disabled = true;
        round += 1;
        renderScores();
        nextTimer = setTimeout(startRound, NEXT_DELAY_MS);
      }

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (done || !current) return;
        var raw = input.value.trim();
        if (raw === "") return;
        var value = Number(raw);
        if (!isFinite(value)) return;
        resolve(value);
      });

      startRound();

      return function cleanup() {
        done = true;
        stopTimers();
        current = null;
        root.textContent = "";
      };
    }
  });
})();