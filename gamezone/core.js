/*
 * GameZone core registry.
 * Each game file calls GameZone.register({...}) with:
 *   id          unique string, also used as CSS class prefix (gz-<id>-*)
 *   title       display name
 *   description one-line summary
 *   minPlayers  integer >= 1
 *   maxPlayers  integer >= minPlayers
 *   mount(root, ctx)  renders the game into `root` (a div the shell provides).
 *       ctx.players  -> [{ id: 1, name: "Alice" }, ...]
 *       ctx.finish(summaryText) -> call when the game ends; shell shows result panel
 *       mount may return a cleanup function, called on exit/replay.
 */
(function () {
  "use strict";
  const games = [];
  const GameZone = {
    games,
    register(game) {
      if (!game || !game.id || typeof game.mount !== "function") {
        throw new Error("Invalid game registration");
      }
      if (games.some((g) => g.id === game.id)) return;
      games.push(game);
    },
    getGame(id) {
      return games.find((g) => g.id === id) || null;
    },
  };
  window.GameZone = GameZone;
})();