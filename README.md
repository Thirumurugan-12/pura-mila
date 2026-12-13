# Pura Mila? (पूरा मिला?) — did I get my full ration?

**A voice-first check for India's ration (PDS) card holders.** Right after leaving the fair price shop, you say in Hindi, Hinglish, English or Tamil what you got. Pura Mila? reads it back, checks it against your National Food Security Act entitlement with fixed rules in code, tells you aloud whether anything is short, and gives you a dated complaint slip with the exact sentence to say on the 1967 food helpline. Anonymous reports roll up into a per-shop transparency board for officials.

Built for **Scaler × Wispr Flow "India Runs on Voice", Round 2** (27–30 Nov 2026). Theme: **Public infrastructure and civic services**.

**Live demo:** https://thirumurugan-12.github.io/pura-mila/ (officer board: [/officer.html](https://thirumurugan-12.github.io/pura-mila/officer.html)). The live link is a static build: the same parser and rules code runs in your browser (`static/build.sh`), and saved reports stay in that browser. The full app with its Node server runs with `docker compose up`.

## Run it (one command, no keys)

```bash
git clone https://github.com/Thirumurugan-12/pura-mila.git && cd pura-mila
docker compose up --build
```

Open **http://localhost:3000** in Chrome. No `.env`, API key or account is needed. The status chip shows `Speech: browser · no key needed`.

- Citizen app: http://localhost:3000
- Officer view (shop transparency board): http://localhost:3000/officer.html

**Protecting families who report.** Reports store no name or phone. The board lists a shop only once it has at least 5 reports that month; smaller shops appear only as a count, so a dealer cannot tell which family reported. Set `OFFICER_KEY` (in `.env` or `OFFICER_KEY=... docker compose up`) and the board asks for that key; without it the board is open, as it is in the demo. The static GitHub Pages build cannot hold a key, so its board is always open demo data.

Without Docker: `npm ci && npm start` (Node 22+). Tests: `npm test`.

**Optional: Talk live (Gemini Live on Vertex AI).** A spoken back-and-forth in Hindi, Tamil or English instead of one utterance. Gemini only runs the conversation: it reads the numbers back, waits for "haan", then calls our `check_ration` tool, and the verdict comes from the same fixed NFSA rules as `/api/check`. The model never decides an entitlement. Turn it on with gcloud credentials; the browser never holds a key, our server relays the audio:

```
gcloud auth application-default login
gcloud services enable aiplatform.googleapis.com --project YOUR_PROJECT
GEMINI_LIVE=vertex GOOGLE_CLOUD_PROJECT=YOUR_PROJECT npm start
```

Defaults: model `gemini-3.8-live`, region `asia-south1` (override with `GEMINI_LIVE_MODEL`, `GOOGLE_CLOUD_LOCATION`), 3 sessions at once (`GEMINI_LIVE_MAX_SESSIONS`), 5 minutes per session. Transcripts are not logged or stored. In Docker, mount your credentials (see `docker-compose.yml`). Without these settings the "Talk live" button is hidden and nothing changes.

**MCP server for the rules.** The same tools are an MCP server: `check_ration`, `get_quota`, `shop_board` and `save_report`. Gemini Live takes its tools from it (connected in-process), and any MCP client can use them:

- Streamable HTTP: `http://localhost:3000/mcp`. With `OFFICER_KEY` set, `shop_board` is listed only for a client sending `Authorization: Bearer <key>`.
- stdio: `npm run mcp`, e.g. `claude mcp add pura-mila -- node /path/to/pura-mila/server/mcp-stdio.js`.

Every number still comes from `data/entitlements.json`; no tool asks for or stores names or phone numbers. `save_report` needs `consent: true`.

**Find my ration shop.** `data/fps/` holds the IMPDS fair price shop list for UP (79,571 shops), Bihar (52,145) and Tamil Nadu (34,793): shop code, village, tehsil, district and coordinates, with dealer names removed (`scripts/build-fps.py`). Source: IMPDS, Dept. of Food & Public Distribution, as archived in June 2024 by [DigitalIndiaArchiver/FPS_Shops](https://github.com/DigitalIndiaArchiver/FPS_Shops), so some shops may have changed.

- In the app, "Find shops near me" lists the 5 nearest shops (UP and Tamil Nadu have coordinates; Bihar's list does not).
- In Talk live and on calls, Gemini can call the `find_shop` tool with the district and village and read the matches back.
- API: `GET /api/shops/find?lat=&lon=` or `?state=&district=&place=`.

Names are matched despite spelling differences (Kalapaani/Kalapani, Tanjavur/Thanjavur). In cities, shops are listed by town only, so use "near me" there.

**Optional: phone line (Twilio).** For families without a smartphone or data. With Talk live on, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` and `PUBLIC_BASE_URL` (an https tunnel to this server, e.g. `ngrok http 3000`), then set the Twilio number's voice webhook to `PUBLIC_BASE_URL/twilio/voice` (POST).

- **They call us:** the caller presses 1 (Uttar Pradesh), 2 (Bihar) or 3 (Tamil Nadu) and talks to Gemini Live. With no screen, it reads out the complaint reference and, if they agree, saves an anonymous report.
- **We call them:** with `OFFICER_KEY` set, the officer board shows a "Call a family" form (`POST /api/calls`). The family must have agreed to be called. Gemini speaks first, says why it is calling, and asks whether they got their full ration. At most 20 calls an hour (`TWILIO_MAX_CALLS_PER_HOUR`).

Webhooks are checked against Twilio's signature, and the media stream needs a signed one-minute ticket. Phone numbers are never stored or logged. A Twilio trial account can only call verified numbers and plays a trial notice first.

## Try it in 60 seconds

1. Tap **60 सेकंड डेमो / 60-second demo**. It types and speaks a real case through the real engine, with no microphone needed.
2. Or tap the mic (Chrome) and say: *"Card pe 5 log hain, mujhe 8 kilo chawal aur 12 kilo gehun mila."* Answer the one follow-up question (card type), then say **"haan"** to confirm.
3. You hear: *"आपको 25 किलो मिलना था, 20 किलो मिला — 5 किलो कम।"* Then open the slip: print it, share it on WhatsApp, or call 1967.
4. Open **For officials** to see shops ranked by how often families report shortfalls (demo data).

No microphone? Use **Type instead (टाइप करें)**. Firefox and Safari switch to typing automatically.

## How it works

```
speech (browser Web Speech API, hi-IN)  ->  /api/parse   Hinglish/Hindi -> card type, members, kg rice, kg wheat, shop
                                        ->  read-back + confirm by voice ("haan" / "nahi")
                                        ->  /api/check   NFSA rules in code -> FULL / SHORT / OVER (on total kg)
                                        ->  slip: ref no, numbers, Hindi + English sentence for 1967, tel / WhatsApp / print
                                        ->  /api/reports (consent, anonymous) -> /api/shops/summary (officer board)
```

- **No AI decides the result.** Entitlement comes from `data/entitlements.json`: 5 kg per person for Priority Households and 35 kg per Antyodaya household, all free under PMGKAY. The verdict is based on the **total** kg. The rice/wheat split varies by district in UP, so per-grain differences are shown as guidance with a note.
- **The parser understands how people actually speak:** digits, Hindi number words in both scripts (बीस, *bees*), Devanagari digits (२०), *dhai, dedh, saadhe, sawa, paune, aadha*, grain names (*chawal, gehun, atta, चाउर*), and quantities before or after the grain. If anything is unclear, missing or implausible, the app asks again for that one field. It never guesses silently.
- **Privacy:** reports store no name and no phone number, only state, shop number, card type, household size and kg. They are saved only after the user consents.
- **Accessibility:** Hindi first with English under it, 20px+ body text, 48px+ touch targets, WCAG AA contrast, works by keyboard, screen-reader live regions for the transcript and result, honours reduced motion, works at 360px width.

## What it depends on

| Dependency | Used for | If it gets costly or stops working |
|---|---|---|
| Browser Web Speech API (Chrome) | speech in and out | free; typing fallback is built in. Optional upgrade path: Indic ASR/TTS (e.g. Sarvam) via `SARVAM_API_KEY` in `.env.example`, not required |
| `data/entitlements.json` | NFSA rules, helplines | plain JSON, editable per state; sources in `data/SOURCES.md` |
| Node 22 + Express | server | no database, data is stored in a JSON file in a Docker volume |
| Gemini Live on Vertex AI (optional) | Talk live mode | off by default; about $0.02 per minute of talk. If it is off or down, the button is hidden and the one-shot voice and typing paths work as before |
| MCP TypeScript SDK + zod | MCP server (`/mcp`, `npm run mcp`) and Gemini Live's tools | open source; the rules underneath are plain functions |
| Twilio Programmable Voice (optional) | phone line, inbound and outbound | off by default; pay per minute plus the number. Called through its REST API with `fetch`, no Twilio SDK |

## Project layout

```
server/   parse.js (Hinglish parser) · rules.js (entitlement engine) · services.js · slip.js · store.js · summary.js · seed.js · index.js
          live.js (Gemini Live) · mcp.js + mcp-stdio.js (MCP server) · phone.js (Twilio)
public/   index.html + app.js + speech.js (citizen app) · officer.html + officer.js · styles.css · fonts/ (Mukta, OFL)
data/     entitlements.json · SOURCES.md · FACTS.md
test/     163 tests (node:test)
docs/     deck/Pura-Mila-deck.pdf · demo-script.md · screens/
```

## Data notes and honesty

- Totals (5 kg per person / 35 kg per household) are set by NFSA. The **rice/wheat split** for UP and Bihar is taken from recent state news reports and is marked `"verified": false`, because the official state pages could not be reached. See `data/SOURCES.md`.
- "Worth about ₹X" uses the FCI economic cost per kg (FY 2024-25). It is the value to the government, not a price the family paid.
- Officer board figures are **seeded demo data**, clearly labelled in the app.

## Credits

Fonts: Mukta by Ek Type, SIL Open Font License 1.1. Grain data sources are listed in `data/SOURCES.md`.
