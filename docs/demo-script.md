# Pura Mila? (पूरा मिला?) — demo video script (2:45)

Target length: 2 min 45 s. Speak slowly and clearly. English narration with short Hindi lines.
Everything on screen runs from `docker compose up --build` on http://localhost:3000 — no keys, no .env.

## Before you record

- Use **Google Chrome** (desktop). Web Speech API speech recognition works best there.
- Open http://localhost:3000 once and **allow microphone** when Chrome asks (click the lock/tune icon in the address bar → Microphone → Allow). Do a test sentence before recording.
- Turn the system volume up so the app's Hindi read-back is audible in the recording.
- Set the browser window to a phone-like width (about 420 px) using DevTools device toolbar (Cmd+Opt+I → Cmd+Shift+M, pick a phone), or just a narrow window. Zoom 110–125% so text is readable in the video.
- Have three things ready in tabs: (1) the app home, (2) `officer.html`, (3) a terminal in the repo folder.
- Record with **QuickTime Player → File → New Screen Recording** (or Cmd+Shift+5), choose "Options → Microphone: built-in" so your voice is captured. Record the selected portion only.
- Quiet room. If recognition mishears, that is fine — show the read-back correction (it is a feature). If the mic fails entirely, use **Type instead** or **60-second demo** and keep talking.
- Upload to YouTube (or Drive) as **Unlisted**, check it plays in a private window, then paste the link in the dashboard.

## Script

| Time | On screen | Say (exact lines) |
|---|---|---|
| 0:00–0:15 | Title slide of the deck, or the app home with the big mic button. | "Every month, about 81 crore people are entitled to free grain from a ration shop. Many walk out with less than they are owed — and they can't tell how much less, or what to do about it. This is **Pura Mila? — पूरा मिला?** Did I get my full ration?" |
| 0:15–0:25 | App home. Point to the "Speech: browser (no key needed)" chip and the state picker set to Uttar Pradesh. | "It is voice-first, in Hindi or Hinglish, made for the moment you step out of the shop. Uttar Pradesh is selected." |
| 0:25–0:50 | Tap the mic button **बोलिए**. Speak the case. Live transcript appears ("सुना गया: …") and chips fill in. | Into the mic, in Hindi: **"Mera patra grihasthi card hai, parivar mein paanch log hain. Aaj bees kilo mila — aath kilo chawal aur barah kilo gehun. Dukaan number 214."** Then: "It heard card type, five members, eight kilo rice, twelve kilo wheat, shop 214." |
| 0:50–1:05 | Read-back screen. App speaks the chips aloud in Hindi. Say "haan" (or tap Confirm). | "Before deciding anything, it reads back what it heard, so a person who cannot read can still check it." Then into the mic: **"Haan."** |
| 1:05–1:30 | Result screen: red "5 किलो कम मिला"; entitled vs received bars for rice and wheat. App speaks the result. | "Five people on a priority card are entitled to 25 kilo in total. She got 20. **5 किलो कम मिला.** This result is not an AI guess: it is the NFSA rule, written as plain code and unit-tested. The app speaks it aloud." |
| 1:30–1:55 | Scroll to the slip: ref ID, date, shop, numbers, the "say this" sentence in Hindi and English, **Call 1967** button, **Share on WhatsApp**. Tap "Save to help others (no name, no phone)". | "Now she has a complaint slip, with the exact sentence to say on the state helpline 1967 — 'दुकान नंबर 214 से मुझे 25 किलो की जगह 20 किलो मिला।' One tap to call, one tap to share on WhatsApp. If she agrees, an anonymous record is saved: no name, no phone number." |
| 1:55–2:15 | Switch to `officer.html`. Shops sorted worst first; RED / AMBER / OK badges; "demo data" label visible. | "Each slip helps everyone else. Officials and social-audit volunteers see an anonymised board per shop: how many reports, what share were short, how many kilos missing. Shop 214 is red. That's where an inspection should go first." |
| 2:15–2:30 | Terminal: run `docker compose up --build`, show it starting, then `curl localhost:3000/api/health` showing `speech:"browser"`, `keys:{sarvam:false}`. | "And it runs anywhere with one command. No API keys, no .env. Speech runs in the browser, so it costs nearly nothing and keeps working even if a paid AI service disappears. There is a typed fallback too." |
| 2:30–2:45 | Back to app home, or closing slide. | "It works for the person at the shop, or for a helper — a relative, a CSC operator, an NGO volunteer. Our plan: start in one district in UP with Right-to-Food groups. **Pura Mila?** — so every family can ask, and prove, पूरा मिला? Thank you." |

## Check the demo numbers before recording

The script uses: UP, PHH card, 5 members, 8 kg rice + 12 kg wheat received.
PHH is 5 kg per person, so 5 people = 25 kg. The final `data/entitlements.json` uses the Nov 2026 UP split of 3 kg wheat + 2 kg rice per person, so the entitlement is 15 kg wheat + 10 kg rice. The shortfall is 5 kg in total: 2 kg rice + 3 kg wheat. In UP the split varies by district, so the narration only quotes the total. **Say whatever numbers the app actually shows.**

## Backup if the mic misbehaves on the day

- Click **Type instead** and paste: `patra grihasthi card, 5 log, 8 kilo chawal aur 12 kilo gehun, dukaan number 214`
- Or click **60-second demo**, which plays the same case without a mic.
- Say: "The mic is optional — typing gives the same result."
