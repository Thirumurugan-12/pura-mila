// Hindi / Hinglish / English utterance -> structured ration fields.
// Pure functions, no I/O. Designed for Web Speech API output, which mixes
// digits, Devanagari words, romanised Hindi and stray punctuation.

// ---------- normalisation ----------


/** Normalise a Devanagari/Latin string so dictionary lookups are stable. */
export function normWord(s) {
  return String(s)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966)) // Devanagari digits
    .replace(/[\u0BE6-\u0BEF]/g, (d) => String(d.charCodeAt(0) - 0x0be6)) // Tamil digits
    .replace(/\u0901/g, '\u0902') // chandrabindu -> anusvara (पाँच == पांच)
    .replace(/\u093C/g, '') // drop nukta (ड़ == ड, ढ़ == ढ)
    .replace(/[\u200B-\u200D\uFEFF]/g, ''); // zero-width joiners
}

// ---------- number words ----------

// value -> spellings (romanised variants + Devanagari)
const NUMBER_SPELLINGS = {
  0: ['shunya', 'shoonya', 'sunya', 'zero', 'शून्य', 'जीरो', 'ज़ीरो'],
  1: ['ek', 'aek', 'one', 'एक'],
  2: ['do', 'doh', 'two', 'दो'],
  3: ['teen', 'tin', 'three', 'तीन'],
  4: ['char', 'chaar', 'chār', 'four', 'चार'],
  5: ['paanch', 'panch', 'paanc', 'panc', 'pach', 'five', 'पांच', 'पाँच', 'पाच'],
  6: ['chhe', 'chhah', 'chah', 'chhai', 'chheh', 'chha', 'six', 'छह', 'छः', 'छै', 'छे', 'छ'],
  7: ['saat', 'sat', 'seven', 'सात'],
  8: ['aath', 'aat', 'ath', 'eight', 'आठ'],
  9: ['nau', 'nao', 'nine', 'नौ'],
  10: ['das', 'dus', 'dass', 'ten', 'दस'],
  11: ['gyarah', 'gyara', 'gyaarah', 'igyarah', 'eleven', 'ग्यारह'],
  12: ['barah', 'baarah', 'bara', 'baara', 'twelve', 'बारह'],
  13: ['terah', 'tera', 'thirteen', 'तेरह'],
  14: ['chaudah', 'chauda', 'chodah', 'choudah', 'chowdah', 'fourteen', 'चौदह'],
  15: ['pandrah', 'pandra', 'pandhrah', 'pandhra', 'fifteen', 'पंद्रह', 'पन्द्रह'],
  16: ['solah', 'sola', 'sixteen', 'सोलह'],
  17: ['satrah', 'satra', 'sattrah', 'seventeen', 'सत्रह'],
  18: ['atharah', 'athara', 'attharah', 'athaarah', 'eighteen', 'अठारह'],
  19: ['unnis', 'unees', 'unnees', 'unis', 'nineteen', 'उन्नीस'],
  20: ['bees', 'bis', 'beess', 'twenty', 'बीस'],
  21: ['ikkis', 'ikkees', 'ikees', 'इक्कीस'],
  22: ['bais', 'baees', 'baaees', 'baais', 'बाईस', 'बाइस'],
  23: ['teis', 'teyis', 'teees', 'tees ek', 'तेईस', 'तेइस'],
  24: ['chaubis', 'chaubees', 'chobis', 'choubees', 'चौबीस'],
  25: ['pachchis', 'pachis', 'pachees', 'pachchees', 'pacchis', 'pacchees', 'पच्चीस', 'पचीस'],
  26: ['chhabbis', 'chhabees', 'chabbis', 'chhabbees', 'छब्बीस'],
  27: ['sattais', 'sattaees', 'sataees', 'sattaais', 'सत्ताईस', 'सत्ताइस'],
  28: ['atthais', 'athaees', 'atthaees', 'athais', 'अट्ठाईस', 'अठ्ठाईस', 'अट्ठाइस'],
  29: ['untis', 'untees', 'unatees', 'unatis', 'उनतीस', 'उन्तीस'],
  30: ['tees', 'tis', 'thirty', 'तीस'],
  31: ['iktis', 'iktees', 'ikatees', 'इकतीस', 'इकत्तीस'],
  32: ['battis', 'battees', 'batis', 'बत्तीस'],
  33: ['taintis', 'taintees', 'tentis', 'taitees', 'tetis', 'तैंतीस', 'तेतीस', 'तैतीस'],
  34: ['chautis', 'chauntees', 'chontis', 'chautees', 'चौंतीस', 'चौतीस'],
  35: ['paintis', 'paintees', 'pentis', 'paitees', 'पैंतीस', 'पैतीस'],
  36: ['chhattis', 'chhattees', 'chattis', 'छत्तीस'],
  37: ['saintis', 'saintees', 'sentis', 'सैंतीस', 'सैतीस'],
  38: ['adtis', 'artees', 'artis', 'adtees', 'arthis', 'अड़तीस', 'अडतीस'],
  39: ['untalis', 'untaalees', 'untalees', 'उनतालीस', 'उन्तालीस'],
  40: ['chalis', 'chalees', 'chaalis', 'chaalees', 'forty', 'चालीस'],
  41: ['iktalis', 'iktaalees', 'iktalees', 'इकतालीस'],
  42: ['bayalis', 'bayaalees', 'bayalees', 'बयालीस'],
  43: ['tentalis', 'taintaalees', 'taintalis', 'तैंतालीस', 'तेतालीस'],
  44: ['chavalis', 'chauvalees', 'chawalis', 'chauwalis', 'चवालीस', 'चौवालीस'],
  45: ['paintalis', 'paintaalees', 'pentalis', 'paintalees', 'पैंतालीस', 'पैतालीस'],
  46: ['chhiyalis', 'chhiyaalees', 'chiyalis', 'छियालीस'],
  47: ['saintalis', 'saintaalees', 'sentalis', 'सैंतालीस'],
  48: ['adtalis', 'artaalees', 'artalis', 'adtalees', 'अड़तालीस', 'अडतालीस'],
  49: ['unchas', 'unchaas', 'unanchas', 'उनचास'],
  50: ['pachas', 'pachaas', 'pachchas', 'fifty', 'पचास'],
};

// English compounds ("twenty five") are handled by ENGLISH_TENS + units.
const ENGLISH_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50 };
const ENGLISH_UNITS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

// Tamil script + Tanglish, 1-19 and round tens. 21-49 are built below.
const TAMIL_SPELLINGS = {
  0: ['poojyam', 'பூஜ்யம்', 'பூஜ்ஜியம்'],
  1: ['onnu', 'ondru', 'onru', 'oru', 'ஒன்று', 'ஒண்ணு', 'ஒரு'],
  2: ['rendu', 'randu', 'irandu', 'erandu', 'irendu', 'இரண்டு', 'ரெண்டு'],
  3: ['moonu', 'munu', 'moondru', 'mundru', 'moonru', 'மூன்று', 'மூணு'],
  4: ['naalu', 'nalu', 'naangu', 'nangu', 'naanku', 'நான்கு', 'நாலு'],
  5: ['anju', 'anji', 'ainthu', 'aindhu', 'ainju', 'ஐந்து', 'அஞ்சு', 'அஞ்சி'],
  6: ['aaru', 'aru', 'ஆறு'],
  7: ['ezhu', 'elu', 'yezhu', 'ezu', 'ஏழு'],
  8: ['ettu', 'yettu', 'எட்டு'],
  9: ['onbathu', 'onpathu', 'ombodhu', 'ombathu', 'onbadhu', 'ஒன்பது'],
  10: ['pathu', 'paththu', 'padhu', 'பத்து'],
  11: ['pathinonnu', 'pathinondru', 'pathinoru', 'பதினொன்று', 'பதினொரு', 'பதினொண்ணு'],
  12: ['panirendu', 'pannirendu', 'pannirandu', 'panirandu', 'பன்னிரண்டு', 'பன்னெண்டு'],
  13: ['pathimoonu', 'pathinmoondru', 'pathimunu', 'பதின்மூன்று', 'பதிமூணு'],
  14: ['pathinaalu', 'pathinangu', 'pathinaangu', 'பதினான்கு', 'பதினாலு'],
  15: ['pathinanju', 'pathinainthu', 'pathinaindhu', 'பதினைந்து', 'பதினஞ்சு'],
  16: ['pathinaaru', 'pathinaru', 'பதினாறு'],
  17: ['pathinezhu', 'pathinelu', 'பதினேழு'],
  18: ['pathinettu', 'பதினெட்டு'],
  19: ['pathonbathu', 'pathombodhu', 'pathonpathu', 'பத்தொன்பது'],
  20: ['irubathu', 'irupathu', 'iruvathu', 'irubadhu', 'இருபது'],
  30: ['muppathu', 'muppadhu', 'mupathu', 'முப்பது'],
  40: ['naarpathu', 'narpathu', 'naapathu', 'naarbathu', 'நாற்பது'],
  50: ['aimbathu', 'ambathu', 'aimpathu', 'aimbadhu', 'ஐம்பது'],
};
// Tens stems used in compounds: "irubathi anju", "இருபத்தி ஐந்து", fused "இருபத்தைந்து".
const TAMIL_TENS_STEMS = {
  20: { latin: ['irubath', 'irupath', 'iruvath'], ta: 'இருபத்' },
  30: { latin: ['muppath', 'mupath'], ta: 'முப்பத்' },
  40: { latin: ['naarpath', 'narpath', 'naarbath'], ta: 'நாற்பத்' },
};
const TAMIL_FUSED_LATIN = { onnu: 1, ondru: 1, irendu: 2, irandu: 2, umoonu: 3, imoonu: 3, unaalu: 4, inaalu: 4, anju: 5, ianju: 5, iyanju: 5, aaru: 6, iyaaru: 6, ezhu: 7, iyezhu: 7, ettu: 8, iyettu: 8, onbathu: 9, ombodhu: 9 };
const TAMIL_FUSED_TA = { 'தொன்று': 1, 'திரண்டு': 2, 'துமூன்று': 3, 'துநான்கு': 4, 'தைந்து': 5, 'தஞ்சு': 5, 'தாறு': 6, 'தேழு': 7, 'தெட்டு': 8, 'தொன்பது': 9 };

const NUMBER_WORDS = new Map();
for (const spellings of [NUMBER_SPELLINGS, TAMIL_SPELLINGS]) {
  for (const [v, words] of Object.entries(spellings)) {
    for (const w of words) if (!w.includes(' ')) NUMBER_WORDS.set(normWord(w), Number(v));
  }
}
// "irubathi" / "இருபத்தி" style tens prefixes, followed by a unit word (1-9)
const TENS_PREFIX = new Map();
for (const [tens, { latin, ta }] of Object.entries(TAMIL_TENS_STEMS)) {
  const t = Number(tens);
  for (const stem of latin) {
    for (const [suf, u] of Object.entries(TAMIL_FUSED_LATIN)) NUMBER_WORDS.set(stem + suf, t + u);
    for (const j of ['i', 'hi', 'thi', 'tu']) TENS_PREFIX.set(stem + j, t);
  }
  for (const [suf, u] of Object.entries(TAMIL_FUSED_TA)) NUMBER_WORDS.set(normWord(ta + suf), t + u);
  for (const j of ['தி', 'து']) TENS_PREFIX.set(normWord(ta + j), t);
}
// Round Tamil tens that may also be followed by a unit word ("irubathu anju").
const TENS_JOINERS = new Set(['irubathu', 'irupathu', 'muppathu', 'naarpathu', 'இருபது', 'முப்பது', 'நாற்பது'].map(normWord));

// Tamil halves: "arai" = 0.5, "X arai" = X + 0.5, fused "rendarai" = 2.5.
const HALF_SUFFIX = new Set(['arai', 'அரை'].map(normWord));
for (const [w, v] of Object.entries({
  onnarai: 1.5, onrarai: 1.5, rendarai: 2.5, randarai: 2.5, moonarai: 3.5, moondrarai: 3.5, naalarai: 4.5, naangarai: 4.5, anjarai: 5.5, aintharai: 5.5,
  'ஒன்றரை': 1.5, 'இரண்டரை': 2.5, 'ரெண்டரை': 2.5, 'மூன்றரை': 3.5, 'நான்கரை': 4.5, 'நாலரை': 4.5, 'ஐந்தரை': 5.5,
})) NUMBER_WORDS.set(normWord(w), v);

// Words that are numbers but also common non-number words ("do" = give,
// "sat", "tera" = your, "bara" = big). Only treated as numbers when followed
// by a unit, a member word or a commodity.
const AMBIGUOUS_NUMBER_WORDS = new Set(['do', 'doh', 'tin', 'sat', 'tera', 'bara', 'bis', 'ath', 'pach', 'tis', 'one', 'छ', 'छे', 'oru', 'aru', 'elu', 'anji', 'ஒரு'].map(normWord));

const FRACTION_WORDS = new Map(
  [
    ['dhai', 2.5], ['dhaai', 2.5], ['adhai', 2.5], ['ढाई', 2.5],
    ['dedh', 1.5], ['derh', 1.5], ['ded', 1.5], ['dedhh', 1.5], ['डेढ़', 1.5], ['डेढ', 1.5],
    ['aadha', 0.5], ['aadhaa', 0.5], ['adha', 0.5], ['aadhi', 0.5], ['adhi', 0.5], ['half', 0.5], ['आधा', 0.5], ['आधी', 0.5],
  ].map(([w, v]) => [normWord(w), v]),
);

const PREFIX_MODIFIERS = new Map(
  [
    ['saadhe', 0.5], ['sadhe', 0.5], ['saade', 0.5], ['sade', 0.5], ['saadhey', 0.5], ['साढ़े', 0.5], ['साढे', 0.5],
    ['sawa', 0.25], ['sava', 0.25], ['savaa', 0.25], ['sawaa', 0.25], ['सवा', 0.25],
    ['paune', -0.25], ['pone', -0.25], ['paune', -0.25], ['pauney', -0.25], ['पौने', -0.25],
  ].map(([w, v]) => [normWord(w), v]),
);

// ---------- vocabulary ----------

const toSet = (arr) => new Set(arr.map(normWord));

const UNIT_WORDS = toSet([
  'kg', 'kgs', 'kilo', 'kilos', 'kila', 'keelo', 'kilogram', 'kilograms', 'kilogramme', 'kelo',
  'किलो', 'किलोग्राम', 'किग्रा', 'केजी', 'कीलो',
  'கிலோ', 'கிலோவும்', 'கிலோவுக்கு', 'kilovum',
]);
const GRAM_WORDS = toSet(['gram', 'grams', 'gm', 'gms', 'ग्राम', 'கிராம்']);

const MEMBER_WORDS = toSet([
  'log', 'logon', 'logo', 'loge', 'members', 'member', 'sadasya', 'sadsya', 'naam', 'name', 'names',
  'vyakti', 'vyaktiyon', 'jan', 'jane', 'people', 'persons', 'person', 'unit', 'units', 'yunit',
  'लोग', 'लोगों', 'लोगो', 'सदस्य', 'नाम', 'व्यक्ति', 'जन', 'जने', 'यूनिट', 'मेंबर', 'मेम्बर',
  'per', 'peru', 'pear', 'nabar', 'nabargal', 'உறுப்பினர்', 'பேர்', 'பேரு', 'நபர்', 'நபர்கள்', 'பெயர்',
]);
const FAMILY_WORDS = toSet([
  'parivar', 'pariwar', 'family', 'ghar', 'members', 'member', 'sadasya', 'परिवार', 'घर', 'सदस्य',
  'kudumbam', 'kudumbathula', 'kudumbathil', 'kudumbathile', 'kudumbathla', 'veetla', 'veetil', 'veettula',
  'குடும்பம்', 'குடும்பத்தில்', 'குடும்பத்துல', 'வீட்டில்', 'வீட்டுல',
]);

const SHOP_WORDS = toSet([
  'dukaan', 'dukan', 'dukkan', 'dookan', 'shop', 'kotedar', 'kotdar', 'kotedaar', 'fps', 'dealer', 'depot',
  'दुकान', 'कोटेदार', 'डीलर',
  'kadai', 'kadaila', 'kadaiyil', 'kadayil', 'kadaiyila', 'கடை', 'கடையில்', 'கடையில', 'கடைல',
]);
const SHOP_FILLER = toSet(['number', 'no', 'nambar', 'nmbr', 'num', 'id', 'sankhya', 'ka', 'ki', 'नंबर', 'नम्बर', 'संख्या', 'का', 'की', 'en', 'enn', 'ennu', 'எண்', 'நம்பர்', 'ration', 'ரேஷன்']);

const NEGATION_WORDS = toSet([
  'nahi', 'nahin', 'nai', 'nhi', 'nahee', 'not', 'नहीं', 'नही', 'ना',
  'illa', 'illai', 'kidaikala', 'kidaikkala', 'kidaikkalai', 'kidaikavillai', 'kidaikkavillai', 'tharala', 'kodukkala', 'varala',
  'இல்லை', 'இல்ல', 'கிடைக்கவில்லை', 'கிடைக்கல', 'தரவில்லை', 'கொடுக்கவில்லை', 'வரவில்லை',
]);

// Built-in aliases are merged with data/entitlements.json aliases.
const EXTRA_ALIASES = {
  rice: ['chawal', 'chaawal', 'chaval', 'chanwal', 'chawl', 'chaawl', 'chawwal', 'rice', 'bhat', 'chawalon', 'चावल', 'चाँवल', 'भात'],
  wheat: ['gehu', 'gehun', 'gehoon', 'gehoo', 'gehum', 'gahu', 'gaihu', 'gehuun', 'genhu', 'wheat', 'atta', 'aata', 'गेहूं', 'गेहूँ', 'गेहू', 'गेंहू', 'गेंहूं', 'आटा'],
};
EXTRA_ALIASES.rice.push('arisi', 'arusi', 'arsi', 'arishi', 'அரிசி');
EXTRA_ALIASES.wheat.push('kodhumai', 'godhumai', 'gothumai', 'kothumai', 'godumai', 'கோதுமை');
// Tamil is agglutinative ("அரிசியும்", "arisiyum"): aliases this long also match as prefixes.
const PREFIX_ALIAS_MIN = 4;

const AAY_RE = /\b(antyodaya|antyoday|antodaya|antyodya|antyodaye|antiodaya|antyoda|anthiyodhaya|andhiyodhaya|anthiyodaya|anthyodaya|andhyodaya|aay|a\s?a\s?y)\b|अंत्योदय|अन्त्योदय|अंतोदय|अंत्योदया|அந்தியோதயா|அந்த்யோதயா|அந்தியோதய/;
const PHH_RE = /\b(patra\s+grihasthi|patra\s+grahasthi|patra\s+grihasti|paatra\s+grihasthi|grihasthi|grahasthi|phh|p\s?h\s?h|priority|samanya|saamanya|munnurimai|munnurumai|munnurimay)\b|पात्र\s*गृहस्थी|गृहस्थी|सामान्य|प्राथमिक|முன்னுரிமை/;

// ---------- tokenisation ----------

/**
 * Lowercase, map Devanagari digits, strip punctuation (keeping decimals),
 * split digit/letter runs ("20kg" -> "20 kg") and return word tokens.
 */
export function tokenize(text) {
  let s = normWord(text);
  s = s.replace(/(\d),(\d{3})\b/g, '$1$2'); // 1,000 -> 1000
  s = s.replace(/(\d)\s*\.\s*(\d)/g, '$1.$2'); // "2 . 5" -> 2.5
  s = s.replace(/(\d)\s*\/\s*(\d)/g, '$1/$2');
  // keep letters (any script), combining marks, digits, '.', '/'
  s = s.replace(/[^\p{L}\p{M}\p{N}./]+/gu, ' ');
  s = s.replace(/(\d)(?=[^\d.\/\s])/gu, '$1 ').replace(/([^\d.\/\s])(?=\d)/gu, '$1 ');
  return s
    .split(/\s+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

/** Parse a numeric token ("20", "2.5", "1/2"). */
function numericValue(tok) {
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  const f = tok.match(/^(\d+)\/(\d+)$/);
  if (f && Number(f[2]) > 0) return Number(f[1]) / Number(f[2]);
  return null;
}

/**
 * Convert tokens into a stream of {t:'num', value, raw, word:boolean} and
 * {t:'word', w}. Fraction prefixes (saadhe/sawa/paune) are folded in.
 */
function toStream(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const next = tokens[i + 1];
    const nv = numericValue(tok);
    if (nv !== null) {
      // "2 aur aadha" / "2 and a half" are rare; "20 ke 5" not handled.
      out.push({ t: 'num', value: nv, raw: tok, word: false });
      continue;
    }
    if (PREFIX_MODIFIERS.has(tok) && next !== undefined) {
      const base = numericValue(next) ?? NUMBER_WORDS.get(next);
      if (base !== undefined && base !== null) {
        out.push({ t: 'num', value: base + PREFIX_MODIFIERS.get(tok), raw: `${tok} ${next}`, word: true });
        i++;
        continue;
      }
    }
    if (FRACTION_WORDS.has(tok)) {
      out.push({ t: 'num', value: FRACTION_WORDS.get(tok), raw: tok, word: true });
      continue;
    }
    if (tok in ENGLISH_TENS && next in ENGLISH_UNITS) {
      out.push({ t: 'num', value: ENGLISH_TENS[tok] + ENGLISH_UNITS[next], raw: `${tok} ${next}`, word: true });
      i++;
      continue;
    }
    if ((TENS_PREFIX.has(tok) || TENS_JOINERS.has(tok)) && next !== undefined) {
      const u = NUMBER_WORDS.get(next);
      if (u !== undefined && u >= 1 && u <= 9 && Number.isInteger(u)) {
        out.push({ t: 'num', value: (TENS_PREFIX.get(tok) ?? NUMBER_WORDS.get(tok)) + u, raw: `${tok} ${next}`, word: true });
        i++;
        continue;
      }
    }
    if (TENS_PREFIX.has(tok)) {
      out.push({ t: 'num', value: TENS_PREFIX.get(tok), raw: tok, word: true });
      continue;
    }
    if (HALF_SUFFIX.has(tok)) {
      const prev = out[out.length - 1];
      if (prev && prev.t === 'num' && Number.isInteger(prev.value) && !prev.half) {
        prev.value += 0.5;
        prev.raw += ` ${tok}`;
        prev.half = true;
      } else out.push({ t: 'num', value: 0.5, raw: tok, word: true, half: true });
      continue;
    }
    if (NUMBER_WORDS.has(tok)) {
      out.push({ t: 'num', value: NUMBER_WORDS.get(tok), raw: tok, word: true, ambiguous: AMBIGUOUS_NUMBER_WORDS.has(tok) });
      continue;
    }
    out.push({ t: 'word', w: tok });
  }
  // "5 aur aadha" / "5 and half": fold a following 0.5 into the number
  for (let i = 0; i + 2 < out.length; i++) {
    const a = out[i], mid = out[i + 1], b = out[i + 2];
    if (a.t === 'num' && mid.t === 'word' && ['aur', 'and', 'और'].includes(mid.w) && b.t === 'num' && b.value === 0.5 && a.value >= 1) {
      a.value += 0.5;
      a.raw += ' aur aadha';
      out.splice(i + 1, 2);
    }
  }
  return out;
}

// ---------- main parser ----------

function buildCommodityIndex(entitlements) {
  const idx = new Map();
  const commodities = (entitlements && entitlements.commodities) || {};
  const keys = new Set([...Object.keys(EXTRA_ALIASES), ...Object.keys(commodities)]);
  for (const key of keys) {
    const aliases = [...(EXTRA_ALIASES[key] || []), ...((commodities[key] && commodities[key].aliases) || []), key];
    if (commodities[key]) aliases.push(commodities[key].hi || '', commodities[key].en || '', commodities[key].ta || '');
    for (const a of aliases) {
      if (!a) continue;
      for (const tok of tokenize(a)) idx.set(tok, key);
    }
  }
  idx.prefixes = [...idx.entries()].filter(([a]) => a.length >= PREFIX_ALIAS_MIN && !/^\d/.test(a));
  return idx;
}

function lookupCommodity(idx, w) {
  const exact = idx.get(w);
  if (exact) return exact;
  for (const [a, key] of idx.prefixes) if (w.startsWith(a) && w.length <= a.length + 6) return key;
  return null;
}

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Parse one utterance.
 * @param {string} text  raw transcript (any script)
 * @param {object} [entitlements]  data/entitlements.json (for commodity aliases)
 * @param {string} [state]  state code; grains the state never gives are not listed in `missing`
 * @returns {{cardType:'PHH'|'AAY'|null, members:number|null, received:{rice:number|null,wheat:number|null}, shopId:string|null, unassignedKg:number[], missing:string[], heard:string}}
 */
export function parseUtterance(text, entitlements, state) {
  const raw = typeof text === 'string' ? text : '';
  const tokens = tokenize(raw);
  const stream = toStream(tokens);
  const commodityIndex = buildCommodityIndex(entitlements);
  const commodityKeys = [...new Set(commodityIndex.values())];

  const isWord = (i, set) => stream[i] && stream[i].t === 'word' && set.has(stream[i].w);
  const isUnit = (i) => isWord(i, UNIT_WORDS) || isWord(i, GRAM_WORDS);
  const commodityAt = (i) => (stream[i] && stream[i].t === 'word' ? lookupCommodity(commodityIndex, stream[i].w) : null);
  const consumed = new Set();

  // Ambiguous number words only count when followed by unit/member/commodity.
  for (let i = 0; i < stream.length; i++) {
    const n = stream[i];
    if (n.t === 'num' && n.ambiguous && !(isUnit(i + 1) || isWord(i + 1, MEMBER_WORDS) || commodityAt(i + 1))) {
      stream[i] = { t: 'word', w: n.raw };
    }
  }

  // --- card type ---
  const flat = stream.map((s) => (s.t === 'num' ? s.raw : s.w)).join(' ');
  let cardType = null;
  const aay = AAY_RE.exec(flat);
  const phh = PHH_RE.exec(flat);
  if (aay && (!phh || aay.index <= phh.index)) cardType = 'AAY';
  else if (phh) cardType = 'PHH';

  // --- shop id: shop word, optional filler, then a number ---
  let shopId = null;
  for (let i = 0; i < stream.length && shopId === null; i++) {
    if (!isWord(i, SHOP_WORDS)) continue;
    for (let j = i + 1; j <= i + 4 && j < stream.length; j++) {
      const s = stream[j];
      if (s.t === 'num') {
        if (Number.isInteger(s.value) && !isUnit(j + 1)) {
          shopId = String(s.value);
          consumed.add(j);
        }
        break;
      }
      if (!SHOP_FILLER.has(s.w) && !SHOP_WORDS.has(s.w)) break;
    }
  }

  // --- members ---
  let members = null;
  for (let i = 0; i < stream.length && members === null; i++) {
    const s = stream[i];
    if (s.t !== 'num' || consumed.has(i) || !Number.isInteger(s.value) || isUnit(i + 1)) continue;
    // "5 log", "5 members", "card pe 5 naam", "5 logon ka"
    if (isWord(i + 1, MEMBER_WORDS) || (isWord(i + 1, toSet(['hi', 'ही'])) && isWord(i + 2, MEMBER_WORDS))) {
      members = s.value;
      consumed.add(i);
      break;
    }
    // "parivar mein 4", "family of 5", "members: 5"
    for (let k = i - 1; k >= Math.max(0, i - 3); k--) {
      if (isWord(k, FAMILY_WORDS)) {
        members = s.value;
        consumed.add(i);
        break;
      }
      if (stream[k].t === 'num') break;
    }
  }

  // --- quantities and commodities ---
  const events = []; // {kind:'Q', i, value} | {kind:'C', i, key}
  const received = Object.fromEntries(commodityKeys.map((k) => [k, null]));
  for (let i = 0; i < stream.length; i++) {
    const s = stream[i];
    if (s.t === 'num' && !consumed.has(i)) {
      let value = s.value;
      let unit = false;
      if (isWord(i + 1, UNIT_WORDS)) unit = true;
      else if (isWord(i + 1, GRAM_WORDS)) {
        unit = true;
        value = value / 1000;
      }
      // a quantity needs a unit or an adjacent commodity (directly, or one filler away)
      const nearCommodity = commodityAt(i + 1) || commodityAt(i - 1) || commodityAt(i - 2);
      if (unit || nearCommodity) events.push({ kind: 'Q', i, value: round2(value), paired: false });
      continue;
    }
    const key = commodityAt(i);
    if (key) {
      // "gehun nahi mila" / "koi gehun nahi" -> 0
      let negated = false;
      for (let d = 1; d <= 2 && stream[i + d]; d++) {
        if (stream[i + d].t === 'num' || commodityAt(i + d)) break;
        if (NEGATION_WORDS.has(stream[i + d].w)) negated = true;
      }
      events.push({ kind: 'C', i, key, negated });
    }
  }

  const quantityFirst = events.length > 0 && events[0].kind === 'Q';
  const qs = events.filter((e) => e.kind === 'Q');
  const assign = (key, value) => {
    if (received[key] === null || received[key] === undefined) received[key] = value;
  };
  for (const c of events.filter((e) => e.kind === 'C')) {
    if (c.negated) {
      assign(c.key, 0);
      continue;
    }
    const before = [...qs].reverse().find((q) => !q.paired && q.i < c.i);
    const after = qs.find((q) => !q.paired && q.i > c.i);
    const pick = quantityFirst ? before || after : after || before;
    if (pick) {
      pick.paired = true;
      assign(c.key, pick.value);
    }
  }

  const out = {
    cardType,
    members,
    received: { rice: received.rice ?? null, wheat: received.wheat ?? null },
    shopId,
    unassignedKg: qs.filter((q) => !q.paired).map((q) => q.value),
    missing: [],
    heard: stream.map((s) => (s.t === 'num' ? String(s.value) : s.w)).join(' '),
  };
  for (const k of commodityKeys) if (!(k in out.received)) out.received[k] = received[k];
  if (!out.cardType) out.missing.push('cardType');
  if (out.cardType !== 'AAY' && out.members === null) out.missing.push('members');
  const st = state && entitlements && entitlements.states && entitlements.states[String(state).toUpperCase()];
  const notGiven = (k) => st && !(st.PHH?.perPersonKg?.[k] > 0) && !(st.AAY?.perHouseholdKg?.[k] > 0);
  for (const k of Object.keys(out.received)) if (out.received[k] === null && !notGiven(k)) out.missing.push(k);
  return out;
}
