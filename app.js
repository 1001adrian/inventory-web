class LocalStorageInventoryRepository {
  #browserStorage;
  constructor(browserStorage) {
    this.#browserStorage = browserStorage;
  }
  load(noticeHandler) {
    const snapshotCodec = new InventorySnapshotCodec(this.#browserStorage.getItem("inventory"), this.#browserStorage.getItem("inventory-settings"));
    return snapshotCodec.decode(noticeHandler, (storageKey, storedText) => this.#keepBackup(storageKey, storedText));
  }
  save(inventory) {
    const snapshot = inventory.createSnapshot();
    snapshot.writeTo(this);
  }
  storeSnapshot(productRecords, lowStockPolicyRecord) {
    try {
      this.#browserStorage.setItem("inventory", JSON.stringify(productRecords));
      this.#browserStorage.setItem("inventory-settings", JSON.stringify(lowStockPolicyRecord));
    } catch (storageError) {
      throw new Error("could not save the inventory to localStorage; the change was not kept");
    }
  }
  #keepBackup(storageKey, storedText) {
    try {
      this.#browserStorage.setItem(storageKey + "-corrupted-backup", storedText);
    } catch (storageError) {
      return;
    }
  }
}
class RowButton {
  #label;
  #action;
  constructor(label, action) {
    this.#label = label;
    this.#action = action;
  }
  appendTo(listItemElement, accessibleLabel) {
    const ownerDocument = listItemElement.ownerDocument;
    const buttonElement = ownerDocument.createElement("button");
    buttonElement.type = "button";
    buttonElement.textContent = this.#label;
    buttonElement.setAttribute("aria-label", accessibleLabel);
    buttonElement.onclick = this.#action;
    listItemElement.appendChild(buttonElement);
  }
}
class InventoryItemRow {
  #item;
  #controller;
  constructor(item, controller) {
    this.#item = item;
    this.#controller = controller;
  }
  appendTo(listElement) {
    const ownerDocument = listElement.ownerDocument;
    const listItemElement = ownerDocument.createElement("li");
    this.#applyLowStockClass(listItemElement);
    this.#appendDescription(listItemElement, ownerDocument);
    this.#appendLowStockBadge(listItemElement, ownerDocument);
    this.#appendButtons(listItemElement);
    listElement.appendChild(listItemElement);
  }
  #applyLowStockClass(listItemElement) {
    const classNames = [];
    this.#controller.appendLowStockClassFor(this.#item, classNames);
    listItemElement.className = classNames.join(" ");
  }
  #appendDescription(listItemElement, ownerDocument) {
    const descriptionElement = ownerDocument.createElement("span");
    descriptionElement.className = "description";
    const descriptionParts = [];
    this.#item.appendDescriptionTo(descriptionParts);
    descriptionElement.textContent = descriptionParts.join("");
    listItemElement.appendChild(descriptionElement);
  }
  #appendLowStockBadge(listItemElement, ownerDocument) {
    if (!this.#controller.isLowStock(this.#item)) return;
    const badgeElement = ownerDocument.createElement("span");
    badgeElement.className = "low-stock-badge";
    badgeElement.textContent = "Low stock";
    listItemElement.appendChild(badgeElement);
  }
  #appendButtons(listItemElement) {
    const productName = this.#productNameText();
    const decreaseButton = new RowButton("-", () => this.#controller.decreaseStock(this.#item));
    decreaseButton.appendTo(listItemElement, "Decrease quantity of " + productName);
    const increaseButton = new RowButton("+", () => this.#controller.increaseStock(this.#item));
    increaseButton.appendTo(listItemElement, "Increase quantity of " + productName);
    const removeButton = new RowButton("Remove", () => this.#controller.removeProduct(this.#item));
    removeButton.appendTo(listItemElement, "Remove " + productName);
  }
  #productNameText() {
    const nameParts = [];
    this.#item.appendNameTo(nameParts);
    return nameParts.join("");
  }
}
class InventoryPage {
  #document;
  constructor(documentObject) {
    this.#document = documentObject;
  }
  bindAddForm(handler) {
    this.#element("add-form").addEventListener("submit", handler);
  }
  bindGlobalThresholdForm(handler) {
    this.#element("global-threshold-form").addEventListener("submit", handler);
  }
  bindFilterControls(handler) {
    this.#element("search").addEventListener("input", handler);
    this.#element("category-filter").addEventListener("change", handler);
    this.#element("sort-order").addEventListener("change", handler);
    this.#element("low-stock-only").addEventListener("change", handler);
  }
  bindExportButton(handler) {
    this.#element("export-button").addEventListener("click", handler);
  }
  bindImportFile(handler) {
    this.#element("import-file").addEventListener("change", handler);
  }
  productName() {
    return new ProductName(this.#element("name").value);
  }
  category() {
    return Category.fromOptional(this.#element("category").value);
  }
  quantity() {
    return this.#wholeNumberQuantity("quantity", "quantity");
  }
  lowStockThresholdOverride() {
    const thresholdValue = this.#element("low-stock-threshold").value.trim();
    if (!thresholdValue) return LowStockThresholdOverride.none();
    return LowStockThresholdOverride.of(this.#wholeNumberQuantity("low-stock-threshold", "low-stock alert level"));
  }
  globalLowStockThreshold() {
    return this.#wholeNumberQuantity("global-threshold", "global low-stock threshold");
  }
  searchTerm() {
    return new SearchTerm(this.#element("search").value);
  }
  categorySpecification() {
    return CategorySpecification.fromValue(this.#element("category-filter").value);
  }
  onlyLowStock() {
    return this.#element("low-stock-only").checked;
  }
  sortOrder() {
    return new SortOrder(this.#element("sort-order").value);
  }
  selectedImportFile() {
    const importElement = this.#element("import-file");
    if (!importElement.files || importElement.files.length === 0) return null;
    return importElement.files[0];
  }
  resetAddForm(event) {
    event.target.reset();
    this.#element("quantity").value = "0";
  }
  resetImportFile() {
    this.#element("import-file").value = "";
  }
  showStatus(message) {
    this.#element("status").textContent = message;
  }
  showError(message) {
    this.#element("error").textContent = message;
  }
  clearError() {
    this.#element("error").textContent = "";
  }
  confirmImportReplacement(productCountText) {
    const browserWindow = this.#document.defaultView;
    return browserWindow.confirm("Replace the current inventory with " + productCountText + " imported product(s)?");
  }
  downloadTextFile(fileName, text) {
    const browserWindow = this.#document.defaultView;
    const fileBlob = new browserWindow.Blob([text], { type: "application/json" });
    const downloadUrl = browserWindow.URL.createObjectURL(fileBlob);
    const downloadLink = this.#document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = fileName;
    downloadLink.click();
    browserWindow.URL.revokeObjectURL(downloadUrl);
  }
  render(applicationService, controller) {
    this.#renderSummary(applicationService);
    this.#renderCategoryControls(applicationService);
    this.#renderGlobalThreshold(applicationService);
    const queriedProducts = applicationService.queryProducts(this.searchTerm(), this.categorySpecification(), this.onlyLowStock(), this.sortOrder());
    this.#renderProductList(queriedProducts, applicationService, controller);
  }
  #renderSummary(applicationService) {
    const summaryParts = [];
    applicationService.appendSummaryTo(summaryParts);
    this.#element("summary").textContent = summaryParts.join("");
  }
  #renderCategoryControls(applicationService) {
    const categoryFilterElement = this.#element("category-filter");
    const selectedCategory = categoryFilterElement.value;
    categoryFilterElement.innerHTML = "";
    this.#appendOption(categoryFilterElement, "", "All categories");
    const suggestionsElement = this.#element("category-suggestions");
    suggestionsElement.innerHTML = "";
    applicationService.forEachCategory(category => this.#appendCategoryOption(category, categoryFilterElement, suggestionsElement));
    categoryFilterElement.value = selectedCategory;
    if (categoryFilterElement.value !== selectedCategory) categoryFilterElement.value = "";
  }
  #appendCategoryOption(category, categoryFilterElement, suggestionsElement) {
    const categoryParts = [];
    category.appendTo(categoryParts);
    const categoryName = categoryParts.join("");
    this.#appendOption(categoryFilterElement, categoryName, categoryName);
    this.#appendOption(suggestionsElement, categoryName, "");
  }
  #appendOption(parentElement, optionValue, optionLabel) {
    const optionElement = this.#document.createElement("option");
    optionElement.value = optionValue;
    optionElement.textContent = optionLabel;
    parentElement.appendChild(optionElement);
  }
  #renderGlobalThreshold(applicationService) {
    const thresholdElement = this.#element("global-threshold");
    if (this.#document.activeElement === thresholdElement) return;
    const thresholdParts = [];
    applicationService.appendGlobalLowStockThresholdTo(thresholdParts);
    thresholdElement.value = thresholdParts.join("");
  }
  #renderProductList(queriedProducts, applicationService, controller) {
    const listElement = this.#element("list");
    listElement.innerHTML = "";
    queriedProducts.forEachItem(item => this.#appendRow(listElement, item, controller));
    this.#renderEmptyState(queriedProducts, applicationService);
  }
  #appendRow(listElement, item, controller) {
    const row = new InventoryItemRow(item, controller);
    row.appendTo(listElement);
  }
  #renderEmptyState(queriedProducts, applicationService) {
    const emptyStateElement = this.#element("empty-state");
    emptyStateElement.hidden = !queriedProducts.isEmpty();
    if (!applicationService.hasAnyProducts()) emptyStateElement.textContent = "No products yet. Add your first product above.";
    if (applicationService.hasAnyProducts()) emptyStateElement.textContent = "No products match the current search and filters.";
  }
  #wholeNumberQuantity(elementIdentifier, fieldLabel) {
    const fieldValue = this.#element(elementIdentifier).value.trim();
    if (!/^\d+$/.test(fieldValue)) throw new Error(fieldLabel + " must be a whole number between 0 and 1000000");
    return new Quantity(Number(fieldValue));
  }
  #element(elementIdentifier) {
    return this.#document.getElementById(elementIdentifier);
  }
}
class InventoryController {
  #applicationService;
  #page;
  constructor(applicationService, page) {
    this.#applicationService = applicationService;
    this.#page = page;
  }
  start(loadNotices) {
    this.#page.bindAddForm(event => this.#handleRegisterProduct(event));
    this.#page.bindGlobalThresholdForm(event => this.#handleGlobalThreshold(event));
    this.#page.bindFilterControls(() => this.render());
    this.#page.bindExportButton(() => this.#handleExport());
    this.#page.bindImportFile(() => this.#handleImport());
    this.render();
    if (loadNotices.length > 0) this.#page.showStatus(loadNotices.join(" "));
  }
  increaseStock(item) {
    this.#runUseCase(() => this.#applicationService.increaseStock(item), "");
  }
  decreaseStock(item) {
    this.#runUseCase(() => this.#applicationService.decreaseStock(item), "");
  }
  removeProduct(item) {
    this.#runUseCase(() => this.#applicationService.removeProduct(item), "Product removed.");
  }
  render() {
    this.#page.render(this.#applicationService, this);
  }
  isLowStock(item) {
    return this.#applicationService.isLowStock(item);
  }
  appendLowStockClassFor(item, classNames) {
    this.#applicationService.appendLowStockClassFor(item, classNames);
  }
  #handleRegisterProduct(event) {
    event.preventDefault();
    const registerProduct = () => this.#applicationService.registerProduct(this.#page.productName(), this.#page.quantity(), this.#page.category(), this.#page.lowStockThresholdOverride());
    if (this.#runUseCase(registerProduct, "Product added.")) this.#page.resetAddForm(event);
  }
  #handleGlobalThreshold(event) {
    event.preventDefault();
    this.#runUseCase(() => this.#applicationService.changeGlobalLowStockThreshold(this.#page.globalLowStockThreshold()), "Global low-stock threshold updated.");
  }
  #handleExport() {
    const exportedAtText = new Date().toISOString();
    this.#page.downloadTextFile("inventory-export.json", this.#applicationService.exportText(exportedAtText));
    this.#page.clearError();
    this.#page.showStatus("Inventory exported as JSON.");
  }
  async #handleImport() {
    const importFile = this.#page.selectedImportFile();
    if (!importFile) return;
    try {
      const importText = await importFile.text();
      this.#previewAndConfirmImport(importText);
    } catch (importError) {
      this.#page.showError(importError.message);
    }
    this.#page.resetImportFile();
  }
  #previewAndConfirmImport(importText) {
    const importPreview = this.#applicationService.previewImport(importText);
    const countParts = [];
    importPreview.appendProductCountTo(countParts);
    if (!this.#page.confirmImportReplacement(countParts.join(""))) {
      this.#page.clearError();
      this.#page.showStatus("Import cancelled. The current inventory was kept.");
      return;
    }
    this.#runUseCase(() => this.#applicationService.acceptImport(importPreview), "Imported " + countParts.join("") + " product(s).");
  }
  #runUseCase(useCase, successMessage) {
    try {
      useCase();
    } catch (useCaseError) {
      this.#page.showError(useCaseError.message);
      return false;
    }
    this.#page.clearError();
    if (successMessage) this.#page.showStatus(successMessage);
    this.render();
    return true;
  }
}
const loadNotices = [];
const inventoryRepository = new LocalStorageInventoryRepository(localStorage);
const inventoryApplicationService = InventoryApplicationService.start(inventoryRepository, notice => loadNotices.push(notice));
if (loadNotices.length > 0) {
  try {
    inventoryApplicationService.saveCurrentInventory();
  } catch (saveError) {
    loadNotices.push("The recovered inventory could not be saved back to localStorage.");
  }
}
const inventoryPage = new InventoryPage(document);
const inventoryController = new InventoryController(inventoryApplicationService, inventoryPage);
inventoryController.start(loadNotices);
