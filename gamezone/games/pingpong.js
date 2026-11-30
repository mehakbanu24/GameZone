/*
 * Ping Pong: two-player paddle rally, first to 7 points wins.
 * P1 (left): W/S keys or on-screen hold buttons. P2 (right): ArrowUp/ArrowDown or buttons.
 */
(function () {
  "use strict";

  var STYLE_ID = "gz-pingpong-style";
  var CSS = [
    ".gz-pingpong{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:720px;margin:0 auto;color:#e6edf7;font-family:system-ui,sans-serif;box-sizing:border-box;min-width:0}",
    ".gz-pingpong *{box-sizing:border-box}",
    ".gz-pingpong-scores{display:flex;justify-content:space-between;gap:8px;width:100%;font-weight:700;font-size:16px}",
    ".gz-pingpong-score{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:48%}",
    ".gz-pingpong-status{margin:0;font-size:14px;min-height:1.2em;text-align:center}",
    ".gz-pingpong-canvas{display:block;background:#0b1020;border-radius:10px;touch-action:none}",
    ".gz-pingpong-btn{min-height:44px;min-width:44px;padding:8px 16px;border-radius:8px;border:1px solid #5b7cfa;background:#2a3f7a;color:#fff;font-size:16px;cursor:pointer}",
    ".gz-pingpong-btn:focus-visible{outline:3px solid #ffd166;outline-offset:2px}",
    ".gz-pingpong-btn:disabled{opacity:.5;cursor:default}",
    ".gz-pingpong-touch{display:flex;justify-content:space-between;gap:8px;width:100%}",
    ".gz-pingpong-pad{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;min-width:0}",
    ".gz-pingpong-pad-btns{display:flex;gap:8px}",
    ".gz-pingpong-hold{width:64px;height:56px;font-size:22px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}",
    ".gz-pingpong-pad-label{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}"
  ].join("\n");

  var LW = 600, LH = 400;        // logical table size
  var PW = 10, PH = 80, PX = 20; // paddle width, height, inset
  var RX = LW - PX - PW;         // right paddle x
  var R = 7;                     // ball radius
  var BASE = 280, MAX = 640;     // ball speed px/s
  var PSPEED = 360;              // paddle speed px/s
  var WIN = 7;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function padHtml(name, p) {
    return '<div class="gz-pingpong-pad"><span class="gz-pingpong-pad-label">' + name +
      '</span><div class="gz-pingpong-pad-btns">' +
      '<button type="button" class="gz-pingpong-btn gz-pingpong-hold" data-p="' + p + '" data-dir="-1" aria-label="' + name + ' move up">&#9650;</button>' +
      '<button type="button" class="gz-pingpong-btn gz-pingpong-hold" data-p="' + p + '" data-dir="1" aria-label="' + name + ' move down">&#9660;</button>' +
      "</div></div>";
  }

  GameZone.register({
    id: "pingpong",
    title: "Ping Pong",
    description: "Rally a ball with paddles. First to 7 points wins.",
    minPlayers: 2,
    maxPlayers: 2,
    mount: function (root, ctx) {
      injectStyle();
      var names = [0, 1].map(function (i) {
        var p = ctx.players && ctx.players[i];
        return (p && p.name) || "Player " + (i + 1);
      });

      root.innerHTML =
        '<div class="gz-pingpong">' +
        '<div class="gz-pingpong-scores"><span class="gz-pingpong-score"></span><span class="gz-pingpong-score"></span></div>' +
        '<p class="gz-pingpong-status" role="status"></p>' +
        '<canvas class="gz-pingpong-canvas" role="img" aria-label="Ping pong table"></canvas>' +
        '<div><button type="button" class="gz-pingpong-btn gz-pingpong-start" aria-label="Start game">Start</button></div>' +
        '<div class="gz-pingpong-touch">' + padHtml(names[0], 0) + padHtml(names[1], 1) + "</div>" +
        "</div>";

      var canvas = root.querySelector(".gz-pingpong-canvas");
      var c = canvas.getContext("2d");
      var startBtn = root.querySelector(".gz-pingpong-start");
      var status = root.querySelector(".gz-pingpong-status");
      var scoreEls = root.querySelectorAll(".gz-pingpong-score");

      var state = "ready"; // ready | playing | paused | over
      var scores = [0, 0];
      var paddles = [(LH - PH) / 2, (LH - PH) / 2];
      var ball = { x: LW / 2, y: LH / 2 }, vx = 0, vy = 0, speed = BASE;
      var serveT = 0, raf = 0, last = 0, scale = 1;
      var held = {}, touch = [0, 0];

      function updateScores() {
        for (var i = 0; i < 2; i++) scoreEls[i].textContent = names[i] + ": " + scores[i];
      }

      function resetBall() {
        ball.x = LW / 2; ball.y = LH / 2; vx = 0; vy = 0; speed = BASE; serveT = 1.0;
      }

      function launch() {
        var dir = Math.random() < 0.5 ? -1 : 1;
        var ang = (Math.random() * 2 - 1) * 0.5;
        vx = dir * speed * Math.cos(ang);
        vy = speed * Math.sin(ang);
      }

      // Hit angle depends on where the ball meets the paddle; speed rises each hit.
      function bounce(idx, dir) {
        var off = clamp((ball.y - (paddles[idx] + PH / 2)) / (PH / 2), -1, 1);
        speed = Math.min(MAX, speed * 1.05);
        vy = off * speed * 0.75;
        vx = dir * Math.sqrt(Math.max(speed * speed - vy * vy, speed * speed * 0.25));
      }

      function point(i) {
        scores[i]++;
        updateScores();
        if (scores[i] >= WIN) {
          state = "over";
          startBtn.disabled = true;
          startBtn.textContent = "Game over";
          status.textContent = names[i] + " wins " + WIN + "-" + scores[1 - i] + "!";
          ctx.finish(names[i] + " wins " + WIN + "-" + scores[1 - i]);
          return;
        }
        status.textContent = names[i] + " scores! Next serve coming up.";
        resetBall();
      }

      function step(dt) {
        var d1 = (held.w ? -1 : 0) + (held.s ? 1 : 0) + touch[0];
        var d2 = (held.up ? -1 : 0) + (held.down ? 1 : 0) + touch[1];
        paddles[0] = clamp(paddles[0] + clamp(d1, -1, 1) * PSPEED * dt, 0, LH - PH);
        paddles[1] = clamp(paddles[1] + clamp(d2, -1, 1) * PSPEED * dt, 0, LH - PH);

        if (serveT > 0) {
          serveT -= dt;
          if (serveT <= 0) launch();
          return;
        }

        ball.x += vx * dt;
        ball.y += vy * dt;
        if (ball.y < R) { ball.y = R; vy = Math.abs(vy); }
        if (ball.y > LH - R) { ball.y = LH - R; vy = -Math.abs(vy); }

        var inL = ball.y + R >= paddles[0] && ball.y - R <= paddles[0] + PH;
        var inR = ball.y + R >= paddles[1] && ball.y - R <= paddles[1] + PH;
        if (vx < 0 && ball.x - R <= PX + PW && ball.x >= PX && inL) {
          ball.x = PX + PW + R;
          bounce(0, 1);
        } else if (vx > 0 && ball.x + R >= RX && ball.x <= RX + PW && inR) {
          ball.x = RX - R;
          bounce(1, -1);
        }

        if (ball.x < -R) point(1);
        else if (ball.x > LW + R) point(0);
      }

      function draw() {
        c.fillStyle = "#0b1020";
        c.fillRect(0, 0, LW, LH);
        c.setLineDash([10, 12]);
        c.strokeStyle = "#33415c";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(LW / 2, 0);
        c.lineTo(LW / 2, LH);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = "#7cc4ff";
        c.fillRect(PX, paddles[0], PW, PH);
        c.fillStyle = "#ff8fab";
        c.fillRect(RX, paddles[1], PW, PH);
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(ball.x, ball.y, R, 0, Math.PI * 2);
        c.fill();
        if (state === "ready" || state === "paused") {
          c.fillStyle = "rgba(0,0,0,0.45)";
          c.fillRect(0, 0, LW, LH);
          c.fillStyle = "#ffffff";
          c.font = "bold 30px system-ui, sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(state === "ready" ? "Press Start" : "Paused", LW / 2, LH / 2);
        }
      }

      // Scale canvas to root width; backing store uses devicePixelRatio for crisp output.
      function resize() {
        var w = Math.max(240, Math.min(root.clientWidth || 360, 720));
        var dpr = window.devicePixelRatio || 1;
        scale = w / LW;
        canvas.style.width = w + "px";
        canvas.style.height = LH * scale + "px";
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(LH * scale * dpr);
        c.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
        draw();
      }

      function frame(t) {
        var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
        last = t;
        if (state === "playing") step(dt);
        draw();
        raf = requestAnimationFrame(frame);
      }

      function onStartClick() {
        if (state === "ready") {
          resetBall();
          state = "playing";
          status.textContent = "Rally on!";
        } else if (state === "playing") {
          state = "paused";
          status.textContent = "Paused.";
        } else if (state === "paused") {
          state = "playing";
          status.textContent = "Rally on!";
        } else {
          return;
        }
        startBtn.textContent = state === "playing" ? "Pause" : "Resume";
        startBtn.setAttribute("aria-label", state === "playing" ? "Pause game" : "Start game");
      }

      var KEYS = { w: "w", W: "w", s: "s", S: "s", ArrowUp: "up", ArrowDown: "down" };

      function onKeyDown(e) {
        var k = KEYS[e.key];
        if (!k) return;
        if (e.key.indexOf("Arrow") === 0) e.preventDefault();
        held[k] = true;
      }

      function onKeyUp(e) {
        var k = KEYS[e.key];
        if (k) held[k] = false;
      }

      function clearInput() {
        held = {};
        touch = [0, 0];
      }

      function onTouchDown(e) {
        e.preventDefault();
        var btn = e.currentTarget;
        touch[+btn.getAttribute("data-p")] = +btn.getAttribute("data-dir");
      }

      function onTouchUp(e) {
        touch[+e.currentTarget.getAttribute("data-p")] = 0;
      }

      var holds = root.querySelectorAll(".gz-pingpong-hold");
      for (var b = 0; b < holds.length; b++) {
        holds[b].addEventListener("pointerdown", onTouchDown);
        holds[b].addEventListener("pointerup", onTouchUp);
        holds[b].addEventListener("pointercancel", onTouchUp);
        holds[b].addEventListener("pointerleave", onTouchUp);
      }
      startBtn.addEventListener("click", onStartClick);
      document.addEventListener("keydown", onKeyDown);
      document.addEventListener("keyup", onKeyUp);
      window.addEventListener("blur", clearInput);
      window.addEventListener("resize", resize);

      updateScores();
      status.textContent = names[0] + " uses W/S, " + names[1] + " uses Arrow keys or on-screen buttons. Press Start.";
      resize();
      resetBall();
      raf = requestAnimationFrame(frame);

      return function cleanup() {
        cancelAnimationFrame(raf);
        document.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", clearInput);
        window.removeEventListener("resize", resize);
        root.innerHTML = "";
      };
    },
  });
})();