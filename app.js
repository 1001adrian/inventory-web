class InventoryStorage {
  #browserStorage;
  constructor(browserStorage) {
    this.#browserStorage = browserStorage;
  }
  load() {
    const storedText = this.#browserStorage.getItem("inventory");
    if (!storedText) return InventoryItems.empty();
    return InventoryItems.fromRecords(JSON.parse(storedText));
  }
  storeRecords(records) {
    this.#browserStorage.setItem("inventory", JSON.stringify(records));
  }
}
class InventorySession {
  #inventoryItems;
  #storage;
  constructor(inventoryItems, storage) {
    this.#inventoryItems = inventoryItems;
    this.#storage = storage;
  }
  add(productName, quantity) {
    this.#inventoryItems = this.#inventoryItems.withAdded(productName, quantity);
    this.#persist();
  }
  increase(item) {
    this.#inventoryItems = this.#inventoryItems.withAdjustedItem(item, new QuantityChange(1));
    this.#persist();
  }
  decrease(item) {
    this.#inventoryItems = this.#inventoryItems.withAdjustedItem(item, new QuantityChange(-1));
    this.#persist();
  }
  remove(item) {
    this.#inventoryItems = this.#inventoryItems.withRemovedItem(item);
    this.#persist();
  }
  visibleItems(searchTerm) {
    return this.#inventoryItems.matching(searchTerm);
  }
  #persist() {
    this.#inventoryItems.saveTo(this.#storage);
  }
}
class RowButton {
  #label;
  #action;
  constructor(label, action) {
    this.#label = label;
    this.#action = action;
  }
  appendTo(listItemElement, ownerDocument) {
    const buttonElement = ownerDocument.createElement("button");
    buttonElement.textContent = this.#label;
    buttonElement.onclick = this.#action;
    listItemElement.appendChild(buttonElement);
  }
}
class InventoryItemRow {
  #item;
  #application;
  constructor(item, application) {
    this.#item = item;
    this.#application = application;
  }
  appendTo(listElement) {
    const ownerDocument = listElement.ownerDocument;
    const listItemElement = ownerDocument.createElement("li");
    this.#applyLowStockClass(listItemElement);
    this.#applyDescription(listItemElement);
    this.#appendButtons(listItemElement, ownerDocument);
    listElement.appendChild(listItemElement);
  }
  #applyLowStockClass(listItemElement) {
    const classNames = [];
    this.#item.appendLowStockClassTo(classNames);
    listItemElement.className = classNames.join(" ");
  }
  #applyDescription(listItemElement) {
    const descriptionParts = [];
    this.#item.appendDescriptionTo(descriptionParts);
    listItemElement.textContent = descriptionParts.join("");
  }
  #appendButtons(listItemElement, ownerDocument) {
    const decreaseButton = new RowButton("-", () => this.#application.decrease(this.#item));
    decreaseButton.appendTo(listItemElement, ownerDocument);
    const increaseButton = new RowButton("+", () => this.#application.increase(this.#item));
    increaseButton.appendTo(listItemElement, ownerDocument);
    const removeButton = new RowButton("Remove", () => this.#application.remove(this.#item));
    removeButton.appendTo(listItemElement, ownerDocument);
  }
}
class InventoryPage {
  #document;
  constructor(documentObject) {
    this.#document = documentObject;
  }
  bindAddForm(handler) {
    const formElement = this.#element("add-form");
    formElement.addEventListener("submit", handler);
  }
  bindSearch(handler) {
    const searchElement = this.#element("search");
    searchElement.addEventListener("input", handler);
  }
  productName() {
    const nameElement = this.#element("name");
    return new ProductName(nameElement.value);
  }
  quantity() {
    const quantityElement = this.#element("quantity");
    return new Quantity(Number(quantityElement.value));
  }
  searchTerm() {
    const searchElement = this.#element("search");
    return new SearchTerm(searchElement.value);
  }
  resetAddForm(event) {
    const formElement = event.target;
    formElement.reset();
  }
  render(inventoryItems, application) {
    const listElement = this.#element("list");
    listElement.innerHTML = "";
    inventoryItems.forEachItem(item => this.#appendRow(listElement, item, application));
  }
  #appendRow(listElement, item, application) {
    const row = new InventoryItemRow(item, application);
    row.appendTo(listElement);
  }
  #element(elementIdentifier) {
    return this.#document.getElementById(elementIdentifier);
  }
}
class InventoryApplication {
  #session;
  #page;
  constructor(session, page) {
    this.#session = session;
    this.#page = page;
  }
  start() {
    this.#page.bindAddForm(event => this.#handleAdd(event));
    this.#page.bindSearch(() => this.render());
    this.render();
  }
  increase(item) {
    this.#session.increase(item);
    this.render();
  }
  decrease(item) {
    this.#session.decrease(item);
    this.render();
  }
  remove(item) {
    this.#session.remove(item);
    this.render();
  }
  render() {
    const visibleItems = this.#session.visibleItems(this.#page.searchTerm());
    this.#page.render(visibleItems, this);
  }
  #handleAdd(event) {
    event.preventDefault();
    this.#session.add(this.#page.productName(), this.#page.quantity());
    this.#page.resetAddForm(event);
    this.render();
  }
}
const inventoryStorage = new InventoryStorage(localStorage);
const inventorySession = new InventorySession(inventoryStorage.load(), inventoryStorage);
const inventoryPage = new InventoryPage(document);
const inventoryApplication = new InventoryApplication(inventorySession, inventoryPage);
inventoryApplication.start();
