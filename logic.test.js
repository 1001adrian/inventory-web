const test = require("node:test");
const assert = require("node:assert");
const { ProductName, Quantity, QuantityChange, SearchTerm, InventoryItems } = require("./logic.js");

function recordsOf(inventoryItems) {
  const recordingStorage = {
    records: null,
    storeRecords(records) {
      this.records = records;
    }
  };
  inventoryItems.saveTo(recordingStorage);
  return recordingStorage.records;
}
function firstItem(inventoryItems) {
  let capturedItem = null;
  inventoryItems.forEachItem(item => {
    if (!capturedItem) capturedItem = item;
  });
  return capturedItem;
}
function describe(item) {
  const descriptionParts = [];
  item.appendDescriptionTo(descriptionParts);
  return descriptionParts.join("");
}
function inventoryWithTwoItems() {
  const withPen = InventoryItems.empty().withAdded(new ProductName("Pen"), new Quantity(3));
  return withPen.withAdded(new ProductName("Notebook"), new Quantity(20));
}

test("adding an item trims the name and assigns the first identifier", () => {
  const inventoryItems = InventoryItems.empty().withAdded(new ProductName("  Notebook  "), new Quantity(10));
  assert.deepStrictEqual(recordsOf(inventoryItems), [{ id: 1, name: "Notebook", quantity: 10 }]);
  assert.strictEqual(describe(firstItem(inventoryItems)), "Notebook — 10");
});
test("product name and quantity validate their values", () => {
  assert.throws(() => new ProductName(" "));
  assert.throws(() => new Quantity(-1));
  assert.throws(() => new Quantity(1.5));
  assert.throws(() => new QuantityChange(0.5));
});
test("adjusting a quantity never goes below zero", () => {
  const inventoryItems = InventoryItems.empty().withAdded(new ProductName("Pen"), new Quantity(1));
  const decreased = inventoryItems.withAdjustedItem(firstItem(inventoryItems), new QuantityChange(-5));
  assert.strictEqual(describe(firstItem(decreased)), "Pen — 0");
  const increased = decreased.withAdjustedItem(firstItem(decreased), new QuantityChange(2));
  assert.strictEqual(describe(firstItem(increased)), "Pen — 2");
});
test("adjusting leaves other items untouched", () => {
  const inventoryItems = inventoryWithTwoItems();
  const adjusted = inventoryItems.withAdjustedItem(firstItem(inventoryItems), new QuantityChange(1));
  assert.deepStrictEqual(recordsOf(adjusted), [
    { id: 1, name: "Pen", quantity: 4 },
    { id: 2, name: "Notebook", quantity: 20 }
  ]);
});
test("low stock uses five as the default threshold, inclusive", () => {
  const withBoundary = InventoryItems.empty().withAdded(new ProductName("Pen"), new Quantity(5));
  const inventoryItems = withBoundary.withAdded(new ProductName("Notebook"), new Quantity(6));
  assert.ok(inventoryItems.lowStock().hasCount(1));
  assert.ok(inventoryItems.lowStock(new Quantity(6)).hasCount(2));
});
test("search matches case-insensitively and an empty term matches everything", () => {
  const inventoryItems = inventoryWithTwoItems();
  assert.ok(inventoryItems.matching(new SearchTerm("note")).hasCount(1));
  assert.ok(inventoryItems.matching(new SearchTerm("  ")).hasCount(2));
  assert.ok(inventoryItems.matching(new SearchTerm("ruler")).hasCount(0));
});
test("removing an item keeps the remaining items", () => {
  const inventoryItems = inventoryWithTwoItems();
  const remaining = inventoryItems.withRemovedItem(firstItem(inventoryItems));
  assert.ok(remaining.hasCount(1));
  assert.strictEqual(describe(firstItem(remaining)), "Notebook — 20");
});
test("records round-trip and identifiers continue after loaded records", () => {
  const loaded = InventoryItems.fromRecords([{ id: 7, name: "Pen", quantity: 3 }]);
  const extended = loaded.withAdded(new ProductName("Notebook"), new Quantity(20));
  assert.deepStrictEqual(recordsOf(extended), [
    { id: 7, name: "Pen", quantity: 3 },
    { id: 8, name: "Notebook", quantity: 20 }
  ]);
});
