/*
 * Word Scramble: unscramble the letters before your rivals do.
 * Turn-based, round-robin over ctx.players, 8 rounds, 20s per round.
 */
(function () {
  "use strict";

  const STYLE_ID = "gz-wordscramble-style";
  const ROUNDS = 8;
  const TIME_LIMIT = 20;
  const WORDS = [
    "apple", "bridge", "planet", "garden", "window", "silver", "pencil", "orange",
    "monkey", "rabbit", "forest", "castle", "dragon", "butter", "coffee", "guitar",
    "jungle", "kitten", "ladder", "magnet", "needle", "pillow", "rocket", "saddle",
    "tomato", "violin", "winter", "yellow", "basket", "camera", "desert", "engine",
    "falcon", "glacier", "harbor", "island", "jacket", "kettle", "lemon", "marble",
    "nature", "ocean", "parrot", "quiet", "school", "tiger", "uncle", "vessel",
    "wizard", "anchor", "bottle", "circle", "donkey", "energy",
  ];
  const CSS = [
    ".gz-wordscramble{display:flex;flex-direction:column;gap:10px;width:100%;max-width:420px;margin:0 auto;box-sizing:border-box;font-family:inherit}",
    ".gz-wordscramble *{box-sizing:border-box}",
    ".gz-wordscramble-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-weight:600}",
    ".gz-wordscramble-timer{font-variant-numeric:tabular-nums;padding:2px 10px;border-radius:999px;background:#eef2ff;color:#1e3a8a}",
    ".gz-wordscramble-timer.gz-wordscramble-low{background:#fee2e2;color:#991b1b}",
    ".gz-wordscramble-turn,.gz-wordscramble-scores,.gz-wordscramble-hint{margin:0;font-size:0.95rem;overflow-wrap:anywhere}",
    ".gz-wordscramble-letters{text-align:center;font-size:clamp(1.6rem,8vw,2.4rem);font-weight:700;letter-spacing:0.25em;padding:14px 8px;border-radius:12px;background:#f8fafc;border:1px solid #cbd5e1;word-break:break-all}",
    ".gz-wordscramble-form{display:flex;flex-direction:column;gap:8px}",
    ".gz-wordscramble-input{width:100%;font-size:1rem;padding:10px 12px;border:1px solid #94a3b8;border-radius:8px;min-width:0}",
    ".gz-wordscramble-actions{display:flex;gap:8px;flex-wrap:wrap}",
    ".gz-wordscramble-btn{flex:1 1 90px;min-height:44px;padding:8px 12px;border-radius:8px;border:1px solid #1d4ed8;background:#2563eb;color:#fff;font-size:1rem;cursor:pointer}",
    ".gz-wordscramble-btn.gz-wordscramble-ghost{background:#fff;color:#1d4ed8}",
    ".gz-wordscramble-btn:disabled{opacity:0.5;cursor:not-allowed}",
    ".gz-wordscramble-btn:focus-visible,.gz-wordscramble-input:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}",
    ".gz-wordscramble-feedback{min-height:1.4em;margin:0;font-size:0.95rem;text-align:center;overflow-wrap:anywhere}",
    ".gz-wordscramble-feedback.gz-wordscramble-ok{color:#15803d;font-weight:600}",
    ".gz-wordscramble-feedback.gz-wordscramble-bad{color:#b91c1c}",
  ].join("\n");

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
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

  // Returns a permutation of the word that is never identical to it.
  function scramble(word) {
    const letters = word.split("");
    let out = word;
    for (let i = 0; i < 25 && out === word; i++) {
      out = shuffle(letters).join("");
    }
    if (out === word) out = letters.slice().reverse().join("");
    return out;
  }

  function ordinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  GameZone.register({
    id: "wordscramble",
    title: "Word Scramble",
    description: "Unscramble the letters before your rivals do.",
    minPlayers: 1,
    maxPlayers: 4,
    mount(root, ctx) {
      injectStyle();
      const players = ctx.players;
      const scores = players.map(() => 0);
      const words = shuffle(WORDS).slice(0, ROUNDS);
      let round = 0;
      let word = "";
      let hintUsed = false;
      let timeLeft = TIME_LIMIT;
      let timer = null;
      let done = false;

      root.innerHTML =
        '<div class="gz-wordscramble">' +
        '<div class="gz-wordscramble-top"><span data-role="round"></span>' +
        '<span class="gz-wordscramble-timer" data-role="timer"></span></div>' +
        '<p class="gz-wordscramble-turn">Turn: <strong data-role="turn"></strong></p>' +
        '<p class="gz-wordscramble-scores" data-role="scores"></p>' +
        '<div class="gz-wordscramble-letters" data-role="letters"></div>' +
        '<p class="gz-wordscramble-hint" data-role="hint"></p>' +
        '<form class="gz-wordscramble-form" data-role="form" autocomplete="off">' +
        '<input class="gz-wordscramble-input" data-role="input" type="text" aria-label="Your answer" ' +
        'autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20">' +
        '<div class="gz-wordscramble-actions">' +
        '<button type="submit" class="gz-wordscramble-btn" data-role="submit">Submit</button>' +
        '<button type="button" class="gz-wordscramble-btn" data-role="skip">Skip</button>' +
        '<button type="button" class="gz-wordscramble-btn gz-wordscramble-ghost" data-role="hintBtn">Hint</button>' +
        "</div></form>" +
        '<p class="gz-wordscramble-feedback" data-role="feedback" role="status"></p>' +
        "</div>";

      const q = (role) => root.querySelector('[data-role="' + role + '"]');
      const el = {
        round: q("round"), timer: q("timer"), turn: q("turn"), scores: q("scores"),
        letters: q("letters"), hint: q("hint"), form: q("form"), input: q("input"),
        submit: q("submit"), skip: q("skip"), hintBtn: q("hintBtn"), feedback: q("feedback"),
      };

      function setFeedback(text, kind) {
        el.feedback.textContent = text;
        el.feedback.className = "gz-wordscramble-feedback" +
          (kind ? " gz-wordscramble-" + kind : "");
      }

      function currentPlayer() {
        return players[round % players.length];
      }

      function stopTimer() {
        if (timer !== null) {
          clearInterval(timer);
          timer = null;
        }
      }

      function updateTimer() {
        el.timer.textContent = "Time: " + timeLeft + "s";
        el.timer.className = "gz-wordscramble-timer" + (timeLeft <= 5 ? " gz-wordscramble-low" : "");
      }

      function renderScores() {
        el.scores.textContent = players
          .map((p, i) => p.name + ": " + scores[i])
          .join(" \u00b7 ");
      }

      function setControlsEnabled(enabled) {
        el.input.disabled = !enabled;
        el.submit.disabled = !enabled;
        el.skip.disabled = !enabled;
        el.hintBtn.disabled = !enabled || hintUsed;
      }

      function tick() {
        if (done) return;
        timeLeft--;
        updateTimer();
        if (timeLeft <= 0) endRound("timeout");
      }

      function startRound() {
        if (round >= ROUNDS) {
          finish();
          return;
        }
        word = words[round];
        hintUsed = false;
        timeLeft = TIME_LIMIT;
        el.round.textContent = "Round " + (round + 1) + " of " + ROUNDS;
        el.turn.textContent = currentPlayer().name;
        el.letters.textContent = scramble(word).toUpperCase();
        el.hint.textContent = "";
        el.input.value = "";
        el.hintBtn.disabled = false;
        renderScores();
        updateTimer();
        setControlsEnabled(true);
        stopTimer();
        timer = setInterval(tick, 1000);
        el.input.focus();
      }

      // reason: "correct" | "skip" | "timeout"
      function endRound(reason) {
        if (done) return;
        stopTimer();
        const player = currentPlayer();
        let msg;
        let kind = "bad";
        if (reason === "correct") {
          scores[round % players.length]++;
          msg = "Correct! +1 for " + player.name + ".";
          kind = "ok";
        } else if (reason === "skip") {
          msg = "Skipped. The word was \"" + word + "\".";
        } else {
          msg = "Time's up! The word was \"" + word + "\".";
        }
        setFeedback(msg, kind);
        round++;
        startRound();
      }

      function submit() {
        if (done) return;
        const answer = el.input.value.trim().toLowerCase();
        if (!answer) {
          setFeedback("Type an answer first.", "bad");
          el.input.focus();
          return;
        }
        if (answer === word) {
          endRound("correct");
        } else {
          setFeedback("Not quite. Try again or Skip.", "bad");
          el.input.select();
        }
      }

      function finish() {
        done = true;
        stopTimer();
        setControlsEnabled(false);
        el.turn.textContent = "";
        el.letters.textContent = "";
        el.hint.textContent = "";
        const order = players
          .map((p, i) => ({ name: p.name, score: scores[i] }))
          .sort((a, b) => b.score - a.score);
        const summary = order
          .map((p) => {
            const rank = 1 + order.filter((o) => o.score > p.score).length;
            return ordinal(rank) + ": " + p.name + " (" + p.score + ")";
          })
          .join(", ");
        setFeedback("Game over. " + summary, "ok");
        ctx.finish(summary);
      }

      el.form.addEventListener("submit", (e) => {
        e.preventDefault();
        submit();
      });
      el.skip.addEventListener("click", () => endRound("skip"));
      el.hintBtn.addEventListener("click", () => {
        if (done || hintUsed) return;
        hintUsed = true;
        el.hintBtn.disabled = true;
        el.hint.textContent = "Starts with \"" + word[0].toUpperCase() + "\".";
        el.input.focus();
      });

      startRound();

      return function cleanup() {
        done = true;
        stopTimer();
      };
    },
  });
})();