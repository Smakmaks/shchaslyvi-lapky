/**
 * group-variants.js
 *
 * Позначає у products.json товари, які є однією моделлю у різних варіантах
 * (розмір одягу, вага/об'єм упаковки, кількість у пачці, довжина), щоб сайт
 * показував їх однією карткою з вибором варіанту.
 *
 * Кожному товару з такої групи додаються поля:
 *   group     — спільний ключ групи (категорія + тип варіанту + назва без варіанту)
 *   size      — підпис варіанту ("S", "M 40", "2 кг", "10 шт" тощо)
 *   baseName  — назва без варіанту (для картки)
 *   sizeOrder — порядок варіанту в групі (від меншого до більшого)
 * Товари поза групами цих полів не мають.
 *
 * Група створюється лише якщо в одній категорії є щонайменше два товари
 * з однаковою назвою (без варіанту) і різними значеннями варіанту.
 *
 * Другий рівень — колір. Картки (окремі товари або групи розмірів/ваги), що
 * відрізняються лише кольором у назві, зводяться в одну картку з вибором кольору.
 * Для них додаються поля:
 *   colorGroup    — спільний ключ групи кольорів
 *   color         — назва кольору ("Рожева", "Чорний" тощо)
 *   colorBaseName — назва без кольору (для картки)
 *
 * Захист від хибних цін. Якщо товар у RO App продається на вагу (одиниця виміру
 * не «шт», поле unit ≠ 1), його ціна — за кілограм, а не за мішок, тож у групу
 * він не потрапляє. Так само відкидається варіант, який за вагою/кількістю більший,
 * а коштує менше за менший варіант (ознака ціни за кілограм/штуку). Такі товари
 * лишаються окремими картками, а їх список виводиться в консоль.
 *
 * Запуск вручну (оновлює products.json на місці):  npm run group:variants
 * Також викликається автоматично в кінці npm run fetch:products
 */

const fs = require('fs');
const path = require('path');

const PRODUCTS_FILE = path.resolve(__dirname, '../products.json');

const ALNUM = 'A-Za-zА-Яа-яІіЇїЄєҐґ0-9';

// ─── Допоміжне ────────────────────────────────────────────────────────────────

function tidy(s) {
  return s
    .replace(/\s+([,.;])/g, '$1')
    .replace(/([,;])(?=[^\s\d])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.\-–]+|[\s,.\-–]+$/g, '');
}

function normalizeKey(s) {
  return s
    .toLowerCase()
    .replace(/\s*(["«»“”„])\s*/g, '$1') // "Альпаки "L і "Альпаки"S — одна модель
    .replace(/['’ʼ`]/g, '')                 // мʼяка = м'яка = мяка
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Назва для порівняння: без артикулу на початку ("190629 Курточка…", "8870-1081 Жилет…"),
 * без вимірів одягу ("А 20-22, В 33-35, С 19-21 см") і без штрихкоду, приліпленого в кінці.
 */
function workName(product) {
  return tidy(
    String(product.name || '')
      .replace(/^\d[\d\s-]{2,}\d\s+(?=[A-Za-zА-Яа-яІіЇїЄєҐґ])/u, '')
      .replace(/,?\s*[АВСABC]\s?\d+(?:[.,]\d+)?\s?[-–]\s?\d+(?:[.,]\d+)?(?:\s?см)?(?![\d])/gu, '')
      .replace(/(?<=[A-Za-zА-Яа-яІіЇїЄєҐґ])\d{8,14}$/u, '')
  );
}

// Службові слова, що лишаються від вирізаного варіанту: "колір", "дов"
const LEFTOVER_RE = new RegExp(`(?<![${ALNUM}])(?:колір|кольору|дов|довж|довжина)\\.?(?![${ALNUM}])`, 'giu');
const dropLeftovers = s => tidy(s.replace(LEFTOVER_RE, ' ').replace(/,\s*,/g, ','));

// ─── Тип 1: розмір одягу та амуніції ──────────────────────────────────────────

const SIZE = '(?:XXS|XS-S|M-L|XS|2XL|3XL|4XL|XXL|XL|S|M|L|М)'; // остання М — кирилична
const SIZE_RE = new RegExp(
  `(?:(?:розмір|р\\.)\\s*)?(?<![${ALNUM}'’ʼ])(${SIZE})(\\d)?(?:\\s?(\\d{2}(?:[.,]\\d)?)(?!\\d|[.,]\\d|\\s?[-–]\\s?\\d)(?:\\s?см)?)?(?![${ALNUM}])`,
  'gu'
);
// Взуття: "розмір 1", "р. 3"
const NUM_SIZE_RE = /(?<![A-Za-zА-Яа-яІіЇїЄєҐґ])(?:розмір|р\.)\s*(\d{1,2})(?![\d.,]|\s?[-–xх×*]\s?\d)/giu;
const RANK = ['XXS', 'XS', 'XS-S', 'S', 'M', 'M-L', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL'];

function sizeSortValue(label) {
  label = String(label);
  if (/^\d+$/.test(label)) return parseFloat(label) - 1000;
  const m = label.match(/^([A-Z0-9-]*?)(\d)?(?:\s(\d+(?:\.\d)?))?$/);
  const letters = m ? m[1] : label;
  const sub = m && m[2] ? parseInt(m[2], 10) * 100 : 0; // S1 < S2 < S3
  const num = m && m[3] ? parseFloat(m[3]) : 0;
  const rank = RANK.indexOf(letters);
  return (rank === -1 ? 99 : rank) * 1000 + sub + num;
}

function splitSize(product) {
  const name = workName(product);
  const sku = String(product.sku || '');

  // Трикотаж/шапки: артикул виду "Y-398/3", назва закінчується на " 3"
  const skuMatch = sku.match(/^(.+)\/(\d{1,2})$/);
  if (skuMatch && new RegExp(`\\s${skuMatch[2]}$`).test(name)) {
    return { base: tidy(name.slice(0, -skuMatch[2].length)), label: skuMatch[2] };
  }

  const nums = [...name.matchAll(NUM_SIZE_RE)];
  if (nums.length === 1 && ![...name.matchAll(SIZE_RE)].length) {
    const m = nums[0];
    return { base: tidy(`${name.slice(0, m.index)} ${name.slice(m.index + m[0].length)}`), label: m[1] };
  }

  const matches = [...name.matchAll(SIZE_RE)];
  if (matches.length !== 1) return null;
  const m = matches[0];
  const letters = m[1].replace('М', 'M') + (m[2] || '');
  const label = m[3] ? `${letters} ${m[3].replace(',', '.')}` : letters;
  const base = tidy(`${name.slice(0, m.index)} ${name.slice(m.index + m[0].length)}`);
  return { base, label };
}

// ─── Тип 2–4: вага/об'єм, кількість, довжина ──────────────────────────────────

// Перед числом допускається множник упаковки: "6*15 г", "2х100 г"
function makeMeasureRe(units) {
  return new RegExp(
    `(?<![${ALNUM}])((?:\\d+\\s?[*xх×]\\s?)?\\d+(?:[.,]\\d+)?)\\s?(${units})(?![${ALNUM}])`,
    'gu'
  );
}

const TO_BASE = { 'кг': 1000, 'г': 1, 'л': 1000, 'мл': 1, 'шт': 1, 'м': 100, 'см': 1, 'мг': 1 };

function makeMeasureSplitter(units) {
  const re = makeMeasureRe(units);
  return function splitMeasure(product) {
    const name = workName(product);
    const good = [];
    for (const m of name.matchAll(re)) {
      const before = name.slice(0, m.index).trimEnd();
      if (/(?:^|\s)(?:до|від|вагою|вагу|для)$/iu.test(before)) continue; // "до 15 кг" — не вага товару
      if (/\d\s?[-–]$/.test(before)) continue;                            // діапазон "4-10 кг"
      if (/\d\s?\+$/.test(before)) continue;                              // сума "0,2+0,2 кг"
      good.push(m);
    }
    if (good.length !== 1) return null;
    const m = good[0];
    const unit = m[2] === 'L' ? 'л' : m[2];
    const label = `${m[1].replace(/\s/g, '').replace('.', ',')} ${unit}`;
    const base = dropLeftovers(`${name.slice(0, m.index)} ${name.slice(m.index + m[0].length)}`);
    return { base, label };
  };
}

function measureValue(label) {
  const m = label.match(/^(?:(\d+)[*xх×])?(\d+(?:,\d+)?) (\S+)$/u);
  if (!m) return 0;
  return (m[1] ? parseInt(m[1], 10) : 1) * parseFloat(m[2].replace(',', '.')) * TO_BASE[m[3]];
}

// ─── Тип 5: вага тварини (ветпрепарати: "2-4 кг", "XS 2-3,5 кг") ──────────────

const NUM = '\\d+(?:[.,]\\d+)?';
const RANGE_RE = new RegExp(
  `(?:(?<![${ALNUM}])(${SIZE})\\s+)?(?<![${ALNUM}.,])(${NUM})\\s?[-–]\\s?(${NUM})\\s?кг(?:\\s+(${SIZE})(?![${ALNUM}]))?(?![${ALNUM}])`,
  'gu'
);

function splitPetWeight(product) {
  const name = workName(product);
  const matches = [...name.matchAll(RANGE_RE)];
  if (matches.length !== 1) return null;
  const m = matches[0];
  const fmt = v => v.replace('.', ',');
  const size = (m[1] || m[4] || '').replace('М', 'M');
  const range = `${fmt(m[2])}–${fmt(m[3])} кг`;
  const label = size ? `${size} (${range})` : range;
  const base = tidy(`${name.slice(0, m.index)} ${name.slice(m.index + m[0].length)}`);
  return { base, label, from: parseFloat(m[2].replace(',', '.')) };
}

function petWeightValue(label) {
  const m = label.match(/(\d+(?:,\d+)?)–/);
  return m ? parseFloat(m[1].replace(',', '.')) : 0;
}

// ─── Опис типів варіантів ─────────────────────────────────────────────────────

const DIMENSIONS = [
  { name: 'size',   split: splitSize,                         value: sizeSortValue, priceCheck: false },
  { name: 'weight', split: makeMeasureSplitter('кг|г'),     value: measureValue,  priceCheck: true },
  { name: 'volume', split: makeMeasureSplitter('л|мл|L'),   value: measureValue,  priceCheck: true },
  { name: 'count',  split: makeMeasureSplitter('шт'),         value: measureValue,  priceCheck: true },
  { name: 'length', split: makeMeasureSplitter('см|м'),       value: measureValue,  priceCheck: true },
  { name: 'petweight', split: splitPetWeight,               value: petWeightValue, priceCheck: false },
  { name: 'dose',   split: makeMeasureSplitter('мг'),         value: measureValue,  priceCheck: true },
];

// ─── Групування ───────────────────────────────────────────────────────────────

// ─── Колір ────────────────────────────────────────────────────────────────────

const COLOR_WORD =
  '(?:(?:[а-яіїє]{3,}[оє]-)?(?:' +
  'чорн(?:ий|а|е|і|ого|ої)|біл(?:ий|а|е|і|ого|ої)|рожев(?:ий|а|е|і|ого|ої)|' +
  'зелен(?:ий|а|е|і|ого|ої)|жовт(?:ий|а|е|і|ого|ої)|червон(?:ий|а|е|і|ого|ої)|' +
  'фіолетов(?:ий|а|е|і|ого|ої)|помаранчев(?:ий|а|е|і|ого|ої)|бузков(?:ий|а|е|і|ого|ої)|' +
  'блакитн(?:ий|а|е|і|ого|ої)|сал[аа]тов(?:ий|а|е|і|ого|ої)|бірюзов(?:ий|а|е|і|ого|ої)|' +
  'коралов(?:ий|а|е|і|ого|ої)|корич?нев(?:ий|а|е|і|ого|ої)|бордов(?:ий|а|е|і|ого|ої)|' +
  'малинов(?:ий|а|е|і|ого|ої)|кремов(?:ий|а|е|і|ого|ої)|персиков(?:ий|а|е|і|ого|ої)|' +
  'лавандов(?:ий|а|е|і|ого|ої)|оливков(?:ий|а|е|і|ого|ої)|пудров(?:ий|а|е|і|ого|ої)|' +
  'графітов(?:ий|а|е|і|ого|ої)|теракотов(?:ий|а|е|і|ого|ої)|смарагдов(?:ий|а|е|і|ого|ої)|лілов(?:ий|а|е|і|ого|ої)|гірчичн(?:ий|а|е|і|ого|ої)|' +
  'срібляст(?:ий|а|е|і|ого|ої)|золотист(?:ий|а|е|і|ого|ої)|' +
  'м[\'’ʼ]?ятн(?:ий|а|е|і|ого|ої)|сін(?:ій|я|є|і)|син(?:ій|я|є|і)|сір(?:ий|а|е|і|ого|ої)|' +
  'беж(?:ев(?:ий|а|е|і|ого|ої))?|хакі|какао|лаванда|оливка|пудра|шоколад|карамель|гірчиця|мікс' +
  '))';
const COLOR_RE = new RegExp(`(?<![${ALNUM}])(${COLOR_WORD})(?![${ALNUM}])`, 'giu');

function colorStem(label) {
  return label.toLowerCase().replace(/(?:ий|ій|а|я|е|є|і|ого|ої)$/u, '');
}

/** Якщо в назві є рівно один колір (або один і той самий кілька разів) — повертає { base, label } */
function splitColor(name) {
  const matches = [...name.matchAll(COLOR_RE)];
  if (!matches.length) return null;
  const stems = new Set(matches.map(m => colorStem(m[1])));
  if (stems.size !== 1) return null;
  let base = name;
  for (const m of [...matches].reverse()) {
    base = `${base.slice(0, m.index)} ${base.slice(m.index + m[0].length)}`;
  }
  const first = matches[0][1];
  return { base: dropLeftovers(base).replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim(), label: first[0].toUpperCase() + first.slice(1).toLowerCase(), stem: [...stems][0] };
}

function annotateColors(products, stats) {
  // Картка = група розмірів/ваги або окремий товар
  const cards = new Map();
  for (const p of products) {
    const key = p.group || `#${p.id}`;
    if (!cards.has(key)) cards.set(key, []);
    cards.get(key).push(p);
  }

  const buckets = new Map();
  const addTo = (key, entry) => {
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(entry);
  };
  const colorKey = (p, base) => `${p.category}|color|${normalizeKey(base)}`;
  const isValid = list => {
    const stems = new Set(list.map(c => c.stem));
    return stems.size >= 2 && stems.size === list.length;
  };

  for (const members of cards.values()) {
    const first = members[0];
    const name = first.baseName || workName(first);
    const parts = splitColor(name);
    if (!parts || !parts.base) continue;
    // усі товари картки повинні мати один і той самий колір
    addTo(colorKey(first, parts.base), { members, ...parts });
  }

  // Окремий товар, у назві якого і колір, і розмір/вага ("Шлея ... XS3 рожевий"),
  // коли цей колір є лише в одному розмірі. Без розміру його назва не збігається
  // з іншими кольорами, тож пробуємо прибрати розмір і шукати картку ще раз.
  for (const p of products) {
    if (p.group) continue;
    const direct = splitColor(workName(p));
    const directValid = direct && direct.base && isValid(buckets.get(colorKey(p, direct.base)) || []);
    for (const dim of DIMENSIONS) {
      const sp = dim.split(p);
      if (!sp || !sp.base) continue;
      const cp = splitColor(sp.base);
      if (!cp || !cp.base) continue;
      const key = colorKey(p, cp.base);
      // Уже є картка кольорів без розміру — переходимо до ширшої, лише якщо вона існує
      if (directValid && !(buckets.get(key) || []).length) break;
      if (direct && direct.base) {
        const old = buckets.get(colorKey(p, direct.base));
        const i = old ? old.findIndex(c => c.members[0] === p) : -1;
        if (i !== -1) old.splice(i, 1);
      }
      addTo(key, { members: [p], ...cp, single: { dim, ...sp } });
      break;
    }
  }

  for (const [key, list] of buckets) {
    // Кілька окремих товарів одного кольору з різними розмірами — одна група розмірів
    const byStem = new Map();
    for (const c of list) {
      if (!byStem.has(c.stem)) byStem.set(c.stem, []);
      byStem.get(c.stem).push(c);
    }
    const merged = [];
    for (const same of byStem.values()) {
      if (same.length === 1) { merged.push(same[0]); continue; }
      const dims = new Set(same.map(c => c.single && c.single.dim.name));
      const labels = new Set(same.map(c => c.single && c.single.label));
      if (same.some(c => !c.single) || dims.size !== 1 || labels.size !== same.length) { merged.push(...same); continue; }
      merged.push({ ...same[0], members: same.flatMap(c => c.members), singles: same });
    }
    list.splice(0, list.length, ...merged);
  }

  for (const [key, cardsInBucket] of buckets) {
    if (!isValid(cardsInBucket)) continue;
    for (const c of cardsInBucket) {
      const singles = c.singles || (c.single ? [c] : []);
      if (singles.length) {
        const dim = singles[0].single.dim;
        const sizeBase = singles[0].single.base;
        const groupKey = `${singles[0].members[0].category}|${dim.name}|${normalizeKey(sizeBase)}`;
        singles
          .map(s => ({ p: s.members[0], label: s.single.label, order: dim.value(s.single.label) }))
          .sort((a, b) => a.order - b.order)
          .forEach((m, i) => {
            m.p.group = groupKey;
            m.p.size = m.label;
            m.p.baseName = sizeBase;
            m.p.sizeOrder = i;
          });
      }
      for (const p of c.members) {
        p.colorGroup = key;
        p.color = c.label;
        p.colorBaseName = c.base;
      }
    }
    stats.colorGroups = (stats.colorGroups || 0) + 1;
    stats.colorItems = (stats.colorItems || 0) + cardsInBucket.reduce((n, c) => n + c.members.length, 0);
  }
}

/**
 * Додає group/size/baseName/sizeOrder. Повертає статистику та список товарів,
 * які не потрапили до груп через підозрілу ціну.
 */
function annotateVariants(products) {
  for (const p of products) {
    delete p.group;
    delete p.size;
    delete p.baseName;
    delete p.sizeOrder;
    delete p.colorGroup;
    delete p.color;
    delete p.colorBaseName;
  }

  const stats = { groups: 0, items: 0, byType: {}, suspicious: [] };

  for (const dim of DIMENSIONS) {
    const buckets = new Map();
    for (const p of products) {
      if (p.group) continue;
      const parts = dim.split(p);
      if (!parts || !parts.base) continue;
      const key = `${p.category}|${dim.name}|${normalizeKey(parts.base)}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push({ p, ...parts, order: dim.value(parts.label) });
    }

    for (const [key, all] of buckets) {
      if (new Set(all.map(m => m.label)).size < 2) continue;
      let members = all;

      if (dim.priceCheck) {
        // Товари, що продаються на вагу, мають ціну за кг — у групу не беремо
        const weighed = members.filter(m => m.p.unit !== undefined && m.p.unit !== 1);
        stats.suspicious.push(...weighed.map(m => ({ name: m.p.name, price: m.p.price, why: 'ціна за одиницю ваги (unit≠1)' })));
        members = members.filter(m => !weighed.includes(m));

        // Більший варіант не може коштувати менше за менший
        members.sort((a, b) => a.order - b.order);
        const kept = [];
        for (const m of members) {
          if (kept.length && m.p.price < kept[kept.length - 1].p.price) {
            stats.suspicious.push({ name: m.p.name, price: m.p.price, why: 'дешевший за менший варіант' });
            continue;
          }
          kept.push(m);
        }
        members = kept;
      }

      const labels = new Set(members.map(m => m.label));
      if (labels.size < 2 || members.length !== labels.size) continue;

      members.sort((a, b) => a.order - b.order);
      const baseName = members[0].base;
      members.forEach((m, i) => {
        m.p.group = key;
        m.p.size = m.label;
        m.p.baseName = baseName;
        m.p.sizeOrder = i;
      });
      stats.groups += 1;
      stats.items += members.length;
      stats.byType[dim.name] = (stats.byType[dim.name] || 0) + 1;
    }
  }
  annotateColors(products, stats);
  return stats;
}

module.exports = { annotateVariants };

if (require.main === module) {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const { groups, items, byType, suspicious, colorGroups = 0, colorItems = 0 } = annotateVariants(products);
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2), 'utf-8');
  console.log(`✅ Груп варіантів: ${groups}, товарів у групах: ${items}`, byType);
  console.log(`🎨 Груп кольорів: ${colorGroups}, товарів у них: ${colorItems}`);
  if (suspicious.length) {
    console.log(`⚠️  Не об'єднано через підозрілу ціну (${suspicious.length}):`);
    suspicious.forEach(s => console.log(`   • ${s.name} — ${s.price} грн (${s.why})`));
  }
}
