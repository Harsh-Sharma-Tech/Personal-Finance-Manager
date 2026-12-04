const API_BASE = (() => {
  try {
    const param = new URLSearchParams(window.location.search).get('api');
    if (param && /^https?:\/\//i.test(param.trim())) {
      return param.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore malformed query string
  }
  return 'https://moneta-backend-ckiu.onrender.com';
})();

const STORAGE_KEYS = {
  token: 'moneta_token',
  user: 'moneta_user',
  accounts: 'moneta_accounts',
  transactions: 'moneta_transactions',
  pendingTxns: 'moneta_pending_txns',
  theme: 'moneta_theme',
  accent: 'moneta_accent',
  customCategories: 'moneta_custom_categories',
  sidebarCollapsed: 'moneta_sidebar_collapsed',
  debts: 'moneta_debts'
};

const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills & Utilities',
  'Entertainment',
  'Health',
  'Education',
  'Travel',
  'Other'
];

const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investment',
  'Gift',
  'Refund',
  'Other'
];

const DONUT_COLORS = ['#30d158', '#ff9f0a', '#0a84ff', '#bf5af2', '#32ade6', '#ffd60a'];

const EXTENDED_COLOR_PALETTE = [
  '#ff453a', '#ff6961', '#ff9f0a', '#fbbf24', '#30d158', '#34d399',
  '#14b8a6', '#2dd4bf', '#32ade6', '#38bdf8', '#0a84ff', '#6366f1',
  '#8b5cf6', '#bf5af2', '#ec4899', '#f472b6', '#fb7185', '#64748b'
];

const CATEGORY_EMOJI_GROUPS = [
  { label: 'Food & Coffee', items: ['☕', '🍔', '🍕', '🛒', '🍜', '🍺', '🥗', '🥐'] },
  { label: 'Transport', items: ['🚇', '⛽', '🚕', '✈️', '🚗', '🚲', '🚌', '🚆'] },
  { label: 'Bills & Subscriptions', items: ['📱', '💡', '🌐', '🎬', '🎵', '☁️', '🏠', '⚡'] },
  { label: 'Shopping & Health', items: ['🛍️', '👕', '💊', '🏋️', '📚', '🎁', '🐾', '💇'] },
  { label: 'Income & Savings', items: ['💰', '💵', '🏦', '📈', '💼', '🏆', '💎', '🪙'] }
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function readArrayJson(key) {
  const parsed = readJson(key, []);
  return Array.isArray(parsed) ? parsed : [];
}

function readObjectJson(key) {
  const parsed = readJson(key, null);
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode errors without crashing UI
  }
}

const state = {
  token: localStorage.getItem(STORAGE_KEYS.token) || null,
  user: readObjectJson(STORAGE_KEYS.user),
  accounts: readArrayJson(STORAGE_KEYS.accounts),
  transactions: readArrayJson(STORAGE_KEYS.transactions),
  pendingTxns: readArrayJson(STORAGE_KEYS.pendingTxns),
  debts: readArrayJson(STORAGE_KEYS.debts),
  debtFilter: 'all',
  activeView: 'overview',
  selectedAccountId: 'all',
  historyWalletIds: [],
  visibleTxLimit: 15,
  pendingExportFormat: null,
  authMode: 'login',
  isSyncing: false,
  pendingResync: false,
  isSavingWallet: false,
  isDeletingWallet: false,
  pendingDeleteWalletId: null,
  isSavingCategory: false,
  pendingDeleteCategoryId: null,
  isSavingTransaction: false,
  isDeletingTransaction: false,
  pendingDeleteTx: null,
  isSavingDebt: false,
  isSettlingDebt: false,
  isDeletingDebt: false,
  pendingSettleDebtId: null,
  pendingDeleteDebtId: null,
  colorPickerTarget: null,
  isSavingProfile: false,
  isAuthenticating: false,
  isOffline: !navigator.onLine,
  theme: localStorage.getItem(STORAGE_KEYS.theme) || 'dark',
  accent: localStorage.getItem(STORAGE_KEYS.accent) || 'emerald',
  customCategories: readArrayJson(STORAGE_KEYS.customCategories),
  sidebarCollapsed: localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === '1',
  keypadValue: '',
  debtKeypadValue: '',
  walletKeypadField: null,
  walletInitialRaw: '0',
  walletThresholdRaw: '',
  colorHsv: { h: 142, s: 0.77, v: 0.82 },
  calendarYear: new Date().getFullYear(),
  calendarMonth: new Date().getMonth(),
  debtCalYear: new Date().getFullYear(),
  debtCalMonth: new Date().getMonth(),
  lastFocusedEl: null
};

function $(id) {
  return document.getElementById(id);
}

function setButtonBusy(btn, busy, busyHtml, idleHtml) {
  if (!btn) return;
  btn.disabled = busy;
  if (busy) {
    btn.setAttribute('aria-busy', 'true');
    if (busyHtml !== undefined) btn.innerHTML = busyHtml;
  } else {
    btn.removeAttribute('aria-busy');
    if (idleHtml !== undefined) btn.innerHTML = idleHtml;
  }
}

function triggerHaptic(ms = 8) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

function sanitizeColor(color, fallback = '#30d158') {
  if (typeof color !== 'string') return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/.test(trimmed)) return trimmed;
  return fallback;
}

function animateValue(el, start, end, duration = 320, formatter = formatCurrency) {
  if (!el) return;
  if (el._rafId) {
    cancelAnimationFrame(el._rafId);
  }
  const from = Number.isFinite(start) ? start : 0;
  const to = Number.isFinite(end) ? end : 0;
  el._lastNumericValue = to;

  if (Math.abs(to - from) < 0.005 || duration <= 0) {
    el.textContent = formatter(to);
    return;
  }

  const startTime = performance.now();
  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = from + (to - from) * eased;
    el.textContent = formatter(current);
    if (progress < 1) {
      el._rafId = requestAnimationFrame(step);
    } else {
      el.textContent = formatter(to);
      el._rafId = null;
    }
  }
  el._rafId = requestAnimationFrame(step);
}

function getOpenModalBackdrop() {
  const ids = ['settle-debt-modal', 'debt-modal', 'delete-tx-modal', 'export-confirm-modal', 'delete-wallet-modal', 'modalBackdrop', 'wallet-modal', 'category-modal', 'profile-modal'];
  for (const id of ids) {
    const el = $(id);
    if (el && !el.classList.contains('hidden')) return el;
  }
  return null;
}

function updateBodyScrollLock() {
  const modalOpen = Boolean(getOpenModalBackdrop());
  const mobileDrawerOpen = window.innerWidth <= 767 && Boolean($('sidebar')?.classList.contains('open'));
  document.body.classList.toggle('scroll-locked', modalOpen || mobileDrawerOpen);
}

function updateSheetBackdropState() {
  const shell = $('app-shell');
  if (!shell) return;
  shell.classList.toggle('sheet-open', Boolean(getOpenModalBackdrop()));
  updateBodyScrollLock();
}

function openModalElement(backdropId, focusTargetId) {
  const backdrop = $(backdropId);
  if (!backdrop) return;
  state.lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  backdrop.classList.remove('hidden');
  updateSheetBackdropState();
  const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches;
  if (!isTouchDevice) {
    requestAnimationFrame(() => {
      const target = focusTargetId ? $(focusTargetId) : backdrop.querySelector('button, input, select');
      target?.focus();
    });
  }
}

function closeModalElement(backdropId) {
  const backdrop = $(backdropId);
  if (!backdrop || backdrop.classList.contains('hidden')) return;
  backdrop.classList.add('hidden');
  updateSheetBackdropState();
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
  }
  state.lastFocusedEl = null;
}

function triggerViewFade(el) {
  if (!el) return;
  el.classList.remove('view-fade-in');
  void el.offsetWidth;
  el.classList.add('view-fade-in');
}

function generateClientTxnId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `txn_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return '₹' + new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

function formatCompactCurrency(amount) {
  const num = Number(amount) || 0;
  if (Math.abs(num) >= 1000) {
    return '₹' + (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  }
  return '₹' + Math.round(num);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getInitials(name) {
  if (!name) return 'U';
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : 'U';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const toast = $('toast');
  if (!toast) return;
  toast.querySelector('p').textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// Theme & Accent Engine
function applyThemeAndAccent(themeMode, accentColor) {
  const theme = (themeMode || 'dark').toLowerCase() === 'light' ? 'light' : 'dark';
  const validAccents = ['emerald', 'cyan', 'pink', 'amber', 'violet'];
  const accent = validAccents.includes((accentColor || '').toLowerCase())
    ? accentColor.toLowerCase()
    : 'emerald';

  state.theme = theme;
  state.accent = accent;

  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.accent = accent;
  localStorage.setItem(STORAGE_KEYS.theme, theme);
  localStorage.setItem(STORAGE_KEYS.accent, accent);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'light' ? '#f2f2f7' : '#000000');
  }

  const icon = $('theme-toggle-icon');
  const label = $('theme-toggle-label');
  if (icon) icon.textContent = theme === 'light' ? '☀' : '☾';
  if (label) label.textContent = theme === 'light' ? 'Light' : 'Dark';

  document.querySelectorAll('.accent-swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.accentChoice === accent);
  });
}

async function persistThemePreference(themeMode, accentColor) {
  triggerHaptic(8);
  applyThemeAndAccent(themeMode, accentColor);
  if (state.user) {
    state.user.themeMode = state.theme.toUpperCase();
    state.user.accentColor = state.accent;
    writeJson(STORAGE_KEYS.user, state.user);
  }
  if (!state.token || !navigator.onLine) return;
  try {
    const updated = await apiRequest('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify({
        themeMode: state.theme.toUpperCase(),
        accentColor: state.accent
      })
    });
    if (updated) {
      state.user = updated;
      writeJson(STORAGE_KEYS.user, updated);
    }
  } catch (err) {
    if (!state.isOffline) {
      showToast(err.message || 'Saved theme locally; cloud sync pending.');
    }
  }
}

// Standardized API Helper
async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      const timeoutErr = new Error("Server took too long to respond—please tap Sign in again now that it's awake");
      timeoutErr.isTimeoutError = true;
      throw timeoutErr;
    }
    state.isOffline = true;
    const netErr = new Error('Network error. Check your internet connection.');
    netErr.isNetworkError = true;
    throw netErr;
  }

  const isAuthEndpoint = path.startsWith('/api/auth/');
  if (response.status === 401 && !isAuthEndpoint) {
    handleUnauthorized();
    throw new Error('Session expired. Please sign in again.');
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const msg = (data && (data.error || data.message)) ||
      (response.status === 401 ? 'Invalid email or password.' : `Request failed (${response.status})`);
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }

  return data;
}

function handleUnauthorized() {
  clearSession();
  showAuthView('Session expired. Please sign in again.');
}

function clearSession() {
  state.token = null;
  state.user = null;
  state.accounts = [];
  state.transactions = [];
  state.pendingTxns = [];
  state.debts = [];
  state.selectedAccountId = 'all';
  state.historyWalletIds = [];
  state.visibleTxLimit = 15;
  state.pendingExportFormat = null;
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
  localStorage.removeItem(STORAGE_KEYS.accounts);
  localStorage.removeItem(STORAGE_KEYS.transactions);
  localStorage.removeItem(STORAGE_KEYS.pendingTxns);
  localStorage.removeItem(STORAGE_KEYS.debts);
  document.documentElement.classList.remove('has-session');
}

// Auth Views
function showAuthView(errorMessage = '') {
  document.documentElement.classList.remove('has-session');
  const authView = $('auth-view');
  const appShell = $('app-shell');
  appShell.classList.add('hidden');
  appShell.classList.remove('sheet-open');
  authView.classList.remove('hidden');
  triggerViewFade(authView);

  const errEl = $('auth-error');
  if (errorMessage) {
    errEl.textContent = errorMessage;
    errEl.classList.remove('hidden');
  } else {
    errEl.classList.add('hidden');
  }
}

function showAppShell() {
  document.documentElement.classList.add('has-session');
  $('auth-view').classList.add('hidden');
  const appShell = $('app-shell');
  appShell.classList.remove('hidden');
  triggerViewFade(appShell);
  renderAll();
}

function setAuthMode(mode) {
  triggerHaptic(8);
  state.authMode = mode;
  const isRegister = mode === 'register';
  $('auth-tab-login').classList.toggle('active', !isRegister);
  $('auth-tab-register').classList.toggle('active', isRegister);
  $('auth-tab-login').setAttribute('aria-selected', String(!isRegister));
  $('auth-tab-register').setAttribute('aria-selected', String(isRegister));
  $('auth-name-group').classList.toggle('hidden', !isRegister);
  $('auth-name').required = isRegister;
  $('auth-password').setAttribute('autocomplete', isRegister ? 'new-password' : 'current-password');
  $('auth-submit').querySelector('span').textContent = isRegister ? 'Create account' : 'Sign in';
  $('auth-error').classList.add('hidden');
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  if (state.isAuthenticating) return;
  const errEl = $('auth-error');
  errEl.classList.add('hidden');

  const email = $('auth-email').value.trim();
  const password = $('auth-password').value;
  const fullName = $('auth-name').value.trim();

  if (state.authMode === 'register' && !fullName) {
    errEl.textContent = 'Full name is required.';
    errEl.classList.remove('hidden');
    return;
  }
  if (!email || password.length < 6) {
    errEl.textContent = 'Enter a valid email and a password of at least 6 characters.';
    errEl.classList.remove('hidden');
    return;
  }

  const submitBtn = $('auth-submit');
  const idleLabel = state.authMode === 'register' ? '<span>Create account</span>' : '<span>Sign in</span>';
  const busyLabel = `<span class="btn-spinner" aria-hidden="true"></span> <span>${state.authMode === 'register' ? 'Creating...' : 'Signing in...'}</span>`;
  state.isAuthenticating = true;
  setButtonBusy(submitBtn, true, busyLabel);

  const controller = new AbortController();
  const coldStartTimer = setTimeout(() => {
    if (state.isAuthenticating) {
      setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> <span>Waking up server... (~40s)</span>');
    }
  }, 5000);
  const timeoutTimer = setTimeout(() => {
    controller.abort();
  }, 75000);

  try {
    const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload = state.authMode === 'register'
      ? { fullName, email, password }
      : { email, password };

    const auth = await apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    state.token = auth.token;
    state.user = auth.user;
    localStorage.setItem(STORAGE_KEYS.token, auth.token);
    writeJson(STORAGE_KEYS.user, auth.user);

    if (auth.user) {
      applyThemeAndAccent(auth.user.themeMode, auth.user.accentColor);
    }

    $('auth-form').reset();
    showAppShell();
    await syncAndRefresh();
  } catch (err) {
    errEl.textContent = err.isTimeoutError
      ? "Server took too long to respond—please tap Sign in again now that it's awake"
      : (err.message || 'Authentication failed.');
    errEl.classList.remove('hidden');
  } finally {
    clearTimeout(coldStartTimer);
    clearTimeout(timeoutTimer);
    state.isAuthenticating = false;
    setButtonBusy(submitBtn, false, '', idleLabel);
  }
}

// Sync & Offline Queue
function deduplicatePendingQueue() {
  const seen = new Set();
  const serverIds = new Set(
    state.transactions.map((t) => t.clientTxnId).filter(Boolean)
  );
  const cleaned = [];
  for (const tx of state.pendingTxns) {
    if (!tx || typeof tx !== 'object') continue;
    const id = tx.clientTxnId || generateClientTxnId();
    if (seen.has(id) || serverIds.has(id)) continue;
    seen.add(id);
    cleaned.push({ ...tx, clientTxnId: id });
  }
  state.pendingTxns = cleaned;
  writeJson(STORAGE_KEYS.pendingTxns, cleaned);
}

let syncPopoverTimer = null;

function positionSyncStatusPopover() {
  const popover = $('sync-status-popover');
  const btn = $('sync-status-btn');
  if (!popover || !btn || popover.classList.contains('hidden')) return;
  const rect = btn.getBoundingClientRect();
  const popWidth = popover.offsetWidth || 180;
  const left = Math.min(
    Math.max(12, rect.right - popWidth),
    Math.max(12, window.innerWidth - popWidth - 12)
  );
  const top = rect.bottom + 8;
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
}

function toggleSyncStatusPopover(forceOpen) {
  const popover = $('sync-status-popover');
  const btn = $('sync-status-btn');
  if (!popover || !btn) return;
  if (syncPopoverTimer) {
    clearTimeout(syncPopoverTimer);
    syncPopoverTimer = null;
  }
  const shouldOpen = forceOpen !== undefined ? forceOpen : popover.classList.contains('hidden');
  popover.classList.toggle('hidden', !shouldOpen);
  btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (shouldOpen) {
    requestAnimationFrame(positionSyncStatusPopover);
    syncPopoverTimer = setTimeout(() => {
      toggleSyncStatusPopover(false);
    }, 3500);
  }
}

function updateSyncBadge() {
  const btn = $('sync-status-btn');
  const dotEl = btn?.querySelector('.sync-status-dot');
  const countEl = $('sync-status-count');
  const popover = $('sync-status-popover');
  const popoverTextEl = $('sync-status-popover-text');
  const storageLabel = $('storage-label');
  const resyncBtn = $('resync-btn');
  if (!btn) return;

  const pendingCount = state.pendingTxns.length;

  if (resyncBtn) {
    resyncBtn.classList.toggle('is-syncing', state.isSyncing);
    resyncBtn.disabled = state.isSyncing;
    resyncBtn.setAttribute('aria-busy', state.isSyncing ? 'true' : 'false');
  }

  let syncState = 'synced';
  let popoverText = 'Synced · Up to date';
  let showCount = false;

  if (state.isSyncing) {
    syncState = 'syncing';
    popoverText = 'Syncing with Moneta Cloud...';
    if (storageLabel) storageLabel.innerHTML = '<i></i> Syncing with Moneta Cloud...';
  } else if (state.isOffline || !navigator.onLine || pendingCount > 0) {
    syncState = 'offline';
    if (pendingCount > 0) {
      showCount = true;
      popoverText = `Offline · ${pendingCount} pending update${pendingCount === 1 ? '' : 's'}`;
      if (storageLabel) storageLabel.innerHTML = `<i></i> Offline queue · ${pendingCount} pending`;
    } else {
      popoverText = 'Offline · All changes saved locally';
      if (storageLabel) storageLabel.innerHTML = '<i></i> Cached locally · Offline';
    }
  } else {
    if (storageLabel) storageLabel.innerHTML = '<i></i> Synced with Moneta Cloud';
  }

  btn.dataset.sync = syncState;
  btn.setAttribute('aria-label', `Sync status: ${popoverText}`);
  if (dotEl) dotEl.classList.toggle('hidden', showCount);
  if (countEl) {
    countEl.classList.toggle('hidden', !showCount);
    countEl.textContent = showCount ? String(pendingCount) : '';
  }
  if (popover) popover.dataset.sync = syncState;
  if (popoverTextEl) popoverTextEl.textContent = popoverText;
  if (popover && !popover.classList.contains('hidden')) {
    requestAnimationFrame(positionSyncStatusPopover);
  }
}

async function syncAndRefresh(manual = false) {
  if (!state.token) return;
  if (!navigator.onLine) {
    state.isOffline = true;
    updateSyncBadge();
    if (manual) showToast('You are offline. Changes are queued locally.');
    return;
  }

  if (state.isSyncing) {
    state.pendingResync = true;
    return;
  }

  state.isSyncing = true;
  state.isOffline = false;
  updateSyncBadge();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    deduplicatePendingQueue();

    if (state.pendingTxns.length > 0) {
      const payload = state.pendingTxns.map((tx) => ({
        accountId: Number(tx.accountId),
        toAccountId: tx.toAccountId ? Number(tx.toAccountId) : null,
        amount: Number(tx.amount),
        description: tx.description,
        type: tx.type,
        category: tx.category || null,
        date: tx.date,
        clientTxnId: tx.clientTxnId
      }));

      const syncRes = await apiRequest('/api/transactions/sync', {
        method: 'POST',
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      state.pendingTxns = [];
      writeJson(STORAGE_KEYS.pendingTxns, []);

      if (syncRes && Array.isArray(syncRes.accounts) && Array.isArray(syncRes.transactions)) {
        state.accounts = syncRes.accounts;
        state.transactions = syncRes.transactions;
        writeJson(STORAGE_KEYS.accounts, state.accounts);
        writeJson(STORAGE_KEYS.transactions, state.transactions);
      }
    }

    const [accounts, transactions, user, debtRes] = await Promise.all([
      apiRequest('/api/accounts', { signal: controller.signal }),
      apiRequest('/api/transactions', { signal: controller.signal }),
      apiRequest('/api/users/me', { signal: controller.signal }),
      apiRequest('/api/debts', { signal: controller.signal }).catch(() => null)
    ]);

    state.accounts = Array.isArray(accounts) ? accounts : [];
    state.transactions = Array.isArray(transactions) ? transactions : [];
    if (debtRes && Array.isArray(debtRes.debts)) {
      state.debts = debtRes.debts;
      writeJson(STORAGE_KEYS.debts, state.debts);
    }
    if (user) {
      state.user = user;
      writeJson(STORAGE_KEYS.user, user);
      applyThemeAndAccent(user.themeMode, user.accentColor);
    }

    writeJson(STORAGE_KEYS.accounts, state.accounts);
    writeJson(STORAGE_KEYS.transactions, state.transactions);
    state.isOffline = false;
    if (manual) showToast('Synced with Moneta Cloud');
  } catch (err) {
    state.isOffline = true;
    if (err && (err.isTimeoutError || err.name === 'AbortError')) {
      showToast('Sync timed out while waking server — please tap Sync again.');
    } else if (manual || err.status >= 500) {
      showToast(err.message || 'Sync failed — using cached data.');
    }
  } finally {
    clearTimeout(timeoutId);
    state.isSyncing = false;
    updateSyncBadge();
    renderAll();

    if (state.pendingResync) {
      state.pendingResync = false;
      syncAndRefresh(false);
    }
  }
}

// Effective State (Server + Optimistic Pending Queue)
function getEffectiveAccounts() {
  const serverIds = new Set(
    state.transactions.map((t) => t.clientTxnId).filter(Boolean)
  );
  const map = new Map();
  const list = state.accounts.map((acc) => {
    const copy = { ...acc, currentBalance: Number(acc.currentBalance ?? acc.initialBalance ?? 0) };
    map.set(copy.id, copy);
    return copy;
  });

  for (const pending of state.pendingTxns) {
    if (pending.clientTxnId && serverIds.has(pending.clientTxnId)) continue;
    const amt = Number(pending.amount) || 0;
    const src = map.get(Number(pending.accountId));
    if (pending.type === 'INCOME' && src) {
      src.currentBalance += amt;
    } else if (pending.type === 'EXPENSE' && src) {
      src.currentBalance -= amt;
    } else if (pending.type === 'TRANSFER') {
      if (src) src.currentBalance -= amt;
      const dst = map.get(Number(pending.toAccountId));
      if (dst) dst.currentBalance += amt;
    }
  }
  return list;
}

function getEffectiveTransactions() {
  const serverIds = new Set(
    state.transactions.map((t) => t.clientTxnId).filter(Boolean)
  );
  const accountMap = new Map(state.accounts.map((a) => [a.id, a.name]));

  const pendingDisplay = state.pendingTxns
    .filter((p) => !p.clientTxnId || !serverIds.has(p.clientTxnId))
    .map((p) => ({
      id: p.clientTxnId,
      accountId: Number(p.accountId),
      accountName: accountMap.get(Number(p.accountId)) || 'Wallet',
      toAccountId: p.toAccountId ? Number(p.toAccountId) : null,
      toAccountName: p.toAccountId ? (accountMap.get(Number(p.toAccountId)) || 'Wallet') : null,
      amount: Number(p.amount),
      description: p.description,
      type: p.type,
      category: p.category || (p.type === 'TRANSFER' ? 'Transfer' : p.description),
      date: p.date,
      clientTxnId: p.clientTxnId,
      isPending: true
    }));

  return [...pendingDisplay, ...state.transactions];
}

function getScopedTransactions(allTxns) {
  if (state.selectedAccountId === 'all') return allTxns;
  const targetId = Number(state.selectedAccountId);
  return allTxns.filter(
    (tx) => Number(tx.accountId) === targetId || Number(tx.toAccountId) === targetId
  );
}

// Rendering
function renderAll() {
  renderProfileAndGreeting();
  updateSyncBadge();

  const accounts = getEffectiveAccounts();
  if (
    state.selectedAccountId !== 'all' &&
    !accounts.some((a) => a.id === Number(state.selectedAccountId))
  ) {
    state.selectedAccountId = 'all';
  }
  const validAccountIds = new Set(accounts.map((a) => Number(a.id)));
  state.historyWalletIds = state.historyWalletIds.filter((id) => validAccountIds.has(Number(id)));

  const allTxns = getEffectiveTransactions();
  const scopedTxns = getScopedTransactions(allTxns);

  renderWalletStrip(accounts);
  renderHistoryWalletPopover(accounts);
  renderSummary(accounts, scopedTxns);
  renderBarChart(scopedTxns);
  renderDonutChart(scopedTxns);
  renderTransactionsTable(scopedTxns);
  renderDebtsSummaryAndView();
}

function renderProfileAndGreeting() {
  const fullName = state.user?.fullName || 'Moneta User';
  const firstName = fullName.split(/\s+/)[0] || 'there';
  const initials = getInitials(fullName);

  $('user-name').textContent = fullName;
  $('user-initials').textContent = initials;
  $('top-user-initials').textContent = initials;
  $('greeting-name').textContent = firstName;

  const emailEl = $('user-email-label');
  if (emailEl && state.user?.email) {
    emailEl.textContent = state.user.email;
  }

  const dateEl = $('greetingDate');
  if (dateEl) {
    dateEl.textContent = new Date()
      .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
      .toUpperCase();
  }
}

function renderWalletStrip(accounts) {
  const strip = $('wallet-strip');
  if (!strip) return;

  const totalBalance = accounts.reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);

  let html = `
    <button type="button" class="wallet-card all-card ${state.selectedAccountId === 'all' ? 'active' : ''}" data-account-id="all">
      <div class="wallet-card-top">
        <span class="wallet-badge">ALL</span>
        <span class="wallet-type-tag">OVERVIEW</span>
      </div>
      <strong class="wallet-name">All Accounts</strong>
      <span class="wallet-balance">${formatCurrency(totalBalance)}</span>
    </button>
  `;

  for (const acc of accounts) {
    const isActive = Number(state.selectedAccountId) === acc.id;
    const isLow = acc.lowBalanceThreshold != null && Number(acc.currentBalance) <= Number(acc.lowBalanceThreshold);
    const color = sanitizeColor(acc.color, '#30d158');
    const cardGradient = `linear-gradient(135deg, ${color}24 0%, rgba(255,255,255,0.03) 50%, rgba(0,0,0,0.08) 100%)`;

    html += `
      <div class="wallet-card ${isActive ? 'active' : ''}" role="button" tabindex="0" aria-pressed="${isActive}" data-account-id="${acc.id}" style="--wallet-accent:${color}; background-image:${cardGradient}">
        <div class="wallet-card-top">
          <span class="wallet-badge">${escapeHtml(acc.type || 'WALLET')}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            ${isLow ? '<span class="wallet-low-badge pulse">LOW</span>' : ''}
            <button type="button" class="wallet-quick-edit" data-quick-edit-wallet="${acc.id}" title="Edit wallet" aria-label="Edit ${escapeHtml(acc.name)}">✎</button>
          </div>
        </div>
        <strong class="wallet-name">${escapeHtml(acc.name)}</strong>
        <span class="wallet-balance">${formatCurrency(acc.currentBalance)}</span>
      </div>
    `;
  }

  html += `
    <button type="button" class="wallet-card new-wallet-card" id="carousel-new-wallet-btn">
      <span class="new-wallet-plus">＋</span>
      <span class="wallet-name">New Card</span>
    </button>
  `;

  strip.innerHTML = html;
  requestAnimationFrame(updateWalletScrollButtons);
}

function updateWalletScrollButtons() {
  const strip = $('wallet-strip');
  const leftBtn = $('wallet-scroll-left');
  const rightBtn = $('wallet-scroll-right');
  if (!strip || !leftBtn || !rightBtn) return;

  const canScroll = strip.scrollWidth > strip.clientWidth + 2;
  leftBtn.classList.toggle('hidden', !canScroll);
  rightBtn.classList.toggle('hidden', !canScroll);
  if (!canScroll) return;

  leftBtn.disabled = strip.scrollLeft <= 2;
  rightBtn.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
}

function scrollWalletCardIntoView(accountId) {
  const strip = $('wallet-strip');
  if (!strip) return;
  const target = strip.querySelector(`.wallet-card[data-account-id="${CSS.escape(String(accountId))}"]`);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

function renderSummary(accounts, scopedTxns) {
  let balance = 0;
  let scopeLabel = 'Across all accounts';

  if (state.selectedAccountId === 'all') {
    balance = accounts.reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);
  } else {
    const selected = accounts.find((a) => a.id === Number(state.selectedAccountId));
    balance = selected ? Number(selected.currentBalance || 0) : 0;
    scopeLabel = selected ? `${selected.name} balance` : 'Selected wallet';
  }

  let income = 0;
  let expenses = 0;
  const targetId = state.selectedAccountId === 'all' ? null : Number(state.selectedAccountId);

  for (const tx of scopedTxns) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'INCOME') {
      income += amt;
    } else if (tx.type === 'EXPENSE') {
      expenses += amt;
    } else if (tx.type === 'TRANSFER' && targetId !== null) {
      if (Number(tx.toAccountId) === targetId) income += amt;
      else if (Number(tx.accountId) === targetId) expenses += amt;
    }
  }

  const savingsRate = income > 0 ? Math.max(0, ((income - expenses) / income) * 100) : 0;

  const balEl = $('totalBalance');
  const incEl = $('totalIncome');
  const expEl = $('totalExpenses');
  const savEl = $('savingsRate');

  $('balance-scope-label').textContent = scopeLabel;
  animateValue(balEl, balEl?._lastNumericValue ?? 0, balance, 320, formatCurrency);
  animateValue(incEl, incEl?._lastNumericValue ?? 0, income, 320, formatCurrency);
  animateValue(expEl, expEl?._lastNumericValue ?? 0, expenses, 320, formatCurrency);
  animateValue(savEl, savEl?._lastNumericValue ?? 0, savingsRate, 320, (v) => `${v.toFixed(1)}%`);
}

function renderBarChart(scopedTxns) {
  const period = $('periodSelect')?.value || 'all';
  const now = new Date();
  const targetId = state.selectedAccountId === 'all' ? null : Number(state.selectedAccountId);

  const filtered = period === 'month'
    ? scopedTxns.filter((tx) => {
        const d = new Date(tx.date + 'T00:00:00');
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
    : scopedTxns;

  const buckets = new Map();
  let totalInc = 0;
  let totalExp = 0;

  for (const tx of filtered) {
    const key = (tx.date || '').slice(0, 7) || 'Unknown';
    if (!buckets.has(key)) buckets.set(key, { income: 0, expense: 0 });
    const entry = buckets.get(key);
    const amt = Number(tx.amount) || 0;

    if (tx.type === 'INCOME') {
      entry.income += amt;
      totalInc += amt;
    } else if (tx.type === 'EXPENSE') {
      entry.expense += amt;
      totalExp += amt;
    } else if (tx.type === 'TRANSFER' && targetId !== null) {
      if (Number(tx.toAccountId) === targetId) {
        entry.income += amt;
        totalInc += amt;
      } else if (Number(tx.accountId) === targetId) {
        entry.expense += amt;
        totalExp += amt;
      }
    }
  }

  const sortedKeys = Array.from(buckets.keys()).sort().slice(-6);
  const maxVal = Math.max(
    1000,
    ...sortedKeys.map((k) => Math.max(buckets.get(k).income, buckets.get(k).expense))
  );

  const yLabels = document.querySelector('.chart-y-labels');
  if (yLabels) {
    yLabels.innerHTML = [1, 0.75, 0.5, 0.25, 0]
      .map((f) => `<span>${formatCompactCurrency(maxVal * f).replace('₹', '')}</span>`)
      .join('');
  }

  const barGroups = $('barGroups');
  if (barGroups) {
    if (sortedKeys.length === 0) {
      barGroups.innerHTML = '<div class="bar-group"><span class="bar-label">No data</span></div>';
    } else {
      barGroups.innerHTML = sortedKeys.map((key) => {
        const { income, expense } = buckets.get(key);
        const incH = Math.max(2, Math.round((income / maxVal) * 100));
        const expH = Math.max(2, Math.round((expense / maxVal) * 100));
        const labelDate = new Date(key + '-01T00:00:00');
        const label = Number.isNaN(labelDate.getTime())
          ? key
          : labelDate.toLocaleDateString('en-US', { month: 'short' });

        return `
          <div class="bar-group" title="${escapeHtml(label)}: Income ${formatCurrency(income)} · Expenses ${formatCurrency(expense)}">
            <div class="bar income" style="height:${incH}%"></div>
            <div class="bar expense" style="height:${expH}%"></div>
            <span class="bar-label">${escapeHtml(label)}</span>
          </div>
        `;
      }).join('');
    }
  }

  $('incomeCaption').textContent = formatCompactCurrency(totalInc);
  $('expenseCaption').textContent = formatCompactCurrency(totalExp);
}

function renderDonutChart(scopedTxns) {
  const targetId = state.selectedAccountId === 'all' ? null : Number(state.selectedAccountId);
  const byCategory = new Map();
  let totalSpent = 0;

  for (const tx of scopedTxns) {
    const isOutflow = tx.type === 'EXPENSE' ||
      (tx.type === 'TRANSFER' && targetId !== null && Number(tx.accountId) === targetId);
    if (!isOutflow) continue;

    const cat = tx.category || 'Other';
    const amt = Number(tx.amount) || 0;
    byCategory.set(cat, (byCategory.get(cat) || 0) + amt);
    totalSpent += amt;
  }

  const entries = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
  const donut = $('donutChart');
  const legend = $('categoryLegend');
  $('donutTotal').textContent = formatCompactCurrency(totalSpent);

  if (entries.length === 0 || totalSpent <= 0) {
    if (donut) donut.style.background = 'var(--panel2)';
    if (legend) legend.innerHTML = '<div class="category-item"><span>No expenses yet</span></div>';
    return;
  }

  let accPct = 0;
  const customColorMap = new Map(
    state.customCategories.map((c) => [`${c.emoji ? c.emoji + ' ' : ''}${c.name}`.trim(), c.color])
  );
  const segments = entries.slice(0, 6).map(([cat, val], idx) => {
    const pct = (val / totalSpent) * 100;
    const start = accPct;
    accPct += pct;
    const color = sanitizeColor(customColorMap.get(cat), DONUT_COLORS[idx % DONUT_COLORS.length]);
    return { cat, val, pct, color, stop: `${color} ${start.toFixed(1)}% ${accPct.toFixed(1)}%` };
  });

  if (donut) {
    donut.style.background = `conic-gradient(${segments.map((s) => s.stop).join(', ')})`;
  }

  if (legend) {
    legend.innerHTML = segments.map((s) => `
      <div class="category-item">
        <span class="category-color" style="background:${s.color}"></span>
        <span>${escapeHtml(s.cat)}</span>
        <strong>${Math.round(s.pct)}%</strong>
      </div>
    `).join('');
  }
}

function updateHistoryWalletFilterLabel(accounts = getEffectiveAccounts()) {
  const labelEl = $('history-wallet-filter-label');
  if (!labelEl) return;
  const selected = state.historyWalletIds;
  if (!selected.length || (accounts.length > 0 && selected.length >= accounts.length)) {
    labelEl.textContent = 'All Wallets';
    return;
  }
  if (selected.length === 1) {
    const match = accounts.find((a) => Number(a.id) === Number(selected[0]));
    labelEl.textContent = match ? match.name : '1 Wallet';
    return;
  }
  labelEl.textContent = `${selected.length} Wallets`;
}

function renderHistoryWalletPopover(accounts = getEffectiveAccounts()) {
  const popover = $('history-wallet-popover');
  if (!popover) return;
  const selectedSet = new Set(state.historyWalletIds.map(Number));
  const allSelected = selectedSet.size === 0 || (accounts.length > 0 && selectedSet.size >= accounts.length);

  const allOptionHtml = `
    <label class="history-wallet-option">
      <input type="checkbox" data-wallet-filter="all" ${allSelected ? 'checked' : ''} />
      <span>All Wallets</span>
    </label>
  `;

  const walletOptionsHtml = accounts.map((acc) => {
    const idNum = Number(acc.id);
    const checked = !allSelected && selectedSet.has(idNum);
    return `
      <label class="history-wallet-option">
        <input type="checkbox" data-wallet-filter="${idNum}" ${checked ? 'checked' : ''} />
        <span class="history-wallet-dot" style="background:${sanitizeColor(acc.color)}"></span>
        <span>${escapeHtml(acc.name)}</span>
      </label>
    `;
  }).join('');

  popover.innerHTML = accounts.length
    ? `${allOptionHtml}<div class="history-wallet-divider"></div>${walletOptionsHtml}`
    : allOptionHtml;

  updateHistoryWalletFilterLabel(accounts);
}

function positionHistoryWalletPopover() {
  const popover = $('history-wallet-popover');
  const btn = $('history-wallet-filter-btn');
  if (!popover || !btn || popover.classList.contains('hidden')) return;
  const rect = btn.getBoundingClientRect();
  const popWidth = Math.max(224, popover.offsetWidth || 224);
  const left = Math.min(
    Math.max(12, rect.right - popWidth),
    Math.max(12, window.innerWidth - popWidth - 12)
  );
  const top = Math.min(rect.bottom + 8, Math.max(12, window.innerHeight - 270));
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
}

function toggleHistoryWalletPopover(forceOpen) {
  const popover = $('history-wallet-popover');
  const btn = $('history-wallet-filter-btn');
  if (!popover || !btn) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : popover.classList.contains('hidden');
  popover.classList.toggle('hidden', !shouldOpen);
  btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (shouldOpen) {
    requestAnimationFrame(positionHistoryWalletPopover);
  }
}

function getFilteredHistoryTransactions(scopedTxnsInput) {
  const scopedTxns = scopedTxnsInput || getScopedTransactions(getEffectiveTransactions());
  const query = ($('searchInput')?.value || '').trim().toLowerCase();
  const typeFilter = $('typeFilter')?.value || 'all';
  const selectedWalletIds = state.historyWalletIds.map(Number);

  const filtered = scopedTxns.filter((tx) => {
    if (selectedWalletIds.length > 0) {
      const fromMatch = selectedWalletIds.includes(Number(tx.accountId));
      const toMatch = tx.toAccountId != null && selectedWalletIds.includes(Number(tx.toAccountId));
      if (!fromMatch && !toMatch) return false;
    }
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
    if (!query) return true;
    return (
      (tx.description || '').toLowerCase().includes(query) ||
      (tx.category || '').toLowerCase().includes(query) ||
      (tx.accountName || '').toLowerCase().includes(query) ||
      (tx.toAccountName || '').toLowerCase().includes(query)
    );
  });

  let totalIncome = 0;
  let totalExpense = 0;
  let totalTransfer = 0;
  for (const tx of filtered) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'INCOME') totalIncome += amt;
    else if (tx.type === 'EXPENSE') totalExpense += amt;
    else if (tx.type === 'TRANSFER') totalTransfer += amt;
  }

  return {
    filtered,
    query,
    typeFilter,
    selectedWalletIds,
    totalIncome,
    totalExpense,
    totalTransfer,
    netFlow: totalIncome - totalExpense
  };
}

function renderHistorySummaryTotals(stats) {
  const summaryEl = $('history-summary-totals');
  if (!summaryEl) return;
  if (!stats || stats.filtered.length === 0) {
    summaryEl.innerHTML = '';
    return;
  }
  const netSign = stats.netFlow >= 0 ? '+' : '-';
  const netCls = stats.netFlow >= 0 ? 'history-sum-in' : 'history-sum-out';
  summaryEl.innerHTML = `
    <span>Inflow: <strong class="history-sum-in">+${escapeHtml(formatCurrency(stats.totalIncome))}</strong></span>
    <span>Outflow: <strong class="history-sum-out">-${escapeHtml(formatCurrency(stats.totalExpense))}</strong></span>
    <span>Net: <strong class="${netCls}">${netSign}${escapeHtml(formatCurrency(Math.abs(stats.netFlow)))}</strong></span>
  `;
}

function renderTransactionsTable(scopedTxns) {
  const stats = getFilteredHistoryTransactions(scopedTxns);
  const { filtered } = stats;

  const tbody = $('transactionRows');
  const emptyState = $('emptyState');
  const paginationEl = $('tx-pagination');
  const showMoreBtn = $('tx-show-more-btn');
  const visibleRows = filtered.slice(0, state.visibleTxLimit);

  $('transactionCount').textContent = filtered.length > visibleRows.length
    ? `Showing ${visibleRows.length} of ${filtered.length} transactions`
    : `Showing ${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`;
  renderHistorySummaryTotals(stats);

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    emptyState.classList.remove('hidden');
    paginationEl?.classList.add('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  tbody.innerHTML = visibleRows.map((tx) => {
    const typeLower = (tx.type || 'EXPENSE').toLowerCase();
    const icon = tx.type === 'INCOME' ? '↙' : tx.type === 'TRANSFER' ? '⇄' : '↗';
    const sign = tx.type === 'INCOME' ? '+' : tx.type === 'TRANSFER' ? '' : '-';
    const accountLabel = tx.type === 'TRANSFER' && tx.toAccountName
      ? `${tx.accountName} → ${tx.toAccountName}`
      : (tx.accountName || 'Wallet');

    return `
      <tr>
        <td>
          <div class="transaction-name">
            <span class="transaction-icon ${escapeHtml(typeLower)}">${icon}</span>
            <span>${escapeHtml(tx.description)}${tx.isPending ? ' <em class="muted">(pending)</em>' : ''}</span>
          </div>
        </td>
        <td class="amount-cell ${escapeHtml(typeLower)}">${sign}${formatCurrency(tx.amount)}</td>
        <td>${escapeHtml(accountLabel)}</td>
        <td><span class="category-pill">${escapeHtml(tx.category || 'General')}</span></td>
        <td>${escapeHtml(formatDate(tx.date))}</td>
        <td><span class="type-label ${escapeHtml(typeLower)}">${escapeHtml(tx.type)}</span></td>
        <td>
          <button type="button" class="row-menu" data-delete-tx="${escapeHtml(String(tx.id))}" data-pending="${tx.isPending ? '1' : '0'}" title="Delete transaction" aria-label="Delete transaction">×</button>
        </td>
      </tr>
    `;
  }).join('');

  if (paginationEl && showMoreBtn) {
    const hasMore = filtered.length > visibleRows.length;
    paginationEl.classList.toggle('hidden', !hasMore);
    if (hasMore) {
      showMoreBtn.textContent = `Show more (${visibleRows.length} of ${filtered.length} shown)`;
    }
  }
}

// Apple-Cash Numeric Keypad Logic
function formatKeypadDisplay(raw) {
  if (!raw || raw === '.') return '₹0';
  const hasDot = raw.includes('.');
  const [intPart, decPart = ''] = raw.split('.');
  const formattedInt = new Intl.NumberFormat('en-IN').format(Number(intPart || 0));
  return hasDot ? `₹${formattedInt}.${decPart}` : `₹${formattedInt}`;
}

function setKeypadAmount(raw) {
  state.keypadValue = raw;
  const display = $('tx-amount-display');
  const input = $('transactionAmount');
  if (display) display.textContent = formatKeypadDisplay(raw);
  if (input) input.value = raw;
}

function toggleKeypad(forceOpen) {
  const keypad = $('tx-keypad');
  const hint = $('tx-amount-hint');
  if (!keypad) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : keypad.classList.contains('hidden');
  keypad.classList.toggle('hidden', !shouldOpen);
  if (hint) hint.classList.toggle('hidden', shouldOpen);
}

function handleKeypadInput(key) {
  triggerHaptic(8);
  if (key === 'done') {
    toggleKeypad(false);
    return;
  }
  let next = state.keypadValue || '';

  if (key === 'backspace') {
    next = next.slice(0, -1);
  } else if (key === 'clear') {
    next = '';
  } else if (key === '.') {
    if (next.includes('.')) return;
    next = next === '' ? '0.' : `${next}.`;
  } else if (/^\d$/.test(key)) {
    const [, dec = ''] = next.split('.');
    if (next.includes('.') && dec.length >= 2) return;
    if (next === '0') {
      next = key;
    } else if (next.length < 10) {
      next = next + key;
    }
  } else {
    return;
  }

  setKeypadAmount(next);
}

// Transaction Modal
function getMergedCategories(type) {
  const defaults = type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const custom = state.customCategories
    .filter((c) => c.type === type)
    .map((c) => (c.emoji ? `${c.emoji} ${c.name}` : c.name));
  return [...custom, ...defaults];
}

function populateCategorySelect(type, selectValue = null) {
  const select = $('transactionCategory');
  if (!select) return;
  const list = getMergedCategories(type);
  select.innerHTML = list.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  if (selectValue && list.includes(selectValue)) {
    select.value = selectValue;
  }
}

function renderTxWalletStrip(stripEl, accounts, selectedId) {
  if (!stripEl) return;
  if (accounts.length === 0) {
    stripEl.innerHTML = '<span class="muted" style="font-size:11px;padding:6px 2px;">No other wallet available</span>';
    return;
  }

  stripEl.innerHTML = accounts.map((a) => {
    const isActive = Number(selectedId) === Number(a.id);
    const color = sanitizeColor(a.color, '#30d158');
    return `
      <button type="button" class="tx-wallet-chip ${isActive ? 'active' : ''}" data-tx-wallet-id="${a.id}" role="radio" aria-checked="${isActive}" style="--chip-color:${color}">
        <span class="tx-wallet-chip-dot"></span>
        <span class="tx-wallet-chip-copy">
          <strong>${escapeHtml(a.name)}</strong>
          <span>${formatCurrency(a.currentBalance)}</span>
        </span>
      </button>
    `;
  }).join('');

  requestAnimationFrame(() => {
    const activeChip = stripEl.querySelector('.tx-wallet-chip.active');
    if (activeChip) {
      activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  });
}

function populateTransactionAccounts(preselectAccountId) {
  const accounts = getEffectiveAccounts();
  const srcInput = $('tx-account');
  const srcStrip = $('tx-account-strip');
  if (!srcInput || !srcStrip) return;

  const selectedId = (preselectAccountId && accounts.some((a) => a.id === Number(preselectAccountId)))
    ? Number(preselectAccountId)
    : (accounts[0]?.id ?? '');

  srcInput.value = selectedId ? String(selectedId) : '';
  renderTxWalletStrip(srcStrip, accounts, selectedId);
  populateDestinationAccounts();
}

function populateDestinationAccounts() {
  const accounts = getEffectiveAccounts();
  const srcId = Number($('tx-account')?.value);
  const dstInput = $('tx-to-account');
  const dstStrip = $('tx-to-account-strip');
  if (!dstInput || !dstStrip) return;

  const others = accounts.filter((a) => a.id !== srcId);
  const currentDst = Number(dstInput.value);
  const selectedDst = (currentDst && others.some((a) => a.id === currentDst))
    ? currentDst
    : (others[0]?.id ?? '');

  dstInput.value = selectedDst ? String(selectedDst) : '';
  renderTxWalletStrip(dstStrip, others, selectedDst);
}

function setTransactionType(type) {
  triggerHaptic(8);
  $('transactionType').value = type;
  const form = $('transactionForm');
  if (form) form.dataset.txMode = type;
  document.querySelectorAll('.type-option').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.type === type);
  });

  const isTransfer = type === 'TRANSFER';
  const accountLabel = $('tx-account-label');
  if (accountLabel) accountLabel.textContent = isTransfer ? 'From Account' : 'Account';
  $('tx-to-account-group').classList.toggle('hidden', !isTransfer);
  $('tx-to-account').required = isTransfer;
  $('tx-category-group').classList.toggle('hidden', isTransfer);
  $('transactionCategory').required = !isTransfer;

  if (!isTransfer) {
    populateCategorySelect(type);
  } else {
    populateDestinationAccounts();
  }
}

// Custom Date Chips & Dark-Mode Calendar Popover
function getLocalIsoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatChipDate(isoDate) {
  if (!isoDate) return 'Custom';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function setTransactionDate(isoDate) {
  const clean = isoDate || getLocalIsoDate(0);
  const input = $('transactionDate');
  if (input) input.value = clean;

  const parsed = new Date(`${clean}T00:00:00`);
  if (!Number.isNaN(parsed.getTime())) {
    state.calendarYear = parsed.getFullYear();
    state.calendarMonth = parsed.getMonth();
  }

  const today = getLocalIsoDate(0);
  const yesterday = getLocalIsoDate(-1);
  const customBtn = $('tx-date-custom-btn');
  if (customBtn) {
    customBtn.textContent = (clean === today || clean === yesterday) ? 'Custom' : formatChipDate(clean);
  }

  document.querySelectorAll('.date-chip').forEach((chip) => {
    const mode = chip.dataset.dateChip;
    const isActive =
      (mode === 'today' && clean === today) ||
      (mode === 'yesterday' && clean === yesterday) ||
      (mode === 'custom' && clean !== today && clean !== yesterday);
    chip.classList.toggle('active', isActive);
  });

  if (!$('tx-calendar-popover')?.classList.contains('hidden')) {
    renderCalendarPopover();
  }
}

function renderCalendarPopover() {
  const daysEl = $('cal-days');
  const labelEl = $('cal-month-label');
  if (!daysEl || !labelEl) return;

  const year = state.calendarYear;
  const month = state.calendarMonth;
  const monthDate = new Date(year, month, 1);
  labelEl.textContent = monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const firstWeekday = monthDate.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const selectedIso = $('transactionDate')?.value || getLocalIsoDate(0);
  const todayIso = getLocalIsoDate(0);

  const cells = [];
  for (let i = firstWeekday - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i;
    const d = new Date(year, month - 1, dayNum);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ day: dayNum, iso, outside: true });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ day, iso, outside: false });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let day = 1; day <= trailing; day++) {
    const d = new Date(year, month + 1, day);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ day, iso, outside: true });
  }

  daysEl.innerHTML = cells.map((cell) => {
    const classes = ['calendar-day'];
    if (cell.outside) classes.push('is-outside');
    if (cell.iso === todayIso) classes.push('is-today');
    if (cell.iso === selectedIso) classes.push('is-selected');
    return `<button type="button" class="${classes.join(' ')}" data-cal-date="${cell.iso}" aria-label="${formatChipDate(cell.iso)}">${cell.day}</button>`;
  }).join('');
}

function toggleCalendarPopover(forceOpen) {
  const popover = $('tx-calendar-popover');
  const customBtn = $('tx-date-custom-btn');
  if (!popover || !customBtn) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : popover.classList.contains('hidden');
  popover.classList.toggle('hidden', !shouldOpen);
  customBtn.setAttribute('aria-expanded', String(shouldOpen));
  if (shouldOpen) {
    renderCalendarPopover();
  }
}

function shiftCalendarMonth(delta) {
  triggerHaptic(8);
  const next = new Date(state.calendarYear, state.calendarMonth + delta, 1);
  state.calendarYear = next.getFullYear();
  state.calendarMonth = next.getMonth();
  renderCalendarPopover();
}

function openTransactionModal() {
  const accounts = getEffectiveAccounts();
  if (accounts.length === 0) {
    showToast('Create a wallet first to add transactions.');
    openWalletModal();
    return;
  }

  $('transactionForm').reset();
  $('formError').classList.add('hidden');
  setTransactionDate(getLocalIsoDate(0));
  toggleCalendarPopover(false);
  setKeypadAmount('');
  toggleKeypad(false);

  const defaultAccountId =
    (state.selectedAccountId !== 'all' ? state.selectedAccountId : null) ||
    state.user?.lastUsedAccountId ||
    accounts[0]?.id;

  populateTransactionAccounts(defaultAccountId);
  setTransactionType('EXPENSE');
  openModalElement('modalBackdrop', 'tx-amount-display');
}

function closeTransactionModal() {
  toggleCalendarPopover(false);
  closeModalElement('modalBackdrop');
}

async function handleTransactionSubmit(event) {
  event.preventDefault();
  if (state.isSavingTransaction) return;
  triggerHaptic(10);
  const errEl = $('formError');
  errEl.classList.add('hidden');

  const type = $('transactionType').value;
  const accountId = Number($('tx-account').value);
  const toAccountId = type === 'TRANSFER' ? Number($('tx-to-account').value) : null;
  const amount = Number($('transactionAmount').value || state.keypadValue);
  const date = $('transactionDate').value;
  const category = type === 'TRANSFER' ? 'Transfer' : $('transactionCategory').value;
  const rawDescription = $('transactionTitle').value.trim();
  const description = rawDescription || category || 'Transaction';

  if (!accountId || !Number.isFinite(amount) || amount <= 0 || !date) {
    errEl.textContent = 'Please tap the amount to enter a value greater than 0.';
    errEl.classList.remove('hidden');
    toggleKeypad(true);
    return;
  }

  if (type === 'TRANSFER') {
    if (!toAccountId) {
      errEl.textContent = 'Create another wallet first to make a transfer.';
      errEl.classList.remove('hidden');
      return;
    }
    if (toAccountId === accountId) {
      errEl.textContent = 'Source and destination wallets must be different.';
      errEl.classList.remove('hidden');
      return;
    }
  }

  const submitBtn = $('tx-submit-btn');
  state.isSavingTransaction = true;
  setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Saving...');

  try {
    const newTxn = {
      accountId,
      toAccountId,
      amount,
      description,
      type,
      category,
      date,
      clientTxnId: generateClientTxnId()
    };

    state.pendingTxns.unshift(newTxn);
    deduplicatePendingQueue();

    if (state.user) {
      state.user.lastUsedAccountId = accountId;
      writeJson(STORAGE_KEYS.user, state.user);
    }

    state.visibleTxLimit = 15;
    closeTransactionModal();
    renderAll();
    requestAnimationFrame(() => {
      $('transactions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    if (navigator.onLine) {
      await syncAndRefresh();
      showToast('Transaction saved & synced');
    } else {
      updateSyncBadge();
      showToast('Saved offline · will sync when online');
    }
  } finally {
    state.isSavingTransaction = false;
    setButtonBusy(submitBtn, false, '', 'Save transaction <span>→</span>');
  }
}

function openDeleteTxModal(id) {
  const tx = getEffectiveTransactions().find((t) => String(t.id) === String(id));
  if (!tx) return;
  triggerHaptic(8);
  state.pendingDeleteTx = tx;

  const sign = tx.type === 'INCOME' ? '+' : tx.type === 'TRANSFER' ? '' : '-';
  $('delete-tx-summary').innerHTML = `
    <div class="delete-tx-summary-left">
      <strong>${escapeHtml(tx.description)}</strong>
      <span>${escapeHtml(tx.category || tx.type)} · ${escapeHtml(tx.accountName || 'Wallet')}</span>
    </div>
    <div class="delete-tx-summary-right">
      <strong>${sign}${formatCurrency(tx.amount)}</strong>
      <span>${escapeHtml(formatDate(tx.date))}</span>
    </div>
  `;
  $('delete-tx-error').classList.add('hidden');
  setDeleteTxStep(1);
  openModalElement('delete-tx-modal', 'cancel-delete-tx');
}

function setDeleteTxStep(step) {
  const isStep2 = step === 2;
  $('delete-tx-eyebrow').textContent = isStep2
    ? 'STEP 2 OF 2 · FINAL CONFIRMATION'
    : 'STEP 1 OF 2 · DELETE TRANSACTION';
  $('deleteTxTitle').textContent = isStep2 ? 'Confirm permanent deletion' : 'Are you sure?';
  $('delete-tx-message').textContent = isStep2
    ? 'This will permanently remove the transaction and adjust your wallet balance. Confirm deletion?'
    : 'Are you sure you want to delete this transaction?';

  $('cancel-delete-tx').classList.toggle('hidden', isStep2);
  $('continue-delete-tx').classList.toggle('hidden', isStep2);
  $('back-delete-tx').classList.toggle('hidden', !isStep2);
  $('confirm-delete-tx').classList.toggle('hidden', !isStep2);

  if (isStep2) {
    requestAnimationFrame(() => $('back-delete-tx')?.focus());
  }
}

function closeDeleteTxModal() {
  state.pendingDeleteTx = null;
  state.pendingDeleteDebtId = null;
  setDeleteTxStep(1);
  closeModalElement('delete-tx-modal');
}

function openDeleteDebtModal(id) {
  const debt = state.debts.find((d) => Number(d.id) === Number(id));
  if (!debt) return;
  triggerHaptic(8);
  state.pendingDeleteDebtId = debt.id;
  state.pendingDeleteTx = null;

  const label = debt.type === 'LENT' ? 'Lent to' : 'Borrowed from';
  $('delete-tx-summary').innerHTML = `
    <div class="delete-tx-summary-left">
      <strong>${escapeHtml(label)} ${escapeHtml(debt.personName)}</strong>
      <span>${escapeHtml(debt.note || (debt.settled ? 'Settled' : 'Active IOU'))}</span>
    </div>
    <div class="delete-tx-summary-right">
      <strong>${formatCurrency(debt.amount)}</strong>
      <span>${escapeHtml(debt.dueDate ? `Due ${formatDate(debt.dueDate)}` : 'IOU')}</span>
    </div>
  `;
  $('delete-tx-error').classList.add('hidden');
  setDeleteTxStep(1);
  openModalElement('delete-tx-modal', 'cancel-delete-tx');
}

async function confirmDeleteTx() {
  if (state.pendingDeleteDebtId) {
    if (state.isDeletingDebt) return;
    triggerHaptic(10);
    const errEl = $('delete-tx-error');
    errEl.classList.add('hidden');
    if (!navigator.onLine) {
      errEl.textContent = 'Connect to the internet to delete an IOU.';
      errEl.classList.remove('hidden');
      return;
    }
    const id = state.pendingDeleteDebtId;
    const confirmBtn = $('confirm-delete-tx');
    state.isDeletingDebt = true;
    setButtonBusy(confirmBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Deleting...');
    try {
      await apiRequest(`/api/debts/${id}`, { method: 'DELETE' });
      state.debts = state.debts.filter((d) => Number(d.id) !== Number(id));
      writeJson(STORAGE_KEYS.debts, state.debts);
      closeDeleteTxModal();
      renderDebtsSummaryAndView();
      showToast('IOU deleted');
    } catch (err) {
      errEl.textContent = err.message || 'Failed to delete IOU.';
      errEl.classList.remove('hidden');
    } finally {
      state.isDeletingDebt = false;
      setButtonBusy(confirmBtn, false, '', 'Delete permanently');
    }
    return;
  }

  if (state.isDeletingTransaction || !state.pendingDeleteTx) return;
  triggerHaptic(10);
  const tx = state.pendingDeleteTx;
  const errEl = $('delete-tx-error');
  errEl.classList.add('hidden');

  if (tx.isPending) {
    state.pendingTxns = state.pendingTxns.filter((t) => t.clientTxnId !== tx.id);
    writeJson(STORAGE_KEYS.pendingTxns, state.pendingTxns);
    closeDeleteTxModal();
    renderAll();
    showToast('Pending transaction removed');
    return;
  }

  if (!navigator.onLine) {
    errEl.textContent = 'Connect to the internet to delete a synced transaction.';
    errEl.classList.remove('hidden');
    return;
  }

  const confirmBtn = $('confirm-delete-tx');
  state.isDeletingTransaction = true;
  setButtonBusy(confirmBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Deleting...');
  try {
    await apiRequest(`/api/transactions/${tx.id}`, { method: 'DELETE' });
    state.transactions = state.transactions.filter((t) => String(t.id) !== String(tx.id));
    writeJson(STORAGE_KEYS.transactions, state.transactions);
    closeDeleteTxModal();
    await syncAndRefresh();
    showToast('Transaction deleted');
  } catch (err) {
    errEl.textContent = err.message || 'Failed to delete transaction.';
    errEl.classList.remove('hidden');
  } finally {
    state.isDeletingTransaction = false;
    setButtonBusy(confirmBtn, false, '', 'Delete permanently');
  }
}

// Manage Wallets Modal
function setWalletModalTab(tab, focusInput = false) {
  const isForm = tab === 'form';
  const listTab = $('wallet-tab-list');
  const formTab = $('wallet-tab-form');
  const listPanel = $('wallet-panel-list');
  const formPanel = $('wallet-panel-form');

  if (listTab && formTab) {
    listTab.classList.toggle('active', !isForm);
    formTab.classList.toggle('active', isForm);
    listTab.setAttribute('aria-selected', String(!isForm));
    formTab.setAttribute('aria-selected', String(isForm));
  }
  if (listPanel && formPanel) {
    listPanel.classList.toggle('hidden', isForm);
    formPanel.classList.toggle('hidden', !isForm);
    triggerViewFade(isForm ? formPanel : listPanel);
  }
  if (isForm && focusInput) {
    requestAnimationFrame(() => $('wallet-name')?.focus());
  }
}

function openWalletModal(editWalletId = null, defaultType = 'WALLET') {
  resetWalletForm(defaultType);
  renderWalletModalList();
  if (editWalletId) {
    startEditWallet(editWalletId);
  } else {
    setWalletModalTab('form', true);
  }
  openModalElement('wallet-modal', 'wallet-name');
}

function closeWalletModal() {
  closeColorPopover();
  resetWalletForm();
  setWalletModalTab('form');
  closeModalElement('wallet-modal');
}

function setWalletFieldAmount(field, raw) {
  const isInitial = field === 'initial';
  const hiddenInput = $(isInitial ? 'wallet-initial-balance' : 'wallet-threshold');
  const btn = $(isInitial ? 'wallet-initial-balance-btn' : 'wallet-threshold-btn');

  if (isInitial) {
    state.walletInitialRaw = raw;
    const numeric = raw === '' || raw === '.' ? '0' : raw;
    if (hiddenInput) hiddenInput.value = numeric;
    if (btn) {
      btn.textContent = formatKeypadDisplay(raw || '0');
      btn.classList.remove('is-muted');
    }
  } else {
    state.walletThresholdRaw = raw;
    const numeric = raw === '' || raw === '.' ? '' : raw;
    if (hiddenInput) hiddenInput.value = numeric;
    if (btn) {
      btn.textContent = numeric ? formatKeypadDisplay(raw) : 'Optional';
      btn.classList.toggle('is-muted', !numeric);
    }
  }
}

function openWalletKeypad(field) {
  state.walletKeypadField = field;
  const keypad = $('wallet-keypad');
  if (keypad) keypad.classList.remove('hidden');
  $('wallet-initial-balance-btn')?.classList.toggle('is-active', field === 'initial');
  $('wallet-threshold-btn')?.classList.toggle('is-active', field === 'threshold');
}

function closeWalletKeypad() {
  state.walletKeypadField = null;
  $('wallet-keypad')?.classList.add('hidden');
  $('wallet-initial-balance-btn')?.classList.remove('is-active');
  $('wallet-threshold-btn')?.classList.remove('is-active');
}

function handleWalletKeypadInput(key) {
  triggerHaptic(8);
  if (key === 'done') {
    closeWalletKeypad();
    return;
  }
  const field = state.walletKeypadField || 'initial';
  let next = field === 'initial' ? (state.walletInitialRaw || '') : (state.walletThresholdRaw || '');

  if (key === 'backspace') {
    next = next.slice(0, -1);
  } else if (key === 'clear') {
    next = '';
  } else if (key === '.') {
    if (next.includes('.')) return;
    next = next === '' ? '0.' : `${next}.`;
  } else if (/^\d$/.test(key)) {
    const [, dec = ''] = next.split('.');
    if (next.includes('.') && dec.length >= 2) return;
    if (next === '0') next = key;
    else if (next.length < 10) next = next + key;
  } else {
    return;
  }

  setWalletFieldAmount(field, next);
}

function resetWalletForm(defaultType = 'WALLET') {
  const idEl = $('wallet-id');
  const titleEl = $('wallet-form-title');
  const formTab = $('wallet-tab-form');
  const resetBtn = $('wallet-reset-btn');
  const nameEl = $('wallet-name');
  const typeEl = $('wallet-type');
  const errEl = $('wallet-form-error');

  if (idEl) idEl.value = '';
  if (titleEl) titleEl.textContent = 'Add New Wallet';
  if (formTab) formTab.textContent = 'Add New Wallet';
  if (resetBtn) resetBtn.classList.add('hidden');
  if (nameEl) nameEl.value = '';
  if (typeEl) typeEl.value = defaultType || 'WALLET';
  if (errEl) errEl.classList.add('hidden');
  setWalletFieldAmount('initial', '0');
  setWalletFieldAmount('threshold', '');
  closeWalletKeypad();
  selectWalletColor('#34d399');
}

function getContrastText(hexColor) {
  const hex = (hexColor || '').replace('#', '');
  if (hex.length !== 6) return '#0b140d';
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#111111' : '#ffffff';
}

function selectWalletColor(color) {
  const safe = sanitizeColor(color, '#34d399');
  const colorEl = $('wallet-color');
  const customBtn = $('wallet-custom-color-btn');
  if (colorEl) colorEl.value = safe;

  let matchedPreset = false;
  document.querySelectorAll('#wallet-color-picker .wallet-color-swatch').forEach((btn) => {
    const isMatch = (btn.dataset.color || '').toLowerCase() === safe.toLowerCase();
    btn.classList.toggle('active', isMatch);
    if (isMatch) matchedPreset = true;
  });

  if (customBtn) {
    customBtn.classList.toggle('active', !matchedPreset);
    customBtn.style.setProperty('--custom-fill', safe);
  }

  const walletModal = $('wallet-modal');
  if (walletModal) {
    walletModal.style.setProperty('--wallet-preview-color', safe);
    walletModal.style.setProperty('--wallet-preview-contrast', getContrastText(safe));
  }
}

function renderWalletModalList() {
  const container = $('wallet-list');
  const countLabel = $('wallet-count-label');
  const accounts = getEffectiveAccounts();
  if (countLabel) {
    countLabel.textContent = `${accounts.length} saved`;
  }
  if (!container) return;

  if (accounts.length === 0) {
    container.innerHTML = '<div class="empty-state" style="padding:18px 10px;"><strong>No wallets yet</strong><p>Create your first wallet in the form below.</p></div>';
    return;
  }

  container.innerHTML = accounts.map((acc) => `
    <div class="wallet-list-item" style="--wallet-accent:${sanitizeColor(acc.color, '#30d158')}">
      <div class="wallet-list-info">
        <strong>${escapeHtml(acc.name)}</strong>
        <span>${escapeHtml(acc.type)} · ${formatCurrency(acc.currentBalance)}</span>
      </div>
      <div class="wallet-list-actions">
        <button type="button" class="profile-action-btn" data-edit-wallet="${acc.id}">Edit</button>
        <button type="button" class="profile-action-btn danger" data-delete-wallet="${acc.id}">Delete</button>
      </div>
    </div>
  `).join('');
}

function startEditWallet(id) {
  const acc = state.accounts.find((a) => a.id === Number(id));
  if (!acc) return;

  $('wallet-id').value = String(acc.id);
  $('wallet-form-title').textContent = `Edit Wallet · ${acc.name}`;
  const formTab = $('wallet-tab-form');
  if (formTab) formTab.textContent = 'Edit Wallet';
  $('wallet-reset-btn').classList.remove('hidden');
  $('wallet-name').value = acc.name;
  $('wallet-type').value = acc.type || 'WALLET';
  setWalletFieldAmount('initial', acc.initialBalance != null ? String(acc.initialBalance) : '0');
  setWalletFieldAmount('threshold', acc.lowBalanceThreshold != null ? String(acc.lowBalanceThreshold) : '');
  closeWalletKeypad();
  selectWalletColor(acc.color || '#34d399');
  setWalletModalTab('form', true);
}

async function handleWalletSubmit(event) {
  event.preventDefault();
  if (state.isSavingWallet) return;
  triggerHaptic(10);
  const errEl = $('wallet-form-error');
  errEl.classList.add('hidden');

  if (!navigator.onLine) {
    errEl.textContent = 'Connect to the internet to create or edit wallets.';
    errEl.classList.remove('hidden');
    return;
  }

  const editId = $('wallet-id').value;
  const name = $('wallet-name').value.trim();
  const type = $('wallet-type').value;
  const color = sanitizeColor($('wallet-color').value, '#34d399');
  const initialBalance = Number($('wallet-initial-balance').value || 0);
  const thresholdRaw = $('wallet-threshold').value;
  const lowBalanceThreshold = thresholdRaw !== '' ? Number(thresholdRaw) : null;

  if (!name) {
    errEl.textContent = 'Wallet name is required.';
    errEl.classList.remove('hidden');
    return;
  }

  const submitBtn = $('wallet-submit-btn');
  state.isSavingWallet = true;
  setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Saving...');

  const payload = {
    name,
    type,
    color,
    icon: type.toLowerCase(),
    initialBalance,
    lowBalanceThreshold
  };

  try {
    let createdAccount = null;
    if (editId) {
      await apiRequest(`/api/accounts/${editId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      showToast('Wallet updated');
    } else {
      createdAccount = await apiRequest('/api/accounts', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast('Wallet created');
    }

    resetWalletForm();
    await syncAndRefresh();
    renderWalletModalList();
    setWalletModalTab('list');
    if (createdAccount?.id) {
      requestAnimationFrame(() => scrollWalletCardIntoView(createdAccount.id));
    }
  } catch (err) {
    errEl.textContent = err.message || 'Could not save wallet.';
    errEl.classList.remove('hidden');
  } finally {
    state.isSavingWallet = false;
    setButtonBusy(submitBtn, false, '', 'Save wallet <span>→</span>');
  }
}

function openDeleteWalletModal(id) {
  const acc = state.accounts.find((a) => a.id === Number(id));
  if (!acc) return;
  triggerHaptic(8);
  state.pendingDeleteWalletId = acc.id;
  state.pendingDeleteCategoryId = null;
  const modal = $('delete-wallet-modal');
  modal.querySelector('.eyebrow').textContent = 'DELETE WALLET';
  $('delete-wallet-message').textContent = `Delete '${acc.name}'? This action cannot be undone.`;
  $('confirm-delete-wallet').textContent = 'Delete Wallet';
  $('delete-wallet-error').classList.add('hidden');
  openModalElement('delete-wallet-modal', 'cancel-delete-wallet');
}

function openDeleteCategoryModal(id) {
  const cat = state.customCategories.find((c) => c.id === id);
  if (!cat) return;
  triggerHaptic(8);
  state.pendingDeleteCategoryId = cat.id;
  state.pendingDeleteWalletId = null;
  const modal = $('delete-wallet-modal');
  modal.querySelector('.eyebrow').textContent = 'DELETE CATEGORY';
  const label = cat.emoji ? `${cat.emoji} ${cat.name}` : cat.name;
  $('delete-wallet-message').textContent = `Delete '${label}'? This action cannot be undone.`;
  $('confirm-delete-wallet').textContent = 'Delete Category';
  $('delete-wallet-error').classList.add('hidden');
  openModalElement('delete-wallet-modal', 'cancel-delete-wallet');
}

function closeDeleteWalletModal() {
  state.pendingDeleteWalletId = null;
  state.pendingDeleteCategoryId = null;
  closeModalElement('delete-wallet-modal');
}

async function confirmDeleteWallet() {
  if (state.pendingDeleteCategoryId) {
    triggerHaptic(10);
    const id = state.pendingDeleteCategoryId;
    state.customCategories = state.customCategories.filter((c) => c.id !== id);
    writeJson(STORAGE_KEYS.customCategories, state.customCategories);
    closeDeleteWalletModal();
    renderCategoryModalList();
    const currentType = $('transactionType')?.value;
    if (currentType === 'EXPENSE' || currentType === 'INCOME') {
      populateCategorySelect(currentType);
    }
    showToast('Custom category deleted');
    return;
  }

  if (state.isDeletingWallet || !state.pendingDeleteWalletId) return;
  triggerHaptic(10);
  const errEl = $('delete-wallet-error');
  errEl.classList.add('hidden');

  if (!navigator.onLine) {
    errEl.textContent = 'Connect to the internet to delete a wallet.';
    errEl.classList.remove('hidden');
    return;
  }

  const id = state.pendingDeleteWalletId;
  const confirmBtn = $('confirm-delete-wallet');
  state.isDeletingWallet = true;
  setButtonBusy(confirmBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Deleting...');
  try {
    await apiRequest(`/api/accounts/${id}`, { method: 'DELETE' });
    if (Number(state.selectedAccountId) === Number(id)) {
      state.selectedAccountId = 'all';
    }
    if ($('wallet-id').value === String(id)) {
      resetWalletForm();
    }
    closeDeleteWalletModal();
    await syncAndRefresh();
    renderWalletModalList();
    showToast('Wallet deleted');
  } catch (err) {
    errEl.textContent = err.message || 'Could not delete wallet.';
    errEl.classList.remove('hidden');
  } finally {
    state.isDeletingWallet = false;
    setButtonBusy(confirmBtn, false, '', 'Delete Wallet');
  }
}

// Manage Categories Modal & Emoji/Color Pickers
function renderEmojiGrid(filter = '') {
  const container = $('emoji-grid-groups');
  if (!container) return;
  const current = $('category-emoji')?.value || '☕';
  const q = filter.trim().toLowerCase();

  const groups = q
    ? CATEGORY_EMOJI_GROUPS.filter((g) => g.label.toLowerCase().includes(q) || g.items.some((e) => e.includes(q)))
    : CATEGORY_EMOJI_GROUPS;

  if (groups.length === 0) {
    container.innerHTML = '<p class="muted" style="font-size:11px;padding:6px 2px;">Press Enter to use your pasted emoji.</p>';
    return;
  }

  container.innerHTML = groups.map((group) => `
    <div>
      <p class="emoji-group-title">${escapeHtml(group.label)}</p>
      <div class="emoji-grid">
        ${group.items.map((emoji) => `
          <button type="button" class="emoji-option ${emoji === current ? 'active' : ''}" data-emoji="${escapeHtml(emoji)}" aria-label="${escapeHtml(emoji)}">${escapeHtml(emoji)}</button>
        `).join('')}
      </div>
    </div>
  `).join('');
}

function toggleEmojiPopover(forceOpen) {
  const popover = $('category-emoji-popover');
  const trigger = $('category-emoji-trigger');
  if (!popover || !trigger) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : popover.classList.contains('hidden');
  popover.classList.toggle('hidden', !shouldOpen);
  trigger.setAttribute('aria-expanded', String(shouldOpen));
  if (shouldOpen) {
    const customInput = $('category-emoji-custom');
    if (customInput) customInput.value = '';
    renderEmojiGrid('');
    requestAnimationFrame(() => customInput?.focus());
  }
}

function selectCategoryEmoji(emoji) {
  const clean = (emoji || '☕').trim().slice(0, 8) || '☕';
  $('category-emoji').value = clean;
  const currentEl = $('category-emoji-current');
  if (currentEl) currentEl.textContent = clean;
  updateCategoryPreview();
  toggleEmojiPopover(false);
}

function selectCategoryColor(color) {
  const safe = sanitizeColor(color, '#30d158');
  const colorInput = $('category-color');
  const customBtn = $('category-custom-color-btn');
  if (colorInput) colorInput.value = safe;

  let matchedPreset = false;
  document.querySelectorAll('.category-color-swatch').forEach((btn) => {
    const isMatch = (btn.dataset.catColor || '').toLowerCase() === safe.toLowerCase();
    btn.classList.toggle('active', isMatch);
    if (isMatch) matchedPreset = true;
  });

  if (customBtn) {
    customBtn.classList.toggle('active', !matchedPreset);
    customBtn.style.setProperty('--custom-fill', safe);
  }
  updateCategoryPreview();
}

// Shared Custom Dark-Mode 2D Spectrum Color Popover
function hsvToHex(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0; let g1 = 0; let b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function hexToHsv(hex) {
  const norm = normalizeHexColor(hex) || '#30d158';
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function syncSpectrumVisuals(updateHexInput = true) {
  const { h, s, v } = state.colorHsv;
  const hex = hsvToHex(h, s, v);
  const pureHue = hsvToHex(h, 1, 1);

  const box = $('color-spectrum-box');
  const handle = $('color-spectrum-handle');
  const slider = $('color-hue-slider');
  const previewDot = $('color-popover-preview');
  const hexLabel = $('color-popover-hex-label');
  const hexInput = $('color-popover-hex');

  if (box) box.style.setProperty('--spec-hue', pureHue);
  if (handle) {
    handle.style.left = `${(s * 100).toFixed(1)}%`;
    handle.style.top = `${((1 - v) * 100).toFixed(1)}%`;
  }
  if (slider) slider.value = String(Math.round(h));
  if (previewDot) previewDot.style.background = hex;
  if (hexLabel) hexLabel.textContent = hex;
  if (updateHexInput && hexInput) hexInput.value = hex;

  if (state.colorPickerTarget === 'wallet') {
    selectWalletColor(hex);
  } else if (state.colorPickerTarget === 'category') {
    selectCategoryColor(hex);
  }
}

function openColorPopover(target, triggerBtn) {
  const popover = $('shared-color-popover');
  if (!popover || !triggerBtn) return;

  const isSame = state.colorPickerTarget === target && !popover.classList.contains('hidden');
  if (isSame) {
    closeColorPopover();
    return;
  }

  state.colorPickerTarget = target;
  const currentHex = target === 'wallet'
    ? ($('wallet-color')?.value || '#34d399')
    : ($('category-color')?.value || '#30d158');

  state.colorHsv = hexToHsv(currentHex);

  popover.classList.remove('hidden');
  syncSpectrumVisuals(true);

  const rect = triggerBtn.getBoundingClientRect();
  const popW = 256;
  const popH = popover.offsetHeight || 295;

  let left = rect.left - popW + rect.width;
  if (left < 12) left = 12;
  if (left + popW > window.innerWidth - 12) left = window.innerWidth - popW - 12;

  let top = rect.top - popH - 10;
  if (top < 12) top = Math.min(window.innerHeight - popH - 12, rect.bottom + 10);

  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;

  $('wallet-custom-color-btn')?.setAttribute('aria-expanded', String(target === 'wallet'));
  $('category-custom-color-btn')?.setAttribute('aria-expanded', String(target === 'category'));
}

function closeColorPopover() {
  const popover = $('shared-color-popover');
  if (popover) popover.classList.add('hidden');
  state.colorPickerTarget = null;
  $('wallet-custom-color-btn')?.setAttribute('aria-expanded', 'false');
  $('category-custom-color-btn')?.setAttribute('aria-expanded', 'false');
}

function normalizeHexColor(raw) {
  let val = (raw || '').trim();
  if (!val) return null;
  if (!val.startsWith('#')) val = `#${val}`;
  if (/^#[0-9a-fA-F]{3}$/.test(val)) {
    val = `#${val[1]}${val[1]}${val[2]}${val[2]}${val[3]}${val[3]}`;
  }
  return /^#[0-9a-fA-F]{6}$/.test(val) ? val.toLowerCase() : null;
}

function applyColorToTarget(hex) {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return false;
  if (state.colorPickerTarget === 'wallet') {
    selectWalletColor(normalized);
  } else if (state.colorPickerTarget === 'category') {
    selectCategoryColor(normalized);
  }
  closeColorPopover();
  return true;
}

function updateCategoryPreview() {
  const pill = $('category-preview-pill');
  const textEl = $('category-preview-text');
  if (!pill || !textEl) return;
  const emoji = $('category-emoji')?.value || '☕';
  const name = $('category-name')?.value.trim() || 'Preview';
  const color = sanitizeColor($('category-color')?.value, '#30d158');
  pill.style.setProperty('--cat-color', color);
  textEl.textContent = `${emoji} ${name}`;
}

function openCategoryModal(defaultType = 'EXPENSE') {
  $('category-form')?.reset();
  const typeEl = $('category-type');
  if (typeEl) typeEl.value = defaultType === 'INCOME' ? 'INCOME' : 'EXPENSE';
  selectCategoryEmoji('☕');
  selectCategoryColor('#30d158');
  closeColorPopover();
  toggleEmojiPopover(false);
  $('category-form-error')?.classList.add('hidden');
  updateCategoryPreview();
  renderCategoryModalList();
  openModalElement('category-modal', 'category-name');
}

function closeCategoryModal() {
  closeColorPopover();
  toggleEmojiPopover(false);
  closeModalElement('category-modal');
}

function renderCategoryModalList() {
  const container = $('category-list');
  if (!container) return;

  if (state.customCategories.length === 0) {
    container.innerHTML = '<p class="muted">No custom categories yet. Add one below.</p>';
    return;
  }

  container.innerHTML = state.customCategories.map((cat) => `
    <div class="wallet-list-item" style="--wallet-accent:${sanitizeColor(cat.color, '#30d158')}">
      <div class="wallet-list-info">
        <strong>${escapeHtml(cat.emoji || '☕')} ${escapeHtml(cat.name)}</strong>
        <span>${escapeHtml(cat.type)}</span>
      </div>
      <div class="wallet-list-actions">
        <button type="button" class="profile-action-btn danger" data-delete-category="${escapeHtml(cat.id)}">Delete</button>
      </div>
    </div>
  `).join('');
}

async function handleCategorySubmit(event) {
  event.preventDefault();
  if (state.isSavingCategory) return;
  triggerHaptic(8);
  const errEl = $('category-form-error');
  errEl.classList.add('hidden');

  const name = $('category-name').value.trim();
  const type = $('category-type').value;
  const emoji = ($('category-emoji').value || '☕').trim();
  const color = sanitizeColor($('category-color').value, '#30d158');

  if (!name) {
    errEl.textContent = 'Category name is required.';
    errEl.classList.remove('hidden');
    return;
  }

  const label = emoji ? `${emoji} ${name}` : name;
  const exists = getMergedCategories(type).some((c) => c.toLowerCase() === label.toLowerCase());
  if (exists) {
    errEl.textContent = 'That category already exists.';
    errEl.classList.remove('hidden');
    return;
  }

  const submitBtn = $('category-submit-btn');
  state.isSavingCategory = true;
  setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Adding...');

  try {
    state.customCategories.push({
      id: generateClientTxnId(),
      name,
      emoji,
      type,
      color
    });
    writeJson(STORAGE_KEYS.customCategories, state.customCategories);

    $('category-name').value = '';
    updateCategoryPreview();
    renderCategoryModalList();

    if ($('transactionType').value === type) {
      populateCategorySelect(type, label);
    }
    showToast('Custom category added');
  } finally {
    state.isSavingCategory = false;
    setButtonBusy(submitBtn, false, '', 'Add category <span>→</span>');
  }
}

function handleDeleteCategory(id) {
  openDeleteCategoryModal(id);
}

function getExportFilterSummary(stats) {
  const accounts = getEffectiveAccounts();
  let walletSummary = 'All Wallets';
  if (stats.selectedWalletIds.length > 0 && stats.selectedWalletIds.length < accounts.length) {
    const names = stats.selectedWalletIds
      .map((id) => accounts.find((a) => Number(a.id) === Number(id))?.name)
      .filter(Boolean);
    if (names.length) walletSummary = names.join(', ');
  } else if (state.selectedAccountId !== 'all') {
    const activeAcc = accounts.find((a) => Number(a.id) === Number(state.selectedAccountId));
    if (activeAcc) walletSummary = activeAcc.name;
  }
  const typeLabel = stats.typeFilter === 'all' ? 'All types' : stats.typeFilter;
  return { walletSummary, typeLabel };
}

function requestExport(format) {
  triggerHaptic(8);
  const stats = getFilteredHistoryTransactions();
  if (stats.filtered.length === 0) {
    showToast('No transactions to export.');
    return;
  }

  state.pendingExportFormat = format === 'pdf' ? 'pdf' : 'csv';
  const formatUpper = state.pendingExportFormat.toUpperCase();
  const { walletSummary, typeLabel } = getExportFilterSummary(stats);
  const count = stats.filtered.length;
  const countLabel = `${count} transaction${count === 1 ? '' : 's'}`;

  const eyebrowEl = $('export-confirm-eyebrow');
  const titleEl = $('exportConfirmTitle');
  const msgEl = $('export-confirm-message');
  const summaryEl = $('export-confirm-summary');
  const confirmBtn = $('confirm-export-btn');

  if (eyebrowEl) eyebrowEl.textContent = `EXPORT ${formatUpper} REPORT`;
  if (titleEl) titleEl.textContent = `Export ${formatUpper}?`;
  if (msgEl) {
    msgEl.textContent = `Export ${formatUpper} report for ${walletSummary} (${countLabel})?`;
  }
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="delete-tx-summary-left">
        <strong>${escapeHtml(walletSummary)}</strong>
        <span>Type: ${escapeHtml(typeLabel)}${stats.query ? ` · Search: "${escapeHtml(stats.query)}"` : ''}</span>
      </div>
      <div class="delete-tx-summary-right">
        <strong>${escapeHtml(countLabel)}</strong>
        <span>${escapeHtml(formatUpper)}</span>
      </div>
    `;
  }
  if (confirmBtn) confirmBtn.innerHTML = `Export ${formatUpper} <span>→</span>`;

  openModalElement('export-confirm-modal', 'confirm-export-btn');
}

function closeExportConfirmModal() {
  state.pendingExportFormat = null;
  closeModalElement('export-confirm-modal');
}

function confirmExportAction() {
  const format = state.pendingExportFormat;
  closeExportConfirmModal();
  if (format === 'pdf') {
    exportTransactionsPdf();
  } else if (format === 'csv') {
    exportTransactionsCsv();
  }
}

// Export CSV
function exportTransactionsCsv() {
  triggerHaptic(8);
  const { filtered: txns } = getFilteredHistoryTransactions();
  if (txns.length === 0) {
    showToast('No transactions to export.');
    return;
  }

  const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Date', 'Description', 'Type', 'Category', 'Account', 'To Account', 'Amount'].join(','),
    ...txns.map((tx) => [
      csvCell(tx.date),
      csvCell(tx.description),
      csvCell(tx.type),
      csvCell(tx.category),
      csvCell(tx.accountName),
      csvCell(tx.toAccountName || ''),
      csvCell(tx.amount)
    ].join(','))
  ];

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `moneta-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast(`Exported ${txns.length} transactions`);
}

// Export PDF
async function exportTransactionsPdf() {
  triggerHaptic(8);
  const stats = getFilteredHistoryTransactions();
  const { filtered: txns, query, typeFilter, selectedWalletIds, totalIncome, totalExpense, netFlow } = stats;
  if (txns.length === 0) {
    showToast('No transactions to export.');
    return;
  }

  const jsPDFCtor = window.jspdf?.jsPDF;
  if (!jsPDFCtor) {
    showToast('PDF export library failed to load.');
    return;
  }

  const formatPdfAmount = (amt, prefix = '') => {
    const num = Number(amt) || 0;
    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
    return `${prefix}INR ${formatted}`;
  };

  const accounts = getEffectiveAccounts();
  let walletSummary = 'All Wallets';
  if (selectedWalletIds.length > 0 && selectedWalletIds.length < accounts.length) {
    const names = selectedWalletIds
      .map((id) => accounts.find((a) => Number(a.id) === Number(id))?.name)
      .filter(Boolean);
    if (names.length) walletSummary = names.join(', ');
  } else if (state.selectedAccountId !== 'all') {
    const activeAcc = accounts.find((a) => Number(a.id) === Number(state.selectedAccountId));
    if (activeAcc) walletSummary = activeAcc.name;
  }

  const filterParts = [
    `Wallets: ${walletSummary}`,
    `Type: ${typeFilter === 'all' ? 'All Types' : typeFilter}`
  ];
  if (query) filterParts.push(`Search: "${query}"`);

  const doc = new jsPDFCtor({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // Report Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('Moneta - Transaction History Report', margin, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const holder = state.user?.fullName || 'Moneta User';
  const generatedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  doc.text(`Account Holder: ${holder}   |   Generated: ${generatedAt}`, margin, 62);
  doc.text(`Active Filters: ${filterParts.join('  |  ')}`, margin, 77, { maxWidth: pageWidth - margin * 2 });

  // Summary Strip
  const stripY = 96;
  const stripW = pageWidth - margin * 2;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, stripY, stripW, 44, 6, 6, 'F');

  const colW = stripW / 4;
  const netPrefix = netFlow >= 0 ? '+' : '-';
  const summaryItems = [
    { label: 'TOTAL TRANSACTIONS', value: String(txns.length) },
    { label: 'TOTAL INCOME', value: formatPdfAmount(totalIncome, '+') },
    { label: 'TOTAL EXPENSES', value: formatPdfAmount(totalExpense, '-') },
    { label: 'NET FLOW', value: formatPdfAmount(Math.abs(netFlow), netPrefix) }
  ];

  summaryItems.forEach((item, idx) => {
    const x = margin + colW * idx + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x, stripY + 16);
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x, stripY + 32);
  });

  // Transaction Table
  const tableRows = txns.map((tx) => {
    const walletLabel = tx.type === 'TRANSFER' && tx.toAccountName
      ? `${tx.accountName || 'Wallet'} -> ${tx.toAccountName}`
      : (tx.accountName || 'Wallet');
    const amountPrefix = tx.type === 'INCOME' ? '+' : tx.type === 'TRANSFER' ? '' : '-';
    const desc = `${tx.description || ''}${tx.isPending ? ' (pending)' : ''}`;
    return [
      formatDate(tx.date) || tx.date || '',
      tx.type || '',
      tx.category || 'General',
      walletLabel,
      desc,
      formatPdfAmount(tx.amount, amountPrefix)
    ];
  });

  doc.autoTable({
    startY: stripY + 58,
    margin: { left: margin, right: margin },
    head: [['Date', 'Type', 'Category', 'Wallet', 'Description', 'Amount']],
    body: tableRows,
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
      overflow: 'linebreak'
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [248, 250, 252],
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 68 },
      1: { cellWidth: 56 },
      2: { cellWidth: 74 },
      3: { cellWidth: 96 },
      4: { cellWidth: 'auto' },
      5: { cellWidth: 88, halign: 'right', fontStyle: 'bold' }
    }
  });

  const fileName = `Moneta_History_${new Date().toISOString().slice(0, 10)}.pdf`;
  const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  const Filesystem = window.Capacitor?.Plugins?.Filesystem;
  const Share = window.Capacitor?.Plugins?.Share;

  if (isNative && Filesystem && Share) {
    try {
      const dataUri = doc.output('datauristring');
      const base64 = dataUri.split(',')[1];
      const writeRes = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: 'CACHE'
      });
      await Share.share({
        title: fileName,
        text: 'Moneta Transaction History Report',
        url: writeRes.uri,
        dialogTitle: 'Save or Share PDF'
      });
      showToast(`Prepared ${fileName}`);
      return;
    } catch (err) {
      if (err?.message && /cancel/i.test(err.message)) {
        return;
      }
      showToast(`Could not share PDF: ${err?.message || 'Unknown error'}`);
      return;
    }
  }

  doc.save(fileName);
  showToast(`Exported ${fileName}`);
}

// Friends & IOUs View & Modals
function setActiveView(view) {
  state.activeView = view === 'debts' ? 'debts' : 'overview';
  const isDebts = state.activeView === 'debts';

  const overviewEl = $('overview-view');
  const debtsEl = $('debts-view');
  if (overviewEl) overviewEl.classList.toggle('hidden', isDebts);
  if (debtsEl) {
    debtsEl.classList.toggle('hidden', !isDebts);
    if (isDebts) triggerViewFade(debtsEl);
  }

  $('nav-overview-link')?.classList.toggle('active', !isDebts);
  $('nav-debts-btn')?.classList.toggle('active', isDebts);
  $('navbar-home-btn')?.classList.toggle('active', !isDebts);
  const pageTitle = $('pageTitle');
  if (pageTitle) pageTitle.textContent = isDebts ? 'Friends & IOUs' : 'Overview';

  if (isDebts) {
    renderDebtsSummaryAndView();
  }
}

function renderDebtsSummaryAndView() {
  let totalReceive = 0;
  let totalPay = 0;

  const friendNames = new Set();
  for (const d of state.debts) {
    if (d.personName) friendNames.add(d.personName.trim());
    if (d.settled) continue;
    const amt = Number(d.amount) || 0;
    if (d.type === 'LENT') totalReceive += amt;
    else if (d.type === 'BORROWED') totalPay += amt;
  }

  const net = totalReceive - totalPay;

  const dashRec = $('dash-iou-receive');
  const dashPay = $('dash-iou-pay');
  if (dashRec) dashRec.textContent = `Receive ${formatCompactCurrency(totalReceive)}`;
  if (dashPay) dashPay.textContent = `Pay ${formatCompactCurrency(totalPay)}`;

  const datalist = $('debt-friends-datalist');
  if (datalist) {
    datalist.innerHTML = Array.from(friendNames)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => `<option value="${escapeHtml(name)}">`)
      .join('');
  }

  const recEl = $('debts-to-receive');
  const payEl = $('debts-to-pay');
  const netEl = $('debts-net-balance');
  const netLabel = $('debts-net-label');

  if (recEl) recEl.textContent = formatCurrency(totalReceive);
  if (payEl) payEl.textContent = formatCurrency(totalPay);
  if (netEl) netEl.textContent = `${net >= 0 ? '+' : '-'}${formatCurrency(Math.abs(net))}`;
  if (netLabel) {
    netLabel.textContent = net > 0
      ? 'Overall in your favor'
      : net < 0
        ? 'Overall you owe friends'
        : 'All settled up';
  }

  // Update Overview Dashboard IOU Block
  const ovRec = $('ov-iou-receive');
  const ovPay = $('ov-iou-pay');
  const ovFriends = $('overview-iou-friends');
  if (ovRec) ovRec.textContent = formatCurrency(totalReceive);
  if (ovPay) ovPay.textContent = formatCurrency(totalPay);
  if (ovFriends) {
    const activeByFriend = new Map();
    for (const d of state.debts) {
      if (d.settled) continue;
      const rawName = (d.personName || 'Friend').trim();
      const key = rawName.toLowerCase();
      if (!activeByFriend.has(key)) {
        activeByFriend.set(key, { name: rawName, net: 0 });
      }
      const entry = activeByFriend.get(key);
      const amt = Number(d.amount) || 0;
      entry.net += d.type === 'LENT' ? amt : -amt;
    }
    const topFriends = Array.from(activeByFriend.values())
      .filter((f) => Math.abs(f.net) >= 0.01)
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
      .slice(0, 3);

    if (topFriends.length === 0) {
      ovFriends.innerHTML = '<span class="muted" style="font-size:12px;grid-column:1/-1;">No active IOUs. Tap "+ Add IOU" to track shared expenses.</span>';
    } else {
      ovFriends.innerHTML = topFriends.map((f) => {
        const cls = f.net > 0 ? 'receive' : 'pay';
        const label = f.net > 0 ? `+${formatCurrency(f.net)}` : `-${formatCurrency(Math.abs(f.net))}`;
        return `
          <div class="overview-iou-friend-card">
            <div class="overview-iou-friend-left">
              <span class="friend-avatar">${escapeHtml(getInitials(f.name))}</span>
              <strong>${escapeHtml(f.name)}</strong>
            </div>
            <span class="friend-net-badge ${cls}">${label}</span>
          </div>
        `;
      }).join('');
    }
  }

  const container = $('debts-grouped-list');
  if (!container) return;

  const filtered = state.debts.filter((d) => {
    if (state.debtFilter === 'settled') return Boolean(d.settled);
    if (d.settled) return false;
    if (state.debtFilter === 'LENT') return d.type === 'LENT';
    if (state.debtFilter === 'BORROWED') return d.type === 'BORROWED';
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="panel empty-state">
        <strong>No ${state.debtFilter === 'settled' ? 'settled IOUs' : 'active IOUs'} found</strong>
        <p>Tap "+ Add IOU" to track money lent to or borrowed from friends.</p>
      </div>
    `;
    return;
  }

  const groups = new Map();
  for (const debt of filtered) {
    const rawName = (debt.personName || 'Friend').trim();
    const key = rawName.toLowerCase();
    if (!groups.has(key)) {
      groups.set(key, { name: rawName, entries: [], netActive: 0 });
    }
    const g = groups.get(key);
    g.entries.push(debt);
    if (!debt.settled) {
      const amt = Number(debt.amount) || 0;
      g.netActive += debt.type === 'LENT' ? amt : -amt;
    }
  }

  container.innerHTML = Array.from(groups.values()).map((group) => {
    const netCls = group.netActive > 0 ? 'receive' : group.netActive < 0 ? 'pay' : 'settled';
    const netText = group.netActive > 0
      ? `Owes you ${formatCurrency(group.netActive)}`
      : group.netActive < 0
        ? `You owe ${formatCurrency(Math.abs(group.netActive))}`
        : 'Settled';

    return `
      <article class="friend-group-card">
        <div class="friend-group-head">
          <div class="friend-identity">
            <span class="friend-avatar">${escapeHtml(getInitials(group.name))}</span>
            <strong>${escapeHtml(group.name)}</strong>
          </div>
          <span class="friend-net-badge ${netCls}">${escapeHtml(netText)}</span>
        </div>
        <div class="friend-entries">
          ${group.entries.map((d) => {
            const typeLower = (d.type || 'LENT').toLowerCase();
            const typeLabel = d.type === 'LENT' ? 'LENT' : 'BORROWED';
            const metaParts = [];
            if (d.note) metaParts.push(d.note);
            if (d.accountName) metaParts.push(`via ${d.accountName}`);
            if (d.settled && d.settledDate) metaParts.push(`Settled ${formatDate(d.settledDate)}`);
            else if (d.dueDate) metaParts.push(`Due ${formatDate(d.dueDate)}`);

            return `
              <div class="debt-entry-row">
                <div class="debt-entry-main">
                  <div class="debt-entry-top">
                    <span class="debt-type-badge ${typeLower}">${typeLabel}</span>
                    <span class="debt-entry-amount">${formatCurrency(d.amount)}</span>
                  </div>
                  <span class="debt-entry-meta">${escapeHtml(metaParts.join(' · ') || 'No note')}</span>
                </div>
                <div class="debt-entry-actions">
                  ${!d.settled ? `<button type="button" class="settle-btn" data-settle-debt="${d.id}">Settle</button>` : ''}
                  <button type="button" class="row-menu" data-delete-debt="${d.id}" title="Delete IOU" aria-label="Delete IOU">×</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    `;
  }).join('');
}

function renderOptionalWalletStrip(stripEl, inputEl, selectedId) {
  if (!stripEl || !inputEl) return;
  const accounts = getEffectiveAccounts();
  const selStr = selectedId ? String(selectedId) : '';
  inputEl.value = selStr;

  const noneActive = selStr === '';
  let html = `
    <button type="button" class="tx-wallet-chip ${noneActive ? 'active' : ''}" data-opt-wallet-id="" role="radio" aria-checked="${noneActive}" style="--chip-color:var(--muted)">
      <span class="tx-wallet-chip-dot"></span>
      <span class="tx-wallet-chip-copy">
        <strong>Don't affect wallet</strong>
        <span>Track only</span>
      </span>
    </button>
  `;

  html += accounts.map((a) => {
    const isActive = selStr === String(a.id);
    const color = sanitizeColor(a.color, '#30d158');
    return `
      <button type="button" class="tx-wallet-chip ${isActive ? 'active' : ''}" data-opt-wallet-id="${a.id}" role="radio" aria-checked="${isActive}" style="--chip-color:${color}">
        <span class="tx-wallet-chip-dot"></span>
        <span class="tx-wallet-chip-copy">
          <strong>${escapeHtml(a.name)}</strong>
          <span>${formatCurrency(a.currentBalance)}</span>
        </span>
      </button>
    `;
  }).join('');

  stripEl.innerHTML = html;
}

function setDebtKeypadAmount(raw) {
  state.debtKeypadValue = raw;
  const display = $('debt-amount-display');
  const input = $('debt-amount');
  if (display) display.textContent = formatKeypadDisplay(raw);
  if (input) input.value = raw;
}

function toggleDebtKeypad(forceOpen) {
  const keypad = $('debt-keypad');
  const hint = $('debt-amount-hint');
  if (!keypad) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : keypad.classList.contains('hidden');
  keypad.classList.toggle('hidden', !shouldOpen);
  if (hint) hint.classList.toggle('hidden', shouldOpen);
}

function handleDebtKeypadInput(key) {
  triggerHaptic(8);
  if (key === 'done') {
    toggleDebtKeypad(false);
    return;
  }
  let next = state.debtKeypadValue || '';
  if (key === 'backspace') {
    next = next.slice(0, -1);
  } else if (key === 'clear') {
    next = '';
  } else if (key === '.') {
    if (next.includes('.')) return;
    next = next === '' ? '0.' : `${next}.`;
  } else if (/^\d$/.test(key)) {
    const [, dec = ''] = next.split('.');
    if (next.includes('.') && dec.length >= 2) return;
    if (next === '0') next = key;
    else if (next.length < 10) next = next + key;
  } else {
    return;
  }
  setDebtKeypadAmount(next);
}

function setDebtDueDate(isoDate) {
  const clean = isoDate || '';
  const input = $('debt-due-date');
  const btn = $('debt-due-date-btn');
  const clearBtn = $('debt-due-date-clear');
  if (input) input.value = clean;
  if (btn) {
    btn.textContent = clean ? formatChipDate(clean) : 'No due date';
    btn.classList.toggle('active', Boolean(clean));
  }
  if (clearBtn) clearBtn.classList.toggle('hidden', !clean);

  if (clean) {
    const parsed = new Date(`${clean}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      state.debtCalYear = parsed.getFullYear();
      state.debtCalMonth = parsed.getMonth();
    }
  }
  if (!$('debt-calendar-popover')?.classList.contains('hidden')) {
    renderDebtCalendarPopover();
  }
}

function renderDebtCalendarPopover() {
  const daysEl = $('debt-cal-days');
  const labelEl = $('debt-cal-month-label');
  if (!daysEl || !labelEl) return;

  const year = state.debtCalYear;
  const month = state.debtCalMonth;
  const monthDate = new Date(year, month, 1);
  labelEl.textContent = monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const firstWeekday = monthDate.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const selectedIso = $('debt-due-date')?.value || '';
  const todayIso = getLocalIsoDate(0);

  const cells = [];
  for (let i = firstWeekday - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i;
    const d = new Date(year, month - 1, dayNum);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ day: dayNum, iso, outside: true });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ day, iso, outside: false });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let day = 1; day <= trailing; day++) {
    const d = new Date(year, month + 1, day);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ day, iso, outside: true });
  }

  daysEl.innerHTML = cells.map((cell) => {
    const classes = ['calendar-day'];
    if (cell.outside) classes.push('is-outside');
    if (cell.iso === todayIso) classes.push('is-today');
    if (cell.iso === selectedIso) classes.push('is-selected');
    return `<button type="button" class="${classes.join(' ')}" data-debt-cal-date="${cell.iso}" aria-label="${formatChipDate(cell.iso)}">${cell.day}</button>`;
  }).join('');
}

function toggleDebtCalendarPopover(forceOpen) {
  const popover = $('debt-calendar-popover');
  const btn = $('debt-due-date-btn');
  if (!popover || !btn) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : popover.classList.contains('hidden');
  popover.classList.toggle('hidden', !shouldOpen);
  btn.setAttribute('aria-expanded', String(shouldOpen));
  if (shouldOpen) renderDebtCalendarPopover();
}

function shiftDebtCalendarMonth(delta) {
  triggerHaptic(8);
  const next = new Date(state.debtCalYear, state.debtCalMonth + delta, 1);
  state.debtCalYear = next.getFullYear();
  state.debtCalMonth = next.getMonth();
  renderDebtCalendarPopover();
}

function setDebtType(type) {
  triggerHaptic(8);
  $('debt-type').value = type;
  const form = $('debt-form');
  if (form) form.dataset.debtMode = type;
  document.querySelectorAll('.debt-type-option').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.debtType === type);
  });
}

function openDebtModal() {
  $('debt-form')?.reset();
  $('debt-form-error').classList.add('hidden');
  setDebtKeypadAmount('');
  toggleDebtKeypad(false);
  setDebtDueDate('');
  toggleDebtCalendarPopover(false);
  setDebtType('LENT');
  renderOptionalWalletStrip($('debt-account-strip'), $('debt-account'), '');
  openModalElement('debt-modal', 'debt-amount-display');
}

function closeDebtModal() {
  toggleDebtCalendarPopover(false);
  closeModalElement('debt-modal');
}

async function handleDebtSubmit(event) {
  event.preventDefault();
  if (state.isSavingDebt) return;
  triggerHaptic(10);
  const errEl = $('debt-form-error');
  errEl.classList.add('hidden');

  if (!navigator.onLine) {
    errEl.textContent = 'Connect to the internet to save an IOU.';
    errEl.classList.remove('hidden');
    return;
  }

  const personName = $('debt-person').value.trim();
  const type = $('debt-type').value;
  const amount = Number($('debt-amount').value || state.debtKeypadValue);
  const accountRaw = $('debt-account').value;
  const accountId = accountRaw ? Number(accountRaw) : null;
  const note = $('debt-note').value.trim() || null;
  const dueDate = $('debt-due-date').value || null;

  if (!Number.isFinite(amount) || amount <= 0) {
    errEl.textContent = 'Please tap the amount to enter a value greater than 0.';
    errEl.classList.remove('hidden');
    toggleDebtKeypad(true);
    return;
  }
  if (!personName) {
    errEl.textContent = 'Friend name is required.';
    errEl.classList.remove('hidden');
    return;
  }

  const submitBtn = $('debt-submit-btn');
  state.isSavingDebt = true;
  setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Saving...');
  try {
    await apiRequest('/api/debts', {
      method: 'POST',
      body: JSON.stringify({ personName, type, amount, accountId, note, dueDate })
    });
    closeDebtModal();
    await syncAndRefresh();
    showToast('IOU saved');
  } catch (err) {
    errEl.textContent = err.message || 'Could not save IOU.';
    errEl.classList.remove('hidden');
  } finally {
    state.isSavingDebt = false;
    setButtonBusy(submitBtn, false, '', 'Save IOU <span>→</span>');
  }
}

function openSettleDebtModal(id) {
  const debt = state.debts.find((d) => Number(d.id) === Number(id));
  if (!debt) return;
  triggerHaptic(8);
  state.pendingSettleDebtId = debt.id;

  const actionText = debt.type === 'LENT'
    ? `Receiving repayment from ${debt.personName} (remaining ${formatCurrency(debt.amount)}).`
    : `Paying back ${debt.personName} (remaining ${formatCurrency(debt.amount)}).`;
  $('settle-debt-summary').textContent = actionText;
  $('settle-amount').value = Number(debt.amount).toFixed(2);
  $('settle-amount').max = Number(debt.amount).toFixed(2);
  $('settle-form-error').classList.add('hidden');

  const defaultWallet = debt.accountId || state.user?.lastUsedAccountId || '';
  renderOptionalWalletStrip($('settle-account-strip'), $('settle-account'), defaultWallet);
  openModalElement('settle-debt-modal', 'settle-amount');
}

function closeSettleDebtModal() {
  state.pendingSettleDebtId = null;
  closeModalElement('settle-debt-modal');
}

async function handleSettleDebtSubmit(event) {
  event.preventDefault();
  if (state.isSettlingDebt || !state.pendingSettleDebtId) return;
  triggerHaptic(10);
  const errEl = $('settle-form-error');
  errEl.classList.add('hidden');

  if (!navigator.onLine) {
    errEl.textContent = 'Connect to the internet to settle an IOU.';
    errEl.classList.remove('hidden');
    return;
  }

  const debt = state.debts.find((d) => Number(d.id) === Number(state.pendingSettleDebtId));
  const settleVal = Number($('settle-amount').value);
  const accountRaw = $('settle-account').value;
  const accountId = accountRaw ? Number(accountRaw) : null;

  if (!Number.isFinite(settleVal) || settleVal <= 0 || (debt && settleVal > Number(debt.amount))) {
    errEl.textContent = 'Enter a valid amount up to the remaining balance.';
    errEl.classList.remove('hidden');
    return;
  }

  const partialAmount = (debt && settleVal < Number(debt.amount)) ? settleVal : null;
  const submitBtn = $('settle-submit-btn');
  state.isSettlingDebt = true;
  setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Settling...');

  try {
    await apiRequest(`/api/debts/${state.pendingSettleDebtId}/settle`, {
      method: 'POST',
      body: JSON.stringify({ accountId, partialAmount })
    });
    closeSettleDebtModal();
    await syncAndRefresh();
    showToast(partialAmount ? 'Partial repayment recorded' : 'IOU settled');
  } catch (err) {
    errEl.textContent = err.message || 'Could not settle IOU.';
    errEl.classList.remove('hidden');
  } finally {
    state.isSettlingDebt = false;
    setButtonBusy(submitBtn, false, '', 'Confirm Settle <span>✓</span>');
  }
}

// Profile Modal
function openProfileModal() {
  $('profile-name').value = state.user?.fullName || '';
  $('profile-form-error').classList.add('hidden');
  openModalElement('profile-modal', 'profile-name');
}

function closeProfileModal() {
  closeModalElement('profile-modal');
}

async function handleProfileSubmit(event) {
  event.preventDefault();
  if (state.isSavingProfile) return;
  triggerHaptic(8);
  const errEl = $('profile-form-error');
  errEl.classList.add('hidden');

  const fullName = $('profile-name').value.trim();
  if (!fullName) {
    errEl.textContent = 'Full name is required.';
    errEl.classList.remove('hidden');
    return;
  }

  if (!navigator.onLine) {
    errEl.textContent = 'Connect to the internet to update your profile.';
    errEl.classList.remove('hidden');
    return;
  }

  const submitBtn = $('profile-form')?.querySelector('button[type="submit"]');
  state.isSavingProfile = true;
  setButtonBusy(submitBtn, true, '<span class="btn-spinner" aria-hidden="true"></span> Saving...');
  try {
    const updated = await apiRequest('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify({ fullName })
    });
    state.user = updated;
    writeJson(STORAGE_KEYS.user, updated);
    closeProfileModal();
    renderProfileAndGreeting();
    showToast('Profile updated');
  } catch (err) {
    errEl.textContent = err.message || 'Could not update profile.';
    errEl.classList.remove('hidden');
  } finally {
    state.isSavingProfile = false;
    setButtonBusy(submitBtn, false, '', 'Save changes <span>→</span>');
  }
}

// Sidebar & Mobile Navigation
function syncSidebarToggleAria(isOpen) {
  const btn = $('sidebar-toggle');
  if (!btn) return;
  btn.setAttribute('aria-expanded', String(isOpen));
  btn.classList.toggle('sidebar-open', isOpen);
}

function applySidebarState() {
  const shell = $('app-shell');
  const sidebar = $('sidebar');
  if (!shell) return;
  if (window.innerWidth > 767) {
    shell.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
    syncSidebarToggleAria(!state.sidebarCollapsed);
  } else {
    shell.classList.remove('sidebar-collapsed');
    syncSidebarToggleAria(Boolean(sidebar?.classList.contains('open')));
  }
}

function toggleSidebar(open) {
  const sidebar = $('sidebar');
  const overlay = $('sidebar-overlay');
  if (window.innerWidth > 767 && open === undefined) {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, state.sidebarCollapsed ? '1' : '0');
    applySidebarState();
    return;
  }
  const shouldOpen = open !== undefined ? open : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', shouldOpen);
  overlay.classList.toggle('hidden', !shouldOpen);
  syncSidebarToggleAria(shouldOpen);
  $('mobile-themes-btn')?.classList.toggle('active', shouldOpen);
  updateBodyScrollLock();
}

// Event Listeners & Boot
function bindEvents() {
  $('auth-tab-login').addEventListener('click', () => setAuthMode('login'));
  $('auth-tab-register').addEventListener('click', () => setAuthMode('register'));
  $('auth-form').addEventListener('submit', handleAuthSubmit);

  $('theme-toggle').addEventListener('click', () => {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    persistThemePreference(nextTheme, state.accent);
  });

  document.querySelectorAll('.accent-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      persistThemePreference(state.theme, btn.dataset.accentChoice);
    });
  });

  $('edit-profile-btn').addEventListener('click', () => {
    toggleSidebar(false);
    openProfileModal();
  });
  $('close-profile-modal').addEventListener('click', closeProfileModal);
  $('cancel-profile-modal').addEventListener('click', closeProfileModal);
  $('profile-form').addEventListener('submit', handleProfileSubmit);

  $('logout-btn').addEventListener('click', () => {
    triggerHaptic(10);
    toggleSidebar(false);
    clearSession();
    showAuthView();
  });

  $('top-user-initials').addEventListener('click', () => {
    triggerHaptic(8);
    openProfileModal();
  });

  $('sidebar-toggle').addEventListener('click', () => {
    triggerHaptic(8);
    toggleSidebar();
  });
  $('navbar-home-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    setActiveView('overview');
    if (window.innerWidth <= 767) toggleSidebar(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('sidebar-overlay').addEventListener('click', () => toggleSidebar(false));
  $('resync-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    syncAndRefresh(true);
  });

  $('sidebar-manage-wallets-btn').addEventListener('click', () => {
    triggerHaptic(8);
    if (window.innerWidth <= 767) toggleSidebar(false);
    openWalletModal();
  });
  $('manage-categories-btn').addEventListener('click', () => {
    triggerHaptic(8);
    if (window.innerWidth <= 767) toggleSidebar(false);
    openCategoryModal();
  });
  $('viewCategories')?.addEventListener('click', (e) => {
    e.preventDefault();
    triggerHaptic(8);
    openCategoryModal();
  });
  $('export-pdf-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 767) toggleSidebar(false);
    requestExport('pdf');
  });
  $('export-csv-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 767) toggleSidebar(false);
    requestExport('csv');
  });

  $('open-new-category-btn').addEventListener('click', () => {
    triggerHaptic(8);
    openCategoryModal($('transactionType').value);
  });
  $('close-category-modal').addEventListener('click', closeCategoryModal);
  $('cancel-category-modal').addEventListener('click', closeCategoryModal);
  $('category-form').addEventListener('submit', handleCategorySubmit);
  $('category-name')?.addEventListener('input', updateCategoryPreview);
  $('category-emoji-trigger')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic(8);
    toggleEmojiPopover();
  });
  $('emoji-grid-groups')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.emoji-option');
    if (btn) {
      triggerHaptic(8);
      selectCategoryEmoji(btn.dataset.emoji);
    }
  });
  $('category-emoji-custom')?.addEventListener('input', (e) => {
    renderEmojiGrid(e.target.value);
  });
  $('category-emoji-custom')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = e.target.value.trim();
      if (val) selectCategoryEmoji(val);
    }
  });
  $('category-color-row')?.addEventListener('click', (e) => {
    const swatch = e.target.closest('.category-color-swatch');
    if (swatch) {
      triggerHaptic(8);
      selectCategoryColor(swatch.dataset.catColor);
    }
  });
  $('category-color')?.addEventListener('input', (e) => {
    selectCategoryColor(e.target.value);
  });
  document.addEventListener('click', (e) => {
    const colorPopover = $('shared-color-popover');
    if (
      colorPopover &&
      !colorPopover.classList.contains('hidden') &&
      !e.target.closest('#shared-color-popover') &&
      !e.target.closest('#wallet-custom-color-btn') &&
      !e.target.closest('#category-custom-color-btn')
    ) {
      closeColorPopover();
    }
    const popover = $('category-emoji-popover');
    if (popover && !popover.classList.contains('hidden') && !e.target.closest('#emoji-picker-wrap')) {
      toggleEmojiPopover(false);
    }
    const calPopover = $('tx-calendar-popover');
    if (calPopover && !calPopover.classList.contains('hidden') && !e.target.closest('#tx-date-picker-wrap')) {
      toggleCalendarPopover(false);
    }
    const debtCalPopover = $('debt-calendar-popover');
    if (debtCalPopover && !debtCalPopover.classList.contains('hidden') && !e.target.closest('#debt-date-picker-wrap')) {
      toggleDebtCalendarPopover(false);
    }
  });
  $('category-list').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-category]');
    if (delBtn) handleDeleteCategory(delBtn.dataset.deleteCategory);
  });

  $('nav-overview-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    triggerHaptic(8);
    setActiveView('overview');
    if (window.innerWidth <= 767) toggleSidebar(false);
  });

  $('nav-debts-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    setActiveView('debts');
    if (window.innerWidth <= 767) toggleSidebar(false);
  });

  $('dashboard-iou-pill')?.addEventListener('click', () => {
    triggerHaptic(8);
    setActiveView('debts');
  });

  $('open-debt-modal')?.addEventListener('click', () => {
    triggerHaptic(8);
    openDebtModal();
  });
  $('overview-add-iou-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    openDebtModal();
  });
  $('overview-view-all-ious')?.addEventListener('click', () => {
    triggerHaptic(8);
    setActiveView('debts');
  });
  $('debt-amount-display')?.addEventListener('click', () => {
    triggerHaptic(8);
    toggleDebtKeypad();
  });
  $('debt-keypad')?.addEventListener('click', (e) => {
    const keyBtn = e.target.closest('.keypad-key[data-debt-key]');
    if (keyBtn) handleDebtKeypadInput(keyBtn.dataset.debtKey);
  });
  $('debt-due-date-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    toggleDebtCalendarPopover();
  });
  $('debt-due-date-clear')?.addEventListener('click', () => {
    triggerHaptic(8);
    setDebtDueDate('');
    toggleDebtCalendarPopover(false);
  });
  $('debt-cal-clear')?.addEventListener('click', () => {
    triggerHaptic(8);
    setDebtDueDate('');
    toggleDebtCalendarPopover(false);
  });
  $('debt-cal-prev')?.addEventListener('click', () => shiftDebtCalendarMonth(-1));
  $('debt-cal-next')?.addEventListener('click', () => shiftDebtCalendarMonth(1));
  $('debt-cal-days')?.addEventListener('click', (e) => {
    const dayBtn = e.target.closest('.calendar-day[data-debt-cal-date]');
    if (!dayBtn) return;
    triggerHaptic(8);
    setDebtDueDate(dayBtn.dataset.debtCalDate);
    toggleDebtCalendarPopover(false);
  });
  $('close-debt-modal')?.addEventListener('click', closeDebtModal);
  $('cancel-debt-modal')?.addEventListener('click', closeDebtModal);
  $('debt-form')?.addEventListener('submit', handleDebtSubmit);

  document.querySelectorAll('.debt-type-option').forEach((btn) => {
    btn.addEventListener('click', () => setDebtType(btn.dataset.debtType));
  });

  $('debt-account-strip')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.tx-wallet-chip[data-opt-wallet-id]');
    if (!chip) return;
    triggerHaptic(8);
    renderOptionalWalletStrip($('debt-account-strip'), $('debt-account'), chip.dataset.optWalletId);
  });

  $('settle-account-strip')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.tx-wallet-chip[data-opt-wallet-id]');
    if (!chip) return;
    triggerHaptic(8);
    renderOptionalWalletStrip($('settle-account-strip'), $('settle-account'), chip.dataset.optWalletId);
  });

  document.querySelectorAll('.debt-filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      triggerHaptic(8);
      state.debtFilter = pill.dataset.debtFilter;
      document.querySelectorAll('.debt-filter-pill').forEach((p) => {
        const active = p === pill;
        p.classList.toggle('active', active);
        p.setAttribute('aria-selected', String(active));
      });
      renderDebtsSummaryAndView();
    });
  });

  $('debts-grouped-list')?.addEventListener('click', (e) => {
    const settleBtn = e.target.closest('[data-settle-debt]');
    if (settleBtn) {
      openSettleDebtModal(settleBtn.dataset.settleDebt);
      return;
    }
    const delBtn = e.target.closest('[data-delete-debt]');
    if (delBtn) {
      openDeleteDebtModal(delBtn.dataset.deleteDebt);
    }
  });

  $('close-settle-modal')?.addEventListener('click', closeSettleDebtModal);
  $('cancel-settle-modal')?.addEventListener('click', closeSettleDebtModal);
  $('settle-debt-form')?.addEventListener('submit', handleSettleDebtSubmit);

  document.querySelectorAll('.nav-link[data-section]').forEach((link) => {
    link.addEventListener('click', () => {
      triggerHaptic(8);
      document.querySelectorAll('.nav-link[data-section]').forEach((l) => l.classList.remove('active'));
      link.classList.add('active');
      $('pageTitle').textContent = link.textContent.trim();
      if (window.innerWidth <= 767) toggleSidebar(false);
    });
  });

  const handleWalletSelect = (card) => {
    if (!card || !card.dataset.accountId) return;
    triggerHaptic(8);
    const rawId = card.dataset.accountId;
    state.selectedAccountId = rawId === 'all' ? 'all' : Number(rawId);
    state.visibleTxLimit = 15;
    renderAll();
    requestAnimationFrame(() => scrollWalletCardIntoView(rawId));
  };

  const walletStrip = $('wallet-strip');
  let isDraggingStrip = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartScrollLeft = 0;

  walletStrip.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    isDraggingStrip = true;
    dragMoved = false;
    dragStartX = e.pageX;
    dragStartScrollLeft = walletStrip.scrollLeft;
    walletStrip.classList.add('is-dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingStrip) return;
    const dx = e.pageX - dragStartX;
    if (Math.abs(dx) > 4) dragMoved = true;
    walletStrip.scrollLeft = dragStartScrollLeft - dx;
  });

  window.addEventListener('mouseup', () => {
    if (!isDraggingStrip) return;
    isDraggingStrip = false;
    walletStrip.classList.remove('is-dragging');
    setTimeout(() => { dragMoved = false; }, 0);
  });

  walletStrip.addEventListener('wheel', (e) => {
    if (walletStrip.scrollWidth <= walletStrip.clientWidth + 2) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      walletStrip.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  walletStrip.addEventListener('scroll', updateWalletScrollButtons, { passive: true });
  window.addEventListener('resize', updateWalletScrollButtons, { passive: true });

  $('wallet-scroll-left')?.addEventListener('click', () => {
    triggerHaptic(8);
    walletStrip.scrollBy({ left: -480, behavior: 'smooth' });
  });

  $('wallet-scroll-right')?.addEventListener('click', () => {
    triggerHaptic(8);
    walletStrip.scrollBy({ left: 480, behavior: 'smooth' });
  });

  walletStrip.addEventListener('click', (e) => {
    if (dragMoved) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const quickEditBtn = e.target.closest('[data-quick-edit-wallet]');
    if (quickEditBtn) {
      e.stopPropagation();
      triggerHaptic(8);
      openWalletModal(quickEditBtn.dataset.quickEditWallet);
      return;
    }

    const newCardBtn = e.target.closest('#carousel-new-wallet-btn');
    if (newCardBtn) {
      e.stopPropagation();
      triggerHaptic(8);
      openWalletModal(null, 'CARD');
      return;
    }

    handleWalletSelect(e.target.closest('.wallet-card'));
  });

  $('wallet-strip').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.wallet-card[role="button"]');
      if (card) {
        e.preventDefault();
        handleWalletSelect(card);
      }
    }
  });

  $('manage-wallets-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic(8);
    openWalletModal();
  });
  $('close-wallet-modal').addEventListener('click', closeWalletModal);
  $('cancel-wallet-modal').addEventListener('click', closeWalletModal);
  $('close-wallet-list-btn')?.addEventListener('click', closeWalletModal);
  $('wallet-goto-add-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    resetWalletForm();
    setWalletModalTab('form', true);
  });
  $('wallet-tab-list')?.addEventListener('click', () => {
    triggerHaptic(8);
    setWalletModalTab('list');
  });
  $('wallet-tab-form')?.addEventListener('click', () => {
    triggerHaptic(8);
    setWalletModalTab('form', true);
  });
  $('wallet-reset-btn').addEventListener('click', () => {
    triggerHaptic(8);
    resetWalletForm();
    setWalletModalTab('list');
  });
  $('wallet-form').addEventListener('submit', handleWalletSubmit);

  $('wallet-color-picker').addEventListener('click', (e) => {
    const btn = e.target.closest('.wallet-color-swatch');
    if (btn) {
      triggerHaptic(8);
      selectWalletColor(btn.dataset.color);
    }
  });

  $('wallet-custom-color-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic(8);
    openColorPopover('wallet', e.currentTarget);
  });

  $('category-custom-color-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic(8);
    openColorPopover('category', e.currentTarget);
  });

  $('wallet-initial-balance-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    openWalletKeypad('initial');
  });

  $('wallet-threshold-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    openWalletKeypad('threshold');
  });

  $('wallet-keypad')?.addEventListener('click', (e) => {
    const keyBtn = e.target.closest('.keypad-key[data-wallet-key]');
    if (keyBtn) handleWalletKeypadInput(keyBtn.dataset.walletKey);
  });

  const spectrumBox = $('color-spectrum-box');
  let isDraggingSpectrum = false;
  const updateSpectrumFromPointer = (clientX, clientY) => {
    if (!spectrumBox) return;
    const rect = spectrumBox.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    state.colorHsv.s = s;
    state.colorHsv.v = v;
    syncSpectrumVisuals(true);
  };

  spectrumBox?.addEventListener('pointerdown', (e) => {
    isDraggingSpectrum = true;
    spectrumBox.setPointerCapture?.(e.pointerId);
    updateSpectrumFromPointer(e.clientX, e.clientY);
  });

  spectrumBox?.addEventListener('pointermove', (e) => {
    if (!isDraggingSpectrum) return;
    updateSpectrumFromPointer(e.clientX, e.clientY);
  });

  spectrumBox?.addEventListener('pointerup', () => {
    isDraggingSpectrum = false;
  });

  $('color-hue-slider')?.addEventListener('input', (e) => {
    state.colorHsv.h = Number(e.target.value) || 0;
    syncSpectrumVisuals(true);
  });

  $('color-popover-hex')?.addEventListener('input', (e) => {
    const norm = normalizeHexColor(e.target.value);
    if (norm) {
      state.colorHsv = hexToHsv(norm);
      syncSpectrumVisuals(false);
    }
  });

  $('color-popover-hex')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (applyColorToTarget(e.target.value)) triggerHaptic(8);
    }
  });

  $('color-popover-apply')?.addEventListener('click', () => {
    const hex = $('color-popover-hex')?.value;
    if (applyColorToTarget(hex)) {
      triggerHaptic(8);
    } else {
      showToast('Enter a valid hex code like #30d158');
    }
  });

  $('wallet-list').addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-wallet]');
    if (editBtn) {
      triggerHaptic(8);
      startEditWallet(editBtn.dataset.editWallet);
      return;
    }
    const delBtn = e.target.closest('[data-delete-wallet]');
    if (delBtn) {
      openDeleteWalletModal(delBtn.dataset.deleteWallet);
    }
  });

  $('cancel-delete-wallet')?.addEventListener('click', closeDeleteWalletModal);
  $('close-delete-wallet-modal')?.addEventListener('click', closeDeleteWalletModal);
  $('confirm-delete-wallet')?.addEventListener('click', confirmDeleteWallet);

  $('openTransaction').addEventListener('click', () => {
    triggerHaptic(8);
    openTransactionModal();
  });
  $('closeModal').addEventListener('click', closeTransactionModal);
  $('cancelModal').addEventListener('click', closeTransactionModal);
  $('transactionForm').addEventListener('submit', handleTransactionSubmit);

  // Horizontal wallet chip strips for Account / From Account / To Account
  $('tx-account-strip')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.tx-wallet-chip[data-tx-wallet-id]');
    if (!chip) return;
    triggerHaptic(8);
    populateTransactionAccounts(chip.dataset.txWalletId);
  });

  $('tx-to-account-strip')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.tx-wallet-chip[data-tx-wallet-id]');
    if (!chip) return;
    triggerHaptic(8);
    const dstId = Number(chip.dataset.txWalletId);
    $('tx-to-account').value = String(dstId);
    const accounts = getEffectiveAccounts().filter((a) => a.id !== Number($('tx-account').value));
    renderTxWalletStrip($('tx-to-account-strip'), accounts, dstId);
  });

  ['tx-account-strip', 'tx-to-account-strip'].forEach((id) => {
    const strip = $(id);
    strip?.addEventListener('wheel', (e) => {
      if (strip.scrollWidth <= strip.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        strip.scrollLeft += e.deltaY;
      }
    }, { passive: false });
  });

  // Quick date chips & custom dark-mode calendar popover
  $('tx-date-picker-wrap')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.date-chip');
    if (chip) {
      triggerHaptic(8);
      const mode = chip.dataset.dateChip;
      if (mode === 'today') {
        setTransactionDate(getLocalIsoDate(0));
        toggleCalendarPopover(false);
      } else if (mode === 'yesterday') {
        setTransactionDate(getLocalIsoDate(-1));
        toggleCalendarPopover(false);
      } else if (mode === 'custom') {
        toggleCalendarPopover();
      }
      return;
    }

    const dayBtn = e.target.closest('.calendar-day[data-cal-date]');
    if (dayBtn) {
      triggerHaptic(8);
      setTransactionDate(dayBtn.dataset.calDate);
      toggleCalendarPopover(false);
    }
  });
  $('cal-prev-month')?.addEventListener('click', () => shiftCalendarMonth(-1));
  $('cal-next-month')?.addEventListener('click', () => shiftCalendarMonth(1));

  // Backdrop click closes any open modal
  ['settle-debt-modal', 'debt-modal', 'delete-tx-modal', 'export-confirm-modal', 'delete-wallet-modal', 'modalBackdrop', 'wallet-modal', 'category-modal', 'profile-modal'].forEach((id) => {
    $(id)?.addEventListener('click', (e) => {
      if (e.target === $(id)) {
        if (id === 'delete-tx-modal') closeDeleteTxModal();
        else if (id === 'export-confirm-modal') closeExportConfirmModal();
        else closeModalElement(id);
      }
    });
  });

  $('cancel-export-confirm')?.addEventListener('click', closeExportConfirmModal);
  $('close-export-confirm')?.addEventListener('click', closeExportConfirmModal);
  $('confirm-export-btn')?.addEventListener('click', confirmExportAction);

  $('cancel-delete-tx')?.addEventListener('click', closeDeleteTxModal);
  $('close-delete-tx-modal')?.addEventListener('click', closeDeleteTxModal);
  $('continue-delete-tx')?.addEventListener('click', () => {
    triggerHaptic(8);
    setDeleteTxStep(2);
  });
  $('back-delete-tx')?.addEventListener('click', () => {
    triggerHaptic(8);
    setDeleteTxStep(1);
  });
  $('confirm-delete-tx')?.addEventListener('click', confirmDeleteTx);

  // Keypad tap-to-toggle, key clicks & direct input sync
  $('tx-amount-display')?.addEventListener('click', () => {
    triggerHaptic(8);
    toggleKeypad();
  });
  $('tx-keypad')?.addEventListener('click', (e) => {
    const keyBtn = e.target.closest('.keypad-key');
    if (!keyBtn) return;
    handleKeypadInput(keyBtn.dataset.key);
  });

  $('transactionAmount')?.addEventListener('input', (e) => {
    const val = e.target.value;
    if (/^\d*(\.\d{0,2})?$/.test(val)) {
      state.keypadValue = val;
      const display = $('tx-amount-display');
      if (display) display.textContent = formatKeypadDisplay(val);
    }
  });

  // Global keyboard shortcuts: Escape closes modals/sidebar; digits drive keypad
  document.addEventListener('keydown', (e) => {
    const openBackdrop = getOpenModalBackdrop();
    if (e.key === 'Escape') {
      const colorPopover = $('shared-color-popover');
      if (colorPopover && !colorPopover.classList.contains('hidden')) {
        e.preventDefault();
        closeColorPopover();
        return;
      }
      const debtCalPopover = $('debt-calendar-popover');
      if (debtCalPopover && !debtCalPopover.classList.contains('hidden')) {
        e.preventDefault();
        toggleDebtCalendarPopover(false);
        $('debt-due-date-btn')?.focus();
        return;
      }
      const calPopover = $('tx-calendar-popover');
      if (calPopover && !calPopover.classList.contains('hidden')) {
        e.preventDefault();
        toggleCalendarPopover(false);
        $('tx-date-custom-btn')?.focus();
        return;
      }
      const emojiPopover = $('category-emoji-popover');
      if (emojiPopover && !emojiPopover.classList.contains('hidden')) {
        e.preventDefault();
        toggleEmojiPopover(false);
        $('category-emoji-trigger')?.focus();
        return;
      }
      const historyWalletPopover = $('history-wallet-popover');
      if (historyWalletPopover && !historyWalletPopover.classList.contains('hidden')) {
        e.preventDefault();
        toggleHistoryWalletPopover(false);
        $('history-wallet-filter-btn')?.focus();
        return;
      }
      const syncStatusPopover = $('sync-status-popover');
      if (syncStatusPopover && !syncStatusPopover.classList.contains('hidden')) {
        e.preventDefault();
        toggleSyncStatusPopover(false);
        $('sync-status-btn')?.focus();
        return;
      }
      if (openBackdrop) {
        e.preventDefault();
        if (openBackdrop.id === 'delete-tx-modal') closeDeleteTxModal();
        else if (openBackdrop.id === 'export-confirm-modal') closeExportConfirmModal();
        else closeModalElement(openBackdrop.id);
      } else if ($('sidebar')?.classList.contains('open')) {
        toggleSidebar(false);
      }
      return;
    }

    const isTxOpen = !$('modalBackdrop')?.classList.contains('hidden');
    const isDebtOpen = !$('debt-modal')?.classList.contains('hidden');
    const isWalletKeypadOpen = !$('wallet-modal')?.classList.contains('hidden') && !$('wallet-keypad')?.classList.contains('hidden');
    if (!isTxOpen && !isDebtOpen && !isWalletKeypadOpen) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA') {
      if (document.activeElement?.id !== 'transactionAmount' && document.activeElement?.id !== 'debt-amount') return;
    }
    const handler = isDebtOpen
      ? handleDebtKeypadInput
      : (isWalletKeypadOpen ? handleWalletKeypadInput : handleKeypadInput);
    if (/^\d$/.test(e.key) || e.key === '.') {
      e.preventDefault();
      handler(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handler('backspace');
    } else if (e.key === 'Delete') {
      e.preventDefault();
      handler('clear');
    }
  });

  document.querySelectorAll('.type-option').forEach((btn) => {
    btn.addEventListener('click', () => setTransactionType(btn.dataset.type));
  });

  $('periodSelect').addEventListener('change', () => renderBarChart(getScopedTransactions(getEffectiveTransactions())));
  $('searchInput').addEventListener('input', () => {
    state.visibleTxLimit = 15;
    renderTransactionsTable(getScopedTransactions(getEffectiveTransactions()));
  });
  $('typeFilter').addEventListener('change', () => {
    state.visibleTxLimit = 15;
    renderTransactionsTable(getScopedTransactions(getEffectiveTransactions()));
  });

  $('history-wallet-filter-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic(8);
    toggleHistoryWalletPopover();
  });

  $('history-wallet-popover')?.addEventListener('change', (e) => {
    const input = e.target.closest('input[data-wallet-filter]');
    if (!input) return;
    triggerHaptic(8);
    const val = input.dataset.walletFilter;
    const accounts = getEffectiveAccounts();
    if (val === 'all') {
      state.historyWalletIds = [];
    } else {
      const idNum = Number(val);
      const next = new Set(state.historyWalletIds.map(Number));
      if (input.checked) {
        next.add(idNum);
      } else {
        next.delete(idNum);
      }
      if (accounts.length > 0 && next.size >= accounts.length) {
        state.historyWalletIds = [];
      } else {
        state.historyWalletIds = Array.from(next);
      }
    }
    state.visibleTxLimit = 15;
    renderHistoryWalletPopover(accounts);
    renderTransactionsTable(getScopedTransactions(getEffectiveTransactions()));
  });

  window.addEventListener('resize', () => {
    positionHistoryWalletPopover();
    positionSyncStatusPopover();
  });

  $('sync-status-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic(8);
    toggleSyncStatusPopover();
  });

  document.addEventListener('click', (e) => {
    const syncWrap = $('sync-status-wrap');
    const syncPopover = $('sync-status-popover');
    if (syncWrap && syncPopover && !syncPopover.classList.contains('hidden') && !syncWrap.contains(e.target)) {
      toggleSyncStatusPopover(false);
    }

    const wrap = $('history-wallet-filter-wrap');
    const popover = $('history-wallet-popover');
    if (!wrap || !popover || popover.classList.contains('hidden')) return;
    if (!wrap.contains(e.target)) {
      toggleHistoryWalletPopover(false);
    }
  });

  $('tx-show-more-btn')?.addEventListener('click', () => {
    triggerHaptic(8);
    state.visibleTxLimit += 15;
    renderTransactionsTable(getScopedTransactions(getEffectiveTransactions()));
  });

  $('history-export-csv-btn')?.addEventListener('click', () => requestExport('csv'));
  $('history-export-pdf-btn')?.addEventListener('click', () => requestExport('pdf'));

  $('transactionRows').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-tx]');
    if (!delBtn) return;
    openDeleteTxModal(delBtn.dataset.deleteTx);
  });

  $('mobile-bottom-nav').addEventListener('click', (e) => {
    const item = e.target.closest('.mobile-nav-item');
    if (!item) return;
    triggerHaptic(8);
    const action = item.dataset.mobileNav;

    if (action === 'add') {
      openTransactionModal();
      return;
    }
    if (action === 'themes') {
      const isOpen = $('sidebar')?.classList.contains('open');
      toggleSidebar(!isOpen);
      return;
    }

    document.querySelectorAll('.mobile-nav-item').forEach((el) => el.classList.remove('active'));
    item.classList.add('active');

    setActiveView('overview');
    const targetMap = {
      overview: 'overview',
      wallets: 'wallets',
      history: 'transactions'
    };
    const target = $(targetMap[action]);
    if (target) {
      requestAnimationFrame(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  });

  window.addEventListener('online', () => {
    state.isOffline = false;
    syncAndRefresh();
  });

  window.addEventListener('offline', () => {
    state.isOffline = true;
    updateSyncBadge();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine && state.pendingTxns.length > 0) {
      syncAndRefresh();
    }
  });
}

function prewarmBackend() {
  if (!navigator.onLine) return;
  fetch(`${API_BASE}/`, { mode: 'no-cors' }).catch(() => {});
}

function init() {
  prewarmBackend();
  applyThemeAndAccent(
    state.user?.themeMode || state.theme,
    state.user?.accentColor || state.accent
  );
  applySidebarState();
  deduplicatePendingQueue();
  bindEvents();

  window.addEventListener('resize', applySidebarState);

  if (state.token) {
    showAppShell();
    syncAndRefresh();
  } else {
    showAuthView();
  }
}

init();
