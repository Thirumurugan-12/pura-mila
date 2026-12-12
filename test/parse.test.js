import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUtterance, tokenize } from '../server/parse.js';
import { ent } from './helpers.js';

const p = (t) => parseUtterance(t, ent);

// [utterance, expected subset]
const CASES = [
  ['card pe 5 log hain, mujhe 20 kilo chawal aur 3 kilo gehun mila', { members: 5, rice: 20, wheat: 3 }],
  ['पाँच लोग, बीस किलो चावल, तीन किलो गेहूं', { members: 5, rice: 20, wheat: 3 }],
  ['पांच लोग बीस किलो चावल तीन किलो गेहूँ', { members: 5, rice: 20, wheat: 3 }],
  ['antyodaya card hai, chawal 21 kilo gehu 10 kilo', { cardType: 'AAY', rice: 21, wheat: 10 }],
  ['dhai kilo gehun', { wheat: 2.5 }],
  ['dedh kilo chawal', { rice: 1.5 }],
  ['saadhe teen kilo gehun', { wheat: 3.5 }],
  ['sawa do kilo gehun', { wheat: 2.25 }],
  ['paune paanch kilo chawal', { rice: 4.75 }],
  ['aadha kilo gehun', { wheat: 0.5 }],
  ['dukaan number 214 se 12 kilo chawal mila', { shopId: '214', rice: 12 }],
  ['shop 77, 15 kg rice', { shopId: '77', rice: 15 }],
  ['kotedar 309 ne 8 kilo gehu diya', { shopId: '309', wheat: 8 }],
  ['२० किलो चावल', { rice: 20 }],
  ['मुझे १२ किलो चावल और ८ किलो गेहूं मिला', { rice: 12, wheat: 8 }],
  ['20kg rice and 3kg wheat', { rice: 20, wheat: 3 }],
  ['I got twenty five kilo rice, 5 members', { rice: 25, members: 5 }],
  ['parivar mein 4 log hain, pachees kilo chawal mila', { members: 4, rice: 25 }],
  ['parivar mein 6, chawal 18 kilo, gehun 12 kilo', { members: 6, rice: 18, wheat: 12 }],
  ['card pe 5 naam hain', { members: 5 }],
  ['patra grihasthi card, 3 log', { cardType: 'PHH', members: 3 }],
  ['PHH card', { cardType: 'PHH' }],
  ['AAY card, 21 kilo chawal', { cardType: 'AAY', rice: 21 }],
  ['अंत्योदय कार्ड, इक्कीस किलो चावल, चौदह किलो गेहूं', { cardType: 'AAY', rice: 21, wheat: 14 }],
  ['peela card hai, 20 kilo chawal', { cardType: null, rice: 20 }],
  ['20 kilo chawal mila, gehun nahi mila', { rice: 20, wheat: 0 }],
  ['चावल 15 किलो, गेहूं नहीं मिला', { rice: 15, wheat: 0 }],
  ['chawal 20 kilo aur 3 kilo gehun', { rice: 20, wheat: 3 }],
  ['Chawal: 20 Kilo. Gehun: 10 Kilo!', { rice: 20, wheat: 10 }],
  ['20 किलो चावल, 2.5 किलो गेहूं', { rice: 20, wheat: 2.5 }],
  ['bees kilo chawal aur das kilo gehun, chhe log', { rice: 20, wheat: 10, members: 6 }],
  ['500 gram gehun', { wheat: 0.5 }],
  ['5 aur aadha kilo chawal', { rice: 5.5 }],
  ['pachaas kilo chawal', { rice: 50 }],
  ['chalees kilo chawal', { rice: 40 }],
  ['सात लोग, चालीस किलो चावल', { members: 7, rice: 40 }],
  ['mujhe chawal do', { rice: null }],
  ['do kilo atta', { wheat: 2 }],
  ['हम 4 लोग हैं, डेढ़ किलो गेहूं, साढ़े सात किलो चावल', { members: 4, wheat: 1.5, rice: 7.5 }],
  ['ढाई किलो गेहूँ', { wheat: 2.5 }],
  // Tamil script and Tanglish
  ['kadai number 214, anju per, irubathu kilo arisi kidaichuthu', { shopId: '214', members: 5, rice: 20 }],
  ['ஐந்து பேர், இருபது கிலோ அரிசி கிடைத்தது', { members: 5, rice: 20 }],
  ['irubathi anju kilo arisi', { rice: 25 }],
  ['இருபத்தி ஐந்து கிலோ அரிசி', { rice: 25 }],
  ['இருபத்தைந்து கிலோ அரிசியும் பத்து கிலோ கோதுமையும்', { rice: 25, wheat: 10 }],
  ['கடை எண் 214 இல் 15 கிலோ அரிசி', { shopId: '214', rice: 15 }],
  ['rendu arai kilo kodhumai', { wheat: 2.5 }],
  ['rendarai kilo arisi', { rice: 2.5 }],
  ['arai kilo arisi', { rice: 0.5 }],
  ['kudumbathula 4 per, muppathu kilo arisi', { members: 4, rice: 30 }],
  ['அந்தியோதயா அட்டை, முப்பத்தைந்து கிலோ அரிசி', { cardType: 'AAY', rice: 35 }],
  ['munnurimai card, naalu per, pathinanju kilo arisi, kodhumai kidaikkala', { cardType: 'PHH', members: 4, rice: 15, wheat: 0 }],
  ['முன்னுரிமை அட்டை, மூன்று பேர்', { cardType: 'PHH', members: 3 }],
  ['நான்கு பேர், ௨௦ கிலோ அரிசி', { members: 4, rice: 20 }],
  ['oru kilo kodhumai', { wheat: 1 }],
  ['naarpathi rendu kilo arisi', { rice: 42 }],
  ['aimbathu kilo arisi', { rice: 50 }],
  ['arisi pathinettu kilo, godhumai anju kilo', { rice: 18, wheat: 5 }],
  ['ration kadai 77 la 3 per, 15 kg arisi', { shopId: '77', members: 3, rice: 15 }],
];

for (const [text, exp] of CASES) {
  test(`parse: ${text}`, () => {
    const r = p(text);
    for (const [k, v] of Object.entries(exp)) {
      const got = k === 'rice' || k === 'wheat' ? r.received[k] : r[k];
      assert.deepEqual(got, v, `${k} for "${text}" -> ${JSON.stringify(r)}`);
    }
  });
}

test('parse: quantity without commodity lands in unassignedKg', () => {
  const r = p('saadhe teen kilo');
  assert.deepEqual(r.unassignedKg, [3.5]);
  assert.equal(r.received.rice, null);
});

test('parse: missing fields listed; AAY does not need members', () => {
  assert.deepEqual(p('20 kilo chawal').missing, ['cardType', 'members', 'wheat']);
  assert.deepEqual(p('antyodaya, 21 kilo chawal, 14 kilo gehun').missing, []);
});

test('parse: heard is normalised with digits', () => {
  assert.equal(p('बीस किलो चावल।').heard, '20 किलो चावल');
});

test('parse: junk and empty input never throw', () => {
  for (const t of ['', '   ', '!!!', 'hello', null, undefined, 42, 'kilo kilo kilo']) {
    const r = parseUtterance(t, ent);
    assert.equal(r.received.rice, null);
    assert.ok(Array.isArray(r.missing));
  }
});

test('tokenize: splits digits from units and maps Devanagari digits', () => {
  assert.deepEqual(tokenize('२०kg, चावल'), ['20', 'kg', 'चावल']);
});

test('parse: state-aware missing skips grains the state never gives', { skip: !ent.states.TN }, () => {
  const tn = ent.states.TN;
  const r = parseUtterance('munnurimai, 4 per, 20 kilo arisi', ent, 'TN');
  const wheatGiven = tn.PHH.perPersonKg.wheat > 0 || tn.AAY.perHouseholdKg.wheat > 0;
  assert.equal(r.missing.includes('wheat'), wheatGiven);
});

// Off-script sentences a tester tried on 12 Dec 2026. Each one used to give a wrong, confident value.
// null = the parser must leave it empty so the app asks.
const OFF_SCRIPT = [
  ['PHH card, 4 members, sugar 2 kg, rice 20 kg', { cardType: 'PHH', members: 4, rice: 20 }],
  ['sugar 2 kg, rice 20 kg, toor dal 1 kg, palm oil 1 litre', { rice: 20, wheat: null }],
  ['10 kilo gehun, 1 kilo cheeni, 2 kilo dal', { wheat: 10, rice: null }],
  ['AAY nahi, PHH card hai, 4 log, 8 kilo chawal 12 kilo gehun', { cardType: 'PHH', members: 4, rice: 8, wheat: 12 }],
  ['PHH nahi antyodaya card hai', { cardType: 'AAY' }],
  ['mera card antyodaya nahi hai, 4 log', { cardType: null, members: 4 }],
  ['meri aay bahut kam hai', { cardType: null }],
  ['non priority household card, 4 members, 20 kg rice', { cardType: null, rice: 20 }],
  ['gehun 20 nahi 12 kilo mila', { wheat: 12 }],
  ['chawal 15, nahi nahi 12 kilo', { rice: 12 }],
  ['arisi 20 illa 15 kilo', { rice: 15 }],
  ['rice not 10 but 8 kg', { rice: 8 }],
  ['sorry, I mean 8 kg rice not 10', { rice: 8 }],
  ['gehun 15 kilo hona tha par 10 kilo mila', { wheat: 10 }],
  ['15 kilo milna chahiye tha, 10 kilo mila gehun', { wheat: 10 }],
  ['should get 35 kg but got only 30 kg rice', { rice: 30 }],
  ['entitled to 20 kg rice but got 15', { rice: 15 }],
  ['2 kilo kam chawal mila, gehun 12 kilo', { rice: null, wheat: 12 }],
  ['das kilo kam mila gehun', { wheat: null }],
  ['i got 3 kg less rice', { rice: null }],
  ['he gave me 2 kg rice short', { rice: null }],
  ['ek kilo bhi nahi mila gehun', { wheat: 0 }],
  ['chawal ek kilo bhi nahi mila', { rice: 0 }],
  ['oru kilo kooda kudukala arisi', { rice: 0 }],
  ['gehun mila hi nahi', { wheat: 0 }],
  ['no rice this month', { rice: 0 }],
  ['didnt get any wheat, 20 kg rice', { wheat: 0, rice: 20 }],
  ['two and a half kg rice', { rice: 2.5 }],
  ['5 and a half kg wheat', { wheat: 5.5 }],
  ['chawal 7 1/2 kg', { rice: 7.5 }],
  ['dukaan number 12 34 se 10 kilo gehun', { shopId: '1234', wheat: 10 }],
  ['dukaan number 2 1 4, 10 kilo gehun', { shopId: '214', wheat: 10 }],
  ['dukaan 214 10 kilo gehun', { shopId: '214', wheat: 10 }],
  ['10 jan ko 20 kilo gehun mila, 6 log', { members: 6, wheat: 20 }],
  ['PHH card, rice 8 members 4, wheat 12', { members: 4, rice: 8, wheat: 12 }],
  ['0 log hai', { members: null }],
  ['pichle mahine 20 kilo gehun mila tha, is mahine 15 kilo gehun', { wheat: 15 }],
  ['mai har mahine dukaan aata hoon, 10 kilo chawal milta hai', { rice: 10, wheat: null }],
  ['dukaan chaurahe par hai, 10 kilo mila', { rice: null }],
  ['10 kilo aata 5 kilo chawal', { wheat: 10, rice: 5 }],
];

for (const [text, exp] of OFF_SCRIPT) {
  test(`parse off-script: ${text}`, () => {
    const r = p(text);
    const got = { cardType: r.cardType, members: r.members, shopId: r.shopId, rice: r.received.rice, wheat: r.received.wheat };
    for (const [k, v] of Object.entries(exp)) assert.equal(got[k], v, `${k} in "${text}"`);
  });
}
