let items = JSON.parse(localStorage.getItem("inventory") || "[]");
const list = document.getElementById("list");
function save() { localStorage.setItem("inventory", JSON.stringify(items)); }
function render() {
  const term = document.getElementById("search").value;
  list.innerHTML = "";
  for (const item of search(items, term)) {
    const li = document.createElement("li");
    if (item.quantity <= 5) li.className = "low";
    li.textContent = `${item.name} — ${item.quantity}`;
    const minus = document.createElement("button"); minus.textContent = "-";
    minus.onclick = () => { items = adjustQuantity(items, item.id, -1); save(); render(); };
    const plus = document.createElement("button"); plus.textContent = "+";
    plus.onclick = () => { items = adjustQuantity(items, item.id, 1); save(); render(); };
    const del = document.createElement("button"); del.textContent = "Remove";
    del.onclick = () => { items = removeItem(items, item.id); save(); render(); };
    li.append(minus, plus, del);
    list.appendChild(li);
  }
}
document.getElementById("add-form").addEventListener("submit", e => {
  e.preventDefault();
  items = addItem(items, document.getElementById("name").value,
                  Number(document.getElementById("quantity").value));
  e.target.reset(); save(); render();
});
document.getElementById("search").addEventListener("input", render);
render();
