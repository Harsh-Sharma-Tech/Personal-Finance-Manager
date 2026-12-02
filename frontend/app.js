/*
 * Moneta frontend
 * ----------------
 * Current data source: browser localStorage (sample data on first launch).
 * Future integration: replace FinanceApi methods with fetch() calls to the
 * Java/Spring Boot REST API. Keep the UI event handlers independent of storage.
 */

const STORAGE_KEY = "moneta.transactions.v1";
// Set USE_REMOTE_API = true and replace API_BASE_URL with your Render URL once deployed.
const USE_REMOTE_API = true;
const API_BASE_URL = "https://moneta-backend-ckiu.onrender.com/api";

const CATEGORY_META = {
  Food: { color: "#79d98e", icon: "☕" },
  Shopping: { color: "#e7a16d", icon: "◇" },
  Transport: { color: "#8f9fea", icon: "↗" },
  Education: { color: "#bd8be5", icon: "▤" },
  Salary: { color: "#79d98e", icon: "↙" },
  Freelancing: { color: "#79d98e", icon: "⌘" },
  Other: { color: "#a5b1a8", icon: "＋" }
};

const sampleTransactions = [
  { id: "seed-1", description: "Freelancing", amount: 15000, type: "INCOME", category: "Freelancing", date: "2026-09-13" },
  { id: "seed-2", description: "Food", amount: 500, type: "EXPENSE", category: "Food", date: "2026-09-14" },
  { id: "seed-3", description: "Shopping", amount: 2000, type: "EXPENSE", category: "Shopping", date: "2026-09-15" },
  { id: "seed-4", description: "Scholarship", amount: 5000, type: "INCOME", category: "Education", date: "2026-09-16" },
  { id: "seed-5", description: "Transport", amount: 300, type: "EXPENSE", category: "Transport", date: "2026-09-17" }
];

// API adapter: localStorage when USE_REMOTE_API is false; Spring Boot REST API when true.
const FinanceApi = {
  _items: null,

  async getTransactions() {
    if (USE_REMOTE_API) {
      const response = await fetch(`${API_BASE_URL}/transactions`);
      if (!response.ok) throw new Error("Could not load transactions");
      return response.json();
    }
    if (this._items !== null) {
      return [...this._items];
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) {
      this._items = [...sampleTransactions];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._items));
      return [...this._items];
    }
    try {
      const parsed = JSON.parse(saved);
      this._items = Array.isArray(parsed) ? parsed : [...sampleTransactions];
    } catch {
      this._items = [...sampleTransactions];
    }
    return [...this._items];
  },

  async createTransaction(transaction) {
    if (USE_REMOTE_API) {
      const response = await fetch(`${API_BASE_URL}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(transaction)
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Could not save transaction");
      }
      return response.json();
    }
    if (this._items === null) {
      await this.getTransactions();
    }
    const created = { ...transaction, id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) };
    this._items.unshift(created);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._items));
    return created;
  },

  async deleteTransaction(id) {
    if (USE_REMOTE_API) {
      const response = await fetch(`${API_BASE_URL}/transactions/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
      if (!response.ok) throw new Error("Could not delete transaction");
      return;
    }
    if (this._items === null) {
      await this.getTransactions();
    }
    this._items = this._items.filter((item) => String(item.id) !== String(id));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._items));
  }
};

let transactions = [];
let selectedType = "EXPENSE";

const $ = (selector) => document.querySelector(selector);
const currency = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2
}).format(value);
const shortCurrency = (value) => {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}k`;
  return `₹${Math.round(value)}`;
};
const formatDate = (dateString) => new Intl.DateTimeFormat("en-IN", {
  day: "2-digit", month: "short", year: "numeric"
}).format(new Date(`${dateString}T00:00:00`));

function getActiveTransactions() {
  if ($("#periodSelect").value === "month") {
    const currentMonth = new Date().toISOString().slice(0, 7);
    return transactions.filter((t) => t.date.startsWith(currentMonth));
  }
  return transactions;
}

function getTotals(items = getActiveTransactions()) {
  return items.reduce((totals, item) => {
    if (item.type === "INCOME") totals.income += Number(item.amount);
    if (item.type === "EXPENSE") totals.expenses += Number(item.amount);
    return totals;
  }, { income: 0, expenses: 0 });
}

function renderSummary() {
  const { income, expenses } = getTotals();
  const balance = income - expenses;
  const savings = income > 0 ? (balance / income) * 100 : 0;
  $("#totalBalance").textContent = currency(balance);
  $("#totalIncome").textContent = currency(income);
  $("#totalExpenses").textContent = currency(expenses);
  $("#savingsRate").textContent = `${savings.toFixed(1)}%`;
  $("#incomeCaption").textContent = shortCurrency(income);
  $("#expenseCaption").textContent = shortCurrency(expenses);
  $("#donutTotal").textContent = shortCurrency(expenses);
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(new Date(year, month - 1, 1));
}

function renderBars() {
  const active = getActiveTransactions();
  const byMonth = active.reduce((acc, item) => {
    const key = item.date.slice(0, 7);
    if (!acc[key]) acc[key] = { income: 0, expense: 0 };
    if (item.type === "INCOME") acc[key].income += Number(item.amount);
    if (item.type === "EXPENSE") acc[key].expense += Number(item.amount);
    return acc;
  }, {});

  const sortedMonths = Object.keys(byMonth).sort();
  const maxValue = sortedMonths.reduce(
    (max, key) => Math.max(max, byMonth[key].income, byMonth[key].expense),
    1000
  );

  const yLabels = [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
    const val = Math.round(maxValue * ratio);
    return `<span>${val === 0 ? "0" : shortCurrency(val).replace("₹", "")}</span>`;
  });
  $(".chart-y-labels").innerHTML = yLabels.join("");

  if (sortedMonths.length === 0) {
    $("#barGroups").innerHTML = '<div class="bar-group"><span class="bar-label">No data</span></div>';
    return;
  }

  $("#barGroups").innerHTML = sortedMonths.map((key) => {
    const { income, expense } = byMonth[key];
    const incomeHeight = income > 0 ? Math.max(2, (income / maxValue) * 100) : 0;
    const expenseHeight = expense > 0 ? Math.max(2, (expense / maxValue) * 100) : 0;
    return `
      <div class="bar-group">
        <div class="bar income" style="height:${incomeHeight}%" title="Income: ${currency(income)}"></div>
        <div class="bar expense" style="height:${expenseHeight}%" title="Expenses: ${currency(expense)}"></div>
        <span class="bar-label">${escapeHtml(formatMonthLabel(key))}</span>
      </div>`;
  }).join("");
}

function renderCategories() {
  const expenses = getActiveTransactions().filter((t) => t.type === "EXPENSE");
  const totals = expenses.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + Number(item.amount);
    return acc;
  }, {});
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, [, amount]) => sum + amount, 0);

  if (!total) {
    $("#donutChart").style.background = "conic-gradient(#344238 0 100%)";
    $("#categoryLegend").innerHTML = '<p class="muted">No expenses recorded yet.</p>';
    return;
  }

  let current = 0;
  const segments = sorted.map(([name, amount]) => {
    const start = current;
    current += amount / total * 100;
    return `${CATEGORY_META[name]?.color || CATEGORY_META.Other.color} ${start}% ${current}%`;
  });
  $("#donutChart").style.background = `conic-gradient(${segments.join(",")})`;
  $("#categoryLegend").innerHTML = sorted.slice(0, 4).map(([name, amount]) => `
    <div class="category-item">
      <i class="category-color" style="background:${CATEGORY_META[name]?.color || CATEGORY_META.Other.color}"></i>
      <span>${escapeHtml(name)}</span><strong>${Math.round(amount / total * 100)}%</strong>
    </div>`).join("");
}

function renderTransactions() {
  const active = getActiveTransactions();
  const query = $("#searchInput").value.trim().toLowerCase();
  const type = $("#typeFilter").value;
  const filtered = active.filter((item) => {
    const matchesQuery = `${item.description} ${item.category} ${item.type}`.toLowerCase().includes(query);
    return matchesQuery && (type === "all" || item.type === type);
  });

  $("#transactionRows").innerHTML = filtered.map((item) => {
    const isIncome = item.type === "INCOME";
    const meta = CATEGORY_META[item.category] || CATEGORY_META.Other;
    return `<tr>
      <td><div class="transaction-name"><span class="transaction-icon ${isIncome ? "" : "expense"}">${meta.icon}</span>${escapeHtml(item.description)}</div></td>
      <td><span class="category-pill">${escapeHtml(item.category)}</span></td>
      <td>${formatDate(item.date)}</td>
      <td><span class="type-label ${isIncome ? "income" : "expense"}">${isIncome ? "Income" : "Expense"}</span></td>
      <td class="amount-cell ${isIncome ? "income" : "expense"}">${isIncome ? "+" : "−"}${currency(Number(item.amount))}</td>
      <td><button class="row-menu" title="Delete transaction" aria-label="Delete ${escapeHtml(item.description)}" data-delete="${escapeHtml(item.id)}">···</button></td>
    </tr>`;
  }).join("");

  $("#emptyState").classList.toggle("hidden", filtered.length !== 0);
  $("#transactionCount").textContent = `Showing ${filtered.length} of ${active.length} transactions`;
}

function renderAll() {
  renderSummary();
  renderBars();
  renderCategories();
  renderTransactions();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function populateCategories() {
  const options = selectedType === "INCOME"
    ? ["Salary", "Freelancing", "Education", "Other"]
    : ["Food", "Shopping", "Transport", "Education", "Other"];
  $("#transactionCategory").innerHTML = options.map((category) => `<option value="${category}">${category}</option>`).join("");
}

function openModal() {
  $("#modalBackdrop").classList.remove("hidden");
  $("#transactionTitle").focus();
}
function closeModal() {
  $("#modalBackdrop").classList.add("hidden");
  $("#transactionForm").reset();
  $("#formError").classList.add("hidden");
  selectedType = "EXPENSE";
  updateTypeToggle();
  populateCategories();
}
function updateTypeToggle() {
  document.querySelectorAll(".type-option").forEach((button) => {
    button.classList.toggle("active", button.dataset.type === selectedType);
  });
  $("#transactionType").value = selectedType;
}

function showToast(message) {
  $("#toast p").textContent = message;
  $("#toast").classList.remove("hidden");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => $("#toast").classList.add("hidden"), 2600);
}

function setGreeting() {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  document.querySelector(".page-heading h1").innerHTML = `${greeting}, Harsh <span class="wave">✳</span>`;
  $("#greetingDate").textContent = new Intl.DateTimeFormat("en-IN", {
    weekday: "long", month: "long", day: "numeric"
  }).format(now).toUpperCase();
}

$("#openTransaction").addEventListener("click", openModal);
$("#closeModal").addEventListener("click", closeModal);
$("#cancelModal").addEventListener("click", closeModal);
$("#modalBackdrop").addEventListener("click", (event) => {
  if (event.target === $("#modalBackdrop")) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

document.querySelectorAll(".type-option").forEach((button) => {
  button.addEventListener("click", () => {
    selectedType = button.dataset.type;
    updateTypeToggle();
    populateCategories();
  });
});

$("#transactionForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const amount = Number($("#transactionAmount").value);
  const description = $("#transactionTitle").value.trim();
  const date = $("#transactionDate").value;
  const category = $("#transactionCategory").value;
  const error = $("#formError");

  if (!description || !date || !category || !Number.isFinite(amount) || amount <= 0) {
    error.textContent = "Enter a description, valid date, category and amount greater than zero.";
    error.classList.remove("hidden");
    return;
  }

  try {
    await FinanceApi.createTransaction({
      description, amount, date, category, type: selectedType
    });
    transactions = await FinanceApi.getTransactions();
    renderAll();
    closeModal();
    showToast("Transaction added successfully");
  } catch (err) {
    error.textContent = err.message || "Could not save transaction. Please try again.";
    error.classList.remove("hidden");
  }
});

$("#searchInput").addEventListener("input", renderTransactions);
$("#typeFilter").addEventListener("change", renderTransactions);
$("#periodSelect").addEventListener("change", () => {
  renderAll();
});

$("#transactionRows").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  const id = button.dataset.delete;
  const target = transactions.find((item) => String(item.id) === String(id));
  if (!target) return;
  if (!window.confirm(`Delete "${target.description}"?`)) return;
  await FinanceApi.deleteTransaction(id);
  transactions = await FinanceApi.getTransactions();
  renderAll();
  showToast("Transaction deleted");
});

$("#viewCategories").addEventListener("click", () => {
  $("#typeFilter").value = "EXPENSE";
  renderTransactions();
  $("#transactions").scrollIntoView({ behavior: "smooth", block: "start" });
});
document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
    $("#pageTitle").textContent = link.textContent.trim();
    if (window.innerWidth <= 760) $("#sidebar").classList.remove("open");
  });
});
$("#menuToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

async function init() {
  setGreeting();
  populateCategories();
  $("#transactionDate").value = new Date().toISOString().slice(0, 10);
  transactions = await FinanceApi.getTransactions();
  renderAll();
}
init();
