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
## Object Calisthenics refactor (December 2026)
In December 2026 the code was refactored to follow Jeff Bay's Object
Calisthenics rules, as a study exercise. Behavior, UI and the `localStorage`
record format (`{id, name, quantity}`) are unchanged. How each rule was applied:

1. **One level of indentation per method** — guard clauses and extracted
   methods instead of nested blocks.
2. **No `else`** — early returns only.
3. **Wrap all primitives and strings** — `ProductName`, `Quantity`,
   `QuantityChange`, `SearchTerm` and `ItemIdentifier` validate and carry
   their own behavior.
4. **First-class collections** — `InventoryItems` wraps the item array and
   holds nothing else; adding, adjusting, removing, searching and low-stock
   filtering are its methods and return new collections.
5. **One dot per line** — no chained calls; `this.#field.method()` is the
   single call on its line, and DOM lookups are split into steps.
6. **Don't abbreviate** — full names everywhere (`listItemElement`,
   `quantityChange`, `elementIdentifier`); the stored record keeps the `id`
   key only for `localStorage` compatibility.
7. **Keep entities small** — every class is under 50 lines.
8. **At most two instance variables per class** — e.g. an `InventoryItem`
   is an `ItemIdentifier` plus a `ProductStock` (name + quantity).
9. **No getters, setters or public properties** — all state is in private
   `#fields`; objects are told what to do (`appendDescriptionTo`,
   `appendLowStockClassTo`, `saveTo`) instead of being asked for data.

Pragmatic exceptions, kept deliberate and small: DOM elements still expose
browser properties (`textContent`, `className`, `onclick`, `value`) at the
rendering boundary; raw input strings/numbers are wrapped into domain
objects as soon as they are read; `InventoryItems.forEachItem` hands each
item to the row renderer; boolean queries (`hasCount`, `isLowStock`) exist
for tests and filtering; and serialization writes plain records at the
storage boundary so previously saved data keeps loading.
