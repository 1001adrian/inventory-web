class ProductName {
  #value;
  constructor(rawValue) {
    if (!rawValue || !rawValue.trim()) throw new Error("name is required");
    this.#value = rawValue.trim();
  }
  matches(searchTerm) {
    const normalizedName = this.#value.toLowerCase();
    return searchTerm.isContainedIn(normalizedName);
  }
  appendTo(parts) {
    parts.push(this.#value);
  }
  writeInto(record) {
    record.name = this.#value;
  }
}
class Quantity {
  #amount;
  constructor(amount) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error("quantity must be a non-negative integer");
    this.#amount = amount;
  }
  adjustedBy(quantityChange) {
    return new Quantity(quantityChange.applyTo(this.#amount));
  }
  isAtMost(otherQuantity) {
    return otherQuantity.isAtLeast(this.#amount);
  }
  isAtLeast(amount) {
    return this.#amount >= amount;
  }
  appendTo(parts) {
    parts.push(String(this.#amount));
  }
  writeInto(record) {
    record.quantity = this.#amount;
  }
}
class QuantityChange {
  #delta;
  constructor(delta) {
    if (!Number.isInteger(delta)) throw new Error("quantity change must be an integer");
    this.#delta = delta;
  }
  applyTo(amount) {
    return Math.max(0, amount + this.#delta);
  }
}
class SearchTerm {
  #normalizedTerm;
  constructor(rawTerm) {
    this.#normalizedTerm = rawTerm.trim().toLowerCase();
  }
  isContainedIn(normalizedName) {
    if (!this.#normalizedTerm) return true;
    return normalizedName.includes(this.#normalizedTerm);
  }
}
class ItemIdentifier {
  #value;
  constructor(value) {
    this.#value = value;
  }
  equals(otherIdentifier) {
    return otherIdentifier.hasValue(this.#value);
  }
  hasValue(value) {
    return this.#value === value;
  }
  higherValue(maximum) {
    return Math.max(maximum, this.#value);
  }
  writeInto(record) {
    record.id = this.#value;
  }
}
class ProductStock {
  #productName;
  #quantity;
  constructor(productName, quantity) {
    this.#productName = productName;
    this.#quantity = quantity;
  }
  adjustedBy(quantityChange) {
    return new ProductStock(this.#productName, this.#quantity.adjustedBy(quantityChange));
  }
  isLowStock(threshold) {
    return this.#quantity.isAtMost(threshold);
  }
  matches(searchTerm) {
    return this.#productName.matches(searchTerm);
  }
  appendDescriptionTo(parts) {
    this.#productName.appendTo(parts);
    parts.push(" — ");
    this.#quantity.appendTo(parts);
  }
  writeInto(record) {
    this.#productName.writeInto(record);
    this.#quantity.writeInto(record);
  }
}
class InventoryItem {
  #identifier;
  #productStock;
  constructor(identifier, productStock) {
    this.#identifier = identifier;
    this.#productStock = productStock;
  }
  static fromRecord(record) {
    const identifier = new ItemIdentifier(record.id);
    const productStock = new ProductStock(new ProductName(record.name), new Quantity(record.quantity));
    return new InventoryItem(identifier, productStock);
  }
  hasSameIdentifierAs(otherItem) {
    return otherItem.hasIdentifier(this.#identifier);
  }
  hasIdentifier(identifier) {
    return this.#identifier.equals(identifier);
  }
  isDifferentFrom(otherItem) {
    return !this.hasSameIdentifierAs(otherItem);
  }
  adjustedIfSameAs(targetItem, quantityChange) {
    if (this.isDifferentFrom(targetItem)) return this;
    return new InventoryItem(this.#identifier, this.#productStock.adjustedBy(quantityChange));
  }
  higherIdentifierValue(maximum) {
    return this.#identifier.higherValue(maximum);
  }
  isLowStock(threshold) {
    return this.#productStock.isLowStock(threshold);
  }
  appendLowStockClassTo(classNames) {
    if (this.isLowStock(new Quantity(5))) classNames.push("low");
  }
  matches(searchTerm) {
    return this.#productStock.matches(searchTerm);
  }
  appendDescriptionTo(parts) {
    this.#productStock.appendDescriptionTo(parts);
  }
  toRecord() {
    const record = {};
    this.#identifier.writeInto(record);
    this.#productStock.writeInto(record);
    return record;
  }
}
class InventoryItems {
  #items;
  constructor(items) {
    this.#items = items;
  }
  static empty() {
    return new InventoryItems([]);
  }
  static fromRecords(records) {
    return new InventoryItems(records.map(record => InventoryItem.fromRecord(record)));
  }
  withAdded(productName, quantity) {
    const newItem = new InventoryItem(this.#nextIdentifier(), new ProductStock(productName, quantity));
    return new InventoryItems([...this.#items, newItem]);
  }
  withAdjustedItem(targetItem, quantityChange) {
    return new InventoryItems(this.#items.map(item => item.adjustedIfSameAs(targetItem, quantityChange)));
  }
  withRemovedItem(targetItem) {
    return new InventoryItems(this.#items.filter(item => item.isDifferentFrom(targetItem)));
  }
  lowStock(threshold = new Quantity(5)) {
    return new InventoryItems(this.#items.filter(item => item.isLowStock(threshold)));
  }
  matching(searchTerm) {
    return new InventoryItems(this.#items.filter(item => item.matches(searchTerm)));
  }
  hasCount(expectedCount) {
    return this.#items.length === expectedCount;
  }
  forEachItem(action) {
    this.#items.forEach(action);
  }
  saveTo(storage) {
    storage.storeRecords(this.#items.map(item => item.toRecord()));
  }
  #nextIdentifier() {
    const highestValue = this.#items.reduce((maximum, item) => item.higherIdentifierValue(maximum), 0);
    return new ItemIdentifier(highestValue + 1);
  }
}
if (typeof module !== "undefined") module.exports = { ProductName, Quantity, QuantityChange, SearchTerm, InventoryItems };
