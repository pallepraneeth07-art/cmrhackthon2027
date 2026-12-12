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

// Regional hubs across Indian states/UTs for accurate nearest-centroid state detection
const INDIA_REGIONAL_HUBS = [
  // Telangana & Andhra Pradesh -> Telugu
  { state: 'Telangana', lang: 'te', lat: 17.385, lon: 78.4867 }, // Hyderabad
  { state: 'Telangana', lang: 'te', lat: 17.9689, lon: 79.5941 }, // Warangal
  { state: 'Telangana', lang: 'te', lat: 18.6725, lon: 78.0941 }, // Nizamabad
  { state: 'Andhra Pradesh', lang: 'te', lat: 16.5062, lon: 80.648 }, // Vijayawada
  { state: 'Andhra Pradesh', lang: 'te', lat: 17.6868, lon: 83.2185 }, // Visakhapatnam
  { state: 'Andhra Pradesh', lang: 'te', lat: 13.6288, lon: 79.4192 }, // Tirupati
  { state: 'Andhra Pradesh', lang: 'te', lat: 15.8281, lon: 78.0373 }, // Kurnool

  // Tamil Nadu -> Tamil
  { state: 'Tamil Nadu', lang: 'ta', lat: 13.0827, lon: 80.2707 }, // Chennai
  { state: 'Tamil Nadu', lang: 'ta', lat: 11.0168, lon: 76.9558 }, // Coimbatore
  { state: 'Tamil Nadu', lang: 'ta', lat: 9.9252, lon: 78.1198 }, // Madurai
  { state: 'Tamil Nadu', lang: 'ta', lat: 10.7905, lon: 78.7047 }, // Tiruchirappalli

  // Karnataka -> Kannada
  { state: 'Karnataka', lang: 'kn', lat: 12.9716, lon: 77.5946 }, // Bengaluru
  { state: 'Karnataka', lang: 'kn', lat: 12.2958, lon: 76.6394 }, // Mysuru
  { state: 'Karnataka', lang: 'kn', lat: 15.3647, lon: 75.124 }, // Hubballi
  { state: 'Karnataka', lang: 'kn', lat: 12.9141, lon: 74.856 }, // Mangaluru

  // Kerala -> Malayalam
  { state: 'Kerala', lang: 'ml', lat: 8.5241, lon: 76.9366 }, // Thiruvananthapuram
  { state: 'Kerala', lang: 'ml', lat: 9.9312, lon: 76.2673 }, // Kochi
  { state: 'Kerala', lang: 'ml', lat: 11.2588, lon: 75.7804 }, // Kozhikode

  // Goa -> Konkani
  { state: 'Goa', lang: 'kok', lat: 15.4909, lon: 73.8278 }, // Panaji

  // Maharashtra -> Marathi
  { state: 'Maharashtra', lang: 'mr', lat: 19.076, lon: 72.8777 }, // Mumbai
  { state: 'Maharashtra', lang: 'mr', lat: 18.5204, lon: 73.8567 }, // Pune
  { state: 'Maharashtra', lang: 'mr', lat: 21.1458, lon: 79.0882 }, // Nagpur
  { state: 'Maharashtra', lang: 'mr', lat: 19.9975, lon: 73.7898 }, // Nashik
  { state: 'Maharashtra', lang: 'mr', lat: 19.8762, lon: 75.3433 }, // Aurangabad

  // Gujarat -> Gujarati
  { state: 'Gujarat', lang: 'gu', lat: 23.0225, lon: 72.5714 }, // Ahmedabad
  { state: 'Gujarat', lang: 'gu', lat: 21.1702, lon: 72.8311 }, // Surat
  { state: 'Gujarat', lang: 'gu', lat: 22.3072, lon: 73.1812 }, // Vadodara
  { state: 'Gujarat', lang: 'gu', lat: 22.3039, lon: 70.8022 }, // Rajkot

  // West Bengal -> Bengali
  { state: 'West Bengal', lang: 'bn', lat: 22.5726, lon: 88.3639 }, // Kolkata
  { state: 'West Bengal', lang: 'bn', lat: 23.5204, lon: 87.3119 }, // Durgapur
  { state: 'West Bengal', lang: 'bn', lat: 26.7271, lon: 88.3953 }, // Siliguri

  // Odisha -> Odia
  { state: 'Odisha', lang: 'or', lat: 20.2961, lon: 85.8245 }, // Bhubaneswar
  { state: 'Odisha', lang: 'or', lat: 21.4669, lon: 83.9812 }, // Sambalpur

  // Punjab -> Punjabi
  { state: 'Punjab', lang: 'pa', lat: 30.901, lon: 75.8573 }, // Ludhiana
  { state: 'Punjab', lang: 'pa', lat: 31.634, lon: 74.8723 }, // Amritsar
  { state: 'Punjab', lang: 'pa', lat: 30.7333, lon: 76.7794 }, // Chandigarh

  // Assam -> Assamese
  { state: 'Assam', lang: 'as', lat: 26.1445, lon: 91.7362 }, // Guwahati
  { state: 'Assam', lang: 'as', lat: 27.4728, lon: 94.912 }, // Dibrugarh

  // Manipur -> Manipuri (Meitei)
  { state: 'Manipur', lang: 'mni', lat: 24.817, lon: 93.9368 }, // Imphal

  // Sikkim -> Nepali
  { state: 'Sikkim', lang: 'ne', lat: 27.3389, lon: 88.6065 }, // Gangtok

  // Jammu & Kashmir -> Kashmiri / Dogri
  { state: 'Kashmir', lang: 'ks', lat: 34.0837, lon: 74.7973 }, // Srinagar
  { state: 'Jammu', lang: 'doi', lat: 32.7266, lon: 74.857 }, // Jammu

  // Hindi Belt -> Hindi
  { state: 'Delhi NCR', lang: 'hi', lat: 28.6139, lon: 77.209 },
  { state: 'Uttar Pradesh', lang: 'hi', lat: 26.8467, lon: 80.9462 }, // Lucknow
  { state: 'Rajasthan', lang: 'hi', lat: 26.9124, lon: 75.7873 }, // Jaipur
  { state: 'Madhya Pradesh', lang: 'hi', lat: 23.2599, lon: 77.4126 }, // Bhopal
  { state: 'Bihar', lang: 'hi', lat: 25.5941, lon: 85.1376 }, // Patna
  { state: 'Jharkhand', lang: 'hi', lat: 23.3441, lon: 85.3096 }, // Ranchi
  { state: 'Chhattisgarh', lang: 'hi', lat: 21.2514, lon: 81.6296 }, // Raipur
];

export function detectRegionLanguage(lat, lon) {
  if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
    return { state: null, languageCode: 'en' };
  }
  // Outside India's approximate geographic bounds -> default to English
  if (lat < 6.5 || lat > 37.5 || lon < 68.0 || lon > 97.5) {
    return { state: null, languageCode: 'en' };
  }

  let best = null;
  let bestDist = Infinity;
  for (const hub of INDIA_REGIONAL_HUBS) {
    const dLat = lat - hub.lat;
    const dLon = lon - hub.lon;
    const distSq = dLat * dLat + dLon * dLon;
    if (distSq < bestDist) {
      bestDist = distSq;
      best = hub;
    }
  }
  if (!best) return { state: null, languageCode: 'en' };
  return { state: best.state, languageCode: best.lang };
}
