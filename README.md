# Inventory / Stock Control (Web)
> **About this project:** This is a teaching/study project created in December 2026
> as portfolio material. It is based on topics commonly taught in Brazilian
> programming courses and on subjects I teach (web programming, REST APIs,
> relational databases and C# for beginners). It is not production software,
> has no clients, and was not developed over months.

## What it demonstrates
- HTML/CSS/JavaScript front-end with `localStorage` persistence
- Pure logic module (`logic.js`) separated from DOM code, tested with Node's test runner
- CRUD, search and low-stock highlighting
## How to run
Open `index.html` in a browser. Tests: `node --test`
## Architecture decisions
- No framework/build step: the lesson is DOM, events and state.
- Logic is DOM-free so it can be unit-tested and later moved behind an API.
