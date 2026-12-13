// i18n.js — Hindi / English / Tamil strings shared by the citizen app and the officer board.
// Primary line = chosen language; secondary line = English (or Hindi when English is primary).

export const LANGS = {
  hi: { label: 'हिं', name: 'हिन्दी', sr: 'hi-IN', tts: 'hi-IN' },
  en: { label: 'EN', name: 'English', sr: 'en-IN', tts: 'en-IN' },
  ta: { label: 'த', name: 'தமிழ்', sr: 'ta-IN', tts: 'ta-IN' },
};

export const STR = {
  // chrome
  brand_sub: { hi: 'राशन जाँच', en: 'Ration check', ta: 'ரேஷன் சரிபார்ப்பு' },
  lang_label: { hi: 'भाषा', en: 'Language', ta: 'மொழி' },
  status: { hi: 'आवाज़: ब्राउज़र · कोई key नहीं', en: 'Speech: browser · no key needed', ta: 'குரல்: உலாவி · key தேவையில்லை' },
  status_offline: { hi: 'सर्वर बंद है', en: 'Server offline', ta: 'சர்வர் இயங்கவில்லை' },
  mute: { hi: 'आवाज़ बंद करें', en: 'Mute voice', ta: 'குரலை நிறுத்து' },
  unmute: { hi: 'आवाज़ चालू करें', en: 'Unmute voice', ta: 'குரலை இயக்கு' },
  skip: { hi: 'मुख्य भाग पर जाएँ', en: 'Skip to content', ta: 'உள்ளடக்கத்திற்குச் செல்' },

  // hero (desktop)
  hero_promise: {
    hi: 'राशन दुकान से निकलते ही बोलकर जानिए — पूरा मिला या नहीं।',
    en: 'Leaving the ration shop? Say what you got and know in 30 seconds if it was all of it.',
    ta: 'ரேஷன் கடையிலிருந்து வெளியே வந்ததும் பேசுங்கள் — முழுமையாகக் கிடைத்ததா என்று 30 விநாடியில் தெரியும்.',
  },
  trust_forms: { hi: 'कोई फ़ॉर्म नहीं — बस बोलिए', en: 'No forms — just speak', ta: 'படிவம் இல்லை — பேசினால் போதும்' },
  trust_rules: { hi: 'सरकारी नियम से हिसाब, AI से नहीं', en: 'Rules, not AI — published NFSA entitlements', ta: 'அரசு விதிகளின்படி கணக்கு, AI அல்ல' },
  trust_private: { hi: 'कोई नाम या फ़ोन नहीं सहेजा जाता', en: 'No name or phone stored', ta: 'பெயரோ தொலைபேசியோ சேமிக்கப்படாது' },
  helplines: { hi: 'राशन हेल्पलाइन', en: 'Ration helplines', ta: 'ரேஷன் உதவி எண்கள்' },

  // home
  home_title: { hi: 'क्या आपको पूरा राशन मिला?', en: 'Did you get your full ration?', ta: 'முழு ரேஷன் கிடைத்ததா?' },
  home_lead: { hi: 'बोलकर 30 सेकंड में जाँचें।', en: 'Check by voice in 30 seconds.', ta: '30 விநாடியில் குரலால் சரிபாருங்கள்.' },
  state: { hi: 'राज्य', en: 'State', ta: 'மாநிலம்' },
  speak: { hi: 'बोलिए', en: 'Speak', ta: 'பேசுங்கள்' },
  mic_hint: {
    hi: 'जैसे: “पात्र गृहस्थी कार्ड, 5 लोग, 14 किलो चावल और 9 किलो गेहूँ मिला”',
    en: 'For example: “PHH card, 5 members, got 14 kg rice and 9 kg wheat”',
    ta: 'உதாரணம்: “கடை எண் 2207, 5 பேர், 20 கிலோ அரிசி கிடைச்சுது”',
  },
  type_instead: { hi: 'टाइप करें', en: 'Type instead', ta: 'தட்டச்சு செய்ய' },
  demo_btn: { hi: '60 सेकंड डेमो', en: '60-second demo', ta: '60 விநாடி டெமோ' },
  demo_cases: { hi: 'और डेमो', en: 'More demos', ta: 'மேலும் டெமோ' },
  demo_badge: { hi: 'डेमो', en: 'Demo', ta: 'டெமோ' },
  demo_done: { hi: 'डेमो पूरा', en: 'Demo complete', ta: 'டெமோ முடிந்தது' },

  // conversation
  step_tell: { hi: 'बताइए', en: 'Tell', ta: 'சொல்லுங்கள்' },
  step_confirm: { hi: 'पुष्टि', en: 'Confirm', ta: 'உறுதி' },
  step_result: { hi: 'नतीजा', en: 'Result', ta: 'முடிவு' },
  progress: { hi: 'प्रगति', en: 'Progress', ta: 'முன்னேற்றம்' },
  heard: { hi: 'सुना गया', en: 'Heard', ta: 'கேட்டது' },
  understood: { hi: 'समझी गई जानकारी', en: 'What we understood', ta: 'புரிந்துகொண்டவை' },
  chips_hint: { hi: 'बदलने के लिए किसी भी चीज़ पर टैप करें', en: 'Tap any item to change it', ta: 'மாற்ற வேண்டியதைத் தொடுங்கள்' },
  yes_confirm: { hi: 'हाँ, सही है', en: 'Yes, confirm', ta: 'ஆமாம், சரி' },
  no_change: { hi: 'नहीं, बदलें', en: 'No, change', ta: 'இல்லை, மாற்று' },
  tap_to_speak: { hi: 'बोलने के लिए टैप करें', en: 'Tap to speak', ta: 'பேச தொடுங்கள்' },
  listening: { hi: 'सुन रहे हैं… बोलिए', en: 'Listening… speak now', ta: 'கேட்கிறோம்… பேசுங்கள்' },
  tap_to_stop: { hi: 'रोकने के लिए टैप करें', en: 'Tap to stop', ta: 'நிறுத்த தொடுங்கள்' },
  type_below: { hi: 'नीचे टाइप करें', en: 'Please type below', ta: 'கீழே தட்டச்சு செய்யுங்கள்' },
  ph_free: { hi: 'जैसे: PHH, 5 log, 14 kilo chawal', en: 'e.g. PHH, 5 members, 14 kg rice', ta: 'எ.கா: கடை 214, 5 பேர், 20 கிலோ அரிசி' },
  ph_number: { hi: 'संख्या लिखें…', en: 'Type a number…', ta: 'எண்ணை எழுதுங்கள்…' },
  ph_text: { hi: 'या यहाँ टाइप करें…', en: 'Or type here…', ta: 'அல்லது இங்கே எழுதுங்கள்…' },
  answer_label: { hi: 'जवाब टाइप करें', en: 'Type your answer', ta: 'பதிலை எழுதுங்கள்' },
  send: { hi: 'भेजें', en: 'Send', ta: 'அனுப்பு' },
  checking: { hi: 'हिसाब लगा रहे हैं…', en: 'Checking…', ta: 'கணக்கிடுகிறோம்…' },
  start_over: { hi: 'शुरू से', en: 'Start over', ta: 'மீண்டும் தொடங்கு' },
  got_none: { hi: 'नहीं मिला', en: 'Got none', ta: 'கிடைக்கவில்லை' },

  // questions (spoken + shown)
  q_free: {
    hi: 'बताइए, आपको क्या मिला? कार्ड, कितने लोग, और कितना चावल-गेहूँ।',
    en: 'Tell me your card type, how many members, and how much rice and wheat you got.',
    ta: 'உங்கள் கார்டு வகை, எத்தனை பேர், எவ்வளவு அரிசி கிடைத்தது என்று சொல்லுங்கள்.',
  },
  q_free_retry: {
    hi: 'माफ़ कीजिए, समझ नहीं आया। फिर से बताइए — कितना चावल और गेहूँ मिला?',
    en: "Sorry, I didn't catch that. How much rice and wheat did you get?",
    ta: 'மன்னிக்கவும், புரியவில்லை. எவ்வளவு அரிசி, கோதுமை கிடைத்தது?',
  },
  sorry: { hi: 'माफ़ कीजिए, समझ नहीं आया।', en: "Sorry, I didn't get that.", ta: 'மன்னிக்கவும், புரியவில்லை.' },
  q_cardType: {
    hi: 'आपका राशन कार्ड कौन सा है — पात्र गृहस्थी या अंत्योदय?',
    en: 'Which ration card do you have — PHH or Antyodaya?',
    ta: 'உங்கள் ரேஷன் கார்டு எது — முன்னுரிமை (PHH) அல்லது அந்தியோதயா (AAY)?',
  },
  q_members: { hi: 'कार्ड पर कितने लोगों के नाम हैं?', en: 'How many members are on the card?', ta: 'கார்டில் எத்தனை பேர் பெயர் உள்ளது?' },
  q_rice: { hi: 'कितने किलो चावल मिला?', en: 'How many kg of rice did you get?', ta: 'எத்தனை கிலோ அரிசி கிடைத்தது?' },
  q_wheat: { hi: 'कितने किलो गेहूँ मिला?', en: 'How many kg of wheat did you get?', ta: 'எத்தனை கிலோ கோதுமை கிடைத்தது?' },
  q_shopId: { hi: 'राशन दुकान का नंबर बताइए।', en: 'What is the ration shop number?', ta: 'ரேஷன் கடை எண் என்ன?' },
  q_grain: {
    hi: 'आपने {kg} किलो बताया — यह किस अनाज का था? चावल या गेहूँ?',
    en: 'You said {kg} kg — was that rice or wheat?',
    ta: 'நீங்கள் {kg} கிலோ என்றீர்கள் — அது அரிசியா, கோதுமையா?',
  },
  q_pick: {
    hi: 'क्या बदलना है? उस चीज़ पर टैप करें, या बोलकर सही जानकारी दें।',
    en: 'What should change? Tap the item, or say the correct details.',
    ta: 'எதை மாற்ற வேண்டும்? அதைத் தொடுங்கள், அல்லது சரியான விவரத்தைச் சொல்லுங்கள்.',
  },
  readback: {
    hi: 'मैंने सुना: {parts}। क्या यह सही है? हाँ या नहीं बोलिए।',
    en: 'I heard: {parts}. Is this right? Say yes or no.',
    ta: 'நான் கேட்டது: {parts}. இது சரியா? ஆமாம் அல்லது இல்லை என்று சொல்லுங்கள்.',
  },
  rb_card: { hi: '{name} कार्ड', en: '{name} card', ta: '{name} கார்டு' },
  rb_people: { hi: '{n} लोग', en: '{n} members', ta: '{n} பேர்' },
  rb_rice: { hi: '{n} किलो चावल', en: '{n} kg rice', ta: '{n} கிலோ அரிசி' },
  rb_wheat: { hi: '{n} किलो गेहूँ', en: '{n} kg wheat', ta: '{n} கிலோ கோதுமை' },
  rb_shop: { hi: 'दुकान नंबर {id}', en: 'shop {id}', ta: 'கடை எண் {id}' },
  say_yes_no: { hi: 'हाँ या नहीं बोलिए, या नीचे बटन दबाइए।', en: 'Say yes or no, or use the buttons.', ta: 'ஆமாம் / இல்லை என்று சொல்லுங்கள், அல்லது பொத்தானை அழுத்துங்கள்.' },

  // fields / chips
  f_card: { hi: 'कार्ड', en: 'Card', ta: 'கார்டு' },
  f_members: { hi: 'सदस्य', en: 'Members', ta: 'உறுப்பினர்' },
  f_shop: { hi: 'दुकान नं.', en: 'Shop no.', ta: 'கடை எண்' },
  near_btn: { hi: 'दुकान नंबर नहीं पता? पास की दुकान खोजें', en: "Don't know the shop number? Find shops near me", ta: 'கடை எண் தெரியவில்லையா? அருகிலுள்ள கடைகளைத் தேடு' },
  near_wait: { hi: 'आपकी जगह से खोज रहे हैं…', en: 'Looking near you…', ta: 'உங்கள் இடத்தின் அருகே தேடுகிறது…' },
  near_none: { hi: 'पास में कोई दुकान नहीं मिली। नंबर राशन कार्ड या पर्ची पर देखें।', en: 'No shops found nearby. Look for the number on your card or receipt.', ta: 'அருகில் கடை இல்லை. அட்டை அல்லது ரசீதில் எண்ணைப் பாருங்கள்.' },
  near_denied: { hi: 'जगह की अनुमति नहीं मिली। नंबर बोलकर या लिखकर बताएँ।', en: 'Location was not allowed. Say or type the number instead.', ta: 'இட அனுமதி இல்லை. எண்ணைச் சொல்லுங்கள் அல்லது எழுதுங்கள்.' },
  near_pick: { hi: 'अपनी दुकान चुनें:', en: 'Pick your shop:', ta: 'உங்கள் கடையைத் தேர்ந்தெடுங்கள்:' },
  near_km: { hi: '{d} किमी', en: '{d} km', ta: '{d} கி.மீ' },
  near_src: { hi: 'स्रोत: IMPDS दुकान सूची (जून 2024)', en: 'Source: IMPDS shop list (June 2024)', ta: 'ஆதாரம்: IMPDS கடைப் பட்டியல் (ஜூன் 2024)' },
  v_people: { hi: '{n} लोग', en: '{n} people', ta: '{n} பேர்' },
  v_kg: { hi: '{n} किलो', en: '{n} kg', ta: '{n} கிலோ' },
  optional: { hi: 'वैकल्पिक', en: 'Optional', ta: 'விருப்பம்' },
  not_needed: { hi: 'ज़रूरी नहीं', en: 'Not needed', ta: 'தேவையில்லை' },
  change: { hi: 'बदलें', en: 'change', ta: 'மாற்று' },
  rice: { hi: 'चावल', en: 'Rice', ta: 'அரிசி' },
  wheat: { hi: 'गेहूँ', en: 'Wheat', ta: 'கோதுமை' },
  card_PHH: { hi: 'पात्र गृहस्थी', en: 'PHH', ta: 'முன்னுரிமை' },
  card_PHH_long: { hi: 'पात्र गृहस्थी (PHH)', en: 'Priority household (PHH)', ta: 'முன்னுரிமை குடும்பம் (PHH)' },
  card_AAY: { hi: 'अंत्योदय', en: 'Antyodaya', ta: 'அந்தியோதயா' },
  card_AAY_long: { hi: 'अंत्योदय (AAY)', en: 'Antyodaya (AAY)', ta: 'அந்தியோதயா (AAY)' },

  // result
  entitled_vs: { hi: 'हक़ बनाम मिला', en: 'Entitled vs received', ta: 'உரிமை vs கிடைத்தது' },
  entitled: { hi: 'हक़', en: 'Entitled', ta: 'உரிமை' },
  received: { hi: 'मिला', en: 'Received', ta: 'கிடைத்தது' },
  short: { hi: 'कम', en: 'Short', ta: 'குறைவு' },
  total: { hi: 'कुल', en: 'Total', ta: 'மொத்தம்' },
  kg: { hi: 'किलो', en: 'kg', ta: 'கிலோ' },
  kg_short: { hi: '{n} किलो कम', en: '{n} kg short', ta: '{n} கிலோ குறைவு' },
  kg_less: { hi: '{n} किलो कम', en: '{n} kg less', ta: '{n} கிலோ குறைவு' },
  full_word: { hi: 'पूरा', en: 'Full', ta: 'முழுமை' },
  v_full: { hi: 'पूरा मिला', en: 'You got it all', ta: 'முழுமையாகக் கிடைத்தது' },
  v_full_sub: { hi: 'हक़ का पूरा {n} किलो मिला', en: 'Your full {n} kg entitlement', ta: 'உரிமையான {n} கிலோ முழுவதும்' },
  v_short_unit: { hi: 'किलो कम मिला', en: 'kg short', ta: 'கிலோ குறைவு' },
  v_short_sub: { hi: '{e} किलो में से {r} किलो मिला', en: 'You got {r} of {e} kg', ta: '{e} கிலோவில் {r} கிலோ கிடைத்தது' },
  v_over: { hi: 'हक़ से ज़्यादा मिला', en: 'More than the entitlement', ta: 'உரிமையை விட அதிகம்' },
  v_over_sub: { hi: 'कृपया मात्रा फिर से जाँचें', en: 'Please re-check the amounts', ta: 'அளவுகளை மீண்டும் சரிபாருங்கள்' },
  money: {
    hi: 'कम मिले अनाज की सरकारी लागत लगभग ₹{x} है।',
    en: 'The missing grain is worth about ₹{x} to the government.',
    ta: 'குறைந்த தானியத்தின் அரசு செலவு சுமார் ₹{x}.',
  },
  get_slip: { hi: 'शिकायत पर्ची बनाएँ', en: 'Get complaint slip', ta: 'புகார் சீட்டு பெறுங்கள்' },
  view_slip: { hi: 'पर्ची देखें और सहेजें', en: 'View slip and save', ta: 'சீட்டைப் பார்த்து சேமி' },
  hear_again: { hi: 'फिर सुनें', en: 'Hear again', ta: 'மீண்டும் கேள்' },
  new_check: { hi: 'नई जाँच', en: 'New check', ta: 'புதிய சரிபார்ப்பு' },

  // slip
  slip_title: { hi: 'राशन शिकायत पर्ची', en: 'Ration complaint slip', ta: 'ரேஷன் புகார் சீட்டு' },
  ref: { hi: 'संदर्भ', en: 'Ref', ta: 'குறிப்பு எண்' },
  date: { hi: 'तारीख़', en: 'Date', ta: 'தேதி' },
  month: { hi: 'महीना', en: 'Month', ta: 'மாதம்' },
  result: { hi: 'नतीजा', en: 'Result', ta: 'முடிவு' },
  say_this: { hi: 'यह बोलें या दिखाएँ', en: 'Say or show this', ta: 'இதைச் சொல்லுங்கள் அல்லது காட்டுங்கள்' },
  call_helpline: { hi: 'हेल्पलाइन {n} पर कॉल करें', en: 'Call helpline {n}', ta: 'உதவி எண் {n} அழையுங்கள்' },
  toll_free: { hi: 'टोल-फ़्री', en: 'Toll-free', ta: 'கட்டணமில்லா எண்' },
  complaint_portal: { hi: 'ऑनलाइन शिकायत', en: 'Complaint portal', ta: 'ஆன்லைன் புகார்' },
  whatsapp: { hi: 'WhatsApp पर भेजें', en: 'Share on WhatsApp', ta: 'WhatsApp-ல் பகிர்' },
  print: { hi: 'प्रिंट / PDF', en: 'Print / PDF', ta: 'அச்சிடு / PDF' },
  help_others: { hi: 'दूसरों की मदद करें', en: 'Help others in your area', ta: 'மற்றவர்களுக்கு உதவுங்கள்' },
  help_others_body: {
    hi: 'सिर्फ़ दुकान नंबर, महीना और किलो सहेजे जाते हैं।',
    en: 'Only the shop number, month and kg are stored.',
    ta: 'கடை எண், மாதம், கிலோ மட்டுமே சேமிக்கப்படும்.',
  },
  save_btn: { hi: 'सहेजें — बिना नाम, बिना फ़ोन', en: 'Save to help others — no name, no phone', ta: 'சேமி — பெயர் இல்லை, தொலைபேசி இல்லை' },
  saved: { hi: 'सहेजा गया। संदर्भ {ref}', en: 'Saved. Ref {ref}', ta: 'சேமிக்கப்பட்டது. குறிப்பு {ref}' },
  saved_say: { hi: 'सहेजा गया। धन्यवाद।', en: 'Saved. Thank you.', ta: 'சேமிக்கப்பட்டது. நன்றி.' },
  save_failed: { hi: 'सहेज नहीं पाए', en: 'Could not save', ta: 'சேமிக்க முடியவில்லை' },
  back_result: { hi: 'नतीजा', en: 'Back to result', ta: 'முடிவுக்குத் திரும்பு' },
  not_official: { hi: 'स्व-जाँच, सरकारी दस्तावेज़ नहीं', en: 'Self-check, not an official document', ta: 'சுய சரிபார்ப்பு, அரசு ஆவணம் அல்ல' },
  online_complaint: { hi: 'ऑनलाइन शिकायत', en: 'Online complaint', ta: 'ஆன்லைன் புகார்' },
  helpline: { hi: 'हेल्पलाइन', en: 'Helpline', ta: 'உதவி எண்' },
  demo_slip_say: {
    hi: 'यह आपकी शिकायत पर्ची है। हेल्पलाइन पर कॉल करें, या व्हाट्सऐप पर भेजें।',
    en: 'This is your complaint slip. Call the helpline, or share it on WhatsApp.',
    ta: 'இது உங்கள் புகார் சீட்டு. உதவி எண்ணை அழையுங்கள், அல்லது WhatsApp-ல் பகிருங்கள்.',
  },

  // footer
  for_officials: { hi: 'अधिकारियों के लिए — दुकान पारदर्शिता बोर्ड', en: 'For officials — shop transparency board', ta: 'அதிகாரிகளுக்கு — கடை வெளிப்படைத்தன்மை பலகை' },
  food_helpline: { hi: 'खाद्य हेल्पलाइन', en: 'Food helpline', ta: 'உணவு உதவி எண்' },

  // errors
  err_generic: { hi: 'कुछ गड़बड़ हुई। फिर से कोशिश करें।', en: 'Something went wrong. Please try again.', ta: 'ஏதோ தவறு நடந்தது. மீண்டும் முயலுங்கள்.' },
  err_server: { hi: 'सर्वर से जवाब नहीं मिला। फिर से कोशिश करें।', en: 'Could not reach the server. Please try again.', ta: 'சர்வரை அணுக முடியவில்லை. மீண்டும் முயலுங்கள்.' },
  need_again: { hi: 'एक जानकारी फिर से चाहिए।', en: 'We need one detail again.', ta: 'ஒரு விவரம் மீண்டும் தேவை.' },
  sp_unsupported: {
    hi: 'इस ब्राउज़र में बोलकर बताने की सुविधा नहीं है। कृपया टाइप करें।',
    en: 'Voice input is not available in this browser (works best in Chrome). Please type.',
    ta: 'இந்த உலாவியில் குரல் உள்ளீடு இல்லை (Chrome-ல் சிறப்பாக வேலை செய்யும்). தட்டச்சு செய்யுங்கள்.',
  },
  sp_denied: { hi: 'माइक की अनुमति नहीं मिली। कृपया टाइप करें।', en: 'Microphone permission is blocked. Please type instead.', ta: 'மைக் அனுமதி கிடைக்கவில்லை. தட்டச்சு செய்யுங்கள்.' },
  'sp_no-speech': { hi: 'कुछ सुनाई नहीं दिया। फिर से बोलिए या टाइप कीजिए।', en: "We didn't hear anything. Tap the mic to try again, or type.", ta: 'எதுவும் கேட்கவில்லை. மீண்டும் பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள்.' },
  'sp_no-mic': { hi: 'माइक नहीं मिला। कृपया टाइप करें।', en: 'No microphone found. Please type instead.', ta: 'மைக் கிடைக்கவில்லை. தட்டச்சு செய்யுங்கள்.' },
  sp_network: { hi: 'आवाज़ पहचानने की सेवा से जुड़ नहीं पाए। कृपया टाइप करें।', en: 'Could not reach the speech service. Please type instead.', ta: 'குரல் சேவையை அணுக முடியவில்லை. தட்டச்சு செய்யுங்கள்.' },
  sp_error: { hi: 'आवाज़ पहचानने में दिक्कत आई। फिर से कोशिश करें या टाइप करें।', en: 'Something went wrong with voice input. Try again or type.', ta: 'குரல் உள்ளீட்டில் சிக்கல். மீண்டும் முயலுங்கள் அல்லது தட்டச்சு செய்யுங்கள்.' },

  // talk live (Gemini Live)
  live_btn: { hi: 'बात करें (लाइव)', en: 'Talk live', ta: 'நேரடியாகப் பேசுங்கள்' },
  phone_line: { hi: 'स्मार्टफ़ोन नहीं? किसी भी फ़ोन से कॉल करें: {n}', en: 'No smartphone? Call from any phone: {n}', ta: 'ஸ்மார்ட்போன் இல்லையா? எந்த போனிலிருந்தும் அழைக்கவும்: {n}' },
  call_title: { hi: 'परिवार को कॉल करके पूछें', en: 'Call a family to enquire', ta: 'குடும்பத்தை அழைத்து விசாரிக்கவும்' },
  call_body: { hi: 'पूरा मिला परिवार को कॉल करके पूछेगा कि इस महीने पूरा राशन मिला या नहीं। नंबर सेव नहीं होता।', en: 'Pura Mila will call and ask whether they got their full ration this month. The number is not stored.', ta: 'இந்த மாதம் முழு ரேஷன் கிடைத்ததா என்று பூரா மிலா அழைத்துக் கேட்கும். எண் சேமிக்கப்படாது.' },
  call_to: { hi: 'फ़ोन नंबर', en: 'Phone number', ta: 'தொலைபேசி எண்' },
  call_lang: { hi: 'भाषा', en: 'Language', ta: 'மொழி' },
  call_consent: { hi: 'परिवार ने कॉल के लिए हाँ कहा है', en: 'The family agreed to be called', ta: 'அழைப்புக்குக் குடும்பம் சம்மதித்தது' },
  call_btn: { hi: 'कॉल करें', en: 'Place the call', ta: 'அழைக்கவும்' },
  call_ok: { hi: 'कॉल लग रही है।', en: 'Calling now.', ta: 'அழைக்கப்படுகிறது.' },
  call_fail: { hi: 'कॉल नहीं लगी: {e}', en: 'Call not placed: {e}', ta: 'அழைப்பு செய்ய முடியவில்லை: {e}' },
  live_title: { hi: 'बोलिए, मैं सुन रहा हूँ', en: 'Speak, I am listening', ta: 'பேசுங்கள், கேட்கிறேன்' },
  live_connecting: { hi: 'जुड़ रहा है…', en: 'Connecting…', ta: 'இணைக்கிறது…' },
  live_listening: { hi: 'सुन रहा है', en: 'Listening', ta: 'கேட்கிறது' },
  live_speaking: { hi: 'बोल रहा है', en: 'Speaking', ta: 'பேசுகிறது' },
  live_ended: { hi: 'बातचीत ख़त्म', en: 'Call ended', ta: 'உரையாடல் முடிந்தது' },
  live_error: { hi: 'लाइव बातचीत नहीं हो पाई। माइक या टाइप करके जाँचें।', en: 'Live talk is not available right now. Use the mic or type instead.', ta: 'நேரடி உரையாடல் இப்போது இல்லை. மைக் அல்லது தட்டச்சு பயன்படுத்தவும்.' },
  live_stop: { hi: 'बातचीत बंद करें', en: 'End the call', ta: 'உரையாடலை முடி' },
  live_you: { hi: 'आप', en: 'You', ta: 'நீங்கள்' },
  live_agent: { hi: 'पूरा मिला?', en: 'Pura Mila?', ta: 'பூரா மிலா?' },
  live_note: {
    hi: 'आवाज़ Google Gemini (Vertex AI) से चलती है। हक़ और कमी का हिसाब हमेशा तय सरकारी नियमों से होता है, AI से नहीं। नाम, फ़ोन या आधार न बताएँ।',
    en: 'Voice runs on Google Gemini (Vertex AI). Your entitlement and shortfall are always worked out by fixed government rules, never by the AI. Do not say your name, phone or Aadhaar.',
    ta: 'குரல் Google Gemini (Vertex AI) மூலம் இயங்குகிறது. உரிமையும் குறைவும் எப்போதும் நிலையான அரசு விதிகளால் கணக்கிடப்படும், AI-ஆல் அல்ல. பெயர், தொலைபேசி அல்லது ஆதார் சொல்ல வேண்டாம்.',
  },
  // officer board
  board_title: { hi: 'दुकान पारदर्शिता बोर्ड', en: 'Shop transparency board', ta: 'கடை வெளிப்படைத்தன்மை பலகை' },
  board_lead: {
    hi: 'किन राशन दुकानों पर नागरिक कम राशन की शिकायत कर रहे हैं?',
    en: 'Which fair price shops are citizens reporting as short?',
    ta: 'எந்த ரேஷன் கடைகளில் குறைவாகக் கிடைப்பதாக மக்கள் தெரிவிக்கிறார்கள்?',
  },
  demo_data: { hi: 'डेमो डेटा', en: 'Demo data', ta: 'டெமோ தரவு' },
  demo_data_body: {
    hi: 'दुकानें और रिपोर्टें नमूना हैं, असली नहीं। ऐप से सहेजी गई गुमनाम रिपोर्टें इसमें जुड़ती हैं।',
    en: 'Shops and reports are seeded samples, not real. Anonymous reports saved from the citizen app are added on top.',
    ta: 'கடைகளும் அறிக்கைகளும் மாதிரிகள், உண்மையானவை அல்ல. செயலியில் சேமிக்கப்படும் அநாமதேய அறிக்கைகள் இதில் சேரும்.',
  },
  citizen_app: { hi: 'नागरिक ऐप', en: 'Citizen app', ta: 'குடிமக்கள் செயலி' },
  back_citizen: { hi: 'नागरिक ऐप पर जाएँ', en: 'Back to the citizen app', ta: 'குடிமக்கள் செயலிக்குத் திரும்பு' },
  sort_by: { hi: 'क्रम', en: 'Sort by', ta: 'வரிசை' },
  sort_flag: { hi: 'सबसे गंभीर पहले', en: 'Worst first', ta: 'மோசமானவை முதலில்' },
  shop: { hi: 'दुकान', en: 'Shop', ta: 'கடை' },
  status_col: { hi: 'स्थिति', en: 'Status', ta: 'நிலை' },
  reports: { hi: 'रिपोर्टें', en: 'Reports', ta: 'அறிக்கைகள்' },
  pct_short: { hi: '% कम', en: '% short', ta: '% குறைவு' },
  avg_short: { hi: 'औसत कमी', en: 'Avg kg short', ta: 'சராசரி குறைவு' },
  total_short: { hi: 'कुल कमी', en: 'Total kg short', ta: 'மொத்த குறைவு' },
  n_short: { hi: '{n} में कमी', en: '{n} short', ta: '{n} குறைவு' },
  kpi_reports: { hi: 'रिपोर्टें, {n} दुकानें', en: 'reports across {n} shops', ta: 'அறிக்கைகள், {n} கடைகள்' },
  kpi_red: { hi: 'लाल दुकानें — जाँच ज़रूरी', en: 'red shops need inspection', ta: 'சிவப்பு கடைகள் — ஆய்வு தேவை' },
  kpi_kg: { hi: 'किलो कम बताया गया', en: 'kg reported short', ta: 'கிலோ குறைவாகப் பதிவு' },
  flag_RED: { hi: 'जाँच ज़रूरी', en: 'Red', ta: 'ஆய்வு தேவை' },
  bg_title: { hi: 'राशन लेने जा रहे हैं? पहले अपना हक़ जानें', en: 'Going to collect? Know your quota first', ta: 'ரேஷன் வாங்கப் போகிறீர்களா? முதலில் உங்கள் அளவைத் தெரிந்துகொள்ளுங்கள்' },
  bg_card: { hi: 'कार्ड', en: 'Card', ta: 'அட்டை' },
  bg_members: { hi: 'कार्ड पर लोग', en: 'People on the card', ta: 'அட்டையில் உள்ளவர்கள்' },
  bg_total: { hi: 'आपको {n} किलो मिलना चाहिए', en: 'You should get {n} kg', ta: 'உங்களுக்கு {n} கிலோ கிடைக்க வேண்டும்' },
  bg_rice: { hi: 'चावल {n} किलो', en: 'rice {n} kg', ta: 'அரிசி {n} கிலோ' },
  bg_wheat: { hi: 'गेहूँ {n} किलो', en: 'wheat {n} kg', ta: 'கோதுமை {n} கிலோ' },
  bg_tip_scale: { hi: 'डीलर से कहें: तराज़ू पर तौलें और नंबर दिखाएँ — {n} किलो होना चाहिए', en: 'Ask the dealer to weigh it and show you the scale: it should say {n} kg', ta: 'தராசில் எடை போட்டுக் காட்டச் சொல்லுங்கள்: {n} கிலோ இருக்க வேண்டும்' },
  bg_tip_slip: { hi: 'पर्ची माँगें, या SMS देखें', en: 'Ask for the slip, or check the SMS', ta: 'ரசீது கேளுங்கள், அல்லது SMS பாருங்கள்' },
  bg_tip_free: { hi: 'अनाज मुफ़्त है — कोई पैसा न दें', en: 'The grain is free: pay nothing', ta: 'அரிசி இலவசம்: பணம் கொடுக்க வேண்டாம்' },
  bg_listen: { hi: 'सुनें', en: 'Listen', ta: 'கேளுங்கள்' },
  bg_say: { hi: 'आपको {n} किलो मिलना चाहिए। डीलर से तराज़ू पर तौलकर नंबर दिखाने को कहें, पर्ची माँगें, और कोई पैसा न दें।', en: 'You should get {n} kilos. Ask the dealer to weigh it and show you the scale, ask for the slip, and pay nothing.', ta: 'உங்களுக்கு {n} கிலோ கிடைக்க வேண்டும். தராசில் எடை போட்டுக் காட்டச் சொல்லுங்கள், ரசீது கேளுங்கள், பணம் கொடுக்க வேண்டாம்.' },
  sg_q: { hi: 'दुकान पर क्या हुआ?', en: 'What happened at the shop?', ta: 'கடையில் என்ன நடந்தது?' },
  sg_scaleShown: { hi: 'तराज़ू पर तौलकर नंबर दिखाया?', en: 'Weighed on the scale and showed you the number?', ta: 'தராசில் எடை போட்டு எண்ணைக் காட்டினாரா?' },
  sg_slipGiven: { hi: 'पर्ची या SMS मिला?', en: 'Got a slip or SMS?', ta: 'ரசீது அல்லது SMS கிடைத்ததா?' },
  sg_paidMoney: { hi: 'कोई पैसा देना पड़ा?', en: 'Had to pay anything?', ta: 'ஏதாவது பணம் கொடுக்க வேண்டியிருந்ததா?' },
  sg_yes: { hi: 'हाँ', en: 'Yes', ta: 'ஆம்' },
  sg_no: { hi: 'नहीं', en: 'No', ta: 'இல்லை' },
  n_weighed: { hi: 'तौलकर जाँचा: {n} परिवार, औसत {k} किलो कम ({s} में कमी)', en: 'Weighed: {n} families, avg {k} kg short ({s} short)', ta: 'எடை போட்டுச் சரிபார்த்தது: {n} குடும்பங்கள், சராசரி {k} கிலோ குறைவு' },
  call_brice: { hi: 'बिल में चावल (किलो)', en: 'Billed rice (kg)', ta: 'பில்லில் அரிசி (கிலோ)' },
  call_bwheat: { hi: 'बिल में गेहूँ (किलो)', en: 'Billed wheat (kg)', ta: 'பில்லில் கோதுமை (கிலோ)' },
  call_shop: { hi: 'दुकान नंबर', en: 'Shop number', ta: 'கடை எண்' },
  call_card: { hi: 'कार्ड', en: 'Card type', ta: 'அட்டை வகை' },
  call_members: { hi: 'कार्ड पर लोग', en: 'People on the card', ta: 'அட்டையில் உள்ளவர்கள்' },
  n_callans: { hi: 'कॉल: {n} परिवारों से बात · {f} को वज़न कम लगा · {s} को तराज़ू नहीं दिखाया', en: 'Calls: {n} answered · {f} felt it was less · {s} scale not shown', ta: 'அழைப்புகள்: {n} பேர் பதில் · {f} பேருக்கு எடை குறைவு · {s} பேருக்கு தராசு காட்டவில்லை' },
  n_missing: { hi: 'नहीं मिला: {list} परिवार', en: 'Not given: {list} families', ta: 'கிடைக்கவில்லை: {list} குடும்பங்கள்' },
  item_oil: { hi: 'तेल', en: 'oil', ta: 'எண்ணெய்' },
  item_sugar: { hi: 'चीनी', en: 'sugar', ta: 'சர்க்கரை' },
  item_dal: { hi: 'दाल', en: 'dal', ta: 'பருப்பு' },
  item_millet: { hi: 'मोटा अनाज', en: 'millet', ta: 'சிறுதானியம்' },
  item_salt: { hi: 'नमक', en: 'salt', ta: 'உப்பு' },
  item_kerosene: { hi: 'मिट्टी का तेल', en: 'kerosene', ta: 'மண்ணெண்ணெய்' },
  n_noscale: { hi: '{n}/{of} परिवार: तराज़ू नहीं दिखाया', en: '{n}/{of} families: scale not shown', ta: '{n}/{of} குடும்பங்கள்: தராசு காட்டவில்லை' },
  n_noslip: { hi: '{n}/{of}: पर्ची/SMS नहीं', en: '{n}/{of}: no slip or SMS', ta: '{n}/{of}: ரசீது/SMS இல்லை' },
  n_paid: { hi: '{n}/{of}: पैसा लिया', en: '{n}/{of}: money taken', ta: '{n}/{of}: பணம் வாங்கினார்' },
  ev_q: { hi: 'आपको कैसे पता? (ज़रूरी नहीं)', en: 'How do you know? (optional)', ta: 'எப்படித் தெரியும்? (விருப்பம்)' },
  ev_weighed: { hi: 'तौल कर देखा (घर / किराना / गाँव का तराज़ू)', en: 'Weighed it (home, kirana or village scale)', ta: 'எடை போட்டுப் பார்த்தேன் (வீடு / கடை தராசு)' },
  ev_slip_sms: { hi: 'पर्ची या SMS में ज़्यादा लिखा है', en: 'Slip or SMS shows more', ta: 'ரசீது / SMS-ல் அதிகம் உள்ளது' },
  ev_dealer_said: { hi: 'डीलर ने खुद कहा', en: 'The dealer said so', ta: 'கடைக்காரரே சொன்னார்' },
  ev_counted: { hi: 'डिब्बे / नाप गिने', en: 'Counted the tins', ta: 'அளவைகளை எண்ணினேன்' },
  ev_unsure: { hi: 'पक्का नहीं', en: 'Not sure', ta: 'உறுதியில்லை' },
  conf_HIGH: { hi: 'भरोसा: ज़्यादा', en: 'Confidence: High', ta: 'நம்பகம்: அதிகம்' },
  conf_MEDIUM: { hi: 'भरोसा: मध्यम', en: 'Confidence: Medium', ta: 'நம்பகம்: நடுத்தரம்' },
  conf_LOW: { hi: 'भरोसा: कम — पुष्टि करें', en: 'Confidence: Low — confirm first', ta: 'நம்பகம்: குறைவு — உறுதிசெய்க' },
  conf_help: { hi: 'रिपोर्ट कितनी पक्की हैं: अलग दिन, तौल/पर्ची, और पुष्टि कॉल', en: 'How well the reports back this flag: different days, weighed or slip/SMS, and confirming calls', ta: 'அறிக்கைகள் எவ்வளவு உறுதியானவை' },
  n_calls: { hi: '{n} पुष्टि कॉल', en: '{n} confirming calls', ta: '{n} உறுதிப்படுத்தும் அழைப்புகள்' },
  n_hard: { hi: '{n} तौल/पर्ची से', en: '{n} weighed or slip/SMS', ta: '{n} எடை/ரசீது' },
  n_days: { hi: '{n} अलग दिन', en: '{n} different days', ta: '{n} வெவ்வேறு நாட்கள்' },
  adm_needs_confirm: { hi: 'पुष्टि चाहिए: यहाँ के परिवारों को कॉल करें', en: 'Needs confirming: call families here', ta: 'உறுதிசெய்ய வேண்டும்: இங்குள்ள குடும்பங்களை அழைக்கவும்' },
  flag_AMBER: { hi: 'ध्यान दें', en: 'Amber', ta: 'கவனம்' },
  flag_OK: { hi: 'ठीक', en: 'OK', ta: 'சரி' },
  loading: { hi: 'लोड हो रहा है…', en: 'Loading…', ta: 'ஏற்றுகிறது…' },
  no_reports: { hi: 'इस महीने कोई रिपोर्ट नहीं', en: 'No reports for this state and month yet', ta: 'இந்த மாதம் அறிக்கைகள் இல்லை' },
  load_failed: { hi: 'डेटा नहीं मिला। क्या सर्वर चल रहा है?', en: 'Could not load the board. Is the server running?', ta: 'தரவை ஏற்ற முடியவில்லை. சர்வர் இயங்குகிறதா?' },
  rules_note: {
    hi: 'लाल: आधी या ज़्यादा रिपोर्टों में कमी। पीला: 25%+ में कमी। कमी = हक़ से 0.25 किलो से ज़्यादा कम। परिवारों की सुरक्षा के लिए कोई दुकान तभी दिखती है जब उस महीने उसकी कम से कम 5 रिपोर्टें हों। रिपोर्टों में नाम या फ़ोन नहीं होता।',
    en: 'Red: ≥50% of reports short. Amber: ≥25% short. “Short” means more than 0.25 kg below entitlement. To protect families, a shop is listed only once it has at least 5 reports in the month. Reports carry no names or phone numbers.',
    ta: 'சிவப்பு: ≥50% அறிக்கைகளில் குறைவு. மஞ்சள்: ≥25% குறைவு. “குறைவு” = உரிமையை விட 0.25 கிலோவுக்கு மேல் குறைவு. குடும்பங்களைப் பாதுகாக்க, ஒரு மாதத்தில் குறைந்தது 5 அறிக்கைகள் வந்த கடை மட்டுமே காட்டப்படும். அறிக்கைகளில் பெயரோ தொலைபேசியோ இல்லை.',
  },
  hidden_note: {
    hi: 'नहीं दिखाई गईं: {s} दुकान(ें), कुल {r} रिपोर्ट। हर एक की 5 से कम रिपोर्टें हैं, ताकि रिपोर्ट करने वाले परिवार पहचाने न जा सकें।',
    en: 'Not shown: {s} shop(s) with {r} report(s) in all. Each has fewer than 5 reports, so the families who reported cannot be identified.',
    ta: 'காட்டப்படவில்லை: {s} கடை(கள்), மொத்தம் {r} அறிக்கை(கள்). ஒவ்வொன்றுக்கும் 5-க்குக் குறைவான அறிக்கைகள், அதனால் தெரிவித்த குடும்பங்களை அடையாளம் காண முடியாது.',
  },
  board_open_demo: {
    hi: 'डेमो में यह बोर्ड सबके लिए खुला है; असली उपयोग में OFFICER_KEY लगाकर इसे सिर्फ़ अधिकारियों तक सीमित करें।',
    en: 'In this demo the board is open to anyone; in real use, set OFFICER_KEY so only officials can see it.',
    ta: 'இந்த டெமோவில் பலகை அனைவருக்கும் திறந்துள்ளது; உண்மையான பயன்பாட்டில் OFFICER_KEY அமைத்து அதிகாரிகளுக்கு மட்டும் கட்டுப்படுத்தவும்.',
  },
  officer_key_label: { hi: 'अधिकारी कुंजी', en: 'Officer key', ta: 'அதிகாரி விசை' },
  officer_key_btn: { hi: 'बोर्ड खोलें', en: 'Open the board', ta: 'பலகையைத் திற' },
  officer_key_needed: {
    hi: 'यह बोर्ड सिर्फ़ अधिकारियों के लिए है। अपनी कुंजी डालें।',
    en: 'This board is for officials only. Enter your key.',
    ta: 'இந்தப் பலகை அதிகாரிகளுக்கு மட்டும். உங்கள் விசையை உள்ளிடவும்.',
  },
  adm_title: { hi: 'क्षेत्र के अनुसार पूछताछ कॉल', en: 'Enquiry calls by region', ta: 'பகுதி வாரியான விசாரணை அழைப்புகள்' },
  adm_sub: { hi: 'पूछताछ कॉल', en: 'Enquiry calls', ta: 'விசாரணை அழைப்புகள்' },
  adm_lead: { hi: 'कॉल के लिए हाँ कहने वाले परिवारों की सूची लोड करें, क्षेत्र या चिह्नित दुकान चुनें, और पूरा मिला उनकी भाषा में कॉल करके पूछेगा कि पूरा राशन मिला या नहीं।', en: 'Load the families who agreed to be called, pick a region or a flagged shop, and Pura Mila calls them in their language to ask whether they got their full ration.', ta: 'அழைப்புக்குச் சம்மதித்த குடும்பங்களை ஏற்றி, ஒரு பகுதி அல்லது கொடியிடப்பட்ட கடையைத் தேர்ந்தெடுங்கள்; பூரா மிலா அவர்கள் மொழியில் அழைத்து முழு ரேஷன் கிடைத்ததா என்று கேட்கும்.' },
  adm_privacy_b: { hi: 'फ़ोन नंबर सिर्फ़ इसी ब्राउज़र टैब में रहते हैं।', en: 'Phone numbers stay in this browser tab.', ta: 'தொலைபேசி எண்கள் இந்த உலாவி தாவலில் மட்டுமே இருக்கும்.' },
  adm_privacy: { hi: 'सूची सर्वर पर न भेजी जाती है, न सेव होती है; टैब बंद करते ही मिट जाती है। सिर्फ़ उन्हीं परिवारों को कॉल करें जिन्होंने हाँ कहा है।', en: 'The list is never uploaded or stored on the server; closing the tab clears it. Call only families who agreed to be called.', ta: 'பட்டியல் சேவையகத்தில் பதிவேற்றப்படுவதோ சேமிக்கப்படுவதோ இல்லை; தாவலை மூடினால் அழியும். சம்மதித்த குடும்பங்களை மட்டும் அழைக்கவும்.' },
  adm_key: { hi: 'अधिकारी कुंजी', en: 'Officer key', ta: 'அதிகாரி விசை' },
  adm_open: { hi: 'खोलें', en: 'Open', ta: 'திற' },
  adm_key_needed: { hi: 'कॉल करने के लिए अधिकारी कुंजी डालें।', en: 'Enter the officer key to place calls.', ta: 'அழைக்க அதிகாரி விசையை உள்ளிடவும்.' },
  adm_key_wrong: { hi: 'यह कुंजी सही नहीं है।', en: 'That key did not work.', ta: 'இந்த விசை சரியில்லை.' },
  adm_step1: { hi: '1. परिवारों की सूची', en: '1. Families to call', ta: '1. அழைக்க வேண்டிய குடும்பங்கள்' },
  adm_csv_help: { hi: 'हेडर वाली CSV: phone,state,district,shop,language. राज्य UP, BR या TN; भाषा का कोड जैसे hi, ta, te, kn, bn (खाली: राज्य की भाषा)।', en: 'A CSV with a header row: phone,state,district,shop,language. State is UP, BR or TN; language is a code such as hi, ta, te, kn, bn (empty: the state\'s language).', ta: 'தலைப்பு வரிசையுடன் CSV: phone,state,district,shop,language. மாநிலம் UP, BR அல்லது TN; மொழி குறியீடு hi, ta, te, kn, bn போல (காலி: மாநில மொழி).' },
  adm_sample: { hi: 'नमूना डाउनलोड करें', en: 'Download a sample', ta: 'மாதிரியைப் பதிவிறக்கவும்' },
  adm_upload: { hi: 'CSV अपलोड करें', en: 'Upload CSV', ta: 'CSV பதிவேற்றவும்' },
  adm_paste: { hi: '…या पंक्तियाँ चिपकाएँ', en: '…or paste rows', ta: '…அல்லது வரிகளை ஒட்டவும்' },
  adm_load: { hi: 'सूची लोड करें', en: 'Load list', ta: 'பட்டியலை ஏற்று' },
  adm_clear: { hi: 'साफ़ करें', en: 'Clear', ta: 'அழி' },
  adm_loaded: { hi: '{n} परिवार लोड हुए।', en: 'Loaded {n} families.', ta: '{n} குடும்பங்கள் ஏற்றப்பட்டன.' },
  adm_skipped: { hi: ' गलत फ़ोन नंबर या राज्य वाली {n} पंक्तियाँ छोड़ी गईं।', en: ' Skipped {n} rows with a bad phone number or state.', ta: ' தவறான எண் அல்லது மாநிலம் கொண்ட {n} வரிகள் தவிர்க்கப்பட்டன.' },
  adm_none: { hi: 'कोई सही पंक्ति नहीं। फ़ोन नंबर (+91…) और राज्य कोड जाँचें।', en: 'No usable rows. Check the phone numbers (+91…) and the state codes.', ta: 'சரியான வரிகள் இல்லை. எண்களையும் (+91…) மாநில குறியீடுகளையும் சரிபார்க்கவும்.' },
  adm_step2: { hi: '2. क्षेत्र चुनें', en: '2. Pick a region', ta: '2. பகுதியைத் தேர்ந்தெடுக்கவும்' },
  adm_district: { hi: 'ज़िला', en: 'District', ta: 'மாவட்டம்' },
  adm_shop: { hi: 'दुकान', en: 'Shop', ta: 'கடை' },
  adm_flag: { hi: 'बोर्ड का निशान', en: 'Board flag', ta: 'பலகைக் கொடி' },
  adm_any_shop: { hi: 'कोई भी दुकान', en: 'Any shop', ta: 'எந்தக் கடையும்' },
  adm_red: { hi: 'सिर्फ़ लाल दुकानें', en: 'Red shops only', ta: 'சிவப்புக் கடைகள் மட்டும்' },
  adm_redamber: { hi: 'लाल या पीली दुकानें', en: 'Red or amber shops', ta: 'சிவப்பு அல்லது மஞ்சள் கடைகள்' },
  adm_all_states: { hi: 'सभी राज्य', en: 'All states', ta: 'அனைத்து மாநிலங்கள்' },
  adm_all_districts: { hi: 'सभी ज़िले', en: 'All districts', ta: 'அனைத்து மாவட்டங்கள்' },
  adm_all_shops: { hi: 'सभी दुकानें', en: 'All shops', ta: 'அனைத்துக் கடைகள்' },
  adm_phone: { hi: 'फ़ोन', en: 'Phone', ta: 'தொலைபேசி' },
  adm_region: { hi: 'क्षेत्र', en: 'Region', ta: 'பகுதி' },
  adm_lang: { hi: 'भाषा', en: 'Language', ta: 'மொழி' },
  adm_call: { hi: 'कॉल', en: 'Call', ta: 'அழைப்பு' },
  adm_select_all: { hi: 'दिख रहे सभी चुनें', en: 'Select all shown', ta: 'காட்டப்பட்ட அனைத்தையும் தேர்ந்தெடு' },
  adm_no_match: { hi: 'इस क्षेत्र में कोई परिवार नहीं।', en: 'No families match this region.', ta: 'இந்தப் பகுதியில் குடும்பங்கள் இல்லை.' },
  adm_step3: { hi: '3. कॉल करें', en: '3. Call', ta: '3. அழைக்கவும்' },
  adm_consent: { hi: 'सभी चुने गए परिवारों ने कॉल के लिए हाँ कहा है', en: 'Every selected family agreed to be called', ta: 'தேர்ந்தெடுத்த அனைத்துக் குடும்பங்களும் அழைப்புக்குச் சம்மதித்தன' },
  adm_call_n: { hi: 'चुने गए को कॉल करें ({n})', en: 'Call selected ({n})', ta: 'தேர்ந்தவர்களை அழை ({n})' },
  adm_calling: { hi: 'कॉल हो रही है…', en: 'Calling…', ta: 'அழைக்கிறது…' },
  adm_stop: { hi: 'मौजूदा कॉल के बाद रोकें', en: 'Stop after current calls', ta: 'தற்போதைய அழைப்புகளுக்குப் பின் நிறுத்து' },
  adm_limits: { hi: 'एक साथ {p} कॉल; एक खत्म होते ही अगली शुरू होती है। सर्वर एक घंटे में {h} कॉल की अनुमति देता है। Twilio ट्रायल खाता सिर्फ़ सत्यापित नंबरों पर कॉल करता है।', en: 'Up to {p} calls at a time; the next starts when one ends. The server allows {h} calls an hour. A Twilio trial account reaches only verified numbers.', ta: 'ஒரே நேரத்தில் {p} அழைப்புகள்; ஒன்று முடிந்ததும் அடுத்தது. சேவையகம் மணிக்கு {h} அழைப்புகளை அனுமதிக்கிறது. Twilio சோதனைக் கணக்கு சரிபார்த்த எண்களை மட்டுமே அழைக்கும்.' },
  adm_calling_n: { hi: '{n} परिवारों को कॉल हो रही है…', en: 'Calling {n} families…', ta: '{n} குடும்பங்களை அழைக்கிறது…' },
  adm_stopped: { hi: 'रोक दिया।', en: 'Stopped.', ta: 'நிறுத்தப்பட்டது.' },
  adm_finished: { hi: 'सभी कॉल पूरी हुईं।', en: 'All calls finished.', ta: 'அனைத்து அழைப்புகளும் முடிந்தன.' },
  adm_k_loaded: { hi: 'सूची में परिवार', en: 'families loaded', ta: 'ஏற்றப்பட்ட குடும்பங்கள்' },
  adm_k_region: { hi: 'इस क्षेत्र में', en: 'in this region', ta: 'இந்தப் பகுதியில்' },
  adm_k_done: { hi: 'पूरी कॉल', en: 'calls done', ta: 'முடிந்த அழைப்புகள்' },
  adm_phone_off: { hi: 'इस सर्वर पर फ़ोन लाइन बंद है। Twilio सेटिंग और अधिकारी कुंजी सेट करें, फिर पेज दोबारा खोलें।', en: 'The phone line is off on this server. Set the Twilio settings and an officer key (see the README), then reload.', ta: 'இந்தச் சேவையகத்தில் தொலைபேசி இணைப்பு முடக்கத்தில் உள்ளது. Twilio அமைப்புகளையும் அதிகாரி விசையையும் அமைத்து மீண்டும் ஏற்றவும்.' },
  adm_need_key_srv: { hi: 'कॉल के लिए सर्वर पर OFFICER_KEY सेट करें, फिर पेज दोबारा खोलें।', en: 'Calls need an officer key. Set OFFICER_KEY on the server, then reload.', ta: 'அழைப்புகளுக்கு அதிகாரி விசை தேவை. சேவையகத்தில் OFFICER_KEY அமைத்து மீண்டும் ஏற்றவும்.' },
  adm_back: { hi: 'दुकान बोर्ड', en: 'Shop board', ta: 'கடைப் பலகை' },
  adm_link: { hi: 'क्षेत्र के अनुसार पूछताछ कॉल', en: 'Enquiry calls by region', ta: 'பகுதி வாரியான விசாரணை அழைப்புகள்' },
  cs_waiting: { hi: 'इंतज़ार', en: 'Waiting', ta: 'காத்திருப்பு' },
  cs_queued: { hi: 'कतार में', en: 'Queued', ta: 'வரிசையில்' },
  cs_initiated: { hi: 'डायल हो रहा', en: 'Dialling', ta: 'டயல் செய்கிறது' },
  cs_ringing: { hi: 'घंटी बज रही', en: 'Ringing', ta: 'ஒலிக்கிறது' },
  'cs_in-progress': { hi: 'बात हो रही', en: 'Talking', ta: 'பேசுகிறது' },
  cs_completed: { hi: 'पूरी', en: 'Done', ta: 'முடிந்தது' },
  cs_failed: { hi: 'विफल', en: 'Failed', ta: 'தோல்வி' },
  cs_busy: { hi: 'व्यस्त', en: 'Busy', ta: 'பிஸி' },
  'cs_no-answer': { hi: 'जवाब नहीं', en: 'No answer', ta: 'பதில் இல்லை' },
  cs_canceled: { hi: 'रद्द', en: 'Cancelled', ta: 'ரத்து' },
  cs_error: { hi: 'त्रुटि', en: 'Error', ta: 'பிழை' },
  officer_key_wrong: { hi: 'कुंजी सही नहीं है।', en: 'That key is not right.', ta: 'விசை சரியில்லை.' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, vars) => (vars ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : String(s));

let lang = 'hi';
let explicit = false;
// The citizen app shows two languages and starts in Hindi; the officer and admin dashboards start in
// English, show one language at a time and remember their own choice.
let storeKey = 'pm.lang';
let bilingual = true;

export function initLang({ fallback = 'hi', key = 'pm.lang', twoLines = true } = {}) {
  storeKey = key;
  bilingual = twoLines;
  lang = fallback;
  try {
    const v = localStorage.getItem(storeKey);
    if (v && LANGS[v]) { lang = v; explicit = true; }
  } catch { /* private mode */ }
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS[q]) { lang = q; explicit = true; }
  } catch { /* noop */ }
  document.documentElement.lang = lang;
  document.documentElement.dataset.lang = lang;
  return lang;
}
export const getLang = () => lang;
export const isExplicit = () => explicit;
export const secLang = (l = lang) => (l === 'en' ? 'hi' : 'en');

export function setLang(l, { remember = true } = {}) {
  if (!LANGS[l]) return;
  lang = l;
  if (remember) {
    explicit = true;
    try { localStorage.setItem(storeKey, l); } catch { /* noop */ }
  }
  document.documentElement.lang = l;
  document.documentElement.dataset.lang = l;
  applyI18n();
  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: l } }));
}

/** Pick a language from an {hi,en,ta} object, falling back to English then Hindi. */
export function pick(obj, l = lang) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[l] ?? obj.en ?? obj.hi ?? '';
}
export const t = (key, vars, l = lang) => fill(pick(STR[key] || key, l), vars);
export const t2 = (key, vars) => t(key, vars, secLang());

/** "Primary<span class=en>Secondary</span>" HTML for a key (escaped). */
export function bi(key, vars) {
  const p = t(key, vars);
  if (!bilingual) return esc(p);
  const s = t2(key, vars);
  return s && s !== p ? `${esc(p)}<span class="en">${esc(s)}</span>` : esc(p);
}
/** Same, for an API object {hi,en,ta}. */
export function biObj(obj) {
  const p = pick(obj);
  if (!bilingual) return esc(p);
  const s = pick(obj, secLang());
  return s && s !== p ? `${esc(p)}<span class="en">${esc(s)}</span>` : esc(p);
}

/**
 * data-i18n="key"           -> primary + secondary line
 * data-i18n-one="key"       -> primary only
 * data-i18n-attr="aria-label:key;placeholder:key2" -> attributes ("Primary / Secondary" for aria-label)
 */
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.innerHTML = bi(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-one]')) el.textContent = t(el.dataset.i18nOne);
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map((x) => x.trim());
      if (!attr || !key) continue;
      const v = bilingual && attr === 'aria-label' && t2(key) !== t(key) ? `${t(key)} / ${t2(key)}` : t(key);
      el.setAttribute(attr, v);
    }
  }
}

/** Language switcher markup (segmented radio group). */
export function renderLangSwitch(container) {
  const name = `lang-${Math.random().toString(36).slice(2, 7)}`;
  container.innerHTML = Object.entries(LANGS).map(([code, l]) => `
    <label class="lang-opt" lang="${code}" data-lang="${code}"><input type="radio" name="${name}" value="${code}" data-lang="${code}" ${code === lang ? 'checked' : ''}>
      <span aria-hidden="true">${esc(l.label)}</span><span class="sr-only">${esc(l.name)}</span></label>`).join('');
  container.addEventListener('change', (e) => { if (e.target.value) setLang(e.target.value); });
  document.addEventListener('langchange', () => {
    const r = container.querySelector(`input[value="${lang}"]`);
    if (r) r.checked = true;
  });
}

export { esc };
