/* SZS's World: the place finder. Turns pasted text (a list, or a Zoom, Teams or Meet chat) into countries and cities.
   It recognises country names (in many languages, through the browser's own Intl.DisplayNames), short forms, nationalities,
   US states, UK nations and Australian states, and the world's major cities (Natural Earth, public domain).
   Words that are also ordinary words or first names only count after a place word such as "from" or "in";
   otherwise they are offered as "not sure". Each line counts a place once, so counts mean "how many people". */
(function () {
const ALIASES = { // short forms and other names → ISO3
  "uk": "GBR", "u k": "GBR", "britain": "GBR", "great britain": "GBR", "england": "GBR", "scotland": "GBR", "wales": "GBR", "northern ireland": "GBR",
  "usa": "USA", "u s a": "USA", "u s": "USA", "us": "USA", "united states of america": "USA", "america": "USA", "the states": "USA",
  "uae": "ARE", "u a e": "ARE", "emirates": "ARE", "dubai": "ARE", "abu dhabi": "ARE", "holland": "NLD", "the netherlands": "NLD",
  "czech republic": "CZE", "czechia": "CZE", "ivory coast": "CIV", "cote d ivoire": "CIV", "burma": "MMR", "swaziland": "SWZ", "eswatini": "SWZ",
  "macedonia": "MKD", "north macedonia": "MKD", "drc": "COD", "dr congo": "COD", "congo kinshasa": "COD", "democratic republic of the congo": "COD", "congo brazzaville": "COG", "republic of the congo": "COG",
  "south korea": "KOR", "korea": "KOR", "republic of korea": "KOR", "north korea": "PRK", "dprk": "PRK", "vatican": "VAT", "vatican city": "VAT", "holy see": "VAT",
  "russia": "RUS", "russian federation": "RUS", "viet nam": "VNM", "laos": "LAO", "lao pdr": "LAO", "brunei": "BRN", "brunei darussalam": "BRN", "timor leste": "TLS", "east timor": "TLS",
  "cape verde": "CPV", "cabo verde": "CPV", "bosnia": "BIH", "bosnia and herzegovina": "BIH", "trinidad": "TTO", "tobago": "TTO", "st lucia": "LCA", "saint lucia": "LCA",
  "ksa": "SAU", "saudi": "SAU", "the philippines": "PHL", "the gambia": "GMB", "png": "PNG", "nz": "NZL", "aotearoa": "NZL", "hk": "HKG", "persia": "IRN", "iran": "IRN", "syria": "SYR",
  "palestine": "PSE", "gaza": "PSE", "west bank": "PSE", "taiwan": "TWN", "tanzania": "TZA", "moldova": "MDA", "bolivia": "BOL", "venezuela": "VEN", "micronesia": "FSM",
  "turkiye": "TUR", "türkiye": "TUR", "sri lanka": "LKA", "ceylon": "LKA", "the bahamas": "BHS", "kyrgyzstan": "KGZ", "kirghizia": "KGZ" };
const DEMONYMS = { // nationalities → ISO3
  british: "GBR", english: "GBR", scottish: "GBR", welsh: "GBR", american: "USA", singaporean: "SGP", malaysian: "MYS", indonesian: "IDN", filipino: "PHL", filipina: "PHL", thai: "THA", vietnamese: "VNM",
  chinese: "CHN", japanese: "JPN", korean: "KOR", indian: "IND", pakistani: "PAK", bangladeshi: "BGD", "sri lankan": "LKA", nepali: "NPL", nepalese: "NPL", australian: "AUS", aussie: "AUS",
  "new zealander": "NZL", kiwi: "NZL", canadian: "CAN", mexican: "MEX", brazilian: "BRA", argentine: "ARG", argentinian: "ARG", chilean: "CHL", colombian: "COL", peruvian: "PER",
  nigerian: "NGA", ghanaian: "GHA", kenyan: "KEN", "south african": "ZAF", egyptian: "EGY", moroccan: "MAR", ethiopian: "ETH", ugandan: "UGA", tanzanian: "TZA", rwandan: "RWA", zimbabwean: "ZWE",
  french: "FRA", german: "DEU", italian: "ITA", spanish: "ESP", portuguese: "PRT", dutch: "NLD", belgian: "BEL", swiss: "CHE", austrian: "AUT", swedish: "SWE", norwegian: "NOR", danish: "DNK",
  finnish: "FIN", irish: "IRL", polish: "POL", czech: "CZE", slovak: "SVK", hungarian: "HUN", romanian: "ROU", bulgarian: "BGR", greek: "GRC", turkish: "TUR", russian: "RUS", ukrainian: "UKR",
  israeli: "ISR", palestinian: "PSE", emirati: "ARE", qatari: "QAT", kuwaiti: "KWT", omani: "OMN", bahraini: "BHR", jordanian: "JOR", lebanese: "LBN", syrian: "SYR", iraqi: "IRQ", iranian: "IRN",
  afghan: "AFG", uzbek: "UZB", kazakh: "KAZ", mongolian: "MNG", taiwanese: "TWN", bruneian: "BRN", cambodian: "KHM", khmer: "KHM", lao: "LAO", laotian: "LAO", burmese: "MMR", maldivian: "MDV",
  "saudi arabian": "SAU", cypriot: "CYP", maltese: "MLT", icelandic: "ISL", estonian: "EST", latvian: "LVA", lithuanian: "LTU", serbian: "SRB", croatian: "HRV", slovenian: "SVN", albanian: "ALB",
  georgian: "GEO", armenian: "ARM", azerbaijani: "AZE", cuban: "CUB", jamaican: "JAM", venezuelan: "VEN", ecuadorian: "ECU", bolivian: "BOL", uruguayan: "URY", paraguayan: "PRY",
  algerian: "DZA", tunisian: "TUN", libyan: "LBY", sudanese: "SDN", somali: "SOM", senegalese: "SEN", cameroonian: "CMR", zambian: "ZMB", malawian: "MWI", mozambican: "MOZ", botswanan: "BWA",
  namibian: "NAM", fijian: "FJI", samoan: "WSM", tongan: "TON", "hong konger": "HKG", "hong kongese": "HKG", yemeni: "YEM", malay: "MYS" };
const REGIONS = { // states and nations that point to their country
  ...Object.fromEntries("alabama alaska arizona arkansas california colorado connecticut delaware florida hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming".split(" ").map(s => [s, "USA"])),
  "new york": "USA", "new jersey": "USA", "new mexico": "USA", "new hampshire": "USA", "north carolina": "USA", "south carolina": "USA", "north dakota": "USA", "south dakota": "USA", "west virginia": "USA", "rhode island": "USA",
  "new south wales": "AUS", queensland: "AUS", tasmania: "AUS", "western australia": "AUS", "south australia": "AUS", "northern territory": "AUS",
  ontario: "CAN", quebec: "CAN", "british columbia": "CAN", alberta: "CAN", manitoba: "CAN", saskatchewan: "CAN", "nova scotia": "CAN",
  sabah: "MYS", sarawak: "MYS", johor: "MYS", penang: "MYS", selangor: "MYS", bali: "IDN", java: "IDN", sumatra: "IDN", "west java": "IDN", "east java": "IDN" };
// words that are also everyday words or first names: they only count after a place word
const UNSURE = new Set(["chad", "jordan", "georgia", "turkey", "china", "guinea", "niger", "nice", "split", "reading", "mobile", "bath", "victoria", "florence", "male", "sale", "york", "of", "us", "can", "man", "oman", "peru", "cuba", "chile", "india", "kenya", "israel", "france", "paris", "sydney", "austin", "phoenix", "orlando", "charlotte", "eugene", "laredo", "lincoln", "jackson", "madison", "eden", "hope", "delhi", "venice", "malay", "kiwi", "english", "lao", "washington", "virginia", "indiana", "java", "bali", "hk", "png", "drc"]);
const CONTEXT = /\b(from|in|at|based|live|lives|living|near|visiting|calling|greetings|hello|hi|hey|joining|joined|here in|over in|currently|originally|grew up|born|home is|located|moved to|move to|work in|working in|study in|studying in)\s*$/;
const norm = s => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
const LANGS = ["en", "ms", "id", "fr", "es", "de", "pt", "it", "nl", "zh", "ja", "ko", "ar", "ru", "hi", "th", "vi", "tr", "ta", "tl"];

let DICT = null, CITIES = [];
// a dictionary from normalised phrases to places, built once from the site's country list and the city list
function build(countries, cities) {
  const d = new Map(), put = (phrase, v) => { const k = norm(phrase); if (!k || k.length < 2) return; if (!d.has(k) || (d.get(k).kind === "city" && v.kind !== "city")) d.set(k, v); };
  for (const [iso3, c] of Object.entries(countries)) {
    put(c.name, { kind: "country", iso: iso3 }); put(c.name.replace(/&/g, "and"), { kind: "country", iso: iso3 });
    const iso2 = [...(c.flag || "")].map(ch => ch.codePointAt(0)).filter(cp => cp >= 0x1F1E6 && cp <= 0x1F1FF).map(cp => String.fromCharCode(cp - 0x1F1E6 + 65)).join("");
    if (iso2.length === 2 && typeof Intl !== "undefined" && Intl.DisplayNames) for (const l of LANGS) { try { const n = new Intl.DisplayNames([l], { type: "region" }).of(iso2); if (n && n !== iso2) put(n, { kind: "country", iso: iso3 }); } catch {} }
  }
  for (const [k, iso] of Object.entries(ALIASES)) if (countries[iso]) put(k, { kind: "country", iso });
  for (const [k, iso] of Object.entries(DEMONYMS)) if (countries[iso]) put(k, { kind: "country", iso, via: "nationality" });
  for (const [k, iso] of Object.entries(REGIONS)) if (countries[iso]) put(k, { kind: "region", iso, label: k });
  CITIES = (cities || []).map(([name, iso3, lat, lon, pop, alts]) => ({ name, iso: iso3, lat, lon, pop }));
  (cities || []).forEach(([name, iso3, , , , alts], i) => { if (!countries[iso3]) return; for (const n of [name, ...(alts || [])]) if (norm(n).length >= 4) put(n, { kind: "city", iso: iso3, city: i }); });
  DICT = d; return d;
}
// remove chat wrappers (Zoom, Teams, Meet) so senders' names aren't read as places
function strip(line) {
  return line.replace(/^\s*\[?\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?\]?\s*/i, "")
    .replace(/^\s*from\s+.{1,60}?\s+to\s+.{1,40}?:\s*/i, "")              // Zoom: From Jane Doe to Everyone:
    .replace(/^\s*(?:\d{1,2}:\d{2}\s*)?[\p{L}][\p{L} .'-]{0,40}\s*(?:\(\w[^)]{0,20}\))?\s*:\s+/u, m => /\b(from|in|at)\b/i.test(m) ? m : ""); // Name: message
}
function find(text, countries, cities) {
  if (!DICT) build(countries, cities);
  const res = { countries: new Map(), cities: new Map(), unsure: new Map(), lines: 0 };
  const lines = String(text).split(/\r?\n|;|\u2022/).map(strip).filter(l => l.trim());
  for (const raw of lines) {
    const toks = norm(raw).split(" "), seenC = new Set(), seenCity = new Set(); let found = false;
    for (let i = 0; i < toks.length; i++) {
      let hit = null, len = 0;
      for (let n = Math.min(6, toks.length - i); n >= 1; n--) { const ph = toks.slice(i, i + n).join(" "), v = DICT.get(ph); if (v) { hit = v; len = n; break; } }
      if (!hit) continue;
      const phrase = toks.slice(i, i + len).join(" "), before = toks.slice(Math.max(0, i - 3), i).join(" ");
      // "US" counts only when written in capitals; everyday words count only after a place word
      const upperUS = phrase === "us" && /\b(U\.?S\.?A?|US)\b/.test(raw);
      if (phrase === "us" && !upperUS) { i += len - 1; continue; } // "us" in lower case is the word, not the country
      // a line that is just the place ("Turkey"), or the place and its country ("Sydney, Australia"), counts too
      const rest = toks.slice(i + len).join(" "), alone = i === 0 && (!rest || DICT.has(rest));
      if (UNSURE.has(phrase) && seenC.has(hit.iso) && hit.kind !== "city") { i += len - 1; continue; } // already counted on this line
      if (UNSURE.has(phrase) && !CONTEXT.test(before) && !upperUS && !alone) { const k = hit.kind === "city" ? "city:" + hit.city : hit.iso; const u = res.unsure.get(k) || { ...hit, words: phrase, count: 0 }; u.count++; res.unsure.set(k, u); i += len - 1; continue; }
      if (hit.kind === "city" && !seenCity.has(hit.city)) { seenCity.add(hit.city); const c = res.cities.get(hit.city) || { ...CITIES[hit.city], count: 0 }; c.count++; res.cities.set(hit.city, c); }
      if (!seenC.has(hit.iso)) { seenC.add(hit.iso); const c = res.countries.get(hit.iso) || { iso: hit.iso, count: 0, words: new Set() }; c.count++; c.words.add(phrase); res.countries.set(hit.iso, c); }
      found = true; i += len - 1;
    }
    res.lines++; if (!found) (res.nothing ||= []).push(raw.slice(0, 80));
  }
  return res;
}
const api = { build, find, strip, norm, _dict: () => DICT };
if (typeof module === "object" && module.exports) module.exports = api; else window.SZSPlaces = api;
})();
