/*
 * Quiz Show: general-knowledge multiple choice, round-robin turns.
 * Each turn one player answers one question (15 s). Correct = +10.
 */
(function () {
  "use strict";

  const QUESTIONS_PER_GAME = 8;
  const TIME_LIMIT = 15;
  const POINTS = 10;
  const STYLE_ID = "gz-quiz-style";
  const LETTERS = ["A", "B", "C", "D"];

  // Offline question bank: [question, [4 options], correct index]
  const BANK = [
    ["What is the capital of Australia?", ["Sydney", "Canberra", "Melbourne", "Perth"], 1],
    ["Which planet is known as the Red Planet?", ["Venus", "Jupiter", "Mars", "Saturn"], 2],
    ["How many continents are there?", ["5", "6", "7", "8"], 2],
    ["What gas do plants absorb from the air?", ["Oxygen", "Nitrogen", "Carbon dioxide", "Helium"], 2],
    ["Who wrote 'Romeo and Juliet'?", ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"], 1],
    ["What is the chemical symbol for gold?", ["Ag", "Gd", "Go", "Au"], 3],
    ["Which is the largest ocean on Earth?", ["Atlantic", "Indian", "Arctic", "Pacific"], 3],
    ["What is the hardest natural substance?", ["Quartz", "Diamond", "Topaz", "Graphite"], 1],
    ["In which country is the Great Pyramid of Giza?", ["Mexico", "Peru", "Egypt", "India"], 2],
    ["How many bones are in the adult human body?", ["186", "206", "226", "256"], 1],
    ["What is the longest river in Africa?", ["Congo", "Niger", "Zambezi", "Nile"], 3],
    ["Which language has the most native speakers?", ["English", "Spanish", "Mandarin Chinese", "Hindi"], 2],
    ["What is the freezing point of water in Celsius?", ["0", "32", "100", "-1"], 0],
    ["Which element has the atomic number 1?", ["Helium", "Hydrogen", "Oxygen", "Carbon"], 1],
    ["What is the capital of Canada?", ["Toronto", "Vancouver", "Ottawa", "Montreal"], 2],
    ["Which organ pumps blood through the body?", ["Lungs", "Liver", "Heart", "Kidney"], 2],
    ["What does CPU stand for?", ["Central Process Unit", "Central Processing Unit", "Computer Personal Unit", "Core Processing Utility"], 1],
    ["Which company created the Windows operating system?", ["Apple", "Microsoft", "IBM", "Linux Inc."], 1],
    ["What does HTTP stand for?", ["HyperText Transfer Protocol", "High Transfer Text Path", "HyperTerminal Transfer Program", "Host Transfer Text Protocol"], 0],
    ["Which mountain is the tallest above sea level?", ["K2", "Kangchenjunga", "Everest", "Lhotse"], 2],
    ["What is the powerhouse of the cell?", ["Nucleus", "Ribosome", "Mitochondrion", "Golgi body"], 2],
    ["Which country has the largest population?", ["USA", "India", "China", "Indonesia"], 1],
    ["In binary, what is 1 + 1?", ["1", "10", "11", "100"], 1],
    ["What is the speed of light, approximately?", ["300 km/s", "3,000 km/s", "300,000 km/s", "3,000,000 km/s"], 2],
    ["Which desert is the largest hot desert in the world?", ["Gobi", "Kalahari", "Sahara", "Arabian"], 2],
    ["Who painted the Mona Lisa?", ["Michelangelo", "Raphael", "Leonardo da Vinci", "Donatello"], 2],
    ["What is the currency of Japan?", ["Yuan", "Won", "Ringgit", "Yen"], 3],
    ["Which programming language is named after a snake?", ["Ruby", "Python", "Java", "Go"], 1],
    ["How many sides does a hexagon have?", ["5", "6", "7", "8"], 1],
    ["Which gas makes up most of Earth's atmosphere?", ["Oxygen", "Argon", "Nitrogen", "Carbon dioxide"], 2],
    ["What is the smallest prime number?", ["0", "1", "2", "3"], 2],
    ["Which river flows through Paris?", ["Thames", "Seine", "Danube", "Rhine"], 1],
    ["What does RAM stand for?", ["Random Access Memory", "Read Access Memory", "Rapid Application Module", "Run Allocation Memory"], 0]
  ];

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = [
      ".gz-quiz-wrap{font-family:inherit;max-width:560px;margin:0 auto;padding:12px;box-sizing:border-box;}",
      ".gz-quiz-wrap *{box-sizing:border-box;}",
      ".gz-quiz-status{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;font-size:14px;margin:0 0 10px;}",
      ".gz-quiz-turn{font-weight:700;font-size:16px;margin:0 0 6px;overflow-wrap:anywhere;}",
      ".gz-quiz-time{font-variant-numeric:tabular-nums;font-weight:700;}",
      ".gz-quiz-time.gz-quiz-low{color:#c62828;}",
      ".gz-quiz-question{font-size:17px;line-height:1.35;margin:8px 0 12px;}",
      ".gz-quiz-options{display:grid;grid-template-columns:1fr 1fr;gap:8px;}",
      ".gz-quiz-opt{min-height:44px;padding:8px 10px;border:2px solid #888;border-radius:8px;background:#fff;color:#111;font:inherit;text-align:left;cursor:pointer;overflow-wrap:anywhere;}",
      ".gz-quiz-opt:hover:not(:disabled){border-color:#1565c0;}",
      ".gz-quiz-opt:focus-visible,.gz-quiz-next:focus-visible{outline:3px solid #ffb300;outline-offset:2px;}",
      ".gz-quiz-opt:disabled{cursor:default;}",
      ".gz-quiz-correct{background:#c8e6c9;border-color:#2e7d32;font-weight:700;}",
      ".gz-quiz-wrong{background:#ffcdd2;border-color:#c62828;}",
      ".gz-quiz-feedback{min-height:24px;margin:10px 0 6px;font-weight:600;}",
      ".gz-quiz-scores{list-style:none;padding:0;margin:12px 0 0;font-size:14px;}",
      ".gz-quiz-scores li{padding:2px 0;overflow-wrap:anywhere;}",
      ".gz-quiz-next{min-height:44px;padding:8px 18px;border:none;border-radius:8px;background:#1565c0;color:#fff;font:inherit;font-weight:700;cursor:pointer;margin-top:8px;}",
      ".gz-quiz-next[hidden]{display:none;}",
      "@media (max-width:420px){.gz-quiz-options{grid-template-columns:1fr;}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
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

  function ordinal(n) {
    const v = n % 100;
    const suffix = ["th", "st", "nd", "rd"];
    return n + (suffix[(v - 20) % 10] || suffix[v] || "th");
  }

  GameZone.register({
    id: "quiz",
    title: "Quiz Show",
    description: "General-knowledge multiple choice. Buzz in with the right answer.",
    minPlayers: 1,
    maxPlayers: 4,
    mount(root, ctx) {
      injectStyle();

      const players = ctx.players;
      const questions = shuffle(BANK.slice()).slice(0, QUESTIONS_PER_GAME);
      const scores = players.map(() => 0);
      let qIndex = 0;
      let left = TIME_LIMIT;
      let timerId = null;
      let answered = false;
      let dead = false;

      const wrap = el("div", "gz-quiz-wrap");
      const status = el("div", "gz-quiz-status");
      const progress = el("span", "gz-quiz-progress");
      const timeEl = el("span", "gz-quiz-time", "");
      const turnEl = el("p", "gz-quiz-turn");
      const questionEl = el("p", "gz-quiz-question");
      const optionsEl = el("div", "gz-quiz-options");
      const feedback = el("p", "gz-quiz-feedback");
      feedback.setAttribute("aria-live", "polite");
      const nextBtn = el("button", "gz-quiz-next", "Next");
      nextBtn.type = "button";
      nextBtn.hidden = true;
      const scoreList = el("ul", "gz-quiz-scores");
      scoreList.setAttribute("aria-label", "Scores");

      status.appendChild(progress);
      status.appendChild(timeEl);
      wrap.appendChild(status);
      wrap.appendChild(turnEl);
      wrap.appendChild(questionEl);
      wrap.appendChild(optionsEl);
      wrap.appendChild(feedback);
      wrap.appendChild(nextBtn);
      wrap.appendChild(scoreList);
      root.appendChild(wrap);

      const optionButtons = [];
      for (let i = 0; i < 4; i++) {
        const b = el("button", "gz-quiz-opt");
        b.type = "button";
        b.addEventListener("click", () => choose(i));
        optionButtons.push(b);
        optionsEl.appendChild(b);
      }

      nextBtn.addEventListener("click", () => {
        if (dead) return;
        qIndex++;
        if (qIndex >= questions.length) finish();
        else showQuestion();
      });

      function stopTimer() {
        if (timerId !== null) {
          clearInterval(timerId);
          timerId = null;
        }
      }

      function renderScores() {
        scoreList.textContent = "";
        players.forEach((p, i) => {
          scoreList.appendChild(el("li", null, p.name + ": " + scores[i] + " pts"));
        });
      }

      function renderTime() {
        timeEl.textContent = "Time: " + left + "s";
        timeEl.classList.toggle("gz-quiz-low", left <= 5);
      }

      function showQuestion() {
        const q = questions[qIndex];
        const player = players[qIndex % players.length];
        answered = false;
        left = TIME_LIMIT;
        progress.textContent = "Question " + (qIndex + 1) + " of " + questions.length;
        turnEl.textContent = "Turn: " + player.name;
        questionEl.textContent = q[0];
        feedback.textContent = "";
        nextBtn.hidden = true;
        optionButtons.forEach((b, i) => {
          b.textContent = LETTERS[i] + ". " + q[1][i];
          b.setAttribute("aria-label", "Option " + LETTERS[i] + ": " + q[1][i]);
          b.disabled = false;
          b.className = "gz-quiz-opt";
        });
        renderTime();
        renderScores();
        stopTimer();
        timerId = setInterval(tick, 1000);
        optionButtons[0].focus();
      }

      function tick() {
        if (dead) return stopTimer();
        left--;
        renderTime();
        if (left <= 0) {
          stopTimer();
          reveal(-1);
        }
      }

      function choose(i) {
        if (dead || answered) return;
        stopTimer();
        reveal(i);
      }

      function reveal(chosen) {
        if (answered) return;
        answered = true;
        const q = questions[qIndex];
        const player = players[qIndex % players.length];
        const correct = q[2];
        const isRight = chosen === correct;
        if (isRight) scores[qIndex % players.length] += POINTS;

        optionButtons.forEach((b, i) => {
          b.disabled = true;
          if (i === correct) b.classList.add("gz-quiz-correct");
          else if (i === chosen) b.classList.add("gz-quiz-wrong");
        });

        if (isRight) {
          feedback.textContent = player.name + " is right! +" + POINTS + " pts";
        } else if (chosen === -1) {
          feedback.textContent = "Time's up! Answer: " + LETTERS[correct] + ". " + q[1][correct];
        } else {
          feedback.textContent = "Wrong. Answer: " + LETTERS[correct] + ". " + q[1][correct];
        }
        renderScores();
        nextBtn.textContent = qIndex + 1 >= questions.length ? "See results" : "Next";
        nextBtn.hidden = false;
        nextBtn.focus();
      }

      function finish() {
        stopTimer();
        const order = players.map((p, i) => ({ name: p.name, score: scores[i] }));
        const lines = order.map((p) => {
          const rank = 1 + order.filter((o) => o.score > p.score).length;
          return { rank: rank, name: p.name, score: p.score };
        });
        lines.sort((a, b) => a.rank - b.rank);
        const summary = lines
          .map((l) => ordinal(l.rank) + ": " + l.name + " (" + l.score + " pts)")
          .join("; ");
        ctx.finish(summary);
      }

      showQuestion();

      return function cleanup() {
        dead = true;
        stopTimer();
      };
    },
  });
})();