// ============================================================
// ОБЩИЙ МОДУЛЬ: авторизация, корзина, уведомления
// ============================================================

// --- AUTH ---
const Auth = {
  isLoggedIn() {
    return localStorage.getItem('farm_auth') === 'true';
  },
  getUser() {
    try { return JSON.parse(localStorage.getItem('farm_user')) || {}; } catch { return {}; }
  },
  login(email, password) {
    // Простая имитация: принимаем любые данные, но оба поля обязательны
    if (!email || !password) return false;
    localStorage.setItem('farm_auth', 'true');
    localStorage.setItem('farm_user', JSON.stringify({
      email,
      name: email.split('@')[0]
    }));
    window.dispatchEvent(new CustomEvent('auth:changed'));
    return true;
  },
  register(email, password, name) {
    if (!email || !password) return false;
    localStorage.setItem('farm_auth', 'true');
    localStorage.setItem('farm_user', JSON.stringify({
      email,
      name: name || email.split('@')[0]
    }));
    window.dispatchEvent(new CustomEvent('auth:changed'));
    return true;
  },
  logout() {
    localStorage.removeItem('farm_auth');
    localStorage.removeItem('farm_user');
    window.dispatchEvent(new CustomEvent('auth:changed'));
  }
};

// --- CART ---
const Cart = {
  _key: 'farm_cart',
  get() {
    try { return JSON.parse(localStorage.getItem(this._key)) || []; } catch { return []; }
  },
  save(items) {
    localStorage.setItem(this._key, JSON.stringify(items));
    this._dispatch();
  },
  add(productId, quantity = 1) {
    const items = this.get();
    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) return;
    const existing = items.find(i => i.id === productId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      items.push({ id: productId, quantity });
    }
    this.save(items);
  },
  remove(productId) {
    this.save(this.get().filter(i => i.id !== productId));
  },
  updateQty(productId, quantity) {
    const items = this.get();
    const item = items.find(i => i.id === productId);
    if (item) {
      item.quantity = Math.max(1, quantity);
      this.save(items);
    }
  },
  clear() { this.save([]); },
  count() { return this.get().reduce((s, i) => s + i.quantity, 0); },
  total() {
    return this.get().reduce((s, i) => {
      const p = PRODUCTS.find(pr => pr.id === i.id);
      return s + (p ? p.price * i.quantity : 0);
    }, 0);
  },
  _dispatch() {
    window.dispatchEvent(new CustomEvent('cart:updated'));
  }
};

// --- ВАЛИДАЦИЯ ---
const Validate = {
  email(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  },
  phone(val) {
    return /^[\+\d][\d\s\-\(\)]{6,18}$/.test(val.trim());
  },
  required(val) {
    return val.trim().length > 0;
  },
  minLength(val, n) {
    return val.trim().length >= n;
  }
};

// --- УВЕДОМЛЕНИЯ ---
function showNotification(message, type = 'success') {
  // Убираем предыдущее если есть
  document.querySelectorAll('.toast-notification').forEach(el => el.remove());

  const el = document.createElement('div');
  el.className = 'toast-notification';
  el.textContent = message;
  if (type === 'error') el.style.background = '#DC2626';
  if (type === 'info') el.style.background = '#2563eb';
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('toast-visible'));
  setTimeout(() => {
    el.classList.remove('toast-visible');
    setTimeout(() => el.remove(), 350);
  }, 3000);
}

// --- AUTH MODAL ---
function openAuthModal(mode = 'login') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  modal.classList.add('active');
  // Переключаем на нужный режим
  if (mode === 'register') {
    showAuthTab('register');
  } else {
    showAuthTab('login');
  }
}

function closeAuthModal() {
  document.getElementById('authModal')?.classList.remove('active');
}

function showAuthTab(tab) {
  const loginTab  = document.getElementById('authLoginTab');
  const regTab    = document.getElementById('authRegisterTab');
  const loginForm = document.getElementById('authLoginForm');
  const regForm   = document.getElementById('authRegisterForm');
  if (!loginTab) return;

  if (tab === 'register') {
    loginTab.classList.remove('auth-tab-active');
    regTab.classList.add('auth-tab-active');
    loginForm.style.display = 'none';
    regForm.style.display   = 'flex';
  } else {
    regTab.classList.remove('auth-tab-active');
    loginTab.classList.add('auth-tab-active');
    regForm.style.display   = 'none';
    loginForm.style.display = 'flex';
  }
}

function initAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal) return;

  // Закрыть при клике вне
  modal.addEventListener('click', e => {
    if (e.target === modal) closeAuthModal();
  });

  // Переключение вкладок
  document.getElementById('authLoginTab')?.addEventListener('click', () => showAuthTab('login'));
  document.getElementById('authRegisterTab')?.addEventListener('click', () => showAuthTab('register'));

  // Форма входа
  document.getElementById('authLoginForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const email    = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPass').value;

    if (!Validate.email(email)) {
      showNotification('Введите корректный email', 'error'); return;
    }
    if (!Validate.minLength(password, 6)) {
      showNotification('Пароль минимум 6 символов', 'error'); return;
    }

    Auth.login(email, password);
    closeAuthModal();
    showNotification('Вы успешно вошли! 👋');
    updateHeaderAuth();
  });

  // Форма регистрации
  document.getElementById('authRegisterForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const name     = document.getElementById('regName').value.trim();
    const email    = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPass').value;
    const confirm  = document.getElementById('regConfirm').value;

    if (!Validate.required(name)) {
      showNotification('Введите ваше имя', 'error'); return;
    }
    if (!Validate.email(email)) {
      showNotification('Введите корректный email', 'error'); return;
    }
    if (!Validate.minLength(password, 6)) {
      showNotification('Пароль минимум 6 символов', 'error'); return;
    }
    if (password !== confirm) {
      showNotification('Пароли не совпадают', 'error'); return;
    }

    Auth.register(email, password, name);
    closeAuthModal();
    showNotification('Регистрация прошла успешно! 🎉');
    updateHeaderAuth();
  });
}

// --- ШАПКА ---
function updateHeaderAuth() {
  const loginBtn = document.getElementById('loginBtn');
  const userBtn  = document.getElementById('userBtn');
  if (!loginBtn) return;

  if (Auth.isLoggedIn()) {
    loginBtn.style.display = 'none';
    if (userBtn) {
      userBtn.style.display = 'flex';
      const user = Auth.getUser();
      const nameEl = userBtn.querySelector('.user-name');
      if (nameEl) nameEl.textContent = user.name || 'Кабинет';
    }
  } else {
    loginBtn.style.display = '';
    if (userBtn) userBtn.style.display = 'none';
  }
}

function updateCartBadge() {
  const badge = document.getElementById('cartCount');
  if (badge) badge.textContent = Cart.count();
}

function initHeader() {
  updateHeaderAuth();
  updateCartBadge();

  window.addEventListener('cart:updated', updateCartBadge);
  window.addEventListener('auth:changed', updateHeaderAuth);

  document.getElementById('loginBtn')?.addEventListener('click', () => openAuthModal('login'));
  document.getElementById('userBtn')?.addEventListener('click', () => {
    window.location.href = 'account.html';
  });
  document.getElementById('cartBtn')?.addEventListener('click', () => {
    window.location.href = 'cart.html';
  });

  initAuthModal();
}

// --- КАРТОЧКА ТОВАРА ---
function renderProductCard(product) {
  return `
    <div class="product-card" data-id="${product.id}">
      <div class="product-img-wrap">
        <img src="${product.image}" alt="${product.name}" loading="lazy"
             onerror="this.src='img/значек.png'">
      </div>
      <div class="product-body">
        <h3>${product.name}</h3>
        <p class="product-description">${product.description}</p>
        <p class="product-price">${product.price} <span class="currency">₽</span> <span class="unit">/ ${product.unit}</span></p>
        <div class="product-actions">
          <div class="quantity-control">
            <button class="qty-btn" onclick="changeQty(this,-1)" type="button">−</button>
            <input type="number" value="1" min="1" max="99" class="qty-input" readonly>
            <button class="qty-btn" onclick="changeQty(this,1)" type="button">+</button>
          </div>
          <button class="add-to-cart-btn" onclick="handleAddToCart(${product.id}, this)" type="button">
            В корзину
          </button>
        </div>
      </div>
    </div>
  `;
}

function changeQty(btn, delta) {
  const input = btn.parentElement.querySelector('.qty-input');
  let v = parseInt(input.value) || 1;
  v = Math.max(1, Math.min(99, v + delta));
  input.value = v;
}

function handleAddToCart(productId, btn) {
  if (!Auth.isLoggedIn()) {
    openAuthModal('login');
    return;
  }
  const card = btn.closest('.product-card');
  const qty  = parseInt(card.querySelector('.qty-input').value) || 1;
  Cart.add(productId, qty);
  const product = PRODUCTS.find(p => p.id === productId);
  showNotification(`${product.name} добавлен в корзину 🛒`);
  btn.classList.add('added');
  btn.textContent = '✓ Добавлено';
  setTimeout(() => {
    btn.classList.remove('added');
    btn.textContent = 'В корзину';
  }, 1500);
}
