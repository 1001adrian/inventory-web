class ProductName {
  #value;
  constructor(rawValue) {
    if (typeof rawValue !== "string" || !rawValue.trim()) throw new Error("product name is required");
    const normalizedValue = rawValue.trim().replace(/\s+/g, " ");
    if (normalizedValue.length > 80) throw new Error("product name must have at most 80 characters");
    this.#value = normalizedValue;
  }
  matches(searchTerm) {
    return searchTerm.isContainedIn(this.#value.toLowerCase());
  }
  hasSameNormalizedValueAs(otherName) {
    return otherName.hasNormalizedValue(this.#value.toLowerCase());
  }
  hasNormalizedValue(normalizedValue) {
    return this.#value.toLowerCase() === normalizedValue;
  }
  compareWith(otherName) {
    return otherName.compareAgainst(this.#value);
  }
  compareAgainst(value) {
    return value.localeCompare(this.#value);
  }
  appendTo(parts) {
    parts.push(this.#value);
  }
  appendIdentityKeyTo(parts) {
    parts.push(this.#value.toLowerCase());
  }
  writeInto(record) {
    record.name = this.#value;
  }
}
class Category {
  #value;
  constructor(rawValue) {
    if (typeof rawValue !== "string" || !rawValue.trim()) throw new Error("category is required");
    const normalizedValue = rawValue.trim().replace(/\s+/g, " ");
    if (normalizedValue.length > 40) throw new Error("category must have at most 40 characters");
    this.#value = normalizedValue;
  }
  static uncategorized() {
    return new Category("Uncategorized");
  }
  static fromOptional(rawValue) {
    if (rawValue === undefined || rawValue === null) return Category.uncategorized();
    if (typeof rawValue === "string" && !rawValue.trim()) return Category.uncategorized();
    return new Category(rawValue);
  }
  equals(otherCategory) {
    return otherCategory.hasNormalizedValue(this.#value.toLowerCase());
  }
  hasNormalizedValue(normalizedValue) {
    return this.#value.toLowerCase() === normalizedValue;
  }
  compareWith(otherCategory) {
    return otherCategory.compareAgainst(this.#value);
  }
  compareAgainst(value) {
    return value.localeCompare(this.#value);
  }
  appendTo(parts) {
    parts.push(this.#value);
  }
  appendIdentityKeyTo(parts) {
    parts.push(this.#value.toLowerCase());
  }
  writeInto(record) {
    record.category = this.#value;
  }
}
class Quantity {
  #amount;
  constructor(amount) {
    if (!Number.isInteger(amount) || amount < 0 || amount > 1000000) throw new Error("quantity must be an integer between 0 and 1000000");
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
  compareWith(otherQuantity) {
    return otherQuantity.compareAgainst(this.#amount);
  }
  compareAgainst(amount) {
    return amount - this.#amount;
  }
  appendTo(parts) {
    parts.push(String(this.#amount));
  }
  writeInto(record) {
    record.quantity = this.#amount;
  }
  writeGlobalThresholdInto(record) {
    record.globalLowStockThreshold = this.#amount;
  }
  writeLowStockThresholdInto(record) {
    record.lowStockThreshold = this.#amount;
  }
}
class StockAdjustment {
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
    if (typeof rawTerm !== "string") throw new Error("search term must be text");
    this.#normalizedTerm = rawTerm.trim().toLowerCase();
  }
  isContainedIn(normalizedName) {
    if (!this.#normalizedTerm) return true;
    return normalizedName.includes(this.#normalizedTerm);
  }
}
class ProductIdentifier {
  #value;
  constructor(value) {
    if (!Number.isInteger(value) || value < 1) throw new Error("product id must be a positive integer");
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
  compareWith(otherIdentifier) {
    return otherIdentifier.compareAgainst(this.#value);
  }
  compareAgainst(value) {
    return value - this.#value;
  }
  appendKeyTo(parts) {
    parts.push(String(this.#value));
  }
  writeInto(record) {
    record.id = this.#value;
  }
}
class LowStockThresholdOverride {
  #quantity;
  constructor(quantity) {
    this.#quantity = quantity;
  }
  static none() {
    return new LowStockThresholdOverride(null);
  }
  static of(quantity) {
    return new LowStockThresholdOverride(quantity);
  }
  static fromValue(value) {
    if (value === undefined || value === null) return LowStockThresholdOverride.none();
    return LowStockThresholdOverride.of(new Quantity(value));
  }
  hasOverride() {
    return this.#quantity !== null;
  }
  isQuantityLow(quantity, globalThreshold) {
    if (this.#quantity) return quantity.isAtMost(this.#quantity);
    return quantity.isAtMost(globalThreshold);
  }
  appendDescriptionTo(parts) {
    if (!this.#quantity) return;
    parts.push(" · alert at ");
    this.#quantity.appendTo(parts);
  }
  writeInto(record) {
    if (!this.#quantity) record.lowStockThreshold = null;
    if (this.#quantity) this.#quantity.writeLowStockThresholdInto(record);
  }
}
class ProductDescription {
  #productName;
  #category;
  constructor(productName, category) {
    this.#productName = productName;
    this.#category = category;
  }
  matches(searchTerm) {
    return this.#productName.matches(searchTerm);
  }
  isInCategory(category) {
    return this.#category.equals(category);
  }
  hasSameIdentityAs(otherDetails) {
    return otherDetails.matchesIdentity(this.#productName, this.#category);
  }
  matchesIdentity(productName, category) {
    const sameName = this.#productName.hasSameNormalizedValueAs(productName);
    const sameCategory = this.#category.equals(category);
    return sameName && sameCategory;
  }
  compareNameWith(otherDetails) {
    return otherDetails.compareNameAgainst(this.#productName);
  }
  compareNameAgainst(productName) {
    return productName.compareWith(this.#productName);
  }
  compareCategoryWith(otherDetails) {
    return otherDetails.compareCategoryAgainst(this.#category);
  }
  compareCategoryAgainst(category) {
    return category.compareWith(this.#category);
  }
  collectCategoryInto(categoryList) {
    categoryList.addIfNew(this.#category);
  }
  appendDescriptionTo(parts) {
    this.#productName.appendTo(parts);
    parts.push(" · ");
    this.#category.appendTo(parts);
  }
  appendNameTo(parts) {
    this.#productName.appendTo(parts);
  }
  appendIdentityKeyTo(parts) {
    this.#productName.appendIdentityKeyTo(parts);
    parts.push("|");
    this.#category.appendIdentityKeyTo(parts);
  }
  writeInto(record) {
    this.#productName.writeInto(record);
    this.#category.writeInto(record);
  }
}
class StockLevel {
  #quantity;
  #thresholdOverride;
  constructor(quantity, thresholdOverride) {
    this.#quantity = quantity;
    this.#thresholdOverride = thresholdOverride;
  }
  adjustedBy(quantityChange) {
    return new StockLevel(this.#quantity.adjustedBy(quantityChange), this.#thresholdOverride);
  }
  isLowStock(globalThreshold) {
    return this.#thresholdOverride.isQuantityLow(this.#quantity, globalThreshold);
  }
  compareQuantityWith(otherStockLevel) {
    return otherStockLevel.compareQuantityAgainst(this.#quantity);
  }
  compareQuantityAgainst(quantity) {
    return quantity.compareWith(this.#quantity);
  }
  appendDescriptionTo(parts) {
    this.#quantity.appendTo(parts);
    this.#thresholdOverride.appendDescriptionTo(parts);
  }
  writeInto(record) {
    this.#quantity.writeInto(record);
    this.#thresholdOverride.writeInto(record);
  }
}
class StockedProduct {
  #productDetails;
  #stockLevel;
  constructor(productDetails, stockLevel) {
    this.#productDetails = productDetails;
    this.#stockLevel = stockLevel;
  }
  adjustedBy(quantityChange) {
    return new StockedProduct(this.#productDetails, this.#stockLevel.adjustedBy(quantityChange));
  }
  isLowStock(globalThreshold) {
    return this.#stockLevel.isLowStock(globalThreshold);
  }
  matches(searchTerm) {
    return this.#productDetails.matches(searchTerm);
  }
  isInCategory(category) {
    return this.#productDetails.isInCategory(category);
  }
  hasSameIdentityAs(otherProductStock) {
    return otherProductStock.hasSameDetailsAs(this.#productDetails);
  }
  hasSameDetailsAs(productDetails) {
    return this.#productDetails.hasSameIdentityAs(productDetails);
  }
  compareNameWith(otherProductStock) {
    return otherProductStock.compareNameAgainst(this.#productDetails);
  }
  compareNameAgainst(productDetails) {
    return productDetails.compareNameWith(this.#productDetails);
  }
  compareCategoryWith(otherProductStock) {
    return otherProductStock.compareCategoryAgainst(this.#productDetails);
  }
  compareCategoryAgainst(productDetails) {
    return productDetails.compareCategoryWith(this.#productDetails);
  }
  compareQuantityWith(otherProductStock) {
    return otherProductStock.compareQuantityAgainst(this.#stockLevel);
  }
  compareQuantityAgainst(stockLevel) {
    return stockLevel.compareQuantityWith(this.#stockLevel);
  }
  collectCategoryInto(categoryList) {
    this.#productDetails.collectCategoryInto(categoryList);
  }
  appendDescriptionTo(parts) {
    this.#productDetails.appendDescriptionTo(parts);
    parts.push(" — ");
    this.#stockLevel.appendDescriptionTo(parts);
  }
  appendNameTo(parts) {
    this.#productDetails.appendNameTo(parts);
  }
  appendIdentityKeyTo(parts) {
    this.#productDetails.appendIdentityKeyTo(parts);
  }
  writeInto(record) {
    this.#productDetails.writeInto(record);
    this.#stockLevel.writeInto(record);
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
    const productDetails = new ProductDescription(new ProductName(record.name), Category.fromOptional(record.category));
    const stockLevel = new StockLevel(new Quantity(record.quantity), LowStockThresholdOverride.fromValue(record.lowStockThreshold));
    return new InventoryItem(new ProductIdentifier(record.id), new StockedProduct(productDetails, stockLevel));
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
  hasSameIdentityAs(otherItem) {
    return otherItem.hasSameStockIdentityAs(this.#productStock);
  }
  hasSameStockIdentityAs(productStock) {
    return this.#productStock.hasSameIdentityAs(productStock);
  }
  adjustedIfSameAs(targetItem, quantityChange) {
    if (this.isDifferentFrom(targetItem)) return this;
    return new InventoryItem(this.#identifier, this.#productStock.adjustedBy(quantityChange));
  }
  higherIdentifierValue(maximum) {
    return this.#identifier.higherValue(maximum);
  }
  isLowStock(globalThreshold) {
    return this.#productStock.isLowStock(globalThreshold);
  }
  appendLowStockClassTo(classNames, globalThreshold) {
    if (this.isLowStock(globalThreshold)) classNames.push("low");
  }
  matches(searchTerm) {
    return this.#productStock.matches(searchTerm);
  }
  isInCategory(category) {
    return this.#productStock.isInCategory(category);
  }
  compareNameWith(otherItem) {
    return otherItem.compareNameAgainst(this.#productStock);
  }
  compareNameAgainst(productStock) {
    return productStock.compareNameWith(this.#productStock);
  }
  compareCategoryWith(otherItem) {
    return otherItem.compareCategoryAgainst(this.#productStock);
  }
  compareCategoryAgainst(productStock) {
    return productStock.compareCategoryWith(this.#productStock);
  }
  compareQuantityWith(otherItem) {
    return otherItem.compareQuantityAgainst(this.#productStock);
  }
  compareQuantityAgainst(productStock) {
    return productStock.compareQuantityWith(this.#productStock);
  }
  compareIdentifierWith(otherItem) {
    return otherItem.compareIdentifierAgainst(this.#identifier);
  }
  compareIdentifierAgainst(identifier) {
    return identifier.compareWith(this.#identifier);
  }
  collectCategoryInto(categoryList) {
    this.#productStock.collectCategoryInto(categoryList);
  }
  appendDescriptionTo(parts) {
    this.#productStock.appendDescriptionTo(parts);
  }
  appendNameTo(parts) {
    this.#productStock.appendNameTo(parts);
  }
  appendIdentifierKeyTo(parts) {
    this.#identifier.appendKeyTo(parts);
  }
  appendIdentityKeyTo(parts) {
    this.#productStock.appendIdentityKeyTo(parts);
  }
  toRecord() {
    const record = {};
    this.#identifier.writeInto(record);
    this.#productStock.writeInto(record);
    return record;
  }
}
class CategoryList {
  #categories;
  constructor(categories) {
    this.#categories = categories;
  }
  static empty() {
    return new CategoryList([]);
  }
  addIfNew(category) {
    const alreadyPresent = this.#categories.some(existingCategory => existingCategory.equals(category));
    if (!alreadyPresent) this.#categories.push(category);
  }
  hasCount(expectedCount) {
    return this.#categories.length === expectedCount;
  }
  forEachCategory(action) {
    const sortedCategories = [...this.#categories];
    sortedCategories.sort((firstCategory, secondCategory) => firstCategory.compareWith(secondCategory));
    sortedCategories.forEach(action);
  }
}
class CategorySpecification {
  #category;
  constructor(category) {
    this.#category = category;
  }
  static all() {
    return new CategorySpecification(null);
  }
  static forCategory(category) {
    return new CategorySpecification(category);
  }
  static fromValue(rawValue) {
    if (typeof rawValue !== "string" || !rawValue.trim()) return CategorySpecification.all();
    return CategorySpecification.forCategory(new Category(rawValue));
  }
  accepts(item) {
    if (!this.#category) return true;
    return item.isInCategory(this.#category);
  }
}
class LowStockSpecification {
  #onlyLowStock;
  #globalThreshold;
  constructor(onlyLowStock, globalThreshold) {
    this.#onlyLowStock = onlyLowStock;
    this.#globalThreshold = globalThreshold;
  }
  accepts(item) {
    if (!this.#onlyLowStock) return true;
    return item.isLowStock(this.#globalThreshold);
  }
}
class SortOrder {
  #code;
  constructor(code) {
    const knownCodes = ["name-asc", "name-desc", "quantity-asc", "quantity-desc", "category-asc"];
    if (!knownCodes.includes(code)) throw new Error("sort order must be one of: " + knownCodes.join(", "));
    this.#code = code;
  }
  static byName() {
    return new SortOrder("name-asc");
  }
  compareItems(firstProduct, secondItem) {
    if (this.#code === "name-desc") return this.#compareByNameDescending(firstProduct, secondItem);
    if (this.#code === "quantity-asc") return this.#compareByQuantity(firstProduct, secondItem);
    if (this.#code === "quantity-desc") return this.#compareByQuantityDescending(firstProduct, secondItem);
    if (this.#code === "category-asc") return this.#compareByCategory(firstProduct, secondItem);
    return this.#compareByName(firstProduct, secondItem);
  }
  #compareByNameDescending(firstProduct, secondItem) {
    const nameComparison = secondItem.compareNameWith(firstProduct);
    if (nameComparison !== 0) return nameComparison;
    return firstProduct.compareIdentifierWith(secondItem);
  }
  #compareByQuantityDescending(firstProduct, secondItem) {
    const quantityComparison = secondItem.compareQuantityWith(firstProduct);
    if (quantityComparison !== 0) return quantityComparison;
    return this.#compareByName(firstProduct, secondItem);
  }
  #compareByName(firstProduct, secondItem) {
    const nameComparison = firstProduct.compareNameWith(secondItem);
    if (nameComparison !== 0) return nameComparison;
    return firstProduct.compareIdentifierWith(secondItem);
  }
  #compareByQuantity(firstProduct, secondItem) {
    const quantityComparison = firstProduct.compareQuantityWith(secondItem);
    if (quantityComparison !== 0) return quantityComparison;
    return this.#compareByName(firstProduct, secondItem);
  }
  #compareByCategory(firstProduct, secondItem) {
    const categoryComparison = firstProduct.compareCategoryWith(secondItem);
    if (categoryComparison !== 0) return categoryComparison;
    return this.#compareByName(firstProduct, secondItem);
  }
}
class ProductCollection {
  #items;
  constructor(items) {
    ProductCollection.#rejectDuplicatedProducts(items);
    this.#items = items;
  }
  static #rejectDuplicatedProducts(items) {
    const registry = new ProductIdentityRegistry();
    items.forEach((item, itemIndex) => ProductCollection.#registerCheckedProduct(registry, item, itemIndex));
  }
  static #registerCheckedProduct(registry, item, itemIndex) {
    const registryErrors = new ValidationErrors();
    registry.register(item, "products[" + itemIndex + "]", registryErrors);
    registryErrors.throwIfAny("Invalid inventory:");
  }
  static empty() {
    return new ProductCollection([]);
  }
  static fromRecords(records) {
    return new ProductCollection(records.map(record => InventoryItem.fromRecord(record)));
  }
  registerProduct(productName, quantity, category, thresholdOverride) {
    const productDetails = new ProductDescription(productName, category);
    const stockLevel = new StockLevel(quantity, thresholdOverride);
    const candidateItem = new InventoryItem(this.#nextIdentifier(), new StockedProduct(productDetails, stockLevel));
    this.#rejectDuplicate(candidateItem);
    return new ProductCollection([...this.#items, candidateItem]);
  }
  adjustStockOf(targetItem, stockAdjustment) {
    return new ProductCollection(this.#items.map(item => item.adjustedIfSameAs(targetItem, stockAdjustment)));
  }
  removeProduct(targetItem) {
    return new ProductCollection(this.#items.filter(item => item.isDifferentFrom(targetItem)));
  }
  lowStock(globalThreshold) {
    return new ProductCollection(this.#items.filter(item => item.isLowStock(globalThreshold)));
  }
  matching(searchTerm) {
    return new ProductCollection(this.#items.filter(item => item.matches(searchTerm)));
  }
  inCategory(categorySpecification) {
    return new ProductCollection(this.#items.filter(item => categorySpecification.accepts(item)));
  }
  lowStockOnly(lowStockSpecification) {
    return new ProductCollection(this.#items.filter(item => lowStockSpecification.accepts(item)));
  }
  sortedBy(sortOrder) {
    const sortedItems = [...this.#items];
    sortedItems.sort((firstProduct, secondItem) => sortOrder.compareItems(firstProduct, secondItem));
    return new ProductCollection(sortedItems);
  }
  categories() {
    const categoryList = CategoryList.empty();
    this.#items.forEach(item => item.collectCategoryInto(categoryList));
    return categoryList;
  }
  hasCount(expectedCount) {
    return this.#items.length === expectedCount;
  }
  isEmpty() {
    return this.#items.length === 0;
  }
  appendCountTo(parts) {
    parts.push(String(this.#items.length));
  }
  forEachItem(action) {
    this.#items.forEach(action);
  }
  toRecords() {
    return this.#items.map(item => item.toRecord());
  }
  #rejectDuplicate(candidateItem) {
    const duplicateItem = this.#items.find(item => item.hasSameIdentityAs(candidateItem));
    if (!duplicateItem) return;
    const descriptionParts = [];
    candidateItem.appendDescriptionTo(descriptionParts);
    throw new Error("product already exists with the same name and category: " + descriptionParts.join(""));
  }
  #nextIdentifier() {
    const highestValue = this.#items.reduce((maximum, item) => item.higherIdentifierValue(maximum), 0);
    return new ProductIdentifier(highestValue + 1);
  }
}
class LowStockPolicy {
  #globalThreshold;
  constructor(globalThreshold) {
    this.#globalThreshold = globalThreshold;
  }
  static defaultPolicy() {
    return new LowStockPolicy(new Quantity(5));
  }
  static fromRecord(record) {
    if (!record) return LowStockPolicy.defaultPolicy();
    return new LowStockPolicy(new Quantity(record.globalLowStockThreshold));
  }
  withGlobalThreshold(globalThreshold) {
    return new LowStockPolicy(globalThreshold);
  }
  lowStockSpecification(onlyLowStock) {
    return new LowStockSpecification(onlyLowStock, this.#globalThreshold);
  }
  lowStockProducts(productCollection) {
    return productCollection.lowStock(this.#globalThreshold);
  }
  isLowStock(item) {
    return item.isLowStock(this.#globalThreshold);
  }
  appendLowStockClassFor(item, classNames) {
    item.appendLowStockClassTo(classNames, this.#globalThreshold);
  }
  appendGlobalThresholdTo(parts) {
    this.#globalThreshold.appendTo(parts);
  }
  toRecord() {
    const record = {};
    this.#globalThreshold.writeGlobalThresholdInto(record);
    return record;
  }
}
class ProductQueryService {
  static queryProducts(productCollection, lowStockPolicy, searchTerm, categorySpecification, onlyLowStock, sortOrder) {
    const searchedProducts = productCollection.matching(searchTerm);
    const categorizedProducts = searchedProducts.inCategory(categorySpecification);
    const stockFilteredProducts = categorizedProducts.lowStockOnly(lowStockPolicy.lowStockSpecification(onlyLowStock));
    return stockFilteredProducts.sortedBy(sortOrder);
  }
}
class InventorySnapshot {
  #productRecords;
  #lowStockPolicyRecord;
  constructor(productRecords, lowStockPolicyRecord) {
    this.#productRecords = productRecords;
    this.#lowStockPolicyRecord = lowStockPolicyRecord;
  }
  writeTo(snapshotStorage) {
    snapshotStorage.storeSnapshot(this.#productRecords, this.#lowStockPolicyRecord);
  }
  appendProductCountTo(parts) {
    parts.push(String(this.#productRecords.length));
  }
  toExportDocument(exportedAtText) {
    return { version: 1, exportedAt: exportedAtText, settings: this.#lowStockPolicyRecord, items: this.#productRecords };
  }
  toInventory() {
    return new Inventory(ProductCollection.fromRecords(this.#productRecords), LowStockPolicy.fromRecord(this.#lowStockPolicyRecord));
  }
}
class Inventory {
  #productCollection;
  #lowStockPolicy;
  constructor(productCollection, lowStockPolicy) {
    this.#productCollection = productCollection;
    this.#lowStockPolicy = lowStockPolicy;
  }
  static empty() {
    return new Inventory(ProductCollection.empty(), LowStockPolicy.defaultPolicy());
  }
  registerProduct(productName, quantity, category, lowStockThresholdOverride) {
    const updatedProducts = this.#productCollection.registerProduct(productName, quantity, category, lowStockThresholdOverride);
    return new Inventory(updatedProducts, this.#lowStockPolicy);
  }
  adjustStockOf(targetItem, stockAdjustment) {
    return new Inventory(this.#productCollection.adjustStockOf(targetItem, stockAdjustment), this.#lowStockPolicy);
  }
  removeProduct(targetItem) {
    return new Inventory(this.#productCollection.removeProduct(targetItem), this.#lowStockPolicy);
  }
  changeGlobalLowStockThreshold(globalThreshold) {
    return new Inventory(this.#productCollection, this.#lowStockPolicy.withGlobalThreshold(globalThreshold));
  }
  queryProducts(searchTerm, categorySpecification, onlyLowStock, sortOrder) {
    return ProductQueryService.queryProducts(this.#productCollection, this.#lowStockPolicy, searchTerm, categorySpecification, onlyLowStock, sortOrder);
  }
  forEachCategory(action) {
    const categoryList = this.#productCollection.categories();
    categoryList.forEachCategory(action);
  }
  hasAnyProducts() {
    return !this.#productCollection.isEmpty();
  }
  isLowStock(item) {
    return this.#lowStockPolicy.isLowStock(item);
  }
  appendLowStockClassFor(item, classNames) {
    this.#lowStockPolicy.appendLowStockClassFor(item, classNames);
  }
  appendGlobalLowStockThresholdTo(parts) {
    this.#lowStockPolicy.appendGlobalThresholdTo(parts);
  }
  appendProductCountTo(parts) {
    this.#productCollection.appendCountTo(parts);
  }
  appendSummaryTo(parts) {
    this.#productCollection.appendCountTo(parts);
    parts.push(this.#productCollection.hasCount(1) ? " product · " : " products · ");
    const lowStockProducts = this.#lowStockPolicy.lowStockProducts(this.#productCollection);
    lowStockProducts.appendCountTo(parts);
    parts.push(" low stock");
  }
  createSnapshot() {
    return new InventorySnapshot(this.#productCollection.toRecords(), this.#lowStockPolicy.toRecord());
  }
}
class InventoryExportService {
  static exportText(inventory, exportedAtText) {
    const snapshot = inventory.createSnapshot();
    return JSON.stringify(snapshot.toExportDocument(exportedAtText), null, 2);
  }
}
class ValidationErrors {
  #messages;
  constructor() {
    this.#messages = [];
  }
  add(message) {
    this.#messages.push(message);
  }
  hasAny() {
    return this.#messages.length > 0;
  }
  appendCountTo(parts) {
    parts.push(String(this.#messages.length));
  }
  mergeFrom(otherErrors) {
    otherErrors.appendMessagesTo(this.#messages);
  }
  appendMessagesTo(messages) {
    this.#messages.forEach(message => messages.push(message));
  }
  throwIfAny(heading) {
    if (!this.hasAny()) return;
    throw new Error(heading + "\n- " + this.#messages.join("\n- "));
  }
}
class ProductRecordCheck {
  #record;
  #label;
  constructor(record, label) {
    this.#record = record;
    this.#label = label;
  }
  static isPlainObject(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  validateInto(errors) {
    if (!ProductRecordCheck.isPlainObject(this.#record)) {
      errors.add(this.#label + " must be an object");
      return;
    }
    this.#checkUnknownFields(errors);
    this.#checkIdentifier(errors);
    this.#checkName(errors);
    this.#checkQuantity(errors);
    this.#checkCategory(errors);
    this.#checkThreshold(errors);
  }
  toItem() {
    return InventoryItem.fromRecord(this.#record);
  }
  #checkUnknownFields(errors) {
    const knownFields = ["id", "name", "quantity", "category", "lowStockThreshold"];
    const fieldNames = Object.keys(this.#record);
    const unknownFields = fieldNames.filter(fieldName => !knownFields.includes(fieldName));
    unknownFields.forEach(fieldName => errors.add(this.#label + " has unknown field \"" + fieldName + "\""));
  }
  #checkIdentifier(errors) {
    if (!Number.isInteger(this.#record.id) || this.#record.id < 1) errors.add(this.#label + ".id must be a positive integer");
  }
  #checkName(errors) {
    if (typeof this.#record.name !== "string" || !this.#record.name.trim() || this.#record.name.trim().length > 80) errors.add(this.#label + ".name must be non-empty text with at most 80 characters");
  }
  #checkQuantity(errors) {
    if (!Number.isInteger(this.#record.quantity) || this.#record.quantity < 0 || this.#record.quantity > 1000000) errors.add(this.#label + ".quantity must be an integer between 0 and 1000000");
  }
  #checkCategory(errors) {
    if (this.#record.category === undefined) return;
    if (typeof this.#record.category !== "string" || !this.#record.category.trim() || this.#record.category.trim().length > 40) errors.add(this.#label + ".category must be non-empty text with at most 40 characters when present");
  }
  #checkThreshold(errors) {
    if (this.#record.lowStockThreshold === undefined || this.#record.lowStockThreshold === null) return;
    if (!Number.isInteger(this.#record.lowStockThreshold) || this.#record.lowStockThreshold < 0 || this.#record.lowStockThreshold > 1000000) errors.add(this.#label + ".lowStockThreshold must be null or an integer between 0 and 1000000");
  }
}
class LowStockPolicyRecordCheck {
  #record;
  #label;
  constructor(record, label) {
    this.#record = record;
    this.#label = label;
  }
  validateInto(errors) {
    if (!ProductRecordCheck.isPlainObject(this.#record)) {
      errors.add(this.#label + " must be an object");
      return;
    }
    this.#checkUnknownFields(errors);
    this.#checkGlobalThreshold(errors);
  }
  toLowStockPolicy() {
    return LowStockPolicy.fromRecord(this.#record);
  }
  #checkUnknownFields(errors) {
    const fieldNames = Object.keys(this.#record);
    const unknownFields = fieldNames.filter(fieldName => fieldName !== "globalLowStockThreshold");
    unknownFields.forEach(fieldName => errors.add(this.#label + " has unknown field \"" + fieldName + "\""));
  }
  #checkGlobalThreshold(errors) {
    const thresholdValue = this.#record.globalLowStockThreshold;
    if (!Number.isInteger(thresholdValue) || thresholdValue < 0 || thresholdValue > 1000000) errors.add(this.#label + ".globalLowStockThreshold must be an integer between 0 and 1000000");
  }
}
class ProductIdentityRegistry {
  #identifierKeys;
  #identityKeys;
  constructor() {
    this.#identifierKeys = new Set();
    this.#identityKeys = new Set();
  }
  register(item, label, errors) {
    const identifierKey = this.#keyFrom(item, "identifier");
    const identityKey = this.#keyFrom(item, "identity");
    const duplicatedIdentifier = this.#identifierKeys.has(identifierKey);
    const duplicatedIdentity = this.#identityKeys.has(identityKey);
    if (duplicatedIdentifier) errors.add(label + ".id duplicates an earlier product id");
    if (duplicatedIdentity) errors.add(label + " duplicates an earlier product with the same name and category");
    if (duplicatedIdentifier || duplicatedIdentity) return false;
    this.#identifierKeys.add(identifierKey);
    this.#identityKeys.add(identityKey);
    return true;
  }
  #keyFrom(item, keyKind) {
    const keyParts = [];
    if (keyKind === "identifier") item.appendIdentifierKeyTo(keyParts);
    if (keyKind === "identity") item.appendIdentityKeyTo(keyParts);
    return keyParts.join("");
  }
}
class InventoryImportService {
  #document;
  #errors;
  constructor(documentValue) {
    this.#document = documentValue;
    this.#errors = new ValidationErrors();
  }
  static importFromText(text) {
    if (typeof text !== "string" || !text.trim()) throw new Error("Invalid inventory file: content is empty");
    const documentValue = InventoryImportService.#parseJson(text);
    const inventoryImport = new InventoryImportService(documentValue);
    return inventoryImport.#toState();
  }
  static #parseJson(text) {
    try {
      return JSON.parse(text);
    } catch (parseError) {
      throw new Error("Invalid inventory file: content is not valid JSON");
    }
  }
  #toState() {
    if (Array.isArray(this.#document)) return this.#inventoryFromRecords(this.#document, LowStockPolicy.defaultPolicy());
    if (!ProductRecordCheck.isPlainObject(this.#document)) this.#errors.add("root must be an object with version, settings and items, or a legacy array of products");
    this.#errors.throwIfAny("Invalid inventory file:");
    this.#checkDocumentFields();
    const lowStockPolicy = this.#checkedLowStockPolicy();
    const itemRecords = this.#checkedItemRecords();
    return this.#inventoryFromRecords(itemRecords, lowStockPolicy);
  }
  #checkDocumentFields() {
    const knownFields = ["version", "exportedAt", "settings", "items"];
    const fieldNames = Object.keys(this.#document);
    const unknownFields = fieldNames.filter(fieldName => !knownFields.includes(fieldName));
    unknownFields.forEach(fieldName => this.#errors.add("root has unknown field \"" + fieldName + "\""));
    if (this.#document.version !== 1) this.#errors.add("version must be 1");
    if (this.#document.exportedAt !== undefined && typeof this.#document.exportedAt !== "string") this.#errors.add("exportedAt must be text when present");
  }
  #checkedLowStockPolicy() {
    if (this.#document.settings === undefined) return LowStockPolicy.defaultPolicy();
    const policyCheck = new LowStockPolicyRecordCheck(this.#document.settings, "settings");
    const policyErrors = new ValidationErrors();
    policyCheck.validateInto(policyErrors);
    this.#errors.mergeFrom(policyErrors);
    if (policyErrors.hasAny()) return LowStockPolicy.defaultPolicy();
    return policyCheck.toLowStockPolicy();
  }
  #checkedItemRecords() {
    if (!Array.isArray(this.#document.items)) {
      this.#errors.add("items must be an array of products");
      return [];
    }
    if (this.#document.items.length > 10000) this.#errors.add("items must contain at most 10000 products");
    return this.#document.items;
  }
  #inventoryFromRecords(itemRecords, lowStockPolicy) {
    const registry = new ProductIdentityRegistry();
    const acceptedItems = [];
    itemRecords.forEach((record, recordIndex) => this.#checkRecord(record, recordIndex, registry, acceptedItems));
    this.#errors.throwIfAny("Invalid inventory file:");
    return new Inventory(new ProductCollection(acceptedItems), lowStockPolicy);
  }
  #checkRecord(record, recordIndex, registry, acceptedItems) {
    const label = "items[" + recordIndex + "]";
    const recordCheck = new ProductRecordCheck(record, label);
    const recordErrors = new ValidationErrors();
    recordCheck.validateInto(recordErrors);
    if (recordErrors.hasAny()) {
      this.#errors.mergeFrom(recordErrors);
      return;
    }
    const candidateItem = recordCheck.toItem();
    if (registry.register(candidateItem, label, this.#errors)) acceptedItems.push(candidateItem);
  }
}
class InventorySnapshotCodec {
  #itemsText;
  #lowStockPolicyText;
  constructor(itemsText, lowStockPolicyText) {
    this.#itemsText = itemsText;
    this.#lowStockPolicyText = lowStockPolicyText;
  }
  decode(noticeHandler, backupHandler) {
    const productCollection = this.#loadProducts(noticeHandler, backupHandler);
    const lowStockPolicy = this.#loadLowStockPolicy(noticeHandler, backupHandler);
    return new Inventory(productCollection, lowStockPolicy);
  }
  #loadProducts(noticeHandler, backupHandler) {
    if (!this.#itemsText) return ProductCollection.empty();
    const parsedValue = InventorySnapshotCodec.#tryParseJson(this.#itemsText);
    if (parsedValue === undefined) return this.#recoverFromCorruptedItems(noticeHandler, backupHandler);
    const itemRecords = InventorySnapshotCodec.#recordsFrom(parsedValue);
    if (!itemRecords) return this.#recoverFromCorruptedItems(noticeHandler, backupHandler);
    return this.#salvageItems(itemRecords, noticeHandler, backupHandler);
  }
  #recoverFromCorruptedItems(noticeHandler, backupHandler) {
    backupHandler("inventory", this.#itemsText);
    noticeHandler("Saved inventory data was corrupted and could not be loaded. A backup copy was kept and the inventory starts empty.");
    return ProductCollection.empty();
  }
  #salvageItems(itemRecords, noticeHandler, backupHandler) {
    const registry = new ProductIdentityRegistry();
    const acceptedItems = [];
    let skippedCount = 0;
    itemRecords.forEach((record, recordIndex) => {
      const acceptedItem = InventorySnapshotCodec.#salvageRecord(record, recordIndex, registry);
      if (acceptedItem) acceptedItems.push(acceptedItem);
      if (!acceptedItem) skippedCount += 1;
    });
    if (skippedCount > 0) this.#reportSkippedItems(skippedCount, noticeHandler, backupHandler);
    return new ProductCollection(acceptedItems);
  }
  #reportSkippedItems(skippedCount, noticeHandler, backupHandler) {
    backupHandler("inventory", this.#itemsText);
    noticeHandler(skippedCount + " saved product(s) were invalid or duplicated and were skipped. Valid products were loaded and a backup of the original data was kept.");
  }
  static #salvageRecord(record, recordIndex, registry) {
    const recordCheck = new ProductRecordCheck(record, "items[" + recordIndex + "]");
    const recordErrors = new ValidationErrors();
    recordCheck.validateInto(recordErrors);
    if (recordErrors.hasAny()) return null;
    const candidateItem = recordCheck.toItem();
    const registryErrors = new ValidationErrors();
    if (!registry.register(candidateItem, "items[" + recordIndex + "]", registryErrors)) return null;
    return candidateItem;
  }
  #loadLowStockPolicy(noticeHandler, backupHandler) {
    if (!this.#lowStockPolicyText) return LowStockPolicy.defaultPolicy();
    const parsedValue = InventorySnapshotCodec.#tryParseJson(this.#lowStockPolicyText);
    const policyCheck = new LowStockPolicyRecordCheck(parsedValue, "settings");
    const policyErrors = new ValidationErrors();
    policyCheck.validateInto(policyErrors);
    if (!policyErrors.hasAny()) return policyCheck.toLowStockPolicy();
    backupHandler("inventory-settings", this.#lowStockPolicyText);
    noticeHandler("Saved inventory settings were corrupted and the default low-stock threshold was restored. A backup copy was kept.");
    return LowStockPolicy.defaultPolicy();
  }
  static #tryParseJson(text) {
    try {
      return JSON.parse(text);
    } catch (parseError) {
      return undefined;
    }
  }
  static #recordsFrom(parsedValue) {
    if (Array.isArray(parsedValue)) return parsedValue;
    if (ProductRecordCheck.isPlainObject(parsedValue) && Array.isArray(parsedValue.items)) return parsedValue.items;
    return null;
  }
}
class InMemoryInventoryRepository {
  #snapshot;
  constructor(snapshot) {
    this.#snapshot = snapshot || null;
  }
  load(noticeHandler) {
    if (!this.#snapshot) return Inventory.empty();
    return this.#snapshot.toInventory();
  }
  save(inventory) {
    this.#snapshot = inventory.createSnapshot();
  }
  hasSavedInventory() {
    return this.#snapshot !== null;
  }
}
class ImportPreview {
  #inventory;
  constructor(inventory) {
    this.#inventory = inventory;
  }
  appendProductCountTo(parts) {
    this.#inventory.appendProductCountTo(parts);
  }
  replaceInventoryIn(applicationService) {
    applicationService.replaceInventory(this.#inventory);
  }
}
class InventoryApplicationService {
  #inventory;
  #repository;
  constructor(inventory, repository) {
    this.#inventory = inventory;
    this.#repository = repository;
  }
  static start(repository, noticeHandler) {
    return new InventoryApplicationService(repository.load(noticeHandler), repository);
  }
  registerProduct(productName, quantity, category, lowStockThresholdOverride) {
    this.#applyChange(this.#inventory.registerProduct(productName, quantity, category, lowStockThresholdOverride));
  }
  increaseStock(item) {
    this.#applyChange(this.#inventory.adjustStockOf(item, new StockAdjustment(1)));
  }
  decreaseStock(item) {
    this.#applyChange(this.#inventory.adjustStockOf(item, new StockAdjustment(-1)));
  }
  removeProduct(item) {
    this.#applyChange(this.#inventory.removeProduct(item));
  }
  changeGlobalLowStockThreshold(globalThreshold) {
    this.#applyChange(this.#inventory.changeGlobalLowStockThreshold(globalThreshold));
  }
  previewImport(text) {
    return new ImportPreview(InventoryImportService.importFromText(text));
  }
  acceptImport(importPreview) {
    importPreview.replaceInventoryIn(this);
  }
  replaceInventory(inventory) {
    this.#applyChange(inventory);
  }
  saveCurrentInventory() {
    this.#repository.save(this.#inventory);
  }
  exportText(exportedAtText) {
    return InventoryExportService.exportText(this.#inventory, exportedAtText);
  }
  queryProducts(searchTerm, categorySpecification, onlyLowStock, sortOrder) {
    return this.#inventory.queryProducts(searchTerm, categorySpecification, onlyLowStock, sortOrder);
  }
  forEachCategory(action) {
    this.#inventory.forEachCategory(action);
  }
  hasAnyProducts() {
    return this.#inventory.hasAnyProducts();
  }
  isLowStock(item) {
    return this.#inventory.isLowStock(item);
  }
  appendLowStockClassFor(item, classNames) {
    this.#inventory.appendLowStockClassFor(item, classNames);
  }
  appendGlobalLowStockThresholdTo(parts) {
    this.#inventory.appendGlobalLowStockThresholdTo(parts);
  }
  appendSummaryTo(parts) {
    this.#inventory.appendSummaryTo(parts);
  }
  #applyChange(updatedInventory) {
    this.#repository.save(updatedInventory);
    this.#inventory = updatedInventory;
  }
}
if (typeof module !== "undefined") module.exports = { ProductName, Category, Quantity, StockAdjustment, SearchTerm, LowStockThresholdOverride, CategorySpecification, SortOrder, ProductCollection, LowStockPolicy, Inventory, InventoryImportService, InventoryExportService, InventorySnapshotCodec, InMemoryInventoryRepository, InventoryApplicationService };
