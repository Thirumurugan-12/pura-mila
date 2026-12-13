// Languages for spoken conversations (Talk live and phone calls) through Gemini Live.
// Each was tried against gemini-3.8-live on 13 Dec 2026: it replied in the right script when the
// instruction named the language. The rules' own sentences exist in hi, en and ta; for the others the
// model says the same facts and numbers in the person's language.
export const LIVE_LANGS = {
  hi: { name: 'Hindi', native: 'हिन्दी', bcp: 'hi-IN' },
  en: { name: 'English', native: 'English', bcp: 'en-IN' },
  ta: { name: 'Tamil', native: 'தமிழ்', bcp: 'ta-IN' },
  te: { name: 'Telugu', native: 'తెలుగు', bcp: 'te-IN' },
  kn: { name: 'Kannada', native: 'ಕನ್ನಡ', bcp: 'kn-IN' },
  ml: { name: 'Malayalam', native: 'മലയാളം', bcp: 'ml-IN' },
  mr: { name: 'Marathi', native: 'मराठी', bcp: 'mr-IN' },
  bn: { name: 'Bengali', native: 'বাংলা', bcp: 'bn-IN' },
  gu: { name: 'Gujarati', native: 'ગુજરાતી', bcp: 'gu-IN' },
  pa: { name: 'Punjabi', native: 'ਪੰਜਾਬੀ', bcp: 'pa-IN' },
  or: { name: 'Odia', native: 'ଓଡ଼ିଆ', bcp: 'or-IN' },
  ur: { name: 'Urdu', native: 'اردو', bcp: 'ur-IN' },
  as: { name: 'Assamese', native: 'অসমীয়া', bcp: 'as-IN' },
};
/** Languages the rules write their own verdict sentence in. */
export const RULE_LANGS = ['hi', 'en', 'ta'];
export const isLiveLang = (l) => Object.prototype.hasOwnProperty.call(LIVE_LANGS, l);
