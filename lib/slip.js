// Spoken sentences and the complaint slip. Pure functions.
const randomInt = (n) => Math.floor(Math.random() * n);

export const MONTHS_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export const MONTHS_TA = ['ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'];
export const LANGUAGES = ['hi', 'en', 'ta'];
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
  const names = { hi: MONTHS_HI, ta: MONTHS_TA }[lang] || MONTHS_EN;
  return `${names[m - 1]} ${y}`;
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
  return { hi: c.hi || key, en: c.en || key, ta: c.ta || c.en || key };
}

const KG = { hi: 'किलो', en: 'kg', ta: 'கிலோ' };
const AND = { hi: ' और ', en: ' and ', ta: ', ' };

function breakdown(ent, result, lang) {
  const keys = Object.keys(result.short).filter((k) => k !== 'total' && result.short[k] > 0);
  const sum = keys.reduce((s, k) => s + result.short[k], 0);
  if (!keys.length || Math.abs(sum - result.short.total) > 0.01) return '';
  const nm = (k) => (lang === 'en' ? names(ent, k).en.toLowerCase() : names(ent, k)[lang]);
  const parts = keys.map((k) => `${fmt(result.short[k])} ${KG[lang]} ${nm(k)}`);
  return ` — ${parts.join(AND[lang])}`;
}

/** Short spoken sentences in Hindi, English and Tamil (numbers as digits for TTS). */
export function speechFor(ent, result) {
  const E = fmt(result.entitled.total);
  const R = fmt(result.received.total);
  if (result.status === 'FULL') {
    return {
      hi: `पूरा मिला। आपको ${E} किलो मिलना था, और ${R} किलो मिला।`,
      en: `You got your full ration. You were due ${E} kg and you got ${R} kg.`,
      ta: `முழுமையாக கிடைத்தது. உங்களுக்கு ${E} கிலோ கிடைக்க வேண்டும், ${R} கிலோ கிடைத்தது.`,
    };
  }
  if (result.status === 'OVER') {
    const X = fmt(result.received.total - result.entitled.total);
    return {
      hi: `आपको ${E} किलो मिलना था। आपने ${R} किलो बताया, जो ${X} किलो ज़्यादा है। कृपया एक बार फिर जाँच लें।`,
      en: `You were due ${E} kg. You said you got ${R} kg, which is ${X} kg more. Please check the numbers once more.`,
      ta: `உங்களுக்கு ${E} கிலோ கிடைக்க வேண்டும். நீங்கள் ${R} கிலோ என்று சொன்னீர்கள், இது ${X} கிலோ அதிகம். தயவுசெய்து மீண்டும் சரிபார்க்கவும்.`,
    };
  }
  const S = fmt(result.short.total);
  return {
    hi: `आपको ${E} किलो मिलना था। आपको ${R} किलो मिला। ${S} किलो कम मिला${breakdown(ent, result, 'hi')}।`,
    en: `You were due ${E} kg. You got ${R} kg. You got ${S} kg less${breakdown(ent, result, 'en')}.`,
    ta: `உங்களுக்கு ${E} கிலோ கிடைக்க வேண்டும். ${R} கிலோ கிடைத்தது. ${S} கிலோ குறைவு${breakdown(ent, result, 'ta')}.`,
  };
}

export const SPLIT_NOTE = {
  hi: 'आपके जिले में चावल-गेहूँ का बँटवारा अलग हो सकता है; कुल किलो सही है।',
  en: 'Rice/wheat split can vary by district; the total is what counts.',
  ta: 'உங்கள் மாவட்டத்தில் அரிசி-கோதுமை பங்கீடு மாறுபடலாம்; மொத்த கிலோ தான் முக்கியம்.',
};

/** "worth about Rs X to the government (FCI cost)" wording, or null. */
export function moneyText(result) {
  if (result.status !== 'SHORT' || typeof result.moneyValueRs !== 'number' || result.moneyValueRs <= 0) return null;
  const X = result.moneyValueRs.toLocaleString('en-IN');
  return {
    hi: `यह कम अनाज सरकार की लागत (FCI) के हिसाब से लगभग ₹${X} का है।`,
    en: `The missing grain is worth about ₹${X} to the government (FCI cost).`,
    ta: `குறைவான தானியத்தின் மதிப்பு அரசுக்கு சுமார் ₹${X} (FCI செலவு).`,
  };
}

/** Printable complaint slip. */
export function buildSlip(ent, result, { shopId = null, month, now = new Date(), refId } = {}) {
  const st = ent.states[result.state];
  const keys = Object.keys(result.entitled).filter((k) => k !== 'total' && (result.entitled[k] > 0 || result.received[k] > 0));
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
  const nameTa = st.nameTa || st.name;
  const perKgTa = (obj) => keys.map((k) => `${names(ent, k).ta} ${fmt(obj[k])}`).join(' + ');
  const linesTa = [
    `மாநிலம்: ${nameTa}`,
    `மாதம்: ${monthLabel(month, 'ta')}`,
    `கடை: ${shopId || '—'}`,
    result.cardType === 'AAY' ? 'ரேஷன் அட்டை: அந்தியோதயா (AAY)' : `ரேஷன் அட்டை: முன்னுரிமை (PHH), ${result.members} பேர்`,
    `உரிமை: ${fmt(result.entitled.total)} கிலோ (${perKgTa(result.entitled)})`,
    `கிடைத்தது: ${fmt(result.received.total)} கிலோ (${perKgTa(result.received)})`,
    `குறைவு: ${fmt(result.short.total)} கிலோ`,
  ];
  if (st.priceRsPerKg === 0) linesTa.push('விலை: இலவசம் (PMGKAY)');
  if (money) linesTa.push(`மதிப்பு: ${money.ta}`);
  if (st.variesByDistrict) linesTa.push(`குறிப்பு: ${SPLIT_NOTE.ta}`);
  const shopTa = shopId ? `கடை எண் ${shopId} இல்` : 'ரேஷன் கடையில்';
  const E = fmt(result.entitled.total);
  const R = fmt(result.received.total);
  const S = fmt(result.short.total);
  return {
    refId: refId || makeRefId(result.state, month),
    dateISO: now.toISOString(),
    month,
    monthLabelHi: monthLabel(month, 'hi'),
    monthLabelEn: monthLabel(month, 'en'),
    monthLabelTa: monthLabel(month, 'ta'),
    state: result.state,
    stateName: st.name,
    stateNameHi: st.nameHi || st.name,
    stateNameTa: nameTa,
    shopId: shopId || null,
    status: result.status,
    lines,
    linesTa,
    helpline: st.helpline || null,
    tollFree: st.tollFree || null,
    portal: st.portal || null,
    complaintUrl: st.complaintUrl || null,
    sayThisHi: `मेरा राशन कार्ड ${st.nameHi || st.name} का है। ${monthLabel(month, 'hi')} में ${shopHi} से मुझे ${E} किलो की जगह ${R} किलो मिला। ${S} किलो कम मिला। कृपया शिकायत दर्ज करें।`,
    sayThisEn: `My ration card is from ${st.name}. In ${monthLabel(month, 'en')}, ${shopEn} gave me ${R} kg instead of ${E} kg. I got ${S} kg less. Please register my complaint.`,
    sayThisTa: `என் ரேஷன் அட்டை ${nameTa}. ${monthLabel(month, 'ta')} மாதம் ${shopTa} ${E} கிலோவுக்கு பதிலாக ${R} கிலோ மட்டுமே கிடைத்தது. ${S} கிலோ குறைவு. தயவுசெய்து புகார் பதிவு செய்யுங்கள்.`,
  };
}
