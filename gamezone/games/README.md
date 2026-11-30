# Game module contract

Each file in this folder is a classic script (no modules, no bundler, no npm deps)
that self-registers:

```js
(function () {
  "use strict";
  GameZone.register({
    id: "sudoku",                 // unique; CSS classes must start with gz-sudoku-
    title: "Sudoku",
    description: "One-line summary shown on the card.",
    minPlayers: 1,
    maxPlayers: 1,
    mount(root, ctx) {
      // ctx.players -> [{ id: 1, name: "Alice" }, ...]
      // ctx.finish(summaryText) -> call when the game ends
      // return an optional cleanup function (clear timers, listeners)
    },
  });
})();
```

Rules:
- Render only inside `root`. Do not touch other DOM nodes or globals.
- Scope CSS by injecting a `<style>` tag once with a `gz-<id>-` class prefix.
- No `alert`, `prompt`, or `confirm`. Use in-game DOM.
- No external network, CDN, or dependencies.
- Keyboard accessible: real buttons, visible focus, labelled inputs.
- Support 375px-wide screens.
- Use player names from `ctx.players` where turns or scores are shown.
- Timers must be cleared in the returned cleanup function.