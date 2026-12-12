import assert from 'node:assert/strict';
import { ALL_LANGUAGES, detectRegionLanguage, getLanguageMeta } from '../src/i18n/languages.js';
import { TRANSLATIONS } from '../src/i18n/translations.js';

// 1. Verify all 22 constitutionally scheduled Indian languages + English (23 total)
assert.equal(ALL_LANGUAGES.length, 23, 'Expected English + 22 Indian languages');
const expectedCodes = [
  'en', 'hi', 'bn', 'te', 'mr', 'ta', 'ur', 'gu', 'kn', 'or', 'ml', 'pa',
  'as', 'mai', 'sat', 'ks', 'ne', 'kok', 'sd', 'doi', 'mni', 'brx', 'sa',
];
assert.deepEqual(
  ALL_LANGUAGES.map((l) => l.code),
  expectedCodes,
  'Language list mismatch'
);

// 2. Verify 100% translation completeness across all 23 languages
const enKeys = Object.keys(TRANSLATIONS.en);
assert.ok(enKeys.length >= 90, 'Expected full translation key set');
for (const lang of ALL_LANGUAGES) {
  const table = TRANSLATIONS[lang.code];
  assert.ok(table, `Missing translation table for ${lang.code}`);
  for (const key of enKeys) {
    assert.ok(
      typeof table[key] === 'string' && table[key].trim().length > 0,
      `Missing key '${key}' in language '${lang.code}'`
    );
  }
}

// 3. Verify RTL flags for Urdu, Kashmiri, Sindhi
assert.equal(getLanguageMeta('ur').rtl, true);
assert.equal(getLanguageMeta('ks').rtl, true);
assert.equal(getLanguageMeta('sd').rtl, true);
assert.equal(getLanguageMeta('te').rtl, false);

// 4. Verify automatic state-to-language geolocation mapping (Phase 2.D)
const geoCases = [
  { name: 'Telangana (Hyderabad)', lat: 17.385, lon: 78.4867, expected: 'te' },
  { name: 'Andhra Pradesh (Vijayawada)', lat: 16.5062, lon: 80.648, expected: 'te' },
  { name: 'Andhra Pradesh (Visakhapatnam)', lat: 17.6868, lon: 83.2185, expected: 'te' },
  { name: 'Tamil Nadu (Chennai)', lat: 13.0827, lon: 80.2707, expected: 'ta' },
  { name: 'Karnataka (Bengaluru)', lat: 12.9716, lon: 77.5946, expected: 'kn' },
  { name: 'Kerala (Kochi)', lat: 9.9312, lon: 76.2673, expected: 'ml' },
  { name: 'Maharashtra (Mumbai)', lat: 19.076, lon: 72.8777, expected: 'mr' },
  { name: 'Maharashtra (Pune)', lat: 18.5204, lon: 73.8567, expected: 'mr' },
  { name: 'Gujarat (Ahmedabad)', lat: 23.0225, lon: 72.5714, expected: 'gu' },
  { name: 'West Bengal (Kolkata)', lat: 22.5726, lon: 88.3639, expected: 'bn' },
  { name: 'Punjab (Ludhiana)', lat: 30.901, lon: 75.8573, expected: 'pa' },
  { name: 'Odisha (Bhubaneswar)', lat: 20.2961, lon: 85.8245, expected: 'or' },
  { name: 'Assam (Guwahati)', lat: 26.1445, lon: 91.7362, expected: 'as' },
  { name: 'Outside India (London)', lat: 51.5072, lon: -0.1276, expected: 'en' },
  { name: 'Invalid coordinates', lat: NaN, lon: NaN, expected: 'en' },
];

for (const c of geoCases) {
  const detected = detectRegionLanguage(c.lat, c.lon);
  assert.equal(
    detected.languageCode,
    c.expected,
    `${c.name}: expected '${c.expected}', got '${detected.languageCode}' (${detected.state})`
  );
}

console.log(`FRONTEND_AUDIT_OK: ${ALL_LANGUAGES.length} languages x ${enKeys.length} keys + ${geoCases.length} geolocation cases passed.`);
