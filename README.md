# 📦 Inventory Control — DDD + Object Calisthenics in vanilla JavaScript

[![CI](https://github.com/1001adrian/inventory-web/actions/workflows/ci.yml/badge.svg)](https://github.com/1001adrian/inventory-web/actions/workflows/ci.yml)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Tests](https://img.shields.io/badge/tests-38%20passing-brightgreen)
![Dependencies](https://img.shields.io/badge/dependencies-zero-blue)
![Test runner](https://img.shields.io/badge/test%20runner-node%20--test-339933?logo=nodedotjs&logoColor=white)

> ## 🚀 [Live demo — open it in your browser](https://1001adrian.github.io/inventory-web/)
>
> No install, no sign-up, no backend: register products, watch low-stock
> alerts fire, filter and sort, then export and re-import the whole
> inventory as JSON. Everything runs client-side and persists in your
> browser's `localStorage`.

**A complete stock-control application with zero dependencies and no build
step — engineered like it matters.** The domain is modeled with
Domain-Driven Design (bounded context, ubiquitous language, an aggregate
root that protects every invariant, value objects, domain services, a
repository port) merged with Jeff Bay's Object Calisthenics (no `else`, no
getters, first-class collections, at most two instance variables per class).
Corrupted saved data is salvaged instead of crashing the app, JSON import is
strict and all-or-nothing with every schema problem reported at once, and
38 dependency-free tests pin the behavior down.

### Highlights

- 🏛️ **Aggregate root `Inventory`** — every change returns a new aggregate,
  so a rejected operation can never half-apply or corrupt saved data.
- 🚨 **Low-stock policy** — a global threshold with per-product overrides,
  flagged with a badge, never color alone.
- 🔎 **Combined search, category filter, low-stock filter and sorting**,
  implemented as specifications over a first-class collection.
- 💾 **Corruption-tolerant persistence** — invalid records are skipped,
  settings fall back safely, the original corrupted text is kept as backup,
  and legacy records from the first version still load.
- 📤 **Strict, versioned JSON import/export** — unknown fields and duplicate
  products are rejected with all problems listed together.
- ♿ **Accessible by default** — labelled controls, live regions, visible
  focus, dark-mode aware, responsive.

> **Honest context:** This is a teaching/study project created in December
> 2026 as portfolio material, based on topics commonly taught in Brazilian
> programming courses and on subjects I teach (web programming, REST APIs,
> relational databases and C# for beginners). It is not production
> software, has no clients, and was not developed over months. The DDD +
> Object Calisthenics modeling described below was also done in December
> 2026, as study exercises on top of the original version. The engineering
> rigor is real; the production history is not claimed.

## Features

- Register products with a name, a category (free text, with suggestions from
  existing categories; empty means `Uncategorized`), a quantity and an
  optional per-product low-stock alert level.
- Low-stock highlighting driven by a configurable **global threshold**
  (default 5) that each product can override. A product is low stock when its
  quantity is at or below its effective threshold. Low stock is shown with a
  "Low stock" badge, not color alone.
- Increase/decrease quantity (never below zero) and remove products.
- Search by name, filter by category, filter low-stock only, and sort by name
  (A–Z / Z–A), quantity (lowest/highest first) or category then name.
  Filters combine; quantity ties are broken by name.
- Validation with clear messages: required name (max 80 characters), category
  (max 40), whole-number quantities/thresholds between 0 and 1,000,000, and
  no duplicate product with the same name **and** category (compared
  case-insensitively; the same name in different categories is allowed).
  A rejected change leaves the inventory and the saved data untouched.
- Export/import JSON (see format below). Import is strict and
  all-or-nothing: every schema problem is reported at once and the current
  inventory is kept; a valid file asks for confirmation before replacing it.
- Robust `localStorage` persistence: corrupted saved data never breaks the
  app. Invalid or duplicated saved products are skipped while valid ones
  load, corrupted settings fall back to the default threshold, the original
  corrupted text is kept under a `*-corrupted-backup` key, and a notice is
  shown. Records saved by the first version (`{id, name, quantity}`) still
  load, with default category and threshold.
- Basic accessibility: labelled controls, hints linked with
  `aria-describedby`, `role="status"`/`role="alert"` feedback regions,
  descriptive `aria-label`s on row buttons, visible focus, an empty-state
  message, dark-mode aware colors and a responsive layout.

## How to run

**Fastest path:** open the [live demo](https://1001adrian.github.io/inventory-web/).

Or run it locally — no build step, no dependency to install:

```sh
git clone https://github.com/1001adrian/inventory-web.git
cd inventory-web
node --test
```

Then open `index.html` in a browser. The 38 tests cover the domain logic
and the application service with Node's built-in test runner.

## Import/export format

Export downloads `inventory-export.json`:

```json
{
  "version": 1,
  "exportedAt": "2026-12-27T12:00:00.000Z",
  "settings": { "globalLowStockThreshold": 5 },
  "items": [
    { "id": 1, "name": "Pen", "category": "Office", "quantity": 3, "lowStockThreshold": null },
    { "id": 2, "name": "Apple", "category": "Food", "quantity": 8, "lowStockThreshold": 10 }
  ]
}
```

Import rules:

- `version` must be `1`; unknown fields (root, `settings` or per product) are
  rejected so typos surface instead of being silently dropped.
- `settings` is optional; when present, `globalLowStockThreshold` must be an
  integer between 0 and 1,000,000. `exportedAt` is optional text.
- `items` is required, at most 10,000 products. Each product needs a positive
  integer `id` (unique), non-empty `name` (max 80), integer `quantity`
  (0–1,000,000), optional non-empty `category` (max 40, defaults to
  `Uncategorized`) and optional `lowStockThreshold` (`null` or an integer
  0–1,000,000). Duplicated name + category pairs are rejected.
- A legacy plain array is also accepted, e.g.
  `[{"id": 7, "name": "Pen", "quantity": 3}]`, with the defaults above.
- All problems are listed together, e.g.
  `items[0].quantity must be an integer between 0 and 1000000`.

Persistence uses two `localStorage` keys: `inventory` (array of product
records as above) and `inventory-settings`
(`{"globalLowStockThreshold": 5}`).

## Architecture: DDD merged with Object Calisthenics

```mermaid
flowchart TD
    UI["UI adapter — app.js<br/>InventoryPage · InventoryController"] --> APP["Application service<br/>InventoryApplicationService"]
    APP --> AGG["Aggregate root — Inventory<br/>ProductCollection + LowStockPolicy"]
    AGG --> VO["Value objects<br/>ProductName · Category · Quantity<br/>StockAdjustment · SearchTerm · SortOrder"]
    APP --> SVC["Domain services<br/>ProductQueryService · Import · Export"]
    APP --> PORT["Repository port<br/>load / save"]
    PORT --> LS["localStorage adapter<br/>corruption-tolerant snapshot codec"]
    PORT --> MEM["In-memory adapter<br/>used by tests"]
```

### Bounded context

There is a single bounded context, **Inventory Management**: keeping track of
what products exist, how many are in stock, and which ones are running low.
Purchasing, pricing, suppliers and multi-user concerns are deliberately
outside it, so there are no domain events, no integration with other contexts
and no anti-corruption layer beyond the import/persistence codecs that
translate external JSON into the domain model. If this ever grew a backend,
the application service and repository port below are the seams where an API
adapter would replace the `localStorage` one.

### Ubiquitous language

| Term | Meaning in this context |
| --- | --- |
| Product | Something tracked in stock, identified by name + category |
| Category | Free-text grouping of products (`Uncategorized` by default) |
| Quantity | Whole number of units in stock, never negative |
| Stock adjustment | A signed change applied to a quantity, floored at zero |
| Low stock | Quantity at or below the product's effective threshold |
| Global low-stock threshold | Default alert level for every product (starts at 5) |
| Low-stock threshold override | Optional per-product alert level replacing the global one |
| Register product | Add a new product to the inventory |
| Inventory | The whole stock picture: all products plus the low-stock policy |
| Snapshot | Plain-record representation of the inventory for storage/export |

These terms are the class and method names in the code
(`registerProduct`, `adjustStockOf`, `changeGlobalLowStockThreshold`, …)
and the words used in the UI.

### Building blocks

- **Aggregate root — `Inventory`** (`logic.js`): owns a `ProductCollection`
  and a `LowStockPolicy`. Every change goes through the root
  (`registerProduct`, `adjustStockOf`, `removeProduct`,
  `changeGlobalLowStockThreshold`) and returns a new aggregate, so a rejected
  change cannot half-apply. Tell-don't-ask: callers ask the aggregate to
  append its summary, categories or low-stock class instead of pulling data
  out of it.
- **Entity — `InventoryItem`**: identity is a `ProductIdentifier`; two items
  with the same name in different categories are different products.
- **Value objects**: `ProductName`, `Category`, `Quantity`, `StockAdjustment`,
  `SearchTerm`, `SortOrder`, `LowStockThresholdOverride`, `LowStockPolicy`,
  `ProductDescription` (name + category), `StockLevel` (quantity + override)
  and `InventorySnapshot`. Each validates itself on construction and carries
  its own behavior (comparison, matching, low-stock assessment).
- **First-class collection — `ProductCollection`**: wraps the product array
  and nothing else; searching, category/low-stock filtering (via
  `CategorySpecification`/`LowStockSpecification`), sorting and category
  listing are its operations.
- **Domain services**: `ProductQueryService` (search + filters + sort),
  `InventoryImportService` (strict schema validation into a new aggregate)
  and `InventoryExportService` (versioned JSON document). Stateless, and
  separate from the aggregate because they coordinate several objects or an
  external format.
- **Repository (port)**: the domain/application layer only knows
  `load(noticeHandler)` and `save(inventory)`. `LocalStorageInventoryRepository`
  in `app.js` is the infrastructure adapter (with `InventorySnapshotCodec`
  salvaging corrupted data); `InMemoryInventoryRepository` in `logic.js`
  serves tests. The domain never touches `localStorage` or JSON directly,
  except through snapshots at the boundary.
- **Application service — `InventoryApplicationService`**: one method per use
  case (register, increase/decrease, remove, change threshold, preview/accept
  import, export, query). It persists through the repository *before*
  swapping the in-memory aggregate, so a storage failure keeps the previous
  state. Import is a preview first, so the UI can confirm the replacement.
- **UI adapter — `app.js`**: `InventoryPage` (DOM reads/writes),
  `InventoryItemRow`/`RowButton` (rendering) and `InventoryController`
  (wiring events to use cases, showing status/error feedback).

### Invariants protected by the aggregate

- Product identifiers are unique positive integers, assigned by the
  collection and never reused while the product exists.
- No two products share the same name + category (case-insensitive,
  whitespace-normalized) — enforced on registration, on import, when
  salvaging stored data, and by `ProductCollection`'s constructor, so the
  aggregate cannot be built in a duplicated state through any path.
- Quantities and thresholds are integers between 0 and 1,000,000; stock
  adjustments never drive a quantity below zero.
- Names/categories are non-empty after trimming, within their length limits.

### Object Calisthenics: where it holds and where DDD relaxed it

The December 2026 refactor applied Jeff Bay's nine rules; this evolution kept
them wherever they support the domain model:

1. **One level of indentation per method** — guard clauses and extracted
   methods (validation checks are one small method per field).
2. **No `else`** — early returns only, throughout `logic.js` and `app.js`.
3. **Wrap primitives** — every domain primitive is a value object (above).
4. **First-class collections** — `ProductCollection`, `CategoryList`,
   `ValidationErrors`.
5. **One dot per line** — no chained calls; intermediate results get names.
6. **Don't abbreviate** — full ubiquitous names; the stored record keeps the
   `id` key only for compatibility with previously saved data.
7. **Keep entities small** — *relaxed where DDD needed room*: most classes
   stay under 50 lines, but the aggregate root (56), `InventoryItem` (92,
   mostly tell-don't-ask delegation), `ProductCollection` (83),
   `InventoryImportService` (74), `InventorySnapshotCodec` (75),
   `InventoryApplicationService` (66) and the UI adapter classes
   (`InventoryPage`, `InventoryController`) exceed it. Splitting them further
   would have scattered one use case or one validation flow across files for
   the sake of a line count; the trade-off was documented instead.
8. **At most two instance variables per class** — holds everywhere, including
   the aggregate root (products + policy) and the application service
   (aggregate + repository); composition (`ProductDescription`,
   `StockLevel`) is how richer objects are built.
9. **No getters/setters/public properties** — state is in private `#fields`;
   objects are told what to do (`appendDescriptionTo`, `writeTo`,
   `replaceInventoryIn`). Boolean queries (`isLowStock`, `hasCount`,
   `hasAnyProducts`) exist for filtering, rendering and tests.

Pragmatic exceptions at the boundaries, kept deliberate and small: DOM
elements expose browser properties (`textContent`, `value`, `checked`) in
`app.js`; raw input is wrapped into value objects as soon as it is read;
plain records exist only inside snapshots/import/export JSON; and
`ProductCollection.forEachItem` hands each entity to the row renderer.

## Evolution (December 2026, honestly)

1. Initial version: CRUD + search + low-stock highlight over `localStorage`,
   pure logic module separated from the DOM, Node tests.
2. Object Calisthenics refactor: same behavior and storage format, model
   rewritten around value objects and first-class collections.
3. This evolution: categories, global/per-product low-stock thresholds,
   sorting and combined filters, full validation (including duplicates),
   strict JSON import/export with a versioned schema, corruption-tolerant
   persistence with backups, accessibility improvements, and the DDD
   modeling described above (bounded context, ubiquitous language, aggregate
   root with protected invariants, repository port, domain/application
   services). The test suite grew from 8 to 38 tests along the way.

All of it is study/portfolio work from December 2026 — no clients, no
production use, no months of development history behind it.

## Design decisions

- **Immutable aggregate transitions.** `registerProduct`, `adjustStockOf`
  and friends return a new `Inventory` instead of mutating in place. A
  validation failure therefore leaves both the in-memory state and the
  persisted data exactly as they were — no rollback logic anywhere.
- **Persist before swapping state.** The application service writes through
  the repository first and only then adopts the new aggregate, so a storage
  failure (quota, private mode) keeps the previous, consistent state on
  screen.
- **Import is a preview, not a leap of faith.** The file is fully validated
  into a candidate aggregate first; the current inventory is replaced only
  after explicit confirmation, and every schema problem is reported at once
  instead of failing on the first one.
- **Salvage, don't crash.** Stored data is untrusted input: valid products
  load, invalid or duplicated ones are skipped, corrupted settings fall
  back to defaults, and the original text is preserved under a backup key
  with a visible notice.
- **No framework, no build, no dependencies.** The interesting problems here
  are modeling problems; vanilla JavaScript plus `node --test` keeps the
  focus on the domain and makes the demo a single static page.
- **Tell-don't-ask over getters.** Objects announce themselves to presenters
  and append their own descriptions; state lives in private `#fields`. The
  few boolean queries that exist expose decisions, not data.

## Limitations

- Single user, single browser: data lives in `localStorage` (subject to its
  size limits and to being cleared with site data). Export JSON is the
  backup/transfer mechanism.
- Import replaces the whole inventory (after confirmation); there is no
  merge, no undo and no history/audit trail.
- Categories are free text, so near-duplicates like "Office" vs "Offices"
  are different categories; only casing/whitespace differences are unified.
- No barcode/SKU, pricing, locations, suppliers or stock movements ledger —
  quantity is a single number adjusted by +1/−1 in the UI.
- The confirmation step uses the browser's native `confirm()` dialog.
