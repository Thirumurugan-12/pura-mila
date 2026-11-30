# Pura Mila? (पूरा मिला?) — build spec (shared contract for all agents)

Voice-first check, right after leaving a PDS ration (fair price) shop: "Did I get my full ration?"
Hackathon: Scaler x Wispr Flow "India Runs on Voice", Round 2. Theme: Public infrastructure and civic services.
Deadline: 30 Nov 2026 23:59 IST. Keep scope tight. Working > fancy.

## Hard rules from the organisers (must pass)
- Public GitHub repo with `docker-compose.yml`; `docker compose up --build` starts the app on **port 3000** (`ports: - "3000:3000"`), showing the app (not a default page).
- Starts and shows the main screen with **no secret keys and no .env file**. Optional keys only via `.env.example`; missing key => visible "key not set, using X" message.
- Our own code, written now (300+ lines).

## Stack (no build step, minimal deps)
- Node 20, ESM (`"type":"module"`), **express** is the only runtime dependency. No native modules.
- Persistence: JSON file at `server/store/reports.json` (created at runtime; `DATA_DIR` env optional). Seed demo data on first start from `server/seed.js`.
- Frontend: plain HTML + ES modules + CSS in `public/`. No framework, no bundler. Speech: browser Web Speech API (`SpeechRecognition` hi-IN / en-IN, `speechSynthesis` hi-IN). Always a "Type instead" fallback and a one-tap Demo mode (works without mic).
- Tests: `node --test` (files `test/*.test.js`).

## Layout
```
docker-compose.yml  Dockerfile  .dockerignore  .env.example  package.json  README.md
server/index.js          express app, serves public/, mounts /api
server/rules.js          entitlement engine (pure functions)
server/parse.js          Hindi/Hinglish/English utterance -> structured fields (pure)
server/slip.js           complaint slip + spoken sentences (pure)
server/store.js          JSON file store
server/seed.js           demo reports (5 shops x ~8 reports, current month)
data/entitlements.json   rules data (research agent owns the final values)
data/SOURCES.md          sources for every number (research agent)
public/index.html  public/app.js  public/speech.js  public/styles.css  public/officer.html  public/officer.js
test/rules.test.js  test/parse.test.js
docs/deck/  docs/demo-script.md   (deck agent)
```

## data/entitlements.json schema
```json
{
  "version": "2026-11",
  "commodities": { "rice": {"hi":"चावल","en":"Rice","aliases":["chawal","chaawal","chaval","rice","bhat","चावल"]},
                    "wheat": {"hi":"गेहूँ","en":"Wheat","aliases":["gehu","gehun","gehoon","wheat","atta","गेहूं","गेहूँ"]} },
  "states": {
    "UP": {
      "name": "Uttar Pradesh", "nameHi": "उत्तर प्रदेश",
      "helpline": "1967", "tollFree": "1800-180-0150", "portal": "https://fcs.up.gov.in",
      "PHH": { "perPersonKg": { "wheat": 2, "rice": 3 } },
      "AAY": { "perHouseholdKg": { "wheat": 14, "rice": 21 } },
      "priceRsPerKg": 0,
      "notes": "Free under PMGKAY since 1 Jan 2024."
    },
    "BR": { ... same shape ... }
  }
}
```
Placeholder values above are what the backend uses until research replaces them. Card types: `PHH` (priority household, per person) and `AAY` (Antyodaya, fixed per household, 35 kg total).

## API (all JSON)
- `GET /api/health` -> `{ok:true, speech:"browser", keys:{sarvam:false}}`
- `GET /api/config` -> `{states:[{code,name,nameHi,helpline}], commodities:{...}, cardTypes:["PHH","AAY"]}`
- `POST /api/parse` body `{text, state?}` -> `{cardType: "PHH"|"AAY"|null, members: int|null, received: {rice: number|null, wheat: number|null}, shopId: string|null, missing: ["members", ...], heard: "normalised text"}`
  - Must handle: digits ("20 kilo"), Hindi number words incl. 1-50 (ek, do, teen, char, paanch, ... bees, pachees, tees, paintees, chalees, pachaas), Devanagari words (बीस, पाँच) and Devanagari digits (२०), fractions "dhai"(2.5), "dedh"(1.5), "saadhe X"(X+0.5), "aadha"(0.5), "sawa X"(X+0.25), "paune X"(X-0.25), "kg/kilo/किलो", members ("5 log", "paanch log", "parivar mein 4", "card pe 5 naam", "5 members"), card type ("antyodaya", "AAY", "pila card"/"peela card" => AAY is NOT safe — only map explicit "antyodaya"/"AAY"/"अंत्योदय"; "patra grihasthi"/"PHH"/"priority"/"सामान्य" => PHH), shop id ("dukaan number 214", "shop 214", "kotedar 214").
  - Commodity attaches to the nearest preceding quantity ("20 kilo chawal aur 3 kilo gehun", also "chawal 20 kilo").
- `POST /api/check` body `{state, cardType, members, received:{rice,wheat}, shopId?, month?}` -> 
  ```
  {entitled:{rice,wheat,total}, received:{rice,wheat,total}, short:{rice,wheat,total}, status:"FULL"|"SHORT"|"OVER",
   moneyValueRs: number (short kg x economic cost proxy from data, may be null),
   speech:{hi:"...", en:"..."}, slip:{refId, dateISO, month, state, shopId, lines:[...], helpline, sayThisHi, sayThisEn}}
  ```
  Tolerance: shortfall < 0.25 kg total => FULL. Validation errors -> 400 `{error, field}`.
- `POST /api/reports` body = check input + `{consent:true}` -> stores anonymised record `{id, refId, ts, month, state, shopId, cardType, members, entitledTotal, receivedTotal, shortTotal}` (NO names, NO phone) -> `{refId}`
- `GET /api/shops/summary?state=UP&month=2026-11` -> `{month, shops:[{shopId, reports, shortReports, shortPct, avgShortKg, totalShortKg, flag:"RED"|"AMBER"|"OK"}]}` sorted worst first. RED: >=5 reports and >=50% short; AMBER: >=3 reports and >=25% short.

## Spoken output style
Short Hindi sentences, numbers as digits so TTS reads them. Example SHORT: "आपको 25 किलो मिलना था। आपको 23 किलो मिला। 2 किलो कम मिला — 1 किलो चावल और 1 किलो गेहूँ।" FULL: "पूरा मिला। आपको 25 किलो मिलना था, और 25 किलो मिला।"
sayThisHi: "मेरा राशन कार्ड {state} का है। {month} में दुकान नंबर {shopId} से मुझे {entitled} किलो की जगह {received} किलो मिला। {short} किलो कम मिला। कृपया शिकायत दर्ज करें।"

## UI flow (public/index.html), mobile-first, Hindi primary with English sub-lines
1. Home: big mic button "बोलिए" + "Type instead" + "60-second demo". State picker (UP default, Bihar).
2. Listen -> live transcript ("सुना गया: …") -> parsed chips (card type, members, rice kg, wheat kg, shop). Missing field -> app asks ONE spoken follow-up question for it.
3. Read-back: app speaks the chips; user says "haan"/taps Confirm, or "nahi"/taps a chip to re-speak it.
4. Result: big green "पूरा मिला ✓" or red "X किलो कम मिला"; entitled vs received bars per commodity; spoken aloud.
5. Slip: printable card (refId, date, shop, numbers, sayThis in Hindi + English, "Call 1967" tel: link, Share via WhatsApp `https://wa.me/?text=`). "Save to help others (no name, no phone)" -> POST /api/reports.
6. Officer view `officer.html`: table/cards of shops with RED/AMBER/OK, sortable; clearly labelled "demo data".
Accessibility: 48px+ touch targets, AA contrast, every state also in words, works at 360px width. Light theme. Palette: warm off-white bg, deep green primary (#0B5D3B), turmeric accent (#E0A100), red only for SHORT (#B42318).
Status chip top-right: "Speech: browser (no key needed)".
