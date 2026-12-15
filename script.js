/**
 * script.js — Зоомагазин
 *
 * Завантажує products.json, відображає каталог,
 * реалізує пошук, фільтрацію, сортування та Telegram-кнопки.
 *
 * Не містить API-ключів. Не звертається до RO App API.
 */

'use strict';

// ─── Стан ─────────────────────────────────────────────
let allProducts = [];      // всі товари з products.json
let filteredProducts = []; // після фільтрів і пошуку
let searchQuery = '';
let selectedCategory = '';
let sortOrder = 'name';
let currentPage = 1;
let perPage = 20;
let petList = [];          // улюбленці клієнта (з кабінету)
let activePetId = '';      // для кого зараз підбираємо товари ('' — для всіх)

// ─── Посилання на DOM ─────────────────────────────────
const $grid         = document.getElementById('products-grid');
const $loading      = document.getElementById('loading-state');
const $error        = document.getElementById('error-state');
const $errorMsg     = document.getElementById('error-message');
const $empty        = document.getElementById('empty-state');
const $search       = document.getElementById('search-input');
const $searchClear  = document.getElementById('search-clear');
const $catFilter    = document.getElementById('category-filter');
const $sortSelect   = document.getElementById('sort-select');
const $resetBtn     = document.getElementById('reset-filters-btn');
const $scrollTopBtn = document.getElementById('scroll-top-btn');
const $template     = document.getElementById('product-card-template');
const $paginationTop = document.getElementById('pagination-top');
const $paginationNav = document.getElementById('pagination-nav');
const $paginationCount = document.getElementById('pagination-count');
const $perPageSelect = document.getElementById('per-page-select');

// ─── Ініціалізація конфігу ────────────────────────────
function applyConfig() {
  const c = window.SHOP_CONFIG || {};

  // Назва магазину
  const shopName = c.shopName || 'Зоомагазин';
  const pageTitle = `${shopName} — зоомагазин товарів для тварин у Дніпрі`;
  document.title = pageTitle;
  document.getElementById('page-title').textContent = pageTitle;
  const footerName = document.getElementById('footer-shop-name');
  if (footerName) footerName.textContent = shopName;

  // Telegram
  const tg = c.telegramUsername ? c.telegramUsername.replace(/^@/, '') : null;
  const tgUrl = tg ? `https://t.me/${tg}` : '#';

  ['header-tg-btn','mobile-tg-btn','hero-tg-btn','contacts-tg-btn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.href = tgUrl;
  });

  // Контакти
  const phone = c.phone || '';
  const $phone = document.getElementById('contact-phone');
  if ($phone) {
    if (phone) {
      $phone.textContent = phone;
      $phone.href = `tel:${phone.replace(/\s/g, '')}`;
    } else {
      $phone.textContent = 'Уточнити в Telegram';
      $phone.href = tgUrl;
    }
  }

  const $tgContact = document.getElementById('contact-tg');
  if ($tgContact) {
    if (tg) {
      $tgContact.textContent = `@${tg}`;
      $tgContact.href = tgUrl;
    } else {
      $tgContact.textContent = 'Вказати в config.js';
    }
  }

  const address = [c.city, c.address].filter(Boolean).join(', ');
  const $addr = document.getElementById('contact-address');
  if ($addr) $addr.textContent = address || '—';
  const $hours = document.getElementById('contact-hours');
  if ($hours) $hours.textContent = c.workingHours || '—';

  // Соціальні мережі
  const socialIcons = {
    facebook: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.883v2.27h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>`,
    instagram: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>`,
    tiktok: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.95a8.27 8.27 0 004.84 1.55V7.04a4.85 4.85 0 01-1.07-.35z"/></svg>`
  };
  const socialLabels = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok' };

  const social = c.social || {};
  const socialLinks = Object.entries(social)
    .filter(([, url]) => url)
    .map(([key, url]) => `<a href="${url}" class="social-link social-link--${key}" target="_blank" rel="noopener noreferrer" aria-label="${socialLabels[key] || key}">${socialIcons[key] || ''}<span>${socialLabels[key] || key}</span></a>`)
    .join('');

  const $footerSocial = document.getElementById('footer-social');
  if ($footerSocial) $footerSocial.innerHTML = socialLinks;
  const $contactsSocial = document.getElementById('contacts-social');
  if ($contactsSocial) $contactsSocial.innerHTML = socialLinks;

  // Доставка й оплата (елементи можуть бути відсутні в новому дизайні)
  if (c.deliveryText) {
    const $dbt = document.getElementById('benefit-delivery-text');
    if ($dbt) $dbt.textContent = c.deliveryText;
    const $dtc = document.getElementById('delivery-text-content');
    if ($dtc) $dtc.textContent = c.deliveryText;
  }
  if (c.paymentText) {
    const $ptc = document.getElementById('payment-text-content');
    if ($ptc) $ptc.textContent = c.paymentText;
  }
}

// ─── Telegram-посилання для товару ───────────────────
function buildTelegramUrl(product) {
  const c = window.SHOP_CONFIG || {};
  const tg = c.telegramUsername ? c.telegramUsername.replace(/^@/, '') : null;
  if (!tg) return '#';

  const name  = product.name  || 'товар';
  const price = product.price && product.price > 0
    ? `${product.price} грн`
    : 'Ціну прошу уточнити';

  let msg = `Добрий день! Хочу замовити: ${name}.`;

  // Показуємо артикул тільки якщо він є і відрізняється від id
  if (product.sku && product.sku !== product.id) {
    msg += ` Артикул: ${product.sku}.`;
  }
  msg += ` Ціна: ${price}. Підкажіть, будь ласка, чи є в наявності?`;

  return `https://t.me/${tg}?text=${encodeURIComponent(msg)}`;
}

// ─── Статус наявності ─────────────────────────────────
const AVAILABILITY = {
  in_stock:    { label: 'В наявності',         cls: 'badge-in-stock',  btnText: 'Замовити в Telegram',  btnCls: '' },
  out_of_stock:{ label: 'Немає в наявності',   cls: 'badge-out-stock', btnText: 'Уточнити в Telegram',  btnCls: 'btn-order--clarify' },
  preorder:    { label: 'Під замовлення',       cls: 'badge-preorder',  btnText: 'Замовити в Telegram',  btnCls: '' },
  unknown:     { label: 'Уточнити наявність',  cls: 'badge-unknown',   btnText: 'Уточнити в Telegram',  btnCls: 'btn-order--clarify' },
};

function getAvailability(key) {
  return AVAILABILITY[key] || AVAILABILITY.unknown;
}

// ─── Безпечна вставка тексту ──────────────────────────
// Використовуємо .textContent щоб уникнути XSS
function safeText(el, value) {
  el.textContent = value || '';
}

// ─── Групування варіантів однієї моделі ───────────────
// У products.json товари однієї моделі мають спільний group (розмір/вага/об'єм/довжина:
// поля size, baseName, sizeOrder) та/або colorGroup (колір: поля color, colorBaseName).
// Їх проставляє tools/group-variants.js. Тут вони зводяться в одну картку.
function groupVariants(products) {
  // 1. Розміри / вага / об'єм / довжина
  const sizeGroups = new Map();
  const items = [];
  for (const p of products) {
    if (!p.group) { items.push(p); continue; }
    let g = sizeGroups.get(p.group);
    if (!g) {
      g = { ...p, name: p.baseName || p.name, variants: [] };
      sizeGroups.set(p.group, g);
      items.push(g);
    }
    g.variants.push(p);
  }
  for (const g of sizeGroups.values()) {
    g.variants.sort((a, b) => (a.sizeOrder || 0) - (b.sizeOrder || 0));
    const prices = g.variants.map(v => v.price).filter(v => v > 0);
    g.price = prices.length ? Math.min(...prices) : 0;
    g.searchText = g.variants.map(v => `${v.name} ${v.sku || ''}`).join(' ').toLowerCase();
  }

  // 2. Кольори: картки, що відрізняються лише кольором
  const colorGroups = new Map();
  const result = [];
  for (const item of items) {
    if (!item.colorGroup) { result.push(item); continue; }
    let c = colorGroups.get(item.colorGroup);
    if (!c) {
      c = { ...item, variants: undefined, name: item.colorBaseName || item.name, colorOptions: [] };
      colorGroups.set(item.colorGroup, c);
      result.push(c);
    }
    c.colorOptions.push({ color: item.color, item });
  }
  for (const c of colorGroups.values()) {
    const prices = c.colorOptions.map(o => o.item.price).filter(v => v > 0);
    c.price = prices.length ? Math.min(...prices) : 0;
    c.searchText = c.colorOptions
      .map(o => o.item.searchText || `${o.item.name} ${o.item.sku || ''}`.toLowerCase())
      .join(' ').toLowerCase();
  }
  return result;
}

// Колір крапки біля назви кольору (лише для впізнаваних кольорів)
const COLOR_DOTS = [
  [/чорн/i, '#161616'], [/біл|білий/i, '#f2f2f2'], [/рожев|пудр/i, '#f48fb1'],
  [/червон/i, '#e53935'], [/помаранч/i, '#fb8c00'], [/жовт|гірчиц/i, '#fdd835'],
  [/салат|зелен|оливк|хакі/i, '#7cb342'], [/бірюз|м.ят/i, '#26c6da'],
  [/блакит/i, '#64b5f6'], [/син|сін/i, '#1e5bd8'], [/фіолет|бузк|лаванд/i, '#9575cd'],
  [/сір|графіт/i, '#9e9e9e'], [/срібл/i, '#cfd8dc'], [/золот/i, '#d4af37'],
  [/беж|какао|карамел/i, '#d7bd96'], [/корич|шоколад/i, '#6d4c41'],
];
function colorDot(label) {
  const hit = COLOR_DOTS.find(([re]) => re.test(label));
  if (!hit) return null;
  const dot = document.createElement('span');
  dot.className = 'color-dot';
  dot.style.background = hit[1];
  return dot;
}

const KIND_LABEL = { size: 'Розмір', weight: 'Вага', volume: "Об'єм", length: 'Довжина', count: 'Кількість', petweight: 'Вага тварини', dose: 'Дозування' };
const kindOf = node => (node.group || '').split('|')[1];

// ─── Рендер картки товару ─────────────────────────────
function renderCard(product) {
  const clone = $template.content.cloneNode(true);

  // Стан картки: вибраний колір → група розмірів (або окремий товар) → вибраний варіант
  const options = product.colorOptions || null;
  let option = options ? options[0] : null;
  let node = option ? option.item : product;
  let current = node.variants ? node.variants[0] : node;

  const hasPhoto = v => v.image && !v.image.includes('placeholder');
  const groupPhoto = () => (node.variants ? (node.variants.find(hasPhoto) || {}).image : null);
  const photoOf = v => (hasPhoto(v) ? v.image : (groupPhoto() || 'images/product-placeholder.jpg'));
  const fullName = v => {
    const parts = [product.name];
    if (option) parts.push(option.color);
    if (node.variants) parts.push(kindOf(node) === 'size' ? `розмір ${v.size}` : v.size);
    return parts.join(', ');
  };

  const img      = clone.querySelector('.product-img');
  const badge    = clone.querySelector('.product-badge');
  const priceEl  = clone.querySelector('.product-price');
  const skuEl    = clone.querySelector('.product-sku');
  const btn      = clone.querySelector('.btn-order');
  const colorsEl = clone.querySelector('.product-colors');
  const sizesEl  = clone.querySelector('.product-sizes');

  img.onerror = () => { img.src = 'images/product-placeholder.jpg'; };

  // Категорія, назва, опис — спільні для всіх варіантів
  safeText(clone.querySelector('.product-category'), product.category || '');
  safeText(clone.querySelector('.product-name'), product.name || 'Без назви');
  const descEl = clone.querySelector('.product-desc');
  if (product.description) {
    safeText(descEl, product.description);
  } else {
    descEl.hidden = true;
  }

  // Частини картки, які залежать від вибраного варіанту
  function refresh() {
    const v = current;
    const avail = getAvailability(v.availability);

    img.src = photoOf(v);
    img.alt = fullName(v) || 'Фото товару';

    badge.textContent = avail.label;
    badge.className = `product-badge ${avail.cls}`;

    if (v.price && v.price > 0) {
      priceEl.textContent = `${v.price.toLocaleString('uk-UA')} ${v.currency || 'грн'}`;
      priceEl.classList.remove('product-price--free');
    } else {
      priceEl.textContent = 'Ціна за запитом';
      priceEl.classList.add('product-price--free');
    }

    if (v.sku && v.sku !== v.id) {
      skuEl.textContent = `Арт: ${v.sku}`;
      skuEl.hidden = false;
    } else {
      skuEl.hidden = true;
    }

    const canAddToCart = (v.availability === 'in_stock' || v.availability === 'preorder') && v.price > 0;
    btn.className = 'btn btn-order';
    if (canAddToCart) {
      btn.textContent = '🛒 У кошик';
      btn.removeAttribute('href');
      btn.classList.add('btn-add-cart');
    } else {
      btn.textContent = avail.btnText;
      btn.href = buildTelegramUrl({ ...v, name: fullName(v) });
      if (avail.btnCls) btn.classList.add(avail.btnCls);
    }
  }

  btn.addEventListener('click', () => {
    if (!btn.classList.contains('btn-add-cart') || !window.Cart) return;
    window.Cart.add({
      id: String(current.id),
      name: fullName(current),
      price: current.price,
      image: photoOf(current)
    });
  });

  // Рядок розмірів/ваги: перебудовується при зміні кольору
  function renderSizes() {
    sizesEl.replaceChildren();
    if (!node.variants) { sizesEl.hidden = true; return; }
    sizesEl.hidden = false;
    sizesEl.setAttribute('aria-label', KIND_LABEL[kindOf(node)] || 'Варіант');
    const chips = node.variants.map(v => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'size-chip';
      chip.textContent = v.size;
      chip.setAttribute('aria-pressed', String(v === current));
      chip.addEventListener('click', () => {
        current = v;
        chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
        refresh();
      });
      sizesEl.appendChild(chip);
      return chip;
    });
  }

  // Рядок кольорів
  if (options) {
    colorsEl.hidden = false;
    const chips = options.map(o => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'size-chip color-chip';
      const dot = colorDot(o.color);
      if (dot) chip.appendChild(dot);
      chip.appendChild(document.createTextNode(o.color));
      chip.setAttribute('aria-pressed', String(o === option));
      chip.addEventListener('click', () => {
        const prevSize = current.size;
        option = o;
        node = o.item;
        current = node.variants ? (node.variants.find(v => v.size === prevSize) || node.variants[0]) : node;
        chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
        renderSizes();
        refresh();
      });
      colorsEl.appendChild(chip);
      return chip;
    });
  }

  // Позначка персонального каталогу: підходить / ⚠️ може не підійти
  const pm = product._pm;
  const pet = activePet();
  const note = clone.querySelector('.pet-note');
  if (note && pm && pet) {
    if (pm.warns.length) {
      note.textContent = `⚠️ ${pet.name}: ${pm.warns.join(', ').toLowerCase()}`;
      note.className = 'pet-note pet-note--warn';
      note.hidden = false;
      clone.querySelector('.product-card').classList.add('product-card--warn');
    } else if (pm.fit) {
      note.textContent = `✓ Підходить для ${petNameGen(pet)}`;
      note.className = 'pet-note pet-note--ok';
      note.hidden = false;
    }
  }

  renderSizes();
  refresh();
  return clone;
}

// ─── Пагінація ────────────────────────────────────────
function renderPagination() {
  const total = filteredProducts.length;
  const totalPages = Math.ceil(total / perPage);

  // Лічильник
  const from = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const to   = Math.min(currentPage * perPage, total);
  $paginationCount.textContent = total > 0
    ? `Показано ${from}–${to} з ${total} товарів`
    : '';

  $paginationTop.hidden = total === 0;

  // Кнопки сторінок
  $paginationNav.innerHTML = '';
  if (totalPages <= 1) {
    $paginationNav.hidden = true;
    return;
  }
  $paginationNav.hidden = false;

  const makeBtn = (label, page, disabled = false, active = false) => {
    const btn = document.createElement('button');
    btn.className = 'page-btn' + (active ? ' active' : '');
    btn.textContent = label;
    btn.disabled = disabled;
    if (!disabled && !active) {
      btn.addEventListener('click', () => goToPage(page));
    }
    return btn;
  };

  const makeDots = () => {
    const s = document.createElement('span');
    s.className = 'page-dots';
    s.textContent = '…';
    return s;
  };

  $paginationNav.appendChild(makeBtn('←', currentPage - 1, currentPage === 1));

  // Показуємо: першу, останню, поточну ±1 та крапки між ними
  const pages = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1]
    .filter(p => p >= 1 && p <= totalPages));
  const sorted = [...pages].sort((a, b) => a - b);

  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) $paginationNav.appendChild(makeDots());
    $paginationNav.appendChild(makeBtn(p, p, false, p === currentPage));
    prev = p;
  }

  $paginationNav.appendChild(makeBtn('→', currentPage + 1, currentPage === totalPages));
}

function goToPage(page) {
  currentPage = page;
  renderProducts();
  document.getElementById('catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ─── Відображення відфільтрованих товарів ────────────
function renderProducts() {
  $grid.innerHTML = '';

  if (filteredProducts.length === 0) {
    $grid.hidden = true;
    $empty.hidden = false;
    $paginationTop.hidden = true;
    $paginationNav.hidden = true;
    return;
  }

  $empty.hidden = true;
  $grid.hidden = false;

  const start = (currentPage - 1) * perPage;
  const pageProducts = filteredProducts.slice(start, start + perPage);

  const fragment = document.createDocumentFragment();
  for (const product of pageProducts) {
    fragment.appendChild(renderCard(product));
  }
  $grid.appendChild(fragment);
  renderPagination();
}

// ─── Групи для плиток категорій (сухі / вологі корми, ласощі) ───
// У RO App корми лежать у категоріях-брендах (Royal canin, Brit care…),
// тому «Сухі корми» й «Вологі корми» визначаємо за назвою товару.
const GROUP_LABELS = { '@dry': 'Сухі корми', '@wet': 'Вологі корми', '@treats': 'Ласощі' };
const TREATS_CATEGORY = 'Ласощі для котів і собак';
const NON_FOOD_CATEGORIES = [
  TREATS_CATEGORY, 'Іграшки', 'Догляд та гігієна', 'Амуніція', 'Одяг та лежанки',
  'Вет препарати', 'Аксесуари', 'Наповнювачі для туалету', 'Папуги та гризуни',
  'Драпаки', 'Переноски', 'Інше', 'Probioday', 'Smart Pets', 'Магазин', 'Запчастини', 'Під реалізацію'
];
const TREAT_RE    = /ласощ|смакол|соломк|напій|напiй|палички|sticks|cream spoon|снек|печиво|кістк|кiстк|жувальн|dental|дентал/i;
const NOT_FOOD_RE = /шампун|паст[аи]|кондиціон|спрей|капл|таб|нашийн|повід|рулетк|жилет|взутт|миск|грашк|шлея|тримач|\d\s*(?:ml|мл)\b|лежак|переноск|пелюшк|пакет|вітамін|пробіот|fortiflora/i;
const WET_RE      = /волог|консерв|\bконс\b|пауч|паштет|желе|соус|террін|terrine|\bwet\b|шматочк|рагу|\bмус\b|бульйон|суп|пюре/i;
const DRY_RE      = /сух|\bdry\b|гранул/i;

function weightKg(name) {
  const m = name.match(/(\d+(?:[.,]\d+)?)\s*(кг|kg|грамм|грам|гр|г|g)(?![a-zа-яіїє])/i);
  if (!m) return null;
  const v = parseFloat(m[1].replace(',', '.'));
  const u = m[2].toLowerCase();
  if (u === 'кг' || u === 'kg') return v;
  return v < 1 ? v : v / 1000; // «0,4 г» — описка, мається на увазі кг
}

// 'dry' | 'wet' | '' (не корм)
function foodType(p) {
  if (NON_FOOD_CATEGORIES.includes(p.category)) return '';
  const n = p.name || '';
  if (TREAT_RE.test(n) || NOT_FOOD_RE.test(n)) return '';
  if (WET_RE.test(n)) return 'wet';
  if (DRY_RE.test(n)) return 'dry';
  const w = weightKg(n);
  const forCats = /\bcat\b|кот|кіт|кошен|котя/i.test(n);
  // дрібна фасовка в грамах — консерви/павучі; котячий сухий корм буває 300–400 г
  if (w !== null && w <= 0.42 && !/кг|kg/i.test(n) && !(forCats && w >= 0.3)) return 'wet';
  if (w !== null && w < 0.3) return 'wet';
  return 'dry';
}

function isTreat(p) {
  if (p.category === TREATS_CATEGORY) return true;
  if (NON_FOOD_CATEGORIES.includes(p.category)) return false;
  return TREAT_RE.test(p.name || '');
}

function matchesCategory(p, value) {
  if (value === '@dry')    return p.foodType === 'dry';
  if (value === '@wet')    return p.foodType === 'wet';
  if (value === '@treats') return isTreat(p);
  return p.category === value;
}

// ─── Фільтрація та сортування ────────────────────────
function applyFilters() {
  let result = [...allProducts];

  // Пошук
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    result = result.filter(p => (p.searchText || (p.name || '').toLowerCase()).includes(q));
  }

  // Категорія
  if (selectedCategory) {
    result = result.filter(p => matchesCategory(p, selectedCategory));
  }

  // Персональний каталог: прибираємо товари для інших тварин
  const pet = activePet();
  if (pet && window.PetMatch) {
    for (const p of allProducts) {
      p._pm = PetMatch.check(p, pet, p.foodType || (isTreat(p) ? 'treat' : ''));
    }
    result = result.filter(p => !p._pm.hide);
  } else {
    allProducts.forEach(p => { p._pm = null; });
  }

  // Сортування
  if (sortOrder === 'price-asc') {
    result.sort((a, b) => (a.price || 0) - (b.price || 0));
  } else if (sortOrder === 'price-desc') {
    result.sort((a, b) => (b.price || 0) - (a.price || 0));
  } else {
    result.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'uk'));
  }

  // Підходящі — першими, несумісні (⚠️) — у кінці
  if (pet) {
    const tier = p => (p._pm.warns.length ? 2 : p._pm.fit ? 0 : 1);
    result.sort((a, b) => tier(a) - tier(b) || (sortOrder === 'name' ? b._pm.score - a._pm.score : 0));
  }
  updatePetHint(result);

  filteredProducts = result;
  currentPage = 1;
  renderProducts();
}

// ─── Заповнення фільтру категорій ────────────────────
function populateCategories() {
  const cats = [...new Set(
    allProducts
      .map(p => p.category)
      .filter(Boolean)
  )];
  const priority = (window.SHOP_CONFIG && window.SHOP_CONFIG.priorityCategories) || [];
  cats.sort((a, b) => {
    const ia = priority.indexOf(a);
    const ib = priority.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'uk');
  });

  // Зведені групи (як на плитках) — нагорі списку
  for (const value of ['@dry', '@wet']) {
    if (!allProducts.some(p => matchesCategory(p, value))) continue;
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = GROUP_LABELS[value];
    $catFilter.appendChild(opt);
  }

  for (const cat of cats) {
    const opt = document.createElement('option');
    // «Ласощі» показують і ласощі з категорій-брендів
    opt.value = cat === TREATS_CATEGORY ? '@treats' : cat;
    opt.textContent = cat;
    $catFilter.appendChild(opt);
  }
  if (!cats.includes(TREATS_CATEGORY) && allProducts.some(isTreat)) {
    const opt = document.createElement('option');
    opt.value = '@treats';
    opt.textContent = GROUP_LABELS['@treats'];
    $catFilter.appendChild(opt);
  }
}

// ─── Плитки категорій над каталогом ──────────────────
function pluralGoods(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'товар';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'товари';
  return 'товарів';
}

function updateCategoryCards() {
  document.querySelectorAll('.cat-card[data-filter]').forEach(card => {
    const n = allProducts.filter(p => matchesCategory(p, card.dataset.filter)).length;
    const el = card.querySelector('.cat-count');
    if (el) el.textContent = `${n} ${pluralGoods(n)}`;
  });
}

function selectCategory(value) {
  if (![...$catFilter.options].some(o => o.value === value)) {
    // каталог ще вантажиться — додамо тимчасовий варіант, щоб фільтр спрацював
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = GROUP_LABELS[value] || value;
    $catFilter.appendChild(opt);
  }
  $catFilter.value = value;
  selectedCategory = value;
  if (allProducts.length) applyFilters();
  const target = document.getElementById('products');
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function initCategoryCards() {
  document.querySelectorAll('.cat-card[data-filter]').forEach(card => {
    const go = () => selectCategory(card.dataset.filter);
    card.addEventListener('click', go);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });
}

// ─── Персональний каталог під улюбленця ───────────────
// Список улюбленців кабінет зберігає в localStorage (pet_catalog_v1).
// Якщо клієнт увійшов в акаунт — підтягуємо свіжий список із сервера.
const PET_KEY = 'pet_catalog_v1';
const PET_ACTIVE_KEY = 'pet_catalog_active';
const PET_EMOJI = { cat: '🐱', dog: '🐶', rabbit: '🐰', rodent: '🐹', bird: '🦜', fish: '🐠', other: '🐾' };
const $petBar   = document.getElementById('pet-bar');
const $petChips = document.getElementById('pet-bar-chips');
const $petHint  = document.getElementById('pet-bar-hint');

function readJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}

function activePet() {
  return activePetId ? petList.find(p => p.id === activePetId) || null : null;
}

// «для Мурки», «для Рекса» — проста евристика родового відмінка
function petNameGen(pet) {
  const n = pet.name || '';
  if (/[аяь]$/i.test(n) && !/ія$/i.test(n)) return n.replace(/а$/i, 'и').replace(/я$/i, 'і').replace(/ь$/i, 'я');
  if (/ія$/i.test(n)) return n.replace(/ія$/i, 'ії');
  if (/[бвгґджзклмнпрстфхцчшщ]$/i.test(n)) return n + 'а';
  return n;
}

function loadPetList() {
  let list = readJSON(PET_KEY, null);
  if (!Array.isArray(list)) list = readJSON('cabinet_pets_v2', []);   // кабінет без акаунта
  petList = (Array.isArray(list) ? list : []).filter(p => p && p.id && p.name);
}

function setActivePet(id, scroll) {
  activePetId = id && petList.some(p => p.id === id) ? id : '';
  try { localStorage.setItem(PET_ACTIVE_KEY, activePetId); } catch {}
  renderPetBar();
  if (allProducts.length) applyFilters();
  if (scroll) {
    const target = $petBar || document.getElementById('products');
    if (target) {
      const header = document.querySelector('header');
      const offset = (header ? header.getBoundingClientRect().height : 64) + 16;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
    }
  }
}

function renderPetBar() {
  if (!$petBar) return;
  $petBar.hidden = false;
  $petChips.replaceChildren();
  const label = document.createElement('span');
  label.className = 'pet-bar__label';
  label.textContent = '✨ Підібрати для:';
  $petChips.appendChild(label);

  if (!petList.length) {
    $petChips.hidden = true;
    $petHint.innerHTML = '✨ <strong>Персональний каталог.</strong> Додайте улюбленця в кабінеті (вид, вік, алергії) — і тут залишаться лише товари для нього, підходящі першими, а несумісні будуть позначені ⚠️. <a href="cabinet.html#new-pet">Додати улюбленця →</a>';
    return;
  }
  $petChips.hidden = false;
  const chip = (text, id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'size-chip';
    b.textContent = text;
    b.setAttribute('aria-pressed', String(activePetId === id));
    b.addEventListener('click', () => setActivePet(id, false));
    $petChips.appendChild(b);
  };
  chip('Усі товари', '');
  petList.forEach(p => chip(`${PET_EMOJI[p.species] || '🐾'} ${p.name}`, p.id));
  updatePetHint();
}

function updatePetHint(result) {
  if (!$petHint || !petList.length) return;
  const pet = activePet();
  if (!pet) {
    $petHint.textContent = 'Оберіть улюбленця — покажемо товари саме для нього: підходящі першими, несумісні позначимо ⚠️.';
    return;
  }
  const list = result || filteredProducts;
  const warn = list.filter(p => p._pm && p._pm.warns.length).length;
  const fit = list.filter(p => p._pm && p._pm.fit && !p._pm.warns.length).length;
  const bits = [];
  if (!pet.species) bits.push('вкажіть вид тварини в кабінеті, щоб прибрати зайві товари');
  if (fit) bits.push(`${fit} точно для ${petNameGen(pet)} — нагорі`);
  if (warn) bits.push(`${warn} з ⚠️ — можуть не підійти (алергія, вік або розмір), вони в кінці`);
  $petHint.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = `Каталог для ${petNameGen(pet)}. `;
  $petHint.appendChild(strong);
  $petHint.appendChild(document.createTextNode(bits.length ? bits.join('; ') + '. ' : ''));
  const a = document.createElement('a');
  a.href = 'cabinet.html#pets';
  a.textContent = 'Змінити профіль';
  $petHint.appendChild(a);
}

// Свіжий список улюбленців із сервера (лише якщо клієнт уже входив на цьому пристрої)
function refreshPetsFromServer() {
  const cfg = ((window.SHOP_CONFIG || {}).backend) || {};
  if (!cfg.supabaseUrl || !localStorage.getItem('shl-auth')) return;
  const s = document.createElement('script');
  s.src = 'api.js?v=3';
  s.onload = async () => {
    try {
      if (!window.Api || !Api.enabled) return;
      const session = await Api.session();
      if (!session) return;
      const pets = await Api.myPets(session.user.id);
      const snap = pets.map(petSnapshot);
      localStorage.setItem(PET_KEY, JSON.stringify(snap));
      const before = JSON.stringify(petList);
      petList = snap;
      if (JSON.stringify(petList) === before) return;
      if (activePetId && !petList.some(p => p.id === activePetId)) activePetId = '';
      renderPetBar();
      if (allProducts.length) applyFilters();
    } catch (e) { console.warn('pets:', e); }
  };
  document.head.appendChild(s);
}

function petSnapshot(p) {
  return {
    id: p.id, name: p.name, species: p.species || '', birth: p.birth || '', age: p.age || '',
    weight: p.weight || '', sterilized: p.sterilized || '', allergies: p.allergies || [], foodPref: p.foodPref || ''
  };
}

function initPetCatalog() {
  loadPetList();
  const urlPet = new URLSearchParams(location.search).get('pet');
  const saved = localStorage.getItem(PET_ACTIVE_KEY) || '';
  activePetId = urlPet === 'first' ? (petList[0] || {}).id || '' : (urlPet || saved);
  if (!petList.some(p => p.id === activePetId)) activePetId = '';
  renderPetBar();

  // Крок 02 «Персональний каталог» у блоці «Профіль улюбленця»
  document.querySelectorAll('[data-pet-catalog]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!petList.length) { location.href = 'cabinet.html#new-pet'; return; }
      setActivePet(activePetId || petList[0].id, true);
    });
  });
  refreshPetsFromServer();
}

// ─── Показ / приховання стану ─────────────────────────
function showState(state) {
  $loading.hidden = state !== 'loading';
  $error.hidden   = state !== 'error';
  $empty.hidden   = state !== 'empty';
  $grid.hidden    = state !== 'products';
}

// ─── Завантаження products.json ───────────────────────
async function loadProducts() {
  showState('loading');

  try {
    const response = await fetch('products.json', { cache: 'no-cache' });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} — не вдалося завантажити products.json`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('Формат products.json не є масивом.');
    }

    const hidden = (window.SHOP_CONFIG && window.SHOP_CONFIG.hiddenCategories) || [];
    const visibleProducts = hidden.length
      ? data.filter(p => !hidden.includes(p.category))
      : data;
    allProducts = groupVariants(visibleProducts);
    allProducts.forEach(p => { p.foodType = foodType(p); });

    if (allProducts.length === 0) {
      showState('empty');
      return;
    }

    document.querySelectorAll('.js-product-count').forEach(el => { el.textContent = visibleProducts.length; });

    const pending = selectedCategory;
    $catFilter.querySelectorAll('option:not([value=""])').forEach(o => o.remove());
    populateCategories();
    if (pending) $catFilter.value = pending;
    updateCategoryCards();
    filteredProducts = [...allProducts];

    const urlSearch = new URLSearchParams(window.location.search).get('search');
    if (urlSearch) {
      searchQuery = urlSearch.trim();
      $search.value = searchQuery;
      $searchClear.hidden = !searchQuery;
    }

    applyFilters();
    showState('products');

  } catch (err) {
    $errorMsg.textContent = err.message || 'Помилка завантаження товарів.';
    showState('error');

    // Підказка якщо відкрито як file://
    if (location.protocol === 'file:') {
      document.querySelector('.state-hint').hidden = false;
    }
  }
}

// ─── Debounce ─────────────────────────────────────────
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

// ─── Event listeners ──────────────────────────────────
function bindEvents() {
  // Пошук
  $search.addEventListener('input', debounce(() => {
    searchQuery = $search.value.trim();
    $searchClear.hidden = !searchQuery;
    applyFilters();
  }, 250));

  // Очищення пошуку
  $searchClear.addEventListener('click', () => {
    $search.value = '';
    searchQuery = '';
    $searchClear.hidden = true;
    $search.focus();
    applyFilters();
  });

  // Фільтр категорій
  $catFilter.addEventListener('change', () => {
    selectedCategory = $catFilter.value;
    applyFilters();
  });

  // Сортування
  $sortSelect.addEventListener('change', () => {
    sortOrder = $sortSelect.value;
    applyFilters();
  });

  // Скинути фільтри
  $resetBtn.addEventListener('click', () => {
    $search.value = '';
    $catFilter.value = '';
    $sortSelect.value = 'name';
    searchQuery = '';
    selectedCategory = '';
    sortOrder = 'name';
    $searchClear.hidden = true;
    setActivePet('', false);
    applyFilters();
  });

  // Кількість товарів на сторінці
  $perPageSelect.addEventListener('change', () => {
    perPage = Number($perPageSelect.value);
    currentPage = 1;
    renderProducts();
  });

  // Кнопка "Вгору"
  window.addEventListener('scroll', () => {
    const visible = window.scrollY > 300;
    $scrollTopBtn.hidden = !visible;
    $scrollTopBtn.classList.toggle('visible', visible);
  }, { passive: true });

  $scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Бургер-меню
  const $burger = document.getElementById('burger-btn');
  const $mobileMenu = document.getElementById('mobile-menu');

  $burger.addEventListener('click', () => {
    const isOpen = $burger.getAttribute('aria-expanded') === 'true';
    $burger.setAttribute('aria-expanded', String(!isOpen));
    $mobileMenu.hidden = isOpen;
  });

  // Закрити мобільне меню при кліку на посилання
  $mobileMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      $burger.setAttribute('aria-expanded', 'false');
      $mobileMenu.hidden = true;
    });
  });

  // Smooth scroll для якорів у хедері
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href === '#' || link.hasAttribute('data-pet-catalog')) return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

// ─── Банерний слайдер ─────────────────────────────────
function initBanners() {
  const banners = (window.SHOP_CONFIG && window.SHOP_CONFIG.banners) || [];
  const section = document.getElementById('banners');
  const track   = document.getElementById('banner-track');
  const dots    = document.getElementById('banner-dots');
  const btnPrev = document.getElementById('banner-prev');
  const btnNext = document.getElementById('banner-next');

  if (!banners.length) { section.hidden = true; return; }
  section.hidden = false;
  if (banners.length === 1) { btnPrev.hidden = true; btnNext.hidden = true; }

  let current = 0;
  let timer;
  let startX = 0;

  banners.forEach((b, i) => {
    const slide = document.createElement('div');
    slide.className = 'banner-slide';

    const img = document.createElement('img');
    const isMobile = window.matchMedia('(max-width: 600px)').matches;
    img.src = (isMobile && b.imageMobile) ? b.imageMobile : b.image;
    img.alt = b.title || `Банер ${i + 1}`;
    img.loading = 'lazy';

    // Переключаємо фото при зміні розміру вікна
    const mq = window.matchMedia('(max-width: 600px)');
    mq.addEventListener('change', e => {
      img.src = (e.matches && b.imageMobile) ? b.imageMobile : b.image;
    });

    slide.appendChild(img);

    if (b.title) {
      const cap = document.createElement('div');
      cap.className = 'banner-caption';
      cap.textContent = b.title;
      slide.appendChild(cap);
    }

    if (b.link) {
      slide.style.cursor = 'pointer';
      slide.addEventListener('click', () => { window.location.href = b.link; });
    }

    track.appendChild(slide);

    const dot = document.createElement('button');
    dot.className = 'banner-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', `Банер ${i + 1}`);
    dot.addEventListener('click', () => goTo(i));
    dots.appendChild(dot);
  });

  function goTo(idx) {
    current = (idx + banners.length) % banners.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots.querySelectorAll('.banner-dot').forEach((d, i) =>
      d.classList.toggle('active', i === current)
    );
  }

  function startAuto() { timer = setInterval(() => goTo(current + 1), 5000); }
  function stopAuto()  { clearInterval(timer); }

  btnPrev.addEventListener('click', () => { stopAuto(); goTo(current - 1); startAuto(); });
  btnNext.addEventListener('click', () => { stopAuto(); goTo(current + 1); startAuto(); });

  track.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', e => {
    const diff = startX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) { stopAuto(); goTo(current + (diff > 0 ? 1 : -1)); startAuto(); }
  }, { passive: true });

  section.addEventListener('mouseenter', stopAuto);
  section.addEventListener('mouseleave', startAuto);

  startAuto();
}

// ─── Слайдер оголошень ────────────────────────────────
function initAnnouncements() {
  const slides = (window.SHOP_CONFIG && window.SHOP_CONFIG.announcements) || [];
  const bar    = document.getElementById('announce-bar');
  const track  = document.getElementById('announce-track');
  const dots   = document.getElementById('announce-dots');
  const btnPrev = document.getElementById('announce-prev');
  const btnNext = document.getElementById('announce-next');

  if (!bar || !track || !dots) return;
  if (!slides.length) { bar.hidden = true; return; }
  if (slides.length === 1) {
    if (btnPrev) btnPrev.hidden = true;
    if (btnNext) btnNext.hidden = true;
  }

  let current = 0;
  let timer;

  slides.forEach((text, i) => {
    const slide = document.createElement('div');
    slide.className = 'announce-slide';
    slide.textContent = text;
    track.appendChild(slide);

    const dot = document.createElement('button');
    dot.className = 'announce-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', `Оголошення ${i + 1}`);
    dot.addEventListener('click', () => goTo(i));
    dots.appendChild(dot);
  });

  function goTo(idx) {
    current = (idx + slides.length) % slides.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots.querySelectorAll('.announce-dot').forEach((d, i) =>
      d.classList.toggle('active', i === current)
    );
  }

  function startAuto() {
    timer = setInterval(() => goTo(current + 1), 4000);
  }

  function stopAuto() { clearInterval(timer); }

  btnPrev.addEventListener('click', () => { stopAuto(); goTo(current - 1); startAuto(); });
  btnNext.addEventListener('click', () => { stopAuto(); goTo(current + 1); startAuto(); });
  bar.addEventListener('mouseenter', stopAuto);
  bar.addEventListener('mouseleave', startAuto);

  startAuto();
}

// ─── Старт ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  try { applyConfig(); } catch(e) { console.warn('applyConfig:', e); }
  try { initAnnouncements(); } catch(e) { console.warn('initAnnouncements:', e); }
  try { initBanners(); } catch(e) { console.warn('initBanners:', e); }
  try { bindEvents(); } catch(e) { console.warn('bindEvents:', e); }
  try { initCategoryCards(); } catch(e) { console.warn('initCategoryCards:', e); }
  try { initPetCatalog(); } catch(e) { console.warn('initPetCatalog:', e); }
  try { initCart(); } catch(e) { console.warn('initCart:', e); }
  loadProducts();
});
