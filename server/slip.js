// Spoken sentences and the complaint slip. Pure functions.
import { randomInt } from 'node:crypto';

export const MONTHS_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford: no I, L, O, U

/** Current month as "YYYY-MM" in India time. */
export function currentMonth(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function isMonth(s) {
  return typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function monthLabel(month, lang = 'hi') {
  const [y, m] = month.split('-').map(Number);
  return `${(lang === 'hi' ? MONTHS_HI : MONTHS_EN)[m - 1]} ${y}`;
}

/** Ref like PM-UP-2611-7F3K (state, yymm, 4 random base32 chars). */
export function makeRefId(state, month) {
  const yymm = month.slice(2, 4) + month.slice(5, 7);
  let rnd = '';
  for (let i = 0; i < 4; i++) rnd += BASE32[randomInt(32)];
  return `PM-${state}-${yymm}-${rnd}`;
}

export const REF_ID_RE = /^PM-[A-Z]{2}-\d{4}-[0-9A-Z]{4}$/;

/** 25 -> "25", 2.5 -> "2.5", 2.25 -> "2.25" (digits so TTS reads them). */
export function fmt(n) {
  return String(Math.round(n * 100) / 100);
}

function names(ent, key) {
  const c = (ent.commodities && ent.commodities[key]) || {};
  return { hi: c.hi || key, en: c.en || key };
}

function breakdown(ent, result, lang) {
  const keys = Object.keys(result.short).filter((k) => k !== 'total' && result.short[k] > 0);
  const sum = keys.reduce((s, k) => s + result.short[k], 0);
  if (!keys.length || Math.abs(sum - result.short.total) > 0.01) return '';
  const parts = keys.map((k) => `${fmt(result.short[k])} ${lang === 'hi' ? 'किलो' : 'kg'} ${lang === 'hi' ? names(ent, k).hi : names(ent, k).en.toLowerCase()}`);
  return lang === 'hi' ? ` — ${parts.join(' और ')}` : ` — ${parts.join(' and ')}`;
}

/** Short spoken sentences in Hindi and English. */
export function speechFor(ent, result) {
  const E = fmt(result.entitled.total);
  const R = fmt(result.received.total);
  if (result.status === 'FULL') {
    return {
      hi: `पूरा मिला। आपको ${E} किलो मिलना था, और ${R} किलो मिला।`,
      en: `You got your full ration. You were due ${E} kg and you got ${R} kg.`,
    };
  }
  if (result.status === 'OVER') {
    const X = fmt(result.received.total - result.entitled.total);
    return {
      hi: `आपको ${E} किलो मिलना था। आपने ${R} किलो बताया, जो ${X} किलो ज़्यादा है। कृपया एक बार फिर जाँच लें।`,
      en: `You were due ${E} kg. You said you got ${R} kg, which is ${X} kg more. Please check the numbers once more.`,
    };
  }
  const S = fmt(result.short.total);
  return {
    hi: `आपको ${E} किलो मिलना था। आपको ${R} किलो मिला। ${S} किलो कम मिला${breakdown(ent, result, 'hi')}।`,
    en: `You were due ${E} kg. You got ${R} kg. You got ${S} kg less${breakdown(ent, result, 'en')}.`,
  };
}

export const SPLIT_NOTE = {
  hi: 'आपके जिले में चावल-गेहूँ का बँटवारा अलग हो सकता है; कुल किलो सही है।',
  en: 'Rice/wheat split can vary by district; the total is what counts.',
};

/** "worth about Rs X to the government (FCI cost)" wording, or null. */
export function moneyText(result) {
  if (result.status !== 'SHORT' || typeof result.moneyValueRs !== 'number' || result.moneyValueRs <= 0) return null;
  const X = result.moneyValueRs.toLocaleString('en-IN');
  return {
    hi: `यह कम अनाज सरकार की लागत (FCI) के हिसाब से लगभग ₹${X} का है।`,
    en: `The missing grain is worth about ₹${X} to the government (FCI cost).`,
  };
}

/** Printable complaint slip. */
export function buildSlip(ent, result, { shopId = null, month, now = new Date(), refId } = {}) {
  const st = ent.states[result.state];
  const keys = Object.keys(result.entitled).filter((k) => k !== 'total');
  const perKg = (obj) => keys.map((k) => `${names(ent, k).en} ${fmt(obj[k])}`).join(' + ');
  const perKgHi = (obj) => keys.map((k) => `${names(ent, k).hi} ${fmt(obj[k])}`).join(' + ');
  const cardLine =
    result.cardType === 'AAY'
      ? 'राशन कार्ड: अंत्योदय (AAY) / Card: Antyodaya (AAY)'
      : `राशन कार्ड: पात्र गृहस्थी (PHH), ${result.members} सदस्य / Card: Priority household (PHH), ${result.members} members`;
  const shopHi = shopId ? `दुकान नंबर ${shopId}` : 'राशन दुकान';
  const shopEn = shopId ? `shop number ${shopId}` : 'the ration shop';
  const lines = [
    `राज्य / State: ${st.nameHi || st.name} / ${st.name}`,
    `महीना / Month: ${monthLabel(month, 'hi')} / ${monthLabel(month, 'en')}`,
    `दुकान / Shop: ${shopId || '—'}`,
    cardLine,
    `हक़ / Entitled: ${fmt(result.entitled.total)} kg (${perKgHi(result.entitled)} / ${perKg(result.entitled)})`,
    `मिला / Received: ${fmt(result.received.total)} kg (${perKgHi(result.received)} / ${perKg(result.received)})`,
    `कम / Short: ${fmt(result.short.total)} kg`,
  ];
  if (st.priceRsPerKg === 0) lines.push('कीमत / Price: मुफ़्त / Free (PMGKAY)');
  const money = moneyText(result);
  if (money) lines.push(`मूल्य / Value: ${money.hi} / ${money.en}`);
  if (st.variesByDistrict) lines.push(`नोट / Note: ${SPLIT_NOTE.hi} / ${SPLIT_NOTE.en}`);
  const E = fmt(result.entitled.total);
  const R = fmt(result.received.total);
  const S = fmt(result.short.total);
  return {
    refId: refId || makeRefId(result.state, month),
    dateISO: now.toISOString(),
    month,
    monthLabelHi: monthLabel(month, 'hi'),
    monthLabelEn: monthLabel(month, 'en'),
    state: result.state,
    stateName: st.name,
    stateNameHi: st.nameHi || st.name,
    shopId: shopId || null,
    status: result.status,
    lines,
    helpline: st.helpline || null,
    tollFree: st.tollFree || null,
    portal: st.portal || null,
    complaintUrl: st.complaintUrl || null,
    sayThisHi: `मेरा राशन कार्ड ${st.nameHi || st.name} का है। ${monthLabel(month, 'hi')} में ${shopHi} से मुझे ${E} किलो की जगह ${R} किलो मिला। ${S} किलो कम मिला। कृपया शिकायत दर्ज करें।`,
    sayThisEn: `My ration card is from ${st.name}. In ${monthLabel(month, 'en')}, ${shopEn} gave me ${R} kg instead of ${E} kg. I got ${S} kg less. Please register my complaint.`,
  };
}
