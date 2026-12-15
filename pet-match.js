/* ═══════════════════════════════════════════════════════
   pet-match.js — персональний каталог під улюбленця.

   Чиста логіка без DOM: за назвою/категорією товару вгадує,
   для кого він (кіт, собака, гризун…), і порівнює з профілем
   тварини (вид, вік, вага, стерилізація, алергії, улюблена їжа).

   PetMatch.check(product, pet) → {
     hide:  true  — товар для іншого виду, у персональному каталозі не показуємо
     fit:   true  — товар явно для цього виду (а не «для всіх»)
     warns: ['Містить курку', …] — несумісності, картка позначається ⚠️
     score: число — чим більше, тим вище в списку
   }
   ═══════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  const L = 'а-яіїєґa-z';                     // літери: межа слова для кирилиці
  const word = src => new RegExp('(^|[^' + L + '])(' + src + ')', 'i');

  /* ── Для кого товар ── */
  const SPECIES_RE = {
    cat:    word('кот|кіт|кіш|кицьк|кошен|котя|cat|kitten|feline|британ|мейн-?кун|перськ|сфінкс|наповнювач|драпак|дражнилк|gimcat|mavsy|sterili[sz]ed|sterelised|стерелізед'),
    dog:    word('собак|пес|псів|песик|цуцен|щен|dog|дог(?![' + L + '])|puppy|canine|малих порід|середніх порід|великих порід|small breed|medium breed|large breed|yorkshire|чихуахуа|йорк|мопс|такс|лабрадор|вівчар|бульдог|спаніел|шпіц|пакети для фекал|фекал|комбінезон|кофт|шубк|дощовик|светр|куртк|жилет|взуття|черевик|намордник|повід|рулетк|flexi|флексі|пелюшк|кістк|гризінн|нексгард|nexgard|сімпарік|simparica|бравекто|bravecto'),
    rodent: word('гризун|хом.?як|шиншил|морськ\\S* свин|щур|криса|дегу|сіно'),
    rabbit: word('для кролик|для кроля|кроликів'),
    bird:   word('папуг|птах|птиц|канарк|амадин'),
    fish:   word('рибок|акваріум')
  };
  // Бренди, які в RO App лежать окремою категорією і роблять корм лише для котів
  const CAT_BRANDS = ['Delickciouns', 'Gourme', 'Gim cat', 'Cat chow', 'Cherie', 'Club 4 Paws'];
  const SMALL_PETS = ['rodent', 'rabbit', 'bird'];

  function speciesOf(p) {
    const text = (p.searchText || p.name || '') + ' ' + (p.description || '');
    const set = new Set();
    for (const [sp, re] of Object.entries(SPECIES_RE)) if (re.test(text)) set.add(sp);
    if (!set.size && CAT_BRANDS.includes(p.category)) set.add('cat');
    // лінійки кормів за розміром породи (Royal Canin mini/medium/maxi) — собачі
    if (!set.size && /(^|[^a-z])(mini|medium|maxi|giant)([^a-z]|$)/i.test(text) && !/наповнювач|шлея|нашийник|комбінезон/i.test(text)) set.add('dog');
    if (p.category === 'Драпаки') set.add('cat');
    if (p.category === 'Папуги та гризуни' && !set.size) SMALL_PETS.forEach(s => set.add(s));
    // «з кроликом», «з куркою» — це смак корму, а не тварина
    if (set.has('cat') || set.has('dog')) { set.delete('rabbit'); set.delete('bird'); }
    // наповнювач для гризунів — не котячий
    if (set.has('rodent') && /наповнювач/i.test(text) && !/кот|кіт|cat/i.test(text)) set.delete('cat');
    return set;
  }

  /* ── Вік тварини в місяцях ── */
  function ageMonths(pet) {
    if (pet.birth) {
      const b = new Date(pet.birth + 'T00:00:00'), now = new Date();
      if (isNaN(b)) return null;
      let m = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
      if (now.getDate() < b.getDate()) m--;
      return m >= 0 ? m : null;
    }
    const s = String(pet.age || '').toLowerCase().replace(',', '.');
    if (!s) return null;
    let total = 0, found = false;
    const y = s.match(/(\d+(?:\.\d+)?)\s*(р|л|y)/);
    const mo = s.match(/(\d+)\s*(міс|мес|m)/);
    if (y) { total += parseFloat(y[1]) * 12; found = true; }
    if (mo) { total += parseInt(mo[1], 10); found = true; }
    if (!found && /^\d+(\.\d+)?$/.test(s.trim())) { total = parseFloat(s) * 12; found = true; }
    return found ? Math.round(total) : null;
  }

  /* ── Вікові лінійки корму ── */
  const JUNIOR_RE = word('kitten|кошен|junior|юніор|puppy|цуцен|щен|baby|бейбі|starter|стартер|котят');
  const ADULT_RE  = word('adult|дорослих|дорослого|адалт|едалт');
  const SENIOR_RE = /senior|сеніор|\b(7|8|10|11|12)\s*\+|mature|ageing|літніх|старіючих|старших/i;

  /* ── Розмір собаки ── */
  const SMALL_DOG_RE = word('mini|міні|малих порід|дрібних порід|small|маленьк|toy|той-|x-small|чихуахуа|йорк');
  const LARGE_DOG_RE = word('maxi|максі|великих порід|large|giant|гігант');

  const STERIL_RE     = /стерил|steril|neutered|кастр/i;
  const GRAIN_FREE_RE = /grain[\s-]*free|без\s*зерн|беззерн|без\s*злак|low\s*grain|низькозерн/i;

  /* ── Алергени: тег з профілю → що шукати в назві ── */
  const ALLERGENS = [
    { tag: /кур|chicken|птиц|poultry/,        re: 'курк|курят|курин|курей|chicken|poultry|птиц|птах' , label: 'курку' },
    { tag: /ялов|beef|телят|говяд/,          re: 'ялович|beef|телят|veal|говяд',                      label: 'яловичину' },
    { tag: /індик|індич|turkey/,             re: 'індич|індик|turkey',                                label: 'індичку' },
    { tag: /качк|duck/,                       re: 'качк|качин|duck',                                   label: 'качку' },
    { tag: /ягн|баран|lamb/,                  re: 'ягн|баранин|lamb|ламб',                             label: 'ягня' },
    { tag: /риб|fish|лосос|тун|salmon/,       re: 'риб|fish|лосос|salmon|тунец|тунц|tuna|оселед|herring|форел|trout|тріск|cod|сардин|анчоус|ocean|океан|морепрод|креветк|мідії|мідіями', label: 'рибу' },
    { tag: /свин|pork/,                       re: 'свин|pork',                                         label: 'свинину' },
    { tag: /кролик|кроля|rabbit/,             re: 'кролик|кроля|кролят|rabbit',                        label: 'кролика' },
    { tag: /молок|лакт|milk|dairy|сир/,       re: 'молок|молоч|лакто|milk|dairy|cheese|сиром|сирн|йогурт|вершк', label: 'молочне' },
    { tag: /яйц|яєч|egg/,                     re: 'яйц|яєч|egg',                                       label: 'яйце' },
    { tag: /соя|соєв|soy/,                    re: 'соя|соєв|soy',                                      label: 'сою' },
    { tag: /кукур|corn|maize/,                re: 'кукурудз|corn|maize',                               label: 'кукурудзу' },
    { tag: /^рис|rice/,                       re: 'рис|rice',                                          label: 'рис' },
    { tag: /пшен|wheat|глютен|gluten/,        re: 'пшен|wheat|глютен|gluten',                          label: 'пшеницю' }
  ];
  const GRAIN_TAG = /зерн|злак|grain/;
  // явна згадка зернових у назві (рис, пшениця, кукурудза, ячмінь, овес, просо…)
  const GRAIN_RE = word('рис(?![' + L + '])|рисом|рису|rice|пшен|wheat|кукурудз|corn|maize|ячмін|barley|овес|вівс|oat|прос[оа]|millet|злак|cereal|зерн|grain(?![\\s-]*free)');
  const GRAIN_FREE_BRANDS = ['Acana', 'Carnilove'];

  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function allergenRules(allergies) {
    const rules = [];
    for (const raw of allergies || []) {
      const a = String(raw).toLowerCase().trim();
      if (!a) continue;
      if (GRAIN_TAG.test(a)) { rules.push({ grain: true, label: raw }); continue; }
      const known = ALLERGENS.find(x => x.tag.test(a));
      if (known) { rules.push({ re: word(known.re), label: known.label, src: known.re }); continue; }
      // невідомий алерген — шукаємо за основою слова
      const stem = a.length > 5 ? a.slice(0, a.length - 2) : a;
      if (stem.length >= 3) rules.push({ re: word(esc(stem)), label: raw, src: esc(stem) });
    }
    return rules;
  }

  function prefWords(pref) {
    return String(pref || '').toLowerCase().split(/[\s,.;/]+/).filter(w => w.length >= 4).map(w => w.slice(0, Math.max(4, w.length - 2)));
  }

  /* food: 'dry' | 'wet' | 'treat' | '' — що за товар (визначає script.js) */
  function check(p, pet, food) {
    const res = { hide: false, fit: false, warns: [], score: 0 };
    if (!pet) return res;
    const text = ((p.searchText || p.name || '') + ' ' + (p.description || '')).toLowerCase();
    const sp = pet.species;
    const isFood = !!food;

    /* 1. Вид */
    if (sp && sp !== 'other') {
      const set = speciesOf(p);
      if (set.size) {
        if (set.has(sp)) { res.fit = true; res.score += 10; }
        else { res.hide = true; return res; }
      } else if (sp !== 'cat' && sp !== 'dog') {
        res.hide = true; return res;            // кролику не пропонуємо «нейтральний» м'ячик
      } else if (isFood && food !== 'treat') {
        res.score -= 2;                         // корм невідомо для кого — нижче
      }
    }

    /* 2. Вік (лише для корму) */
    const months = ageMonths(pet);
    if (isFood && food !== 'treat' && months !== null) {
      const junior = JUNIOR_RE.test(text), adult = ADULT_RE.test(text), senior = SENIOR_RE.test(text);
      const young = months < 12;
      if (young && (adult || senior) && !junior) res.warns.push('Для дорослих тварин');
      else if (!young && junior && !adult) res.warns.push(sp === 'dog' ? 'Для цуценят' : sp === 'cat' ? 'Для кошенят' : 'Для молодих тварин');
      else if (months < 84 && senior && !adult) res.warns.push('Для літніх тварин');
      else if ((young && junior) || (months >= 84 && senior) || (!young && months < 84 && adult)) res.score += 3;
    }

    /* 3. Розмір собаки */
    if (sp === 'dog' && isFood && pet.weight) {
      const w = parseFloat(String(pet.weight).replace(',', '.'));
      const small = SMALL_DOG_RE.test(text), large = LARGE_DOG_RE.test(text);
      if (w && w < 10 && large && !small) res.warns.push('Для великих порід');
      else if (w && w > 25 && small && !large) res.warns.push('Для малих порід');
      else if (w && ((w < 10 && small) || (w > 25 && large))) res.score += 2;
    }

    /* 4. Стерилізація */
    if (isFood && STERIL_RE.test(text)) {
      if (pet.sterilized === 'yes') res.score += 3;
      else if (pet.sterilized === 'no') res.score -= 1;
    }

    /* 5. Алергії */
    if (isFood) {
      for (const rule of allergenRules(pet.allergies)) {
        if (rule.grain) {
          if (GRAIN_FREE_RE.test(text) || GRAIN_FREE_BRANDS.includes(p.category)) res.score += 4;
          else if (GRAIN_RE.test(text)) res.warns.push('Містить зернові');
          continue;
        }
        const m = text.match(rule.re);
        if (!m) continue;
        const before = text.slice(Math.max(0, m.index - 6), m.index + m[1].length);
        if (/без\s*$/.test(before)) { res.score += 1; continue; }   // «без курки»
        res.warns.push('Містить ' + rule.label);
      }
    }

    /* 6. Улюблена їжа */
    const pw = prefWords(pet.foodPref);
    if (pw.length && pw.some(w => text.includes(w))) res.score += 3;

    if (res.warns.length) res.score -= 100;
    return res;
  }

  const api = { check, speciesOf, ageMonths, allergenRules };
  root.PetMatch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
