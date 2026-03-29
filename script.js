/* ╔══════════════════════════════════════════════════════════╗
   ║   BHAIYA RESTAURANT – SCRIPT.JS                         ║
   ║   All App Logic: Admin, Booking, Cart, Bills, PDF        ║
   ╚══════════════════════════════════════════════════════════╝ */

'use strict';

/* ═══════════════════════════════════════════
   CONSTANTS & STATE
═══════════════════════════════════════════ */
const ADMIN_PASS_KEY       = 'br_admin_pass';
const MENU_KEY             = 'br_menu';
const KM_PRICE_KEY         = 'br_km_price';
const UPI_KEY              = 'br_upi';
const HALL_HOUR_KEY        = 'br_hall_hour';
const HALL_PERSON_KEY      = 'br_hall_person';
const FOOD_OPEN_KEY        = 'br_food_open';
const HALL_OPEN_KEY        = 'br_hall_open';
const HALL_BOOKINGS_KEY    = 'br_hall_bookings';
const FOOD_ORDERS_KEY      = 'br_food_orders';
const HALL_HISTORY_KEY     = 'br_hall_history';
const MAX_MENU_ITEMS       = 200;
const MAX_KM               = 10;
const MAX_CABINS_PER_DAY   = 3;

// Runtime state
let isAdminLoggedIn  = false;
let cart             = {};         // { itemId: quantity }
let editingItemId    = null;
let selectedCategory = 'All';
let currentFoodBill  = null;
let currentHallBill  = null;

// Cached state from backend
let cachedSettings = {
  kmPrice: 20, upi: '', hallHourRate: 0, hallPersonRate: 0,
  foodOpen: true, hallOpen: true, adminPass: 'admin123'
};
let cachedMenu = [];
let cachedFoodOrders = [];
let cachedHallBookings = [];

async function fetchAllData() {
  try {
    const [settingsRes, menuRes, foodRes, hallRes] = await Promise.all([
      fetch('/api/settings').then(r => r.json()).catch(() => ({})),
      fetch('/api/menu').then(r => r.json()).catch(() => []),
      fetch('/api/food-orders').then(r => r.json()).catch(() => []),
      fetch('/api/hall-bookings').then(r => r.json()).catch(() => [])
    ]);
    if (settingsRes && !settingsRes.error) cachedSettings = { ...cachedSettings, ...settingsRes };
    if (Array.isArray(menuRes)) cachedMenu = menuRes;
    if (Array.isArray(foodRes)) cachedFoodOrders = foodRes;
    if (Array.isArray(hallRes)) cachedHallBookings = hallRes;
  } catch (e) {
    console.error('API fetch error:', e);
  }
}

async function updateSettingsAPI(updates) {
  cachedSettings = { ...cachedSettings, ...updates };
  try {
    await fetch('/api/settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
  } catch (e) {
    console.error('Error updating settings', e);
  }
}

function getMenuItems()      { return cachedMenu; }
function getKmPrice()        { return cachedSettings.kmPrice; }
function getUPI()            { return cachedSettings.upi; }
function getAdminPass()      { return cachedSettings.adminPass || 'admin123'; }
function getHallHourRate()   { return cachedSettings.hallHourRate; }
function getHallPersonRate() { return cachedSettings.hallPersonRate; }
function isFoodOpen()        { return cachedSettings.foodOpen; }
function isHallOpen()        { return cachedSettings.hallOpen; }
function getHallBookings()   { return cachedHallBookings; }
function getFoodOrders()     { return cachedFoodOrders; }
function getHallHistory()    { return cachedHallBookings; } // using same array for history

/* ═══════════════════════════════════════════
   INITIALISE
═══════════════════════════════════════════ */
/* ═══════════════════════════════════════════
   INITIALISE
═══════════════════════════════════════════ */
async function init() {
  await fetchAllData();
  updateStatusTags();
  showPage('home');
}

/* ═══════════════════════════════════════════
   PAGE ROUTING
═══════════════════════════════════════════ */
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById('page-' + name);
  if (target) target.classList.add('active');

  // Per-page initialisation
  switch (name) {
    case 'home':
      updateStatusTags();
      break;
    case 'admin-dashboard':
      if (!isAdminLoggedIn) { showPage('admin-login'); return; }
      loadAdminDashboard();
      break;
    case 'user-home':
      loadUserHome();
      break;
    case 'food-booking':
      if (!isFoodOpen()) { showToast('❌ Food booking is currently closed.'); showPage('user-home'); return; }
      loadFoodBooking();
      break;
    case 'hall-booking':
      if (!isHallOpen()) { showToast('❌ Hall booking is currently closed.'); showPage('user-home'); return; }
      loadHallBooking();
      break;
    case 'bill-food':
    case 'bill-hall':
      break;
  }

  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ═══════════════════════════════════════════
   NAVBAR
═══════════════════════════════════════════ */
function toggleNav() {
  document.getElementById('navLinks').classList.toggle('open');
}

function updateNavForAdmin(loggedIn) {
  const adminBtn  = document.getElementById('navAdmin');
  const logoutBtn = document.getElementById('navLogout');
  if (loggedIn) {
    adminBtn.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
  } else {
    adminBtn.classList.remove('hidden');
    logoutBtn.classList.add('hidden');
  }
}

/* ═══════════════════════════════════════════
   STATUS TAGS (HOME PAGE)
═══════════════════════════════════════════ */
function updateStatusTags() {
  setStatusTag('foodStatusTag',  isFoodOpen());
  setStatusTag('hallStatusTag',  isHallOpen());
  setStatusTag('foodStatusUser', isFoodOpen());
  setStatusTag('hallStatusUser', isHallOpen());
}

function setStatusTag(id, isOpen) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = isOpen ? '✅ Open' : '🚫 Closed';
  el.className = 'service-tag ' + (isOpen ? 'tag-open' : 'tag-closed');
}

/* ═══════════════════════════════════════════
   ADMIN AUTH
═══════════════════════════════════════════ */
function adminLogin() {
  const pass  = document.getElementById('adminPassInput').value.trim();
  const saved = getAdminPass();
  const errEl = document.getElementById('loginError');

  if (pass === saved) {
    isAdminLoggedIn = true;
    errEl.classList.add('hidden');
    document.getElementById('adminPassInput').value = '';
    updateNavForAdmin(true);
    showPage('admin-dashboard');
    showToast('✅ Logged in as Admin');
  } else {
    errEl.classList.remove('hidden');
  }
}

function adminLogout() {
  isAdminLoggedIn = false;
  updateNavForAdmin(false);
  showPage('home');
  showToast('👋 Logged out');
}

/* ═══════════════════════════════════════════
   ADMIN DASHBOARD – TAB SWITCHING
═══════════════════════════════════════════ */
function switchAdminTab(name) {
  ['food', 'hall', 'history'].forEach(t => {
    const btn  = document.getElementById('tab' + cap(t) + 'Btn');
    const pane = document.getElementById('admin' + cap(t) + 'Tab');
    const active = t === name;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active);
    pane.classList.toggle('active', active);
  });

  if (name === 'history') renderAdminHistory();
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/* ═══════════════════════════════════════════
   LOAD ADMIN DASHBOARD
═══════════════════════════════════════════ */
function loadAdminDashboard() {
  // Food toggle
  const foodChk = document.getElementById('foodBookingChk');
  foodChk.checked = isFoodOpen();
  updateFoodStatusText();

  // Hall toggle
  const hallChk = document.getElementById('hallBookingChk');
  hallChk.checked = isHallOpen();
  updateHallStatusText();

  // KM price
  const kmP = getKmPrice();
  document.getElementById('kmPriceInput').value = kmP;
  document.getElementById('kmPriceDisplay').textContent = `Current: ₹${kmP}/KM`;

  // UPI
  const upi = getUPI();
  document.getElementById('upiInput').value = upi;
  document.getElementById('upiDisplay').textContent = upi || 'Not set';

  // Hall rates
  const hr = getHallHourRate();
  const pr = getHallPersonRate();
  document.getElementById('hallHourRateInput').value   = hr || '';
  document.getElementById('hallPersonRateInput').value = pr || '';
  updateHallRateDisplay();

  // Menu
  renderMenuAdmin();
  updateMenuCount();

  // Hall bookings
  renderHallBookingsAdmin();
}

/* ═══════════════════════════════════════════
   FOOD BOOKING TOGGLE (ADMIN)
═══════════════════════════════════════════ */
function toggleFoodBooking() {
  const isOpen = document.getElementById('foodBookingChk').checked;
  updateSettingsAPI({ foodOpen: isOpen });
  updateFoodStatusText();
  updateStatusTags();
  showToast(isOpen ? '✅ Food Booking OPENED' : '🚫 Food Booking CLOSED');
}

function updateFoodStatusText() {
  const el = document.getElementById('foodStatusText');
  const open = isFoodOpen();
  el.textContent = open ? '✅ Food booking is currently OPEN' : '🚫 Food booking is currently CLOSED';
  el.className   = 'status-text ' + (open ? 'text-open' : 'text-closed');
}

/* ═══════════════════════════════════════════
   HALL BOOKING TOGGLE (ADMIN)
═══════════════════════════════════════════ */
function toggleHallBooking() {
  const isOpen = document.getElementById('hallBookingChk').checked;
  updateSettingsAPI({ hallOpen: isOpen });
  updateHallStatusText();
  updateStatusTags();
  showToast(isOpen ? '✅ Hall Booking OPENED' : '🚫 Hall Booking CLOSED');
}

function updateHallStatusText() {
  const el = document.getElementById('hallStatusText');
  const open = isHallOpen();
  el.textContent = open ? '✅ Hall booking is currently OPEN' : '🚫 Hall booking is currently CLOSED';
  el.className   = 'status-text ' + (open ? 'text-open' : 'text-closed');
}

/* ═══════════════════════════════════════════
   KM PRICE (ADMIN)
═══════════════════════════════════════════ */
function saveKmPrice() {
  const val = parseFloat(document.getElementById('kmPriceInput').value);
  if (!val || val <= 0) { showToast('❌ Enter a valid KM price'); return; }
  updateSettingsAPI({ kmPrice: val });
  document.getElementById('kmPriceDisplay').textContent = `Current: ₹${val}/KM`;
  showToast(`✅ KM Price saved: ₹${val}/KM`);
}

/* ═══════════════════════════════════════════
   UPI / PAYMENT (ADMIN)
═══════════════════════════════════════════ */
function saveUPI() {
  const val = document.getElementById('upiInput').value.trim();
  if (!val) { showToast('❌ Enter UPI/payment details'); return; }
  updateSettingsAPI({ upi: val });
  document.getElementById('upiDisplay').textContent = val;
  showToast('✅ Payment details saved');
}

/* ═══════════════════════════════════════════
   HALL RATES (ADMIN)
═══════════════════════════════════════════ */
function saveHallRates() {
  const hr = parseFloat(document.getElementById('hallHourRateInput').value) || 0;
  const pr = parseFloat(document.getElementById('hallPersonRateInput').value) || 0;
  updateSettingsAPI({ hallHourRate: hr, hallPersonRate: pr });
  updateHallRateDisplay();
  showToast('✅ Hall rates saved');
}

function updateHallRateDisplay() {
  const hr = getHallHourRate();
  const pr = getHallPersonRate();
  const el = document.getElementById('hallRateDisplay');
  const parts = [];
  if (hr > 0) parts.push(`₹${hr}/hour`);
  if (pr > 0) parts.push(`₹${pr}/person`);
  el.textContent = parts.length ? 'Rates: ' + parts.join(' | ') : 'No rates set';
}

/* ═══════════════════════════════════════════
   MENU MANAGEMENT (ADMIN)
═══════════════════════════════════════════ */
async function addMenuItem() {
  const name  = document.getElementById('itemNameInput').value.trim();
  const price = parseFloat(document.getElementById('itemPriceInput').value);
  const cat   = document.getElementById('itemCatInput').value;
  const errEl = document.getElementById('menuAddError');

  errEl.classList.add('hidden');

  if (!name)       { showErr(errEl, 'Please enter item name'); return; }
  if (!price || price <= 0) { showErr(errEl, 'Please enter a valid price'); return; }

  const items = getMenuItems();
  if (items.length >= MAX_MENU_ITEMS) {
    showErr(errEl, `Maximum ${MAX_MENU_ITEMS} items allowed.`); return;
  }

  const newItem = {
    id:       'item_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    price,
    discount: 0,       // percent
    category: cat
  };

  try {
    const res = await fetch('/api/menu', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem)
    });
    if (res.ok) {
      cachedMenu.push(await res.json());
      // Clear inputs
      document.getElementById('itemNameInput').value  = '';
      document.getElementById('itemPriceInput').value = '';

      renderMenuAdmin();
      updateMenuCount();
      showToast(`✅ "${name}" added to menu`);
    }
  } catch(e) { console.error(e); }
}

function renderMenuAdmin() {
  const searchVal = (document.getElementById('menuSearchInput')?.value || '').toLowerCase();
  const items     = getMenuItems().filter(i =>
    i.name.toLowerCase().includes(searchVal) ||
    i.category.toLowerCase().includes(searchVal)
  );

  const container = document.getElementById('adminMenuList');
  if (!items.length) { container.innerHTML = '<p class="empty-state">No menu items yet.</p>'; return; }

  container.innerHTML = items.map(item => {
    const finalPrice = discountedPrice(item);
    const hasDisc    = item.discount > 0;
    return `
      <div class="menu-admin-item" id="menuRow_${item.id}">
        <div class="item-info">
          <div class="item-name">${escHtml(item.name)}</div>
          <div class="item-cat">${escHtml(item.category)}</div>
        </div>
        <div class="item-price-display">
          ${hasDisc ? `<div class="item-price-original">₹${item.price}</div>` : ''}
          <div class="item-price-final">
            ₹${finalPrice}
            ${hasDisc ? `<span class="item-discount-badge">-${item.discount}%</span>` : ''}
          </div>
        </div>
        <div class="item-actions">
          <button class="btn-edit" onclick="openEditModal('${item.id}')" id="editBtn_${item.id}">Edit</button>
          <button class="btn-danger" onclick="deleteMenuItem('${item.id}')" id="delBtn_${item.id}">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function updateMenuCount() {
  const count = getMenuItems().length;
  document.getElementById('menuCountText').textContent = `${count} / ${MAX_MENU_ITEMS} items`;
}

async function deleteMenuItem(id) {
  if (!confirm('Delete this menu item?')) return;
  try {
    const res = await fetch(`/api/menu/${id}`, { method: 'DELETE' });
    if (res.ok) {
      cachedMenu = cachedMenu.filter(i => i.id !== id);
      renderMenuAdmin();
      updateMenuCount();
      showToast('🗑️ Item deleted');
    }
  } catch(e) { console.error(e); }
}

/* ── EDIT MODAL ── */
function openEditModal(id) {
  const items = getMenuItems();
  const item  = items.find(i => i.id === id);
  if (!item) return;

  editingItemId = id;
  document.getElementById('editItemName').value    = item.name;
  document.getElementById('editItemPrice').value   = item.price;
  document.getElementById('editItemDiscount').value = item.discount || 0;
  document.getElementById('editItemCat').value     = item.category;
  document.getElementById('editModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('editModal').classList.add('hidden');
  editingItemId = null;
}

function closeEditModal(e) {
  if (e.target === document.getElementById('editModal')) closeModal();
}

async function saveEditItem() {
  const index = cachedMenu.findIndex(i => i.id === editingItemId);
  if (index === -1) return;

  const name     = document.getElementById('editItemName').value.trim();
  const price    = parseFloat(document.getElementById('editItemPrice').value);
  const discount = parseFloat(document.getElementById('editItemDiscount').value) || 0;
  const cat      = document.getElementById('editItemCat').value;

  if (!name || !price || price <= 0) {
    showToast('❌ Enter valid name and price'); return;
  }

  const updatedBlock = { name, price, discount: Math.min(100, Math.max(0, discount)), category: cat };

  try {
    const res = await fetch(`/api/menu/${editingItemId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedBlock)
    });
    if (res.ok) {
      cachedMenu[index] = { ...cachedMenu[index], ...updatedBlock };
      closeModal();
      renderMenuAdmin();
      showToast(`✅ "${name}" updated`);
    }
  } catch(e) { console.error(e); }
}

function discountedPrice(item) {
  if (!item.discount) return item.price;
  return Math.round(item.price * (1 - item.discount / 100));
}

/* ═══════════════════════════════════════════
   HALL BOOKINGS ADMIN VIEW
═══════════════════════════════════════════ */
function renderHallBookingsAdmin() {
  const dateFilter = document.getElementById('hallDateFilter')?.value || '';
  let bookings     = getHallBookings();

  if (dateFilter) {
    bookings = bookings.filter(b => b.date === dateFilter);
  }

  const container = document.getElementById('adminHallBookingList');
  if (!bookings.length) {
    container.innerHTML = '<p class="empty-state">No bookings found.</p>';
    return;
  }

  container.innerHTML = bookings.map(b => {
    const extraHtml = b.extraCharge
      ? `<p>⚡ Extra: ₹${b.extraCharge} (${escHtml(b.extraNote || '')})</p>`
      : '';
    return `
      <div class="hall-booking-item">
        <div class="hall-booking-info">
          <strong>${escHtml(b.name)} – ${escHtml(b.functionName)}</strong>
          <p>📅 ${b.date} | ⏰ ${b.startTime} – ${b.endTime}</p>
          <p>📞 ${escHtml(b.phone)} | 👥 ${b.members} guests | Cabin ${b.cabin}</p>
          <p>ID: <code>${b.id}</code></p>
          ${extraHtml}
        </div>
        <div class="hall-booking-amount">₹${b.totalAmount}</div>
      </div>
    `;
  }).join('');
}

/* ═══════════════════════════════════════════
   EXTRA CHARGE (ADMIN)
═══════════════════════════════════════════ */
async function applyExtraCharge() {
  const bookingId = document.getElementById('extraBookingIdInput').value.trim();
  const charge    = parseFloat(document.getElementById('extraChargeInput').value) || 0;
  const note      = document.getElementById('extraChargeNoteInput').value.trim();
  const errEl     = document.getElementById('extraChargeError');

  errEl.classList.add('hidden');

  if (!bookingId) { showErr(errEl, 'Enter a booking ID'); return; }
  if (charge <= 0) { showErr(errEl, 'Enter a valid charge amount'); return; }

  const hb = cachedHallBookings;
  const idx = hb.findIndex(b => b.id === bookingId);
  if (idx === -1) { showErr(errEl, 'Booking ID not found'); return; }

  const updatedData = {
    extraCharge: (hb[idx].extraCharge || 0) + charge,
    extraNote: note,
    totalAmount: (hb[idx].totalAmount || 0) + charge
  };

  try {
    const res = await fetch(`/api/hall-bookings/${bookingId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedData)
    });
    if (res.ok) {
      hb[idx] = await res.json();
      document.getElementById('extraBookingIdInput').value = '';
      document.getElementById('extraChargeInput').value    = '';
      document.getElementById('extraChargeNoteInput').value = '';
      renderHallBookingsAdmin();
      showToast(`✅ Extra charge ₹${charge} applied to booking ${bookingId}`);
    }
  } catch(e) { console.error(e); }
}

/* ═══════════════════════════════════════════
   ADMIN HISTORY
═══════════════════════════════════════════ */
function renderAdminHistory() {
  // Food orders
  const orders    = getFoodOrders();
  const foodEl    = document.getElementById('adminFoodHistory');
  if (!orders.length) {
    foodEl.innerHTML = '<p class="empty-state">No food orders yet.</p>';
  } else {
    foodEl.innerHTML = orders.slice().reverse().map(o => `
      <div class="history-item">
        <h4>${escHtml(o.name)} – ₹${o.grandTotal}</h4>
        <p>📞 ${o.phone} | 📍 ${escHtml(o.location)} | 🗓️ ${o.date}</p>
        <p>Items: ${o.items.map(i => `${escHtml(i.name)} ×${i.qty}`).join(', ')}</p>
      </div>
    `).join('');
  }

  // Hall history
  const hallHistory = getHallHistory();
  const hallEl      = document.getElementById('adminHallHistory');
  if (!hallHistory.length) {
    hallEl.innerHTML = '<p class="empty-state">No hall bookings yet.</p>';
  } else {
    hallEl.innerHTML = hallHistory.slice().reverse().map(b => `
      <div class="history-item">
        <h4>${escHtml(b.name)} – ${escHtml(b.functionName)} – ₹${b.totalAmount}</h4>
        <p>📅 ${b.date} | ⏰ ${b.startTime}–${b.endTime} | Cabin ${b.cabin} | 👥 ${b.members} guests</p>
        <p>ID: ${b.id}</p>
      </div>
    `).join('');
  }
}

/* ═══════════════════════════════════════════
   USER HOME
═══════════════════════════════════════════ */
function loadUserHome() {
  updateStatusTags();
}

function checkAndGoFood()     { checkAndGoFoodUser(); }
function checkAndGoHall()     { checkAndGoHallUser(); }

function checkAndGoFoodUser() {
  if (!isFoodOpen()) {
    showToast('🚫 Food booking is currently closed. Please try later.');
    return;
  }
  showPage('food-booking');
}

function checkAndGoHallUser() {
  if (!isHallOpen()) {
    showToast('🚫 Hall booking is currently closed. Please try later.');
    return;
  }
  showPage('hall-booking');
}

/* ═══════════════════════════════════════════
   FOOD BOOKING – USER
═══════════════════════════════════════════ */
function loadFoodBooking() {
  selectedCategory = 'All';
  renderCategoryTabs();
  renderUserMenu();
  renderCart();
}

/* ── CATEGORY TABS ── */
function renderCategoryTabs() {
  const items      = getMenuItems();
  const categories = ['All', ...new Set(items.map(i => i.category))];
  const container  = document.getElementById('categoryTabs');

  container.innerHTML = categories.map(cat => `
    <button class="cat-tab ${cat === selectedCategory ? 'active' : ''}"
      onclick="selectCategory('${escHtml(cat)}')" id="catTab_${cat.replace(/[^a-z0-9]/gi,'_')}">
      ${escHtml(cat)}
    </button>
  `).join('');
}

function selectCategory(cat) {
  selectedCategory = cat;
  renderCategoryTabs();
  renderUserMenu();
}

/* ── USER MENU ── */
function renderUserMenu() {
  const search = (document.getElementById('userMenuSearch')?.value || '').toLowerCase();
  let items    = getMenuItems();

  if (selectedCategory !== 'All') {
    items = items.filter(i => i.category === selectedCategory);
  }

  if (search) {
    items = items.filter(i =>
      i.name.toLowerCase().includes(search) ||
      i.category.toLowerCase().includes(search)
    );
  }

  const container = document.getElementById('userMenuList');

  if (!items.length) {
    container.innerHTML = '<p class="empty-state">No items found.</p>';
    return;
  }

  container.innerHTML = items.map(item => {
    const fp  = discountedPrice(item);
    const qty = cart[item.id] || 0;
    return `
      <div class="user-menu-item" id="userItem_${item.id}">
        <div class="user-item-info">
          <div class="user-item-name">${escHtml(item.name)}</div>
          <div class="user-item-cat">${escHtml(item.category)}</div>
        </div>
        <div class="user-item-price">
          ${item.discount > 0 ? `<span style="text-decoration:line-through;font-size:.75rem;color:#6b7280;margin-right:4px">₹${item.price}</span>` : ''}
          ₹${fp}
        </div>
        <div class="qty-control">
          <button class="qty-btn" onclick="changeQty('${item.id}', -1)" id="qminus_${item.id}" aria-label="Decrease">−</button>
          <span class="qty-value" id="qty_${item.id}">${qty}</span>
          <button class="qty-btn" onclick="changeQty('${item.id}', 1)" id="qplus_${item.id}" aria-label="Increase">+</button>
        </div>
      </div>
    `;
  }).join('');
}

function changeQty(itemId, delta) {
  const current = cart[itemId] || 0;
  const newQty  = Math.max(0, current + delta);

  if (newQty === 0) {
    delete cart[itemId];
  } else {
    cart[itemId] = newQty;
  }

  // Update qty display without full re-render for performance
  const qtyEl = document.getElementById('qty_' + itemId);
  if (qtyEl) qtyEl.textContent = newQty;

  renderCart();
}

/* ── CART ── */
function renderCart() {
  const items   = getMenuItems();
  const cartIds = Object.keys(cart).filter(id => cart[id] > 0);

  const summaryCard = document.getElementById('cartSummaryCard');
  const cartItemsEl = document.getElementById('cartItems');
  const distance    = parseFloat(document.getElementById('foodDistance')?.value) || 0;
  const kmRate      = getKmPrice();

  if (!cartIds.length) {
    summaryCard.style.display = 'none';
    return;
  }

  summaryCard.style.display = 'block';

  let foodTotal = 0;
  const cartRows = cartIds.map(id => {
    const item = items.find(i => i.id === id);
    if (!item) return '';
    const fp     = discountedPrice(item);
    const qty    = cart[id];
    const rowTotal = fp * qty;
    foodTotal   += rowTotal;
    return `
      <div class="cart-item">
        <span class="cart-item-name">${escHtml(item.name)}</span>
        <span class="cart-item-qty">×${qty}</span>
        <span class="cart-item-price">₹${rowTotal}</span>
        <button class="cart-item-remove" onclick="changeQty('${id}', -cart['${id}'] || -999)" title="Remove" id="cartRemove_${id}">✕</button>
      </div>
    `;
  }).join('');

  cartItemsEl.innerHTML = cartRows;

  const deliveryCharge = Math.round(distance * kmRate);
  const grandTotal     = foodTotal + deliveryCharge;

  document.getElementById('cartFoodTotal').textContent     = '₹' + foodTotal;
  document.getElementById('cartDistText').textContent      = distance.toFixed(1);
  document.getElementById('cartKmRate').textContent        = kmRate;
  document.getElementById('cartDeliveryCharge').textContent = '₹' + deliveryCharge;
  document.getElementById('cartGrandTotal').textContent    = '₹' + grandTotal;
}

/* Hook distance change to update cart totals */
document.addEventListener('DOMContentLoaded', () => {
  const distInput = document.getElementById('foodDistance');
  if (distInput) distInput.addEventListener('input', renderCart);
});

/* ── GENERATE FOOD BILL ── */
async function generateFoodBill() {
  const errEl = document.getElementById('foodOrderError');
  errEl.classList.add('hidden');

  const name     = document.getElementById('foodName').value.trim();
  const phone    = document.getElementById('foodPhone').value.trim();
  const location = document.getElementById('foodLocation').value.trim();
  const distance = parseFloat(document.getElementById('foodDistance').value);
  const mapLink  = document.getElementById('foodMapLink').value.trim();

  if (!name)                              { showErr(errEl, '⚠️ Please enter your name'); return; }
  if (!phone || !/^\d{10}$/.test(phone)) { showErr(errEl, '⚠️ Enter a valid 10-digit phone number'); return; }
  if (!location)                          { showErr(errEl, '⚠️ Please enter your delivery address'); return; }
  if (!distance || distance <= 0)         { showErr(errEl, '⚠️ Enter valid distance'); return; }
  if (distance > MAX_KM)                  { showErr(errEl, `⚠️ Maximum delivery distance is ${MAX_KM} KM`); return; }

  const cartIds = Object.keys(cart).filter(id => cart[id] > 0);
  if (!cartIds.length)                    { showErr(errEl, '⚠️ Please add at least one item'); return; }

  const items    = getMenuItems();
  const kmRate   = getKmPrice();
  const upi      = getUPI();
  const orderId  = 'FD' + Date.now();
  const now      = new Date();
  const dateStr  = formatDate(now);
  const timeStr  = formatTime(now);

  const orderedItems = cartIds.map(id => {
    const item = items.find(i => i.id === id);
    const fp   = discountedPrice(item);
    return { name: item.name, price: fp, qty: cart[id], total: fp * cart[id] };
  });

  const foodTotal      = orderedItems.reduce((acc, i) => acc + i.total, 0);
  const deliveryCharge = Math.round(distance * kmRate);
  const grandTotal     = foodTotal + deliveryCharge;

  currentFoodBill = {
    orderId, name, phone, location, distance, mapLink,
    items: orderedItems, foodTotal, deliveryCharge, grandTotal,
    kmRate, upi, date: dateStr, time: timeStr
  };

  try {
    const res = await fetch('/api/food-orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(currentFoodBill)
    });
    if (res.ok) {
      cachedFoodOrders.push(await res.json());
      cart = {};
      renderFoodBill(currentFoodBill);
      showPage('bill-food');
    } else {
      showErr(errEl, '⚠️ Server error creating order');
    }
  } catch(e) {
    console.error(e);
    showErr(errEl, '⚠️ Could not connect to server');
  }
}

function renderFoodBill(b) {
  const mapHtml = b.mapLink
    ? `<a class="bill-map-link" href="${escHtml(b.mapLink)}" target="_blank" rel="noopener">${escHtml(b.mapLink)}</a>`
    : 'N/A';

  const upiHtml = b.upi
    ? `<div class="bill-payment-box">
        <h4>💳 Payment Details</h4>
        <p>${escHtml(b.upi)}</p>
       </div>`
    : '';

  const rows = b.items.map(i => `
    <tr>
      <td>${escHtml(i.name)}</td>
      <td style="text-align:center">${i.qty}</td>
      <td style="text-align:right">₹${i.price}</td>
      <td>₹${i.total}</td>
    </tr>
  `).join('');

  document.getElementById('foodBillContent').innerHTML = `
    <div class="bill-header">
      <div class="bill-logo">🍽️</div>
      <div class="bill-restaurant-name">Bhaiya Restaurant</div>
      <div class="bill-tagline">Authentic Flavours | Fresh Every Day</div>
      <div class="bill-number">Order ID: ${b.orderId}</div>
      <div class="bill-date">Date: ${b.date} | Time: ${b.time}</div>
    </div>

    <div class="bill-section">
      <div class="bill-section-title">Customer Details</div>
      <div class="bill-customer-grid">
        <div class="bill-customer-row">
          <span class="bill-customer-label">Name</span>
          <span class="bill-customer-value">${escHtml(b.name)}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Phone</span>
          <span class="bill-customer-value">${escHtml(b.phone)}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Delivery Address</span>
          <span class="bill-customer-value">${escHtml(b.location)}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Distance</span>
          <span class="bill-customer-value">${b.distance} KM</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Google Maps</span>
          <span class="bill-customer-value">${mapHtml}</span>
        </div>
      </div>
    </div>

    <div class="bill-section">
      <div class="bill-section-title">Order Items</div>
      <table class="bill-table">
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:center">Qty</th>
            <th style="text-align:right">Price</th>
            <th style="text-align:right">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>

    <div class="bill-totals">
      <div class="bill-total-row">
        <span>Food Subtotal</span>
        <span>₹${b.foodTotal}</span>
      </div>
      <div class="bill-total-row">
        <span>Delivery (${b.distance} KM × ₹${b.kmRate}/KM)</span>
        <span>₹${b.deliveryCharge}</span>
      </div>
      <div class="bill-total-row grand">
        <span>Grand Total</span>
        <span>₹${b.grandTotal}</span>
      </div>
    </div>

    ${upiHtml}

    <div class="bill-footer">
      <strong>🙏 Thank you for your order!</strong>
      <p>Bhaiya Restaurant | Fresh, Hot & Delivered with Love</p>
      <p>Please pay to the delivery partner on arrival.</p>
    </div>
  `;
}

/* ═══════════════════════════════════════════
   HALL BOOKING – USER
═══════════════════════════════════════════ */
function loadHallBooking() {
  const today = new Date();
  const minDate = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const minDateStr = minDate.toISOString().split('T')[0];
  document.getElementById('hallDate').min = minDateStr;
  document.getElementById('hallAvailDisplay').innerHTML = '';
  document.getElementById('hallPricePreview').classList.remove('visible');
}

/* ── HALL AVAILABILITY CHECK ── */
function checkHallAvailability() {
  const date    = document.getElementById('hallDate').value;
  const display = document.getElementById('hallAvailDisplay');

  if (!date) { display.innerHTML = ''; return; }

  const bookings = getHallBookings().filter(b => b.date === date);
  const count    = bookings.length;
  const remaining = MAX_CABINS_PER_DAY - count;

  if (remaining <= 0) {
    display.innerHTML = `<div class="avail-full">🚫 All ${MAX_CABINS_PER_DAY} cabins are fully booked on this date. Please choose another date.</div>`;
  } else {
    display.innerHTML = `<div class="avail-ok">✅ ${remaining} cabin(s) available on ${date}</div>`;
  }

  updateHallPricePreview();
}

function getAvailableCabin(date) {
  const bookings = getHallBookings().filter(b => b.date === date);
  const bookedCabins = bookings.map(b => b.cabin);
  for (let c = 1; c <= MAX_CABINS_PER_DAY; c++) {
    if (!bookedCabins.includes(c)) return c;
  }
  return null;
}

/* ── PRICE PREVIEW ── */
function updateHallPricePreview() {
  const mode      = document.getElementById('hallPricingMode').value;
  const start     = document.getElementById('hallStartTime').value;
  const end       = document.getElementById('hallEndTime').value;
  const members   = parseInt(document.getElementById('hallMembers').value) || 0;
  const preview   = document.getElementById('hallPricePreview');
  const hourRate  = getHallHourRate();
  const personRate = getHallPersonRate();

  preview.classList.remove('visible');
  if (!start || !end) return;

  const hours = calcHours(start, end);
  if (hours <= 0) return;

  let amount = 0;
  let detail = '';

  if (mode === 'hour') {
    if (!hourRate) return;
    amount = Math.round(hourRate * hours);
    detail = `${hours} hour(s) × ₹${hourRate}/hour = <strong>₹${amount}</strong>`;
  } else {
    if (!personRate || !members) return;
    amount = personRate * members;
    detail = `${members} guests × ₹${personRate}/person = <strong>₹${amount}</strong>`;
  }

  preview.innerHTML = `💰 Estimated Amount: ${detail} <br/><span style="font-size:.78rem;color:#9ca3af">(Admin may add extra charges for extended time)</span>`;
  preview.classList.add('visible');
}

function calcHours(start, end) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  return diff > 0 ? +(diff / 60).toFixed(2) : 0;
}

/* ── GENERATE HALL BILL ── */
async function generateHallBill() {
  const errEl    = document.getElementById('hallBookingError');
  errEl.classList.add('hidden');

  const name         = document.getElementById('hallName').value.trim();
  const phone        = document.getElementById('hallPhone').value.trim();
  const functionName = document.getElementById('hallFunctionName').value.trim();
  const date         = document.getElementById('hallDate').value;
  const startTime    = document.getElementById('hallStartTime').value;
  const endTime      = document.getElementById('hallEndTime').value;
  const members      = parseInt(document.getElementById('hallMembers').value);
  const pricingMode  = document.getElementById('hallPricingMode').value;

  if (!name)                              { showErr(errEl, '⚠️ Enter your name'); return; }
  if (!phone || !/^\d{10}$/.test(phone)) { showErr(errEl, '⚠️ Enter a valid 10-digit phone number'); return; }
  if (!functionName)                      { showErr(errEl, '⚠️ Enter function/occasion name'); return; }
  if (!date)                              { showErr(errEl, '⚠️ Select a date'); return; }
  if (!startTime || !endTime)             { showErr(errEl, '⚠️ Enter start and end time'); return; }

  // Validate 24-hour advance booking
  const now       = new Date();
  const bookDate  = new Date(date + 'T' + startTime);
  const diff      = bookDate - now;
  if (diff < 24 * 60 * 60 * 1000) {
    showErr(errEl, `⚠️ You must book at least 24 hours in advance. Please choose a later date/time.`);
    return;
  }

  const hours = calcHours(startTime, endTime);
  if (hours <= 0)   { showErr(errEl, '⚠️ End time must be after start time'); return; }
  if (!members || members < 1) { showErr(errEl, '⚠️ Enter number of members'); return; }

  // Check availability
  const cabin = getAvailableCabin(date);
  if (!cabin) {
    showErr(errEl, `🚫 All ${MAX_CABINS_PER_DAY} cabins are fully booked on ${date}. Please choose another date.`);
    return;
  }

  // Calculate amount
  const hourRate   = getHallHourRate();
  const personRate = getHallPersonRate();
  let baseAmount   = 0;
  let amountDetail = '';

  if (pricingMode === 'hour') {
    if (!hourRate) { showErr(errEl, '⚠️ Admin has not set Per Hour rate yet'); return; }
    baseAmount   = Math.round(hourRate * hours);
    amountDetail = `${hours} hour(s) × ₹${hourRate}/hour`;
  } else {
    if (!personRate) { showErr(errEl, '⚠️ Admin has not set Per Person rate yet'); return; }
    baseAmount   = personRate * members;
    amountDetail = `${members} guests × ₹${personRate}/person`;
  }

  const bookingId  = 'HB' + Date.now();
  const now2       = new Date();
  const dateStr    = formatDate(now2);
  const timeStr    = formatTime(now2);

  currentHallBill = {
    id: bookingId, name, phone, functionName, date, startTime, endTime,
    members, cabin, pricingMode, baseAmount, amountDetail, totalAmount: baseAmount,
    bookedOn: dateStr, bookedAt: timeStr, extraCharge: 0, extraNote: ''
  };

  try {
    const res = await fetch('/api/hall-bookings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(currentHallBill)
    });
    if (res.ok) {
      cachedHallBookings.push(await res.json());
      renderHallBill(currentHallBill);
      showPage('bill-hall');
    } else {
      showErr(errEl, '⚠️ Server error creating booking');
    }
  } catch(e) {
    console.error(e);
    showErr(errEl, '⚠️ Could not connect to server');
  }
}

function renderHallBill(b) {
  document.getElementById('hallBillContent').innerHTML = `
    <div class="bill-header">
      <div class="bill-logo">🎉</div>
      <div class="bill-restaurant-name">Bhaiya Restaurant</div>
      <div class="bill-tagline">Hall Booking Confirmation</div>
      <div class="bill-number">Booking ID: ${b.id}</div>
      <div class="bill-date">Booked On: ${b.bookedOn} at ${b.bookedAt}</div>
    </div>

    <div class="bill-section">
      <div class="bill-section-title">Guest Details</div>
      <div class="bill-customer-grid">
        <div class="bill-customer-row">
          <span class="bill-customer-label">Name</span>
          <span class="bill-customer-value">${escHtml(b.name)}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Phone</span>
          <span class="bill-customer-value">${escHtml(b.phone)}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Occasion</span>
          <span class="bill-customer-value">${escHtml(b.functionName)}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Total Guests</span>
          <span class="bill-customer-value">${b.members} persons</span>
        </div>
      </div>
    </div>

    <div class="bill-section">
      <div class="bill-section-title">Booking Details</div>
      <div class="bill-customer-grid">
        <div class="bill-customer-row">
          <span class="bill-customer-label">Date</span>
          <span class="bill-customer-value">${b.date}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Time</span>
          <span class="bill-customer-value">${b.startTime} – ${b.endTime}</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Duration</span>
          <span class="bill-customer-value">${calcHours(b.startTime, b.endTime)} hours</span>
        </div>
        <div class="bill-customer-row">
          <span class="bill-customer-label">Assigned Cabin</span>
          <span class="bill-customer-value">
            <span class="bill-cabin-badge">Cabin ${b.cabin}</span>
          </span>
        </div>
      </div>
    </div>

    <div class="bill-totals">
      <div class="bill-total-row">
        <span>Base Amount (${escHtml(b.amountDetail)})</span>
        <span>₹${b.baseAmount}</span>
      </div>
      ${b.extraCharge > 0 ? `
      <div class="bill-total-row">
        <span>⚡ Extra Charge (${escHtml(b.extraNote || 'Additional')})</span>
        <span>₹${b.extraCharge}</span>
      </div>` : ''}
      <div class="bill-total-row grand">
        <span>Total Amount</span>
        <span>₹${b.totalAmount}</span>
      </div>
    </div>

    <div class="bill-section">
      <div style="background:#fff3e0;border:1px solid #f59e0b;border-radius:8px;padding:14px;font-size:0.85rem;color:#78350f;line-height:1.7;">
        <strong>📢 Important Notice:</strong><br/>
        • Please arrive 15 minutes before your booked time.<br/>
        • Extra time charges (if any) will be added by admin manually after the event.<br/>
        • Booking is confirmed. Please save or print this receipt.<br/>
        • For queries, contact Bhaiya Restaurant directly.
      </div>
    </div>

    <div class="bill-footer">
      <strong>🙏 Thank you for choosing Bhaiya Restaurant!</strong>
      <p>We wish you a wonderful celebration.</p>
      <p>Hall Booking Confirmation – Booking ID: ${b.id}</p>
    </div>
  `;
}

/* ═══════════════════════════════════════════
   PRINT & PDF
═══════════════════════════════════════════ */
function printBill() {
  window.print();
}

function downloadPDF(type) {
  // Prepare print-specific page
  const billContentId = type === 'food' ? 'foodBillContent' : 'hallBillContent';
  const billEl = document.getElementById(billContentId);
  if (!billEl) return;

  const printWindow = window.open('', '_blank', 'width=800,height=900');
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8"/>
      <title>Bhaiya Restaurant – ${type === 'food' ? 'Food Order Bill' : 'Hall Booking Bill'}</title>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet"/>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Outfit', sans-serif; background: #fff; color: #1a1a1a; }
        .bill-paper { max-width: 680px; margin: 0 auto; padding: 40px; }
        .bill-header { text-align: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 3px solid #f59e0b; }
        .bill-logo { font-size: 2rem; margin-bottom: 4px; }
        .bill-restaurant-name { font-size: 1.6rem; font-weight: 900; margin-bottom: 4px; }
        .bill-tagline { font-size: 0.8rem; color: #6b7280; margin-bottom: 10px; }
        .bill-number { display:inline-block; background:#f59e0b; color:#fff; font-size:0.78rem; font-weight:700; padding:3px 12px; border-radius:99px; }
        .bill-date { font-size: 0.78rem; color: #9ca3af; margin-top: 4px; }
        .bill-section { margin-bottom: 18px; }
        .bill-section-title { font-size:0.65rem; font-weight:800; text-transform:uppercase; letter-spacing:.1em; color:#9ca3af; margin-bottom:8px; padding-bottom:5px; border-bottom:1px solid #e5e7eb; }
        .bill-customer-grid { display:grid; grid-template-columns:1fr 1fr; gap:6px 20px; }
        .bill-customer-row { display:flex; flex-direction:column; gap:1px; }
        .bill-customer-label { font-size:0.65rem; color:#9ca3af; font-weight:600; text-transform:uppercase; letter-spacing:.05em; }
        .bill-customer-value { font-size:0.88rem; color:#1a1a1a; font-weight:600; }
        .bill-table { width:100%; border-collapse:collapse; margin-bottom:6px; }
        .bill-table th { background:#f59e0b; color:#fff; font-size:0.73rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em; padding:8px 10px; text-align:left; }
        .bill-table th:last-child { text-align:right; }
        .bill-table td { padding:8px 10px; font-size:0.85rem; color:#374151; border-bottom:1px solid #f3f4f6; }
        .bill-table td:last-child { text-align:right; font-weight:600; }
        .bill-table tr:nth-child(even) td { background:#f9fafb; }
        .bill-totals { background:#f9fafb; border-radius:8px; padding:14px; margin-bottom:16px; }
        .bill-total-row { display:flex; justify-content:space-between; padding:5px 0; font-size:0.85rem; color:#4b5563; }
        .bill-total-row.grand { font-size:1.05rem; font-weight:800; color:#1a1a1a; border-top:2px solid #e5e7eb; margin-top:6px; padding-top:10px; }
        .bill-total-row.grand span:last-child { color:#f59e0b; }
        .bill-payment-box { background:linear-gradient(135deg,#fffbeb,#fef3c7); border:1px solid #f59e0b; border-radius:8px; padding:14px; margin-bottom:16px; }
        .bill-payment-box h4 { font-size:0.8rem; font-weight:800; color:#92400e; margin-bottom:6px; }
        .bill-payment-box p { font-size:0.9rem; color:#1a1a1a; font-weight:700; font-family:monospace; }
        .bill-footer { text-align:center; padding-top:16px; border-top:1px dashed #e5e7eb; }
        .bill-footer p { font-size:0.8rem; color:#9ca3af; margin:3px 0; }
        .bill-footer strong { font-size:0.95rem; color:#f59e0b; display:block; margin-bottom:3px; }
        .bill-cabin-badge { display:inline-block; background:#f59e0b; color:#1a0a00; font-weight:800; font-size:0.9rem; padding:5px 14px; border-radius:99px; margin:4px 0; }
        .bill-map-link { color:#3b82f6; text-decoration:underline; font-size:0.78rem; word-break:break-all; }
      </style>
    </head>
    <body>
      <div class="bill-paper">
        ${billEl.innerHTML}
      </div>
      <script>window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 1000); }<\/script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

/* ═══════════════════════════════════════════
   TOAST NOTIFICATION
═══════════════════════════════════════════ */
let toastTimer = null;
function showToast(msg, duration = 3000) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), duration);
}

/* ═══════════════════════════════════════════
   HOME PAGE SERVICE CARD ACTIONS
═══════════════════════════════════════════ */
function checkAndGoFoodHome() { checkAndGoFoodUser(); }
function checkAndGoHallHome() { checkAndGoHallUser(); }

/* ═══════════════════════════════════════════
   UTILITY HELPERS
═══════════════════════════════════════════ */
function showErr(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(d) {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(d) {
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

/* ═══════════════════════════════════════════
   KEYBOARD SHORTCUTS
═══════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    document.getElementById('navLinks').classList.remove('open');
  }
});

/* ═══════════════════════════════════════════
   CLOSE NAV ON OUTSIDE CLICK
═══════════════════════════════════════════ */
document.addEventListener('click', e => {
  const nav = document.getElementById('navLinks');
  const ham = document.getElementById('navHamburger');
  if (nav.classList.contains('open') && !nav.contains(e.target) && e.target !== ham) {
    nav.classList.remove('open');
  }
});

/* ═══════════════════════════════════════════
   BOOT
═══════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', init);
