// English + All 22 Constitutionally Scheduled Languages of India
export const ALL_LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', speechLang: 'en-IN', rtl: false },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', speechLang: 'hi-IN', rtl: false },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', speechLang: 'bn-IN', rtl: false },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', speechLang: 'te-IN', rtl: false },
  { code: 'mr', name: 'Marathi', native: 'मराठी', speechLang: 'mr-IN', rtl: false },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', speechLang: 'ta-IN', rtl: false },
  { code: 'ur', name: 'Urdu', native: 'اردو', speechLang: 'ur-IN', rtl: true },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', speechLang: 'gu-IN', rtl: false },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', speechLang: 'kn-IN', rtl: false },
  { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', speechLang: 'or-IN', rtl: false },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', speechLang: 'ml-IN', rtl: false },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', speechLang: 'pa-IN', rtl: false },
  { code: 'as', name: 'Assamese', native: 'অসমীয়া', speechLang: 'as-IN', rtl: false },
  { code: 'mai', name: 'Maithili', native: 'मैथिली', speechLang: 'hi-IN', rtl: false },
  { code: 'sat', name: 'Santali', native: 'ᱥᱟᱱᱛᱟᱲᱤ', speechLang: 'hi-IN', rtl: false },
  { code: 'ks', name: 'Kashmiri', native: 'کٲشُر', speechLang: 'ur-IN', rtl: true },
  { code: 'ne', name: 'Nepali', native: 'नेपाली', speechLang: 'ne-NP', rtl: false },
  { code: 'kok', name: 'Konkani', native: 'कोंकणी', speechLang: 'mr-IN', rtl: false },
  { code: 'sd', name: 'Sindhi', native: 'سنڌي', speechLang: 'ur-IN', rtl: true },
  { code: 'doi', name: 'Dogri', native: 'डोगरी', speechLang: 'hi-IN', rtl: false },
  { code: 'mni', name: 'Manipuri (Meitei)', native: 'ꯃꯩꯇꯩꯂꯣꯟ', speechLang: 'en-IN', rtl: false },
  { code: 'brx', name: 'Bodo', native: 'बड़ो', speechLang: 'hi-IN', rtl: false },
  { code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्', speechLang: 'hi-IN', rtl: false },
];

export function getLanguageMeta(code) {
  return ALL_LANGUAGES.find((l) => l.code === code) || ALL_LANGUAGES[0];
}

// Approximate state/region bounding boxes in India -> regional language suggestion
const INDIA_REGIONS = [
  { state: 'Kerala', lang: 'ml', minLat: 8.1, maxLat: 12.8, minLon: 74.8, maxLon: 77.6 },
  { state: 'Tamil Nadu', lang: 'ta', minLat: 8.0, maxLat: 13.6, minLon: 76.2, maxLon: 80.4 },
  { state: 'Karnataka', lang: 'kn', minLat: 11.5, maxLat: 18.5, minLon: 74.0, maxLon: 78.6 },
  { state: 'Telangana / Andhra Pradesh', lang: 'te', minLat: 12.6, maxLat: 19.9, minLon: 77.2, maxLon: 84.8 },
  { state: 'Goa', lang: 'kok', minLat: 14.8, maxLat: 15.8, minLon: 73.6, maxLon: 74.4 },
  { state: 'Maharashtra', lang: 'mr', minLat: 15.6, maxLat: 22.1, minLon: 72.6, maxLon: 80.9 },
  { state: 'Gujarat', lang: 'gu', minLat: 20.1, maxLat: 24.7, minLon: 68.1, maxLon: 74.5 },
  { state: 'Odisha', lang: 'or', minLat: 17.8, maxLat: 22.6, minLon: 81.3, maxLon: 87.5 },
  { state: 'West Bengal', lang: 'bn', minLat: 21.5, maxLat: 27.3, minLon: 85.8, maxLon: 89.9 },
  { state: 'Manipur', lang: 'mni', minLat: 23.8, maxLat: 25.7, minLon: 93.0, maxLon: 94.8 },
  { state: 'Assam', lang: 'as', minLat: 24.1, maxLat: 28.0, minLon: 89.7, maxLon: 96.0 },
  { state: 'Sikkim / Darjeeling', lang: 'ne', minLat: 27.0, maxLat: 28.2, minLon: 88.0, maxLon: 88.9 },
  { state: 'Punjab', lang: 'pa', minLat: 29.5, maxLat: 32.6, minLon: 73.8, maxLon: 76.9 },
  { state: 'Jammu & Kashmir', lang: 'ks', minLat: 32.2, maxLat: 35.2, minLon: 73.7, maxLon: 76.8 },
  { state: 'Northern / Central India', lang: 'hi', minLat: 21.2, maxLat: 31.5, minLon: 70.0, maxLon: 88.0 },
];

export function detectRegionLanguage(lat, lon) {
  for (const r of INDIA_REGIONS) {
    if (lat >= r.minLat && lat <= r.maxLat && lon >= r.minLon && lon <= r.maxLon) {
      return { state: r.state, languageCode: r.lang };
    }
  }
  return { state: null, languageCode: 'en' };
}
