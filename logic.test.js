const test = require("node:test");
const assert = require("node:assert");
const { ProductName, Category, Quantity, StockAdjustment, SearchTerm, LowStockThresholdOverride, CategorySpecification, SortOrder, ProductCollection, Inventory, InventoryImportService, InventoryExportService, InventorySnapshotCodec, InMemoryInventoryRepository, InventoryApplicationService } = require("./logic.js");

function recordsOf(productCollection) {
  return productCollection.toRecords();
}
function snapshotRecordsOf(inventory) {
  const recordingStorage = {
    productRecords: null,
    lowStockPolicyRecord: null,
    storeSnapshot(productRecords, lowStockPolicyRecord) {
      this.productRecords = productRecords;
      this.lowStockPolicyRecord = lowStockPolicyRecord;
    }
  };
  inventory.createSnapshot().writeTo(recordingStorage);
  return recordingStorage;
}
function productsOf(inventoryItems) {
  const collectedItems = [];
  inventoryItems.forEachItem(item => collectedItems.push(item));
  return collectedItems;
}
function firstProduct(inventoryItems) {
  return productsOf(inventoryItems)[0];
}
function describe(item) {
  const descriptionParts = [];
  item.appendDescriptionTo(descriptionParts);
  return descriptionParts.join("");
}
function descriptionsOf(inventoryItems) {
  return productsOf(inventoryItems).map(item => describe(item));
}
function categoryNamesOf(inventory) {
  const categoryNames = [];
  inventory.forEachCategory(category => {
    const nameParts = [];
    category.appendTo(nameParts);
    categoryNames.push(nameParts.join(""));
  });
  return categoryNames;
}
function summaryOf(inventory) {
  const summaryParts = [];
  inventory.appendSummaryTo(summaryParts);
  return summaryParts.join("");
}
function registerProductIn(inventory, name, quantity, categoryName, thresholdValue) {
  const thresholdOverride = thresholdValue === undefined ? LowStockThresholdOverride.none() : LowStockThresholdOverride.of(new Quantity(thresholdValue));
  return inventory.registerProduct(new ProductName(name), new Quantity(quantity), Category.fromOptional(categoryName), thresholdOverride);
}
function inventoryWithThreeProducts() {
  const withPen = registerProductIn(Inventory.empty(), "Pen", 3, "Office");
  const withNotebook = registerProductIn(withPen, "Notebook", 20, "Office");
  return registerProductIn(withNotebook, "Apple", 8, "Food", 10);
}
function queriedDescriptions(inventory, searchText, categoryValue, onlyLowStock, sortCode) {
  const queryProducts = inventory.queryProducts(new SearchTerm(searchText), CategorySpecification.fromValue(categoryValue), onlyLowStock, new SortOrder(sortCode));
  return descriptionsOf(queryProducts);
}
function loadStored(itemsText, settingsText) {
  const notices = [];
  const backups = [];
  const storedInventory = new InventorySnapshotCodec(itemsText, settingsText);
  const inventory = storedInventory.decode(notice => notices.push(notice), (key, text) => backups.push([key, text]));
  return { inventory, notices, backups };
}

test("adding an item trims the name, defaults the category and assigns the first identifier", () => {
  const inventory = registerProductIn(Inventory.empty(), "  Notebook  ", 10, "");
  assert.deepStrictEqual(snapshotRecordsOf(inventory).productRecords, [{ id: 1, name: "Notebook", category: "Uncategorized", quantity: 10, lowStockThreshold: null }]);
  assert.deepStrictEqual(snapshotRecordsOf(inventory).lowStockPolicyRecord, { globalLowStockThreshold: 5 });
  assert.strictEqual(describe(firstProduct(inventory.queryProducts(new SearchTerm(""), CategorySpecification.all(), false, SortOrder.byName()))), "Notebook · Uncategorized — 10");
});
test("names and categories collapse repeated whitespace and keep their casing", () => {
  const inventory = registerProductIn(Inventory.empty(), "Blue   Pen", 2, "  Office   Supplies ");
  assert.deepStrictEqual(snapshotRecordsOf(inventory).productRecords, [{ id: 1, name: "Blue Pen", category: "Office Supplies", quantity: 2, lowStockThreshold: null }]);
});
test("product name, category and quantity validate their values", () => {
  assert.throws(() => new ProductName(" "), /product name is required/);
  assert.throws(() => new ProductName(42), /product name is required/);
  assert.throws(() => new ProductName("x".repeat(81)), /at most 80 characters/);
  assert.throws(() => new Category(" "), /category is required/);
  assert.throws(() => new Category("x".repeat(41)), /at most 40 characters/);
  assert.throws(() => new Quantity(-1), /quantity must be an integer/);
  assert.throws(() => new Quantity(1.5), /quantity must be an integer/);
  assert.throws(() => new Quantity(1000001), /quantity must be an integer/);
  assert.throws(() => new StockAdjustment(0.5), /quantity change must be an integer/);
  assert.throws(() => new SearchTerm(null), /search term must be text/);
  assert.throws(() => new SortOrder("price-asc"), /sort order must be one of/);
});
test("adjusting a quantity never goes below zero and leaves other items untouched", () => {
  const inventory = inventoryWithThreeProducts();
  const queryProducts = inventory.queryProducts(new SearchTerm("pen"), CategorySpecification.all(), false, SortOrder.byName());
  const decreasedState = inventory.adjustStockOf(firstProduct(queryProducts), new StockAdjustment(-5));
  assert.deepStrictEqual(snapshotRecordsOf(decreasedState).productRecords.map(record => record.quantity), [0, 20, 8]);
  const increasedState = decreasedState.adjustStockOf(firstProduct(queryProducts), new StockAdjustment(2));
  assert.deepStrictEqual(snapshotRecordsOf(increasedState).productRecords.map(record => record.quantity), [2, 20, 8]);
});
test("adding a duplicate name in the same category is rejected case-insensitively", () => {
  const inventory = registerProductIn(Inventory.empty(), "Pen", 3, "Office");
  assert.throws(() => registerProductIn(inventory, " pen ", 1, "office"), /product already exists with the same name and category/);
});
test("the same product name is allowed in different categories", () => {
  const withOfficePen = registerProductIn(Inventory.empty(), "Pen", 3, "Office");
  const withGiftPen = registerProductIn(withOfficePen, "Pen", 1, "Gifts");
  assert.strictEqual(snapshotRecordsOf(withGiftPen).productRecords.length, 2);
});
test("low stock uses the global threshold inclusively by default", () => {
  const withBoundary = registerProductIn(Inventory.empty(), "Pen", 5, "Office");
  const inventory = registerProductIn(withBoundary, "Notebook", 6, "Office");
  assert.strictEqual(summaryOf(inventory), "2 products · 1 low stock");
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", true, "name-asc"), ["Pen · Office — 5"]);
});
test("changing the global threshold reclassifies items without an override", () => {
  const inventory = inventoryWithThreeProducts();
  assert.strictEqual(summaryOf(inventory), "3 products · 2 low stock");
  const stricterState = inventory.changeGlobalLowStockThreshold(new Quantity(2));
  assert.strictEqual(summaryOf(stricterState), "3 products · 1 low stock");
  assert.deepStrictEqual(snapshotRecordsOf(stricterState).lowStockPolicyRecord, { globalLowStockThreshold: 2 });
});
test("a per-product threshold overrides the global threshold in both directions", () => {
  const withEarlyAlert = registerProductIn(Inventory.empty(), "Apple", 8, "Food", 10);
  const inventory = registerProductIn(withEarlyAlert, "Pen", 3, "Office", 2);
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", true, "name-asc"), ["Apple · Food — 8 · alert at 10"]);
  const relaxedState = inventory.changeGlobalLowStockThreshold(new Quantity(0));
  assert.deepStrictEqual(queriedDescriptions(relaxedState, "", "", true, "name-asc"), ["Apple · Food — 8 · alert at 10"]);
});
test("a per-product threshold of zero only alerts when stock runs out", () => {
  const inventory = registerProductIn(Inventory.empty(), "Pen", 1, "Office", 0);
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", true, "name-asc"), []);
  const emptyStockState = inventory.adjustStockOf(firstProduct(inventory.queryProducts(new SearchTerm(""), CategorySpecification.all(), false, SortOrder.byName())), new StockAdjustment(-1));
  assert.deepStrictEqual(queriedDescriptions(emptyStockState, "", "", true, "name-asc"), ["Pen · Office — 0 · alert at 0"]);
});
test("search matches case-insensitively and an empty term matches everything", () => {
  const inventory = inventoryWithThreeProducts();
  assert.deepStrictEqual(queriedDescriptions(inventory, "note", "", false, "name-asc"), ["Notebook · Office — 20"]);
  assert.strictEqual(queriedDescriptions(inventory, "  ", "", false, "name-asc").length, 3);
  assert.deepStrictEqual(queriedDescriptions(inventory, "ruler", "", false, "name-asc"), []);
});
test("category filtering is case-insensitive and combines with search and low stock", () => {
  const inventory = inventoryWithThreeProducts();
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "office", false, "name-asc"), ["Notebook · Office — 20", "Pen · Office — 3"]);
  assert.deepStrictEqual(queriedDescriptions(inventory, "pen", "Food", false, "name-asc"), []);
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "Food", true, "name-asc"), ["Apple · Food — 8 · alert at 10"]);
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "Missing", false, "name-asc"), []);
});
test("categories are listed once, case-insensitively, in alphabetical order", () => {
  const withFood = registerProductIn(Inventory.empty(), "Apple", 8, "food");
  const withOffice = registerProductIn(withFood, "Pen", 3, "Office");
  const inventory = registerProductIn(withOffice, "Notebook", 20, "OFFICE");
  assert.deepStrictEqual(categoryNamesOf(inventory), ["food", "Office"]);
});
test("sorting by name works in both directions", () => {
  const inventory = inventoryWithThreeProducts();
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", false, "name-asc").map(description => description.split(" · ")[0]), ["Apple", "Notebook", "Pen"]);
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", false, "name-desc").map(description => description.split(" · ")[0]), ["Pen", "Notebook", "Apple"]);
});
test("sorting by quantity works in both directions with name as tie-breaker", () => {
  const withPen = registerProductIn(Inventory.empty(), "Pen", 8, "Office");
  const withApple = registerProductIn(withPen, "Apple", 8, "Food");
  const inventory = registerProductIn(withApple, "Notebook", 20, "Office");
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", false, "quantity-asc").map(description => description.split(" · ")[0]), ["Apple", "Pen", "Notebook"]);
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", false, "quantity-desc").map(description => description.split(" · ")[0]), ["Notebook", "Apple", "Pen"]);
});
test("sorting by category groups products and orders names inside each category", () => {
  const inventory = inventoryWithThreeProducts();
  assert.deepStrictEqual(queriedDescriptions(inventory, "", "", false, "category-asc").map(description => description.split(" · ")[0]), ["Apple", "Notebook", "Pen"]);
});
test("removing an item keeps the remaining items and their identifiers", () => {
  const inventory = inventoryWithThreeProducts();
  const penItems = inventory.queryProducts(new SearchTerm("pen"), CategorySpecification.all(), false, SortOrder.byName());
  const remainingState = inventory.removeProduct(firstProduct(penItems));
  assert.deepStrictEqual(snapshotRecordsOf(remainingState).productRecords.map(record => record.id), [2, 3]);
  const extendedState = registerProductIn(remainingState, "Ruler", 4, "Office");
  assert.deepStrictEqual(snapshotRecordsOf(extendedState).productRecords.map(record => record.id), [2, 3, 4]);
});
test("summary uses the singular form for a single product", () => {
  assert.strictEqual(summaryOf(Inventory.empty()), "0 products · 0 low stock");
  assert.strictEqual(summaryOf(registerProductIn(Inventory.empty(), "Pen", 9, "Office")), "1 product · 0 low stock");
});
test("export writes a versioned document and import reads it back unchanged", () => {
  const inventory = inventoryWithThreeProducts().changeGlobalLowStockThreshold(new Quantity(7));
  const exportedText = InventoryExportService.exportText(inventory, "2026-12-27T00:00:00.000Z");
  const exportedDocument = JSON.parse(exportedText);
  assert.strictEqual(exportedDocument.version, 1);
  assert.strictEqual(exportedDocument.exportedAt, "2026-12-27T00:00:00.000Z");
  assert.deepStrictEqual(exportedDocument.settings, { globalLowStockThreshold: 7 });
  const importedState = InventoryImportService.importFromText(exportedText);
  const importedRecords = snapshotRecordsOf(importedState);
  const originalRecords = snapshotRecordsOf(inventory);
  assert.deepStrictEqual(importedRecords.productRecords, originalRecords.productRecords);
  assert.deepStrictEqual(importedRecords.lowStockPolicyRecord, originalRecords.lowStockPolicyRecord);
});
test("import accepts a legacy array and applies category and threshold defaults", () => {
  const importedState = InventoryImportService.importFromText(JSON.stringify([{ id: 7, name: "Pen", quantity: 3 }]));
  assert.deepStrictEqual(snapshotRecordsOf(importedState).productRecords, [{ id: 7, name: "Pen", category: "Uncategorized", quantity: 3, lowStockThreshold: null }]);
  assert.deepStrictEqual(snapshotRecordsOf(importedState).lowStockPolicyRecord, { globalLowStockThreshold: 5 });
  const extendedState = registerProductIn(importedState, "Notebook", 20, "Office");
  assert.deepStrictEqual(snapshotRecordsOf(extendedState).productRecords.map(record => record.id), [7, 8]);
});
test("import accepts a versioned document without settings or exportedAt", () => {
  const importedState = InventoryImportService.importFromText(JSON.stringify({ version: 1, items: [] }));
  assert.strictEqual(summaryOf(importedState), "0 products · 0 low stock");
});
test("import rejects empty and non-JSON content with a clear error", () => {
  assert.throws(() => InventoryImportService.importFromText("  "), /Invalid inventory file: content is empty/);
  assert.throws(() => InventoryImportService.importFromText("not json"), /Invalid inventory file: content is not valid JSON/);
  assert.throws(() => InventoryImportService.importFromText("42"), /root must be an object/);
});
test("import rejects an unsupported version, unknown fields and a missing items array", () => {
  assert.throws(() => InventoryImportService.importFromText(JSON.stringify({ version: 2, items: [] })), /version must be 1/);
  assert.throws(() => InventoryImportService.importFromText(JSON.stringify({ version: 1, items: [], extra: true })), /root has unknown field "extra"/);
  assert.throws(() => InventoryImportService.importFromText(JSON.stringify({ version: 1 })), /items must be an array of products/);
  assert.throws(() => InventoryImportService.importFromText(JSON.stringify({ version: 1, exportedAt: 5, items: [] })), /exportedAt must be text/);
});
test("import reports every invalid field of every product at once", () => {
  const invalidDocument = {
    version: 1,
    settings: { globalLowStockThreshold: -1 },
    items: [
      { id: 0, name: " ", quantity: -2, category: "", lowStockThreshold: 1.5, price: 10 },
      "not an object",
      { id: 3, name: "Pen", quantity: "3" }
    ]
  };
  let importError = null;
  try {
    InventoryImportService.importFromText(JSON.stringify(invalidDocument));
  } catch (caughtError) {
    importError = caughtError;
  }
  assert.ok(importError);
  assert.match(importError.message, /settings\.globalLowStockThreshold must be an integer/);
  assert.match(importError.message, /items\[0\] has unknown field "price"/);
  assert.match(importError.message, /items\[0\]\.id must be a positive integer/);
  assert.match(importError.message, /items\[0\]\.name must be non-empty text/);
  assert.match(importError.message, /items\[0\]\.quantity must be an integer/);
  assert.match(importError.message, /items\[0\]\.category must be non-empty text/);
  assert.match(importError.message, /items\[0\]\.lowStockThreshold must be null or an integer/);
  assert.match(importError.message, /items\[1\] must be an object/);
  assert.match(importError.message, /items\[2\]\.quantity must be an integer/);
});
test("import rejects duplicated identifiers and duplicated name plus category", () => {
  const duplicatedIdentifiers = [{ id: 1, name: "Pen", quantity: 1 }, { id: 1, name: "Notebook", quantity: 2 }];
  assert.throws(() => InventoryImportService.importFromText(JSON.stringify(duplicatedIdentifiers)), /items\[1\]\.id duplicates an earlier product id/);
  const duplicatedIdentity = [
    { id: 1, name: "Pen", quantity: 1, category: "Office" },
    { id: 2, name: "pen", quantity: 2, category: "office" }
  ];
  assert.throws(() => InventoryImportService.importFromText(JSON.stringify(duplicatedIdentity)), /items\[1\] duplicates an earlier product with the same name and category/);
});
test("import keeps the same name in different categories and preserves thresholds", () => {
  const importedState = InventoryImportService.importFromText(JSON.stringify({
    version: 1,
    settings: { globalLowStockThreshold: 4 },
    items: [
      { id: 1, name: "Pen", quantity: 0, category: "Office", lowStockThreshold: 0 },
      { id: 2, name: "Pen", quantity: 9, category: "Gifts" }
    ]
  }));
  assert.deepStrictEqual(queriedDescriptions(importedState, "", "", true, "name-asc"), ["Pen · Office — 0 · alert at 0"]);
});
test("stored legacy records load with defaults and no notice", () => {
  const loaded = loadStored(JSON.stringify([{ id: 7, name: "Pen", quantity: 3 }]), null);
  assert.deepStrictEqual(loaded.notices, []);
  assert.deepStrictEqual(loaded.backups, []);
  assert.deepStrictEqual(snapshotRecordsOf(loaded.inventory).productRecords, [{ id: 7, name: "Pen", category: "Uncategorized", quantity: 3, lowStockThreshold: null }]);
});
test("missing stored data loads as an empty inventory with default settings", () => {
  const loaded = loadStored(null, null);
  assert.deepStrictEqual(loaded.notices, []);
  assert.strictEqual(summaryOf(loaded.inventory), "0 products · 0 low stock");
});
test("corrupted stored JSON does not break loading and keeps a backup", () => {
  const loaded = loadStored("{broken json", null);
  assert.strictEqual(summaryOf(loaded.inventory), "0 products · 0 low stock");
  assert.strictEqual(loaded.notices.length, 1);
  assert.match(loaded.notices[0], /corrupted and could not be loaded/);
  assert.deepStrictEqual(loaded.backups, [["inventory", "{broken json"]]);
});
test("stored data with an unexpected shape is treated as corrupted", () => {
  const loaded = loadStored(JSON.stringify({ products: [] }), null);
  assert.strictEqual(summaryOf(loaded.inventory), "0 products · 0 low stock");
  assert.strictEqual(loaded.backups.length, 1);
});
test("invalid stored products are skipped while valid products still load", () => {
  const storedText = JSON.stringify([
    { id: 1, name: "Pen", quantity: 3, category: "Office" },
    { id: 2, name: "", quantity: 3 },
    { id: 1, name: "Notebook", quantity: 20 },
    { id: 4, name: "pen", quantity: 1, category: "office" },
    { id: 5, name: "Apple", quantity: 8, category: "Food", lowStockThreshold: 10 }
  ]);
  const loaded = loadStored(storedText, null);
  assert.deepStrictEqual(snapshotRecordsOf(loaded.inventory).productRecords.map(record => record.id), [1, 5]);
  assert.strictEqual(loaded.notices.length, 1);
  assert.match(loaded.notices[0], /3 saved product\(s\) were invalid or duplicated and were skipped/);
  assert.deepStrictEqual(loaded.backups, [["inventory", storedText]]);
});
test("stored settings load when valid and fall back to the default when corrupted", () => {
  const validLoaded = loadStored(null, JSON.stringify({ globalLowStockThreshold: 9 }));
  assert.deepStrictEqual(snapshotRecordsOf(validLoaded.inventory).lowStockPolicyRecord, { globalLowStockThreshold: 9 });
  assert.deepStrictEqual(validLoaded.notices, []);
  const corruptedLoaded = loadStored(null, "not json");
  assert.deepStrictEqual(snapshotRecordsOf(corruptedLoaded.inventory).lowStockPolicyRecord, { globalLowStockThreshold: 5 });
  assert.match(corruptedLoaded.notices[0], /settings were corrupted/);
  assert.deepStrictEqual(corruptedLoaded.backups, [["inventory-settings", "not json"]]);
  const invalidLoaded = loadStored(null, JSON.stringify({ globalLowStockThreshold: "9" }));
  assert.deepStrictEqual(snapshotRecordsOf(invalidLoaded.inventory).lowStockPolicyRecord, { globalLowStockThreshold: 5 });
  assert.strictEqual(invalidLoaded.backups.length, 1);
});
test("records round-trip through ProductCollection with categories and thresholds", () => {
  const loadedItems = ProductCollection.fromRecords([{ id: 7, name: "Pen", quantity: 3, category: "Office", lowStockThreshold: 1 }]);
  assert.deepStrictEqual(recordsOf(loadedItems), [{ id: 7, name: "Pen", category: "Office", quantity: 3, lowStockThreshold: 1 }]);
  assert.ok(loadedItems.lowStock(new Quantity(5)).hasCount(0));
  assert.ok(loadedItems.lowStock(new Quantity(5)).isEmpty());
});
test("the application service persists every use case through the repository", () => {
  const repository = new InMemoryInventoryRepository();
  const applicationService = InventoryApplicationService.start(repository, () => {});
  assert.strictEqual(repository.hasSavedInventory(), false);
  applicationService.registerProduct(new ProductName("Pen"), new Quantity(3), new Category("Office"), LowStockThresholdOverride.none());
  assert.strictEqual(repository.hasSavedInventory(), true);
  const restartedService = InventoryApplicationService.start(repository, () => {});
  const summaryParts = [];
  restartedService.appendSummaryTo(summaryParts);
  assert.strictEqual(summaryParts.join(""), "1 product · 1 low stock");
  const queriedProducts = restartedService.queryProducts(new SearchTerm("pen"), CategorySpecification.all(), false, SortOrder.byName());
  restartedService.increaseStock(firstProduct(queriedProducts));
  restartedService.changeGlobalLowStockThreshold(new Quantity(3));
  const finalSummaryParts = [];
  restartedService.appendSummaryTo(finalSummaryParts);
  assert.strictEqual(finalSummaryParts.join(""), "1 product · 0 low stock");
});
test("a rejected use case leaves the persisted inventory untouched", () => {
  const repository = new InMemoryInventoryRepository();
  const applicationService = InventoryApplicationService.start(repository, () => {});
  applicationService.registerProduct(new ProductName("Pen"), new Quantity(3), new Category("Office"), LowStockThresholdOverride.none());
  assert.throws(() => applicationService.registerProduct(new ProductName("pen"), new Quantity(1), new Category("office"), LowStockThresholdOverride.none()), /already exists/);
  assert.throws(() => applicationService.previewImport("not json"), /not valid JSON/);
  const restartedService = InventoryApplicationService.start(repository, () => {});
  const summaryParts = [];
  restartedService.appendSummaryTo(summaryParts);
  assert.strictEqual(summaryParts.join(""), "1 product · 1 low stock");
});
test("import preview only replaces the inventory when accepted", () => {
  const repository = new InMemoryInventoryRepository();
  const applicationService = InventoryApplicationService.start(repository, () => {});
  applicationService.registerProduct(new ProductName("Pen"), new Quantity(3), new Category("Office"), LowStockThresholdOverride.none());
  const importPreview = applicationService.previewImport(JSON.stringify([{ id: 9, name: "Apple", quantity: 8, category: "Food" }]));
  const countParts = [];
  importPreview.appendProductCountTo(countParts);
  assert.strictEqual(countParts.join(""), "1");
  const summaryBeforeParts = [];
  applicationService.appendSummaryTo(summaryBeforeParts);
  assert.strictEqual(summaryBeforeParts.join(""), "1 product · 1 low stock");
  applicationService.acceptImport(importPreview);
  const queriedProducts = applicationService.queryProducts(new SearchTerm(""), CategorySpecification.all(), false, SortOrder.byName());
  assert.deepStrictEqual(descriptionsOf(queriedProducts), ["Apple · Food — 8"]);
  const restartedService = InventoryApplicationService.start(repository, () => {});
  const restartedProducts = restartedService.queryProducts(new SearchTerm(""), CategorySpecification.all(), false, SortOrder.byName());
  assert.deepStrictEqual(descriptionsOf(restartedProducts), ["Apple · Food — 8"]);
});
test("the aggregate invariant rejects duplicated products however it is built", () => {
  assert.throws(() => ProductCollection.fromRecords([
    { id: 1, name: "Pen", quantity: 1, category: "Office" },
    { id: 2, name: "pen", quantity: 2, category: "office" }
  ]), /Invalid inventory:/);
  assert.throws(() => ProductCollection.fromRecords([
    { id: 1, name: "Pen", quantity: 1 },
    { id: 1, name: "Notebook", quantity: 2 }
  ]), /duplicates an earlier product id/);
});
test("export through the application service round-trips through import preview", () => {
  const repository = new InMemoryInventoryRepository();
  const applicationService = InventoryApplicationService.start(repository, () => {});
  applicationService.registerProduct(new ProductName("Apple"), new Quantity(8), new Category("Food"), LowStockThresholdOverride.of(new Quantity(10)));
  const exportedText = applicationService.exportText("2026-12-27T00:00:00.000Z");
  const otherRepository = new InMemoryInventoryRepository();
  const otherService = InventoryApplicationService.start(otherRepository, () => {});
  otherService.acceptImport(otherService.previewImport(exportedText));
  const queriedProducts = otherService.queryProducts(new SearchTerm(""), CategorySpecification.all(), true, SortOrder.byName());
  assert.deepStrictEqual(descriptionsOf(queriedProducts), ["Apple · Food — 8 · alert at 10"]);
});
