(function () {
  "use strict";
  const GZ = window.GameZone;
  const $ = (id) => document.getElementById(id);

  const state = {
    gameId: null,
    players: 2,
    names: [],
    cleanup: null,
  };

  function showView(name) {
    ["select", "players", "play"].forEach((v) => {
      $("view-" + v).classList.toggle("is-visible", v === name);
    });
    const stepIndex = { select: 1, players: 2, play: 3 }[name];
    [1, 2, 3].forEach((n) => {
      $("step-" + n).classList.toggle("is-active", n === stepIndex);
    });
  }

  function renderGameGrid() {
    const grid = $("game-grid");
    grid.innerHTML = "";
    GZ.games.forEach((g, i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "gz-card";
      card.setAttribute("role", "radio");
      card.setAttribute("aria-checked", "false");
      card.dataset.id = g.id;
      card.innerHTML =
        '<span class="gz-card-index">' + String(i + 1).padStart(2, "0") + "</span>" +
        '<span class="gz-card-title"></span>' +
        '<span class="gz-card-desc"></span>' +
        '<span class="gz-card-meta"></span>';
      card.querySelector(".gz-card-title").textContent = g.title;
      card.querySelector(".gz-card-desc").textContent = g.description || "";
      card.querySelector(".gz-card-meta").textContent = playersLabel(g);
      card.addEventListener("click", () => selectGame(g.id));
      grid.appendChild(card);
    });
    if (GZ.games.length === 0) {
      grid.textContent = "No games registered.";
    }
  }

  function playersLabel(g) {
    return g.minPlayers === g.maxPlayers
      ? g.minPlayers + " player" + (g.minPlayers > 1 ? "s" : "")
      : g.minPlayers + "–" + g.maxPlayers + " players";
  }

  function selectGame(id) {
    state.gameId = id;
    document.querySelectorAll(".gz-card").forEach((c) => {
      const on = c.dataset.id === id;
      c.classList.toggle("is-selected", on);
      c.setAttribute("aria-checked", on ? "true" : "false");
    });
    $("btn-to-players").disabled = false;
  }

  function currentGame() {
    return GZ.getGame(state.gameId);
  }

  function clampPlayers() {
    const g = currentGame();
    if (!g) return;
    state.players = Math.min(g.maxPlayers, Math.max(g.minPlayers, state.players));
  }

  function renderPlayers() {
    const g = currentGame();
    if (!g) return;
    clampPlayers();
    $("players-hint").textContent = "This game supports " + playersLabel(g) + ".";
    $("player-count").textContent = state.players;
    $("btn-minus").disabled = state.players <= g.minPlayers;
    $("btn-plus").disabled = state.players >= g.maxPlayers;

    const form = $("player-names");
    form.innerHTML = "";
    for (let i = 0; i < state.players; i++) {
      const label = document.createElement("label");
      label.className = "gz-name-field";
      const span = document.createElement("span");
      span.textContent = "Player " + (i + 1);
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 20;
      input.required = false;
      input.placeholder = "Player " + (i + 1);
      input.value = state.names[i] || "";
      input.dataset.index = i;
      input.addEventListener("input", (e) => {
        state.names[i] = e.target.value;
      });
      label.appendChild(span);
      label.appendChild(input);
      form.appendChild(label);
    }
  }

  function getPlayers() {
    const list = [];
    for (let i = 0; i < state.players; i++) {
      const name = (state.names[i] || "").trim() || "Player " + (i + 1);
      list.push({ id: i + 1, name });
    }
    return list;
  }

  function startGame() {
    const g = currentGame();
    if (!g) return;
    teardown();
    $("play-title").textContent = g.title;
    $("result-panel").hidden = true;
    const root = $("game-root");
    root.innerHTML = "";
    showView("play");

    const ctx = {
      players: getPlayers(),
      finish(summary) {
        $("result-text").textContent = summary || "";
        $("result-panel").hidden = false;
      },
    };
    try {
      const maybeCleanup = g.mount(root, ctx);
      state.cleanup = typeof maybeCleanup === "function" ? maybeCleanup : null;
    } catch (err) {
      console.error(err);
      root.textContent = "This game failed to start: " + err.message;
    }
  }

  function teardown() {
    if (state.cleanup) {
      try {
        state.cleanup();
      } catch (err) {
        console.error(err);
      }
      state.cleanup = null;
    }
  }

  $("btn-to-players").addEventListener("click", () => {
    if (!state.gameId) return;
    const g = currentGame();
    state.players = g.minPlayers;
    renderPlayers();
    showView("players");
  });
  $("btn-minus").addEventListener("click", () => {
    state.players--;
    renderPlayers();
  });
  $("btn-plus").addEventListener("click", () => {
    state.players++;
    renderPlayers();
  });
  $("btn-back-select").addEventListener("click", () => showView("select"));
  $("btn-start").addEventListener("click", startGame);
  $("btn-exit").addEventListener("click", () => {
    teardown();
    $("game-root").innerHTML = "";
    showView("select");
  });
  $("btn-replay").addEventListener("click", startGame);
  $("btn-new").addEventListener("click", () => {
    teardown();
    $("game-root").innerHTML = "";
    showView("select");
  });
  $("player-names").addEventListener("submit", (e) => {
    e.preventDefault();
    startGame();
  });

  renderGameGrid();
})();