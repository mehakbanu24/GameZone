/*
 * Reaction Test: turn-based, round-robin over ctx.players, 3 attempts each.
 * Red ("Wait...") -> random 1.5-4 s delay -> green ("Click!"). Reaction time
 * is measured with performance.now(). Clicking while red is a false start and
 * the attempt is retried. Each player's best time is kept.
 */
(function () {
  "use strict";

  var STYLE_ID = "gz-reaction-style";
  var ATTEMPTS = 3;
  var PAUSE_MS = 1000;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".gz-reaction{display:flex;flex-direction:column;align-items:center;gap:12px;box-sizing:border-box;width:100%;max-width:100%;padding:12px}",
      ".gz-reaction-turn{margin:0;font-size:1.1rem;font-weight:600;text-align:center}",
      ".gz-reaction-status{margin:0;min-height:1.4em;font-size:.95rem;text-align:center}",
      ".gz-reaction-target{box-sizing:border-box;width:100%;max-width:340px;height:200px;border:3px solid #222;border-radius:14px;background:#c0392b;color:#fff;font-size:1.6rem;font-weight:700;cursor:pointer;transition:background-color .15s ease}",
      ".gz-reaction-target.gz-reaction-green{background:#27ae60}",
      ".gz-reaction-target:focus-visible{outline:3px solid #f1c40f;outline-offset:3px}",
      ".gz-reaction-list{box-sizing:border-box;width:100%;max-width:340px;margin:0;padding:0;list-style:none;font-size:.9rem}",
      ".gz-reaction-list li{padding:2px 0;border-bottom:1px solid #ddd}",
      "@media (max-width:400px){.gz-reaction-target{height:160px;font-size:1.3rem}}",
      "@media (prefers-reduced-motion: reduce){.gz-reaction-target{transition:none}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function ordinal(n) {
    var s = ["th", "st", "nd", "rd"];
    var v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  GameZone.register({
    id: "reaction",
    title: "Reaction Test",
    description: "Click as fast as you can when the box turns green.",
    minPlayers: 1,
    maxPlayers: 4,
    mount: function (root, ctx) {
      injectStyle();

      var players = ctx.players;
      var best = players.map(function () { return null; });
      var pIdx = 0;
      var attempt = 0;
      var phase = "idle"; // "idle" | "red" | "green"
      var greenAt = 0;
      var timer = null;
      var finished = false;

      var wrap = document.createElement("div");
      wrap.className = "gz-reaction";
      var turnEl = document.createElement("p");
      turnEl.className = "gz-reaction-turn";
      var target = document.createElement("button");
      target.type = "button";
      target.className = "gz-reaction-target";
      var statusEl = document.createElement("p");
      statusEl.className = "gz-reaction-status";
      statusEl.setAttribute("role", "status");
      statusEl.setAttribute("aria-live", "polite");
      var listEl = document.createElement("ul");
      listEl.className = "gz-reaction-list";
      listEl.setAttribute("aria-label", "Attempt results");
      wrap.appendChild(turnEl);
      wrap.appendChild(target);
      wrap.appendChild(statusEl);
      wrap.appendChild(listEl);
      root.appendChild(wrap);

      function clearTimer() {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      }

      function setTarget(isGreen, text, label) {
        target.classList.toggle("gz-reaction-green", isGreen);
        target.textContent = text;
        target.setAttribute("aria-label", label);
      }

      function setTurnLabel() {
        turnEl.textContent = players[pIdx].name + ": attempt " +
          (attempt + 1) + " of " + ATTEMPTS;
      }

      function startAttempt() {
        timer = null;
        if (finished) return;
        phase = "red";
        setTurnLabel();
        setTarget(false, "Wait...", "Wait. Do not click yet.");
        statusEl.textContent = "Wait for green...";
        var delay = 1500 + Math.random() * 2500;
        timer = setTimeout(goGreen, delay);
      }

      function goGreen() {
        timer = null;
        if (finished) return;
        phase = "green";
        greenAt = performance.now();
        setTarget(true, "Click!", "Click now!");
        statusEl.textContent = "Click now!";
      }

      function pauseThen(fn, message) {
        phase = "idle";
        setTarget(false, "Wait...", "Wait. Do not click yet.");
        statusEl.textContent = message;
        timer = setTimeout(fn, PAUSE_MS);
      }

      function finish() {
        finished = true;
        clearTimer();
        phase = "idle";
        target.disabled = true;
        statusEl.textContent = "All attempts complete.";
        var order = players.map(function (p, i) { return i; });
        order.sort(function (a, b) {
          if (best[a] !== best[b]) return best[a] - best[b];
          return a - b;
        });
        var summary = order.map(function (i, rank) {
          return ordinal(rank + 1) + ": " + players[i].name +
            " (" + best[i] + " ms)";
        }).join("; ");
        ctx.finish(summary);
      }

      function onTargetClick() {
        if (finished) return;
        if (phase === "red") {
          // False start: cancel the pending green and retry this attempt.
          clearTimer();
          pauseThen(startAttempt, "False start! Attempt will be retried.");
          return;
        }
        if (phase !== "green") return; // idle pause: ignore

        var rt = Math.round(performance.now() - greenAt);
        var p = players[pIdx];
        if (best[pIdx] === null || rt < best[pIdx]) best[pIdx] = rt;

        var li = document.createElement("li");
        li.textContent = p.name + " attempt " + (attempt + 1) + ": " + rt + " ms";
        listEl.appendChild(li);

        attempt += 1;
        if (attempt >= ATTEMPTS) {
          attempt = 0;
          pIdx += 1;
        }
        if (pIdx >= players.length) {
          phase = "idle";
          setTarget(false, "Done", "Game complete");
          finish();
          return;
        }
        pauseThen(startAttempt, p.name + ": " + rt + " ms. Next attempt soon.");
      }

      target.addEventListener("click", onTargetClick);

      setTurnLabel();
      startAttempt();

      return function cleanup() {
        finished = true;
        clearTimer();
        target.removeEventListener("click", onTargetClick);
      };
    }
  });
})();