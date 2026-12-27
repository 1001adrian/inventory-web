const test = require("node:test");
const assert = require("node:assert");
const { addItem, adjustQuantity, lowStock, search } = require("./logic.js");

test("addItem validates and assigns ids", () => {
  const items = addItem([], "Notebook", 10);
  assert.strictEqual(items[0].id, 1);
  assert.throws(() => addItem([], " ", 1));
  assert.throws(() => addItem([], "Pen", -1));
});
test("adjustQuantity never goes below zero", () => {
  const items = addItem([], "Pen", 1);
  assert.strictEqual(adjustQuantity(items, 1, -5)[0].quantity, 0);
});
test("lowStock and search", () => {
  let items = addItem([], "Pen", 3);
  items = addItem(items, "Notebook", 20);
  assert.strictEqual(lowStock(items).length, 1);
  assert.strictEqual(search(items, "note").length, 1);
});
