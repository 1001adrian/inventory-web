function addItem(items, name, quantity) {
  if (!name || !name.trim()) throw new Error("name is required");
  if (!Number.isInteger(quantity) || quantity < 0) throw new Error("quantity must be a non-negative integer");
  const id = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
  return [...items, { id, name: name.trim(), quantity }];
}
function adjustQuantity(items, id, delta) {
  return items.map(i => i.id === id ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i);
}
function removeItem(items, id) { return items.filter(i => i.id !== id); }
function lowStock(items, threshold = 5) { return items.filter(i => i.quantity <= threshold); }
function search(items, term) {
  const t = term.trim().toLowerCase();
  return t ? items.filter(i => i.name.toLowerCase().includes(t)) : items;
}
if (typeof module !== "undefined") module.exports = { addItem, adjustQuantity, removeItem, lowStock, search };
