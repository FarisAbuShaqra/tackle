<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo.svg" width="88" alt="Tackle logo">
  </picture>
</p>

<h1 align="center">Tackle</h1>

<p align="center">Tackle your tasks. Local-first, no account.</p>

<p align="center">
  <a href="LICENSE"><img src="assets/mit-badge.svg" alt="License: MIT"></a>
</p>

![Tackle board](docs/board-light.png)

## Features

- Board, list and dependency-graph views of the same tasks.
- Teams, and tracks within each team. Every track has a short key and its own auto-incrementing IDs, such as WEB-12.
- Tasks carry a status, priority, assignee, due date, labels, subtasks and comments.
- "Blocked by" links between tasks, shown as a lock on blocked cards, with circular dependencies prevented.
- Drag cards between and within columns; order is kept.
- Filter and search, a "My tasks" view, and a Trash with restore and permanent delete.
- Light and dark themes.
- Export and import the whole board as a JSON file.
- Keyboard shortcuts for the common actions.
- Local-first: everything is stored in your browser. No account, no server.

## Screenshots

| | |
| --- | --- |
| ![List view](docs/list.png) | ![Dependency graph](docs/graph.png) |
| ![Task panel](docs/panel.png) | ![Dark theme](docs/board-dark.png) |

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `C` | New task |
| `Ctrl F` / `/` | Focus search |
| `Esc` | Close the task panel, a menu, or an open editor |

`C` and `/` are ignored while you are typing in a field.

## Embedding

Tackle's board is a single module with no dependencies. Mount it into any element and give it three functions:

```html
<link rel="stylesheet" href="board.css">
<script src="board.js"></script>

<div id="board"></div>
<script>
  Board.mount(document.getElementById('board'), {
    load:  function () { return JSON.parse(localStorage.getItem('board') || 'null'); },
    save:  function (data) { localStorage.setItem('board', JSON.stringify(data)); },
    today: function () {
      // local date as YYYY-MM-DD (not UTC)
      var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }
  });
</script>
```

`load` returns the saved board (or `null` on first run), `save` persists it, and `today` returns the current date as `YYYY-MM-DD`. The module owns its own data shape and repairs anything missing or malformed on load.

## Data and privacy

Tackle keeps everything in your browser's `localStorage`. There is no account, no sign-in, and no network request for your data. Nothing is sent anywhere.

Use Export to save the whole board to a JSON file, and Import to load one back. Clearing your browser's site data removes the board, so keep an export if you want a backup.

## License

Released under the MIT License. See [LICENSE](LICENSE).
