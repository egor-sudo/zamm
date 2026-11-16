// Approximate coordinates of districts and universities, used to estimate
// public-transport travel time without calling an external map API.

export const PLACES = [
  // id, name, city, lat, lng
  ['univie', 'Uni Wien', 'Wien', 48.2132, 16.3600], ['tuwien', 'TU Wien', 'Wien', 48.1990, 16.3700],
  ['wu', 'WU Wien', 'Wien', 48.2134, 16.4080], ['boku', 'BOKU', 'Wien', 48.2370, 16.3370],
  ['meduniwien', 'MedUni Wien / AKH', 'Wien', 48.2200, 16.3470], ['technikum', 'FH Technikum Wien', 'Wien', 48.2390, 16.3770],
  ['angewandte', 'Angewandte', 'Wien', 48.2080, 16.3820], ['wien-centre', 'Stephansplatz', 'Wien', 48.2085, 16.3731],
  ['unigraz', 'Uni Graz', 'Graz', 47.0778, 15.4495], ['tugraz', 'TU Graz', 'Graz', 47.0640, 15.4530],
  ['joanneum', 'FH Joanneum', 'Graz', 47.0690, 15.4080], ['medunigraz', 'MedUni Graz', 'Graz', 47.0810, 15.4660],
  ['kug', 'KUG', 'Graz', 47.0770, 15.4560], ['graz-centre', 'Hauptplatz Graz', 'Graz', 47.0707, 15.4382],
  ['jku', 'JKU Linz', 'Linz', 48.3370, 14.3190], ['kunstuni', 'Kunstuni Linz', 'Linz', 48.3060, 14.2860],
  ['fhooe', 'FH Oberösterreich', 'Linz', 48.2960, 14.3030], ['linz-centre', 'Hauptplatz Linz', 'Linz', 48.3059, 14.2862],
  ['plus', 'Uni Salzburg', 'Salzburg', 47.7930, 13.0560], ['mozarteum', 'Mozarteum', 'Salzburg', 47.8050, 13.0420],
  ['fhsalzburg', 'FH Salzburg', 'Salzburg', 47.7230, 13.0870], ['pmu', 'PMU', 'Salzburg', 47.8060, 13.0350],
  ['salzburg-centre', 'Residenzplatz', 'Salzburg', 47.7985, 13.0470],
  ['uibk', 'Uni Innsbruck', 'Innsbruck', 47.2630, 11.3840], ['mci', 'MCI', 'Innsbruck', 47.2690, 11.3970],
  ['imed', 'MedUni Innsbruck', 'Innsbruck', 47.2640, 11.3880], ['innsbruck-centre', 'Altstadt Innsbruck', 'Innsbruck', 47.2683, 11.3933],
  ['aau', 'Uni Klagenfurt', 'Klagenfurt', 46.6160, 14.2650], ['fhkaernten', 'FH Kärnten', 'Klagenfurt', 46.6240, 14.3080],
  ['klagenfurt-centre', 'Neuer Platz', 'Klagenfurt', 46.6247, 14.3053],
  ['fhstp', 'FH St. Pölten', 'St. Pölten', 48.2130, 15.6310], ['ndu', 'NDU', 'St. Pölten', 48.2050, 15.6250],
  ['stpoelten-centre', 'Rathausplatz', 'St. Pölten', 48.2047, 15.6256],
  ['unileoben', 'Montanuni Leoben', 'Leoben', 47.3850, 15.0930], ['leoben-centre', 'Hauptplatz Leoben', 'Leoben', 47.3820, 15.0930],
  ['fhv', 'FH Vorarlberg', 'Dornbirn', 47.4060, 9.7440], ['dornbirn-centre', 'Marktplatz Dornbirn', 'Dornbirn', 47.4140, 9.7440],
].map(([id, name, city, lat, lng]) => ({ id, name, city, lat, lng }));

export const placeById = (id) => PLACES.find((p) => p.id === id) || null;
export const placeByName = (name) => PLACES.find((p) => p.name === name || p.name.startsWith(name + ' ')) || null;

const DISTRICTS = {
  Wien: {
    'innere stadt': [48.2085, 16.3731], leopoldstadt: [48.2167, 16.3950], 'landstraße': [48.1990, 16.3950], wieden: [48.1920, 16.3680],
    margareten: [48.1870, 16.3560], mariahilf: [48.1960, 16.3480], neubau: [48.2020, 16.3480], josefstadt: [48.2110, 16.3480],
    alsergrund: [48.2230, 16.3560], favoriten: [48.1590, 16.3820], simmering: [48.1700, 16.4300], meidling: [48.1740, 16.3290],
    hietzing: [48.1780, 16.2800], penzing: [48.2000, 16.2900], rudolfsheim: [48.1960, 16.3270], ottakring: [48.2120, 16.3100],
    hernals: [48.2240, 16.3100], 'währing': [48.2300, 16.3300], 'döbling': [48.2450, 16.3400], brigittenau: [48.2370, 16.3730],
    floridsdorf: [48.2700, 16.4000], donaustadt: [48.2300, 16.4600], liesing: [48.1400, 16.2900],
  },
  Graz: { lend: [47.0750, 15.4300], gries: [47.0640, 15.4280], geidorf: [47.0820, 15.4460], 'st. leonhard': [47.0720, 15.4580], jakomini: [47.0620, 15.4450], 'innere stadt': [47.0707, 15.4382], eggenberg: [47.0700, 15.3950], andritz: [47.1100, 15.4200] },
  Linz: { urfahr: [48.3150, 14.2860], 'innere stadt': [48.3030, 14.2880], bindermichl: [48.2770, 14.2930], dornach: [48.3350, 14.3200], franckviertel: [48.2970, 14.3150], kaplanhof: [48.2990, 14.3060] },
  Salzburg: { 'andräviertel': [47.8070, 13.0450], lehen: [47.8150, 13.0300], nonntal: [47.7930, 13.0530], itzling: [47.8250, 13.0450], maxglan: [47.8000, 13.0200], gnigl: [47.8100, 13.0700], riedenburg: [47.7980, 13.0330] },
  Innsbruck: { wilten: [47.2580, 11.3930], pradl: [47.2620, 11.4130], 'hötting': [47.2730, 11.3800], saggen: [47.2730, 11.4050], reichenau: [47.2680, 11.4300], 'innere stadt': [47.2683, 11.3933], 'mühlau': [47.2830, 11.4100] },
  Klagenfurt: { 'innere stadt': [46.6247, 14.3053], 'st. peter': [46.6150, 14.3250], annabichl: [46.6450, 14.3000], waidmannsdorf: [46.6110, 14.2750], welzenegg: [46.6250, 14.3400] },
  'St. Pölten': { zentrum: [48.2047, 15.6256], spratzern: [48.1830, 15.6200], wagram: [48.2200, 15.6500], viehofen: [48.2250, 15.6150] },
  Leoben: { zentrum: [47.3820, 15.0930], 'göss': [47.3600, 15.1000], judendorf: [47.3900, 15.0700] },
  Dornbirn: { markt: [47.4140, 9.7440], hatlerdorf: [47.4000, 9.7300], oberdorf: [47.4130, 9.7550], haselstauden: [47.4250, 9.7500] },
};
// Vienna postcodes 1010–1230 map to the districts above in order.
const VIENNA_ORDER = Object.keys(DISTRICTS.Wien);

export function locate(city, district = '') {
  const table = DISTRICTS[city];
  if (!table) return null;
  const d = district.toLowerCase();
  if (city === 'Wien') {
    const m = d.match(/\b1(\d\d)0\b/);
    if (m && VIENNA_ORDER[Number(m[1]) - 1]) return table[VIENNA_ORDER[Number(m[1]) - 1]];
  }
  const key = Object.keys(table).find((k) => d.includes(k));
  return key ? table[key] : table['innere stadt'] || table.zentrum || table.markt || Object.values(table)[0];
}

function km([lat1, lng1], [lat2, lng2]) {
  const r = (x) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// Rough door-to-door public transport time: walking + waiting, then the real
// route is ~35% longer than the straight line, at a city-dependent speed.
export function travelMinutes(city, district, placeId) {
  const place = placeById(placeId);
  if (!place || place.city !== city) return null;
  const from = locate(city, district);
  if (!from) return null;
  const speed = city === 'Wien' ? 22 : 16; // km/h incl. stops
  const minutes = 7 + (km(from, [place.lat, place.lng]) * 1.35 / speed) * 60;
  return { minutes: Math.max(5, Math.round(minutes)), place: place.name };
}
