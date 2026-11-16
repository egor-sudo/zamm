// 100 extra fictional demo profiles (50 flats, 50 seekers), built from word pools
// with a fixed random seed, so every start produces exactly the same people.
import { personArt, roomArt } from './art.js';

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261111);
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const some = (a, min, max) => [...a].sort(() => rand() - 0.5).slice(0, int(min, max));
const chance = (p) => rand() < p;

// ---- people -------------------------------------------------------------------
const ORIGINS = [
  { lang: ['German'], f: ['Anna', 'Katharina', 'Julia', 'Lisa', 'Magdalena', 'Theresa', 'Verena', 'Sarah', 'Laura', 'Johanna', 'Lea', 'Viktoria', 'Sophia', 'Valentina', 'Marlene', 'Christina', 'Carina', 'Selina'], m: ['Lukas', 'Florian', 'Maximilian', 'Paul', 'Simon', 'Stefan', 'Michael', 'Dominik', 'Elias', 'Raphael', 'Fabian', 'Julian', 'Tobias', 'Manuel', 'Andreas', 'Valentin', 'Clemens', 'Markus'], w: 5 },
  { lang: ['German'], f: ['Leonie', 'Mia', 'Charlotte'], m: ['Moritz', 'Niklas', 'Benedikt'], w: 2 },
  { lang: ['Italian'], f: ['Giulia', 'Francesca', 'Chiara'], m: ['Marco', 'Matteo', 'Alessandro'], w: 1 },
  { lang: ['Turkish'], f: ['Zeynep', 'Ayşe', 'Defne'], m: ['Emre', 'Can', 'Mehmet'], w: 1 },
  { lang: ['Croatian'], f: ['Ana', 'Petra', 'Ivana'], m: ['Luka', 'Ivan', 'Marko'], w: 1 },
  { lang: ['Serbian'], f: ['Milica', 'Jelena'], m: ['Nikola', 'Stefan'], w: 1 },
  { lang: ['Hungarian'], f: ['Réka', 'Eszter'], m: ['Bence', 'Dániel'], w: 1 },
  { lang: ['Ukrainian'], f: ['Olena', 'Daryna', 'Sofiia'], m: ['Andrii', 'Taras', 'Maksym'], w: 1 },
  { lang: ['Russian'], f: ['Polina', 'Alina'], m: ['Artem', 'Ilya'], w: 1 },
  { lang: ['Spanish'], f: ['Lucía', 'Carmen', 'Valentina'], m: ['Pablo', 'Diego', 'Javier'], w: 1 },
  { lang: ['French'], f: ['Camille', 'Léa'], m: ['Hugo', 'Théo'], w: 1 },
  { lang: ['Arabic'], f: ['Layla', 'Nour', 'Yasmin'], m: ['Omar', 'Karim', 'Yusuf'], w: 1 },
  { lang: ['Hindi'], f: ['Priya', 'Ananya'], m: ['Rohan', 'Vikram'], w: 1 },
];
const ORIGIN_POOL = ORIGINS.flatMap((o) => Array(o.w).fill(o));

const SKIN = ['#f1c7a5', '#e0ac84', '#d9a074', '#c68e63', '#b0764f', '#8d5a3b'];
const HAIR = ['#1f1a17', '#2b2118', '#3b2a20', '#5a3825', '#7a4a21', '#8d5b2e', '#b5651d', '#c98b3d', '#d4a35a', '#9a9a9a'];
const BG = ['#e9c46a', '#84a98c', '#f4a261', '#8ecae6', '#b56576', '#ffb703', '#cdb4db', '#a3b18a', '#90be6d', '#f28482', '#577590', '#ffcad4', '#48cae4', '#e07a5f', '#2a9d8f', '#f9c74f'];
const SHIRT = ['#264653', '#f4f1de', '#fffdf8', '#bc4b51', '#023047', '#3d405b', '#f8edeb', '#6d6875', '#03045e', '#e9c46a', '#577590', '#1d3557'];

// ---- places -------------------------------------------------------------------
const CITIES = [
  { city: 'Wien', w: 10, rent: [430, 720], districts: ['1020 Leopoldstadt', '1030 Landstraße', '1040 Wieden', '1050 Margareten', '1060 Mariahilf', '1070 Neubau', '1080 Josefstadt', '1090 Alsergrund', '1100 Favoriten', '1120 Meidling', '1150 Rudolfsheim', '1160 Ottakring', '1170 Hernals', '1180 Währing', '1200 Brigittenau', '1210 Floridsdorf', '1220 Donaustadt'],
    unis: ['Uni Wien', 'TU Wien', 'WU Wien', 'BOKU', 'MedUni Wien', 'FH Technikum Wien', 'Angewandte'], transit: 'a U-Bahn' },
  { city: 'Graz', w: 4, rent: [340, 540], districts: ['Lend', 'Gries', 'Geidorf', 'St. Leonhard', 'Jakomini', 'Innere Stadt', 'Eggenberg', 'Andritz'],
    unis: ['Uni Graz', 'TU Graz', 'FH Joanneum', 'MedUni Graz', 'KUG'], transit: 'a tram' },
  { city: 'Linz', w: 3, rent: [320, 500], districts: ['Urfahr', 'Innere Stadt', 'Bindermichl', 'Dornach', 'Franckviertel', 'Kaplanhof'],
    unis: ['JKU Linz', 'Kunstuni Linz', 'FH Oberösterreich'], transit: 'a tram' },
  { city: 'Salzburg', w: 3, rent: [420, 640], districts: ['Andräviertel', 'Lehen', 'Nonntal', 'Itzling', 'Maxglan', 'Gnigl', 'Riedenburg'],
    unis: ['Uni Salzburg', 'Mozarteum', 'FH Salzburg', 'PMU'], transit: 'an O-Bus' },
  { city: 'Innsbruck', w: 3, rent: [420, 650], districts: ['Wilten', 'Pradl', 'Hötting', 'Saggen', 'Reichenau', 'Innere Stadt', 'Mühlau'],
    unis: ['Uni Innsbruck', 'MCI', 'MedUni Innsbruck'], transit: 'a tram' },
  { city: 'Klagenfurt', w: 2, rent: [300, 470], districts: ['Innere Stadt', 'St. Peter', 'Annabichl', 'Waidmannsdorf', 'Welzenegg'],
    unis: ['Uni Klagenfurt', 'FH Kärnten'], transit: 'a bus' },
  { city: 'St. Pölten', w: 1, rent: [300, 440], districts: ['Zentrum', 'Spratzern', 'Wagram', 'Viehofen'], unis: ['FH St. Pölten', 'NDU'], transit: 'a bus' },
  { city: 'Leoben', w: 1, rent: [260, 400], districts: ['Zentrum', 'Göss', 'Judendorf'], unis: ['Montanuni Leoben'], transit: 'a bus' },
  { city: 'Dornbirn', w: 1, rent: [380, 560], districts: ['Markt', 'Hatlerdorf', 'Oberdorf', 'Haselstauden'], unis: ['FH Vorarlberg'], transit: 'a bus' },
];
const CITY_POOL = CITIES.flatMap((c) => Array(c.w).fill(c));

const UNI_SUBJECTS = {
  'Uni Wien': ['Law', 'Psychology', 'Biology', 'History', 'Political Science', 'Sociology', 'Communication', 'English Studies', 'Mathematics', 'Pharmacy', 'Economics'],
  'TU Wien': ['Computer Science', 'Architecture', 'Mechanical Engineering', 'Electrical Engineering', 'Physics', 'Mathematics'],
  'WU Wien': ['Business', 'Economics', 'Business Law'],
  'BOKU': ['Environmental Engineering', 'Agricultural Sciences', 'Food Science'],
  'MedUni Wien': ['Medicine', 'Dentistry'],
  'FH Technikum Wien': ['Computer Science', 'Electrical Engineering', 'Biomedical Engineering'],
  'Angewandte': ['Graphic Design', 'Architecture', 'Fine Arts'],
  'Uni Graz': ['Law', 'Psychology', 'Biology', 'History', 'Economics', 'Pharmacy', 'Sociology', 'English Studies'],
  'TU Graz': ['Computer Science', 'Mechanical Engineering', 'Architecture', 'Electrical Engineering', 'Chemistry'],
  'FH Joanneum': ['Graphic Design', 'Social Work', 'Nursing', 'Journalism'],
  'MedUni Graz': ['Medicine'],
  'KUG': ['Music', 'Jazz'],
  'JKU Linz': ['Law', 'Business', 'Mechatronics', 'Computer Science', 'Economics', 'Chemistry'],
  'Kunstuni Linz': ['Fine Arts', 'Graphic Design', 'Architecture'],
  'FH Oberösterreich': ['Software Engineering', 'Social Work', 'Logistics'],
  'Uni Salzburg': ['Law', 'Psychology', 'Biology', 'Communication', 'Political Science', 'Mathematics'],
  'Mozarteum': ['Music', 'Acting', 'Music Education'],
  'FH Salzburg': ['Information Technology', 'Social Work', 'Tourism Management', 'Design'],
  'PMU': ['Medicine', 'Nursing', 'Pharmacy'],
  'Uni Innsbruck': ['Law', 'Biology', 'Architecture', 'Sport Science', 'Economics', 'Geology', 'Psychology'],
  'MCI': ['Business', 'Mechatronics', 'Tourism Management'],
  'MedUni Innsbruck': ['Medicine'],
  'Uni Klagenfurt': ['Computer Science', 'Psychology', 'Economics', 'Media Studies'],
  'FH Kärnten': ['Civil Engineering', 'Social Work', 'Nursing'],
  'FH St. Pölten': ['Media Technology', 'Social Work', 'Physiotherapy'],
  'NDU': ['Interior Design', 'Graphic Design'],
  'Montanuni Leoben': ['Mining Engineering', 'Materials Science', 'Petroleum Engineering'],
  'FH Vorarlberg': ['Computer Science', 'Business', 'Social Work'],
};
const JOBS = [
  ['Software developer', 'IT company', 'Computer Science'], ['Nurse', 'hospital', 'Nursing'], ['Junior consultant', 'consulting firm', 'Business'],
  ['Barista', 'café', 'Tourism Management'], ['Teacher', 'secondary school', 'English Studies'], ['Graphic designer', 'agency', 'Graphic Design'],
  ['Lab technician', 'research institute', 'Chemistry'], ['Accountant', 'tax office', 'Economics'], ['Social worker', 'NGO', 'Social Work'],
  ['Physiotherapist', 'practice', 'Physiotherapy'], ['Data analyst', 'bank', 'Mathematics'], ['Electrician', 'installation company', null],
  ['Chef', 'restaurant', null], ['Project manager', 'construction company', 'Civil Engineering'], ['Marketing manager', 'start-up', 'Communication'],
  ['Pharmacist', 'pharmacy', 'Pharmacy'], ['Trainee lawyer', 'law firm', 'Law'], ['Customer support', 'telecom company', null],
  ['Architect', 'architecture studio', 'Architecture'], ['Hotel receptionist', 'hotel', 'Tourism Management'],
];
const INTERESTS = ['Cooking', 'Baking', 'Coffee', 'Music', 'Film', 'Art', 'Photography', 'Gaming', 'Board games', 'Tech', 'Hiking', 'Skiing', 'Bouldering', 'Cycling', 'Running', 'Football', 'Yoga', 'Travel', 'Plants', 'Dogs'];
const AMENITIES = ['Furnished', 'Balcony', 'Garden', 'Washing machine', 'Dishwasher', 'Elevator', 'Bike storage', 'Near U-Bahn', 'Internet included'];

// ---- text fragments -----------------------------------------------------------
const INTERESTS_TEXT = {
  Cooking: 'I cook a lot and like to share', Baking: 'there is usually cake when I am home', Coffee: 'I take my coffee seriously',
  Music: 'music is always on somewhere', Film: 'I am up for a movie night any time', Art: 'I draw and visit galleries', Photography: 'I take my camera everywhere',
  Gaming: 'I game in the evenings', 'Board games': 'I always have a board game ready', Tech: 'I like tinkering with gadgets', Hiking: 'weekends are for hiking',
  Skiing: 'winter means skiing for me', Bouldering: 'I go bouldering twice a week', Cycling: 'I bike everywhere', Running: 'I run along the river in the mornings',
  Football: 'I play football with friends', Yoga: 'I start most days with yoga', Travel: 'I travel whenever I can', Plants: 'I keep way too many plants', Dogs: 'I love dogs',
};
const SEEKER_OPEN = [
  'Moving to {city} for {reason}.', 'Looking for a new home in {city} because of {reason}.', 'New in {city}, here for {reason}.',
  'Searching for a WG in {city}, I just started {reason}.', 'After two years in a studio flat I miss sharing a home.',
];
const SEEKER_CLOSE = [
  'I am tidy, reliable and pay my rent on time.', 'Happy to share groceries, cleaning plans and the occasional dinner.',
  'I respect quiet hours and like a friendly, uncomplicated WG.', 'Looking for flatmates, not just people I share a fridge with.',
  'I am easy-going and good at fixing small things around the flat.', 'Honest communication beats passive-aggressive notes on the fridge.',
];
const HOST_OPEN = [
  'We are {n} people sharing a flat and our flatmate is moving out.', 'Our WG of {n} is looking for someone new.', 'Room free in our {n}-person flat!',
  'After three great years our flatmate is leaving, so we need someone new.', 'Our cosy WG has a room free.',
];
const HOST_CLOSE = [
  'We cook together sometimes but everyone has their own life.', 'Cleaning plan exists and actually works.', 'We like a calm home during the week and the odd party on weekends.',
  'Shared groceries for the basics, the rest everyone buys alone.', 'We would love someone who is open, reliable and up for a chat in the kitchen.',
  'No drama, no dirty dishes, lots of good conversations.',
];
const ROOM_ADJ = ['Bright', 'Sunny', 'Cosy', 'Quiet', 'Spacious', 'Charming', 'Renovated', 'Large', 'Lovely', 'Affordable'];
const ROOM_FEAT = ['Altbau room', 'room with balcony', 'room with garden view', 'corner room', 'room with high ceilings', 'attic room', 'room in a green WG', 'room near the park', 'room close to uni', 'room in a modern flat'];
const ROOM_DESC = [
  'Wooden floors, big windows and enough space for a desk and a double bed.', 'The room faces the courtyard, so it is very quiet at night.',
  'Shared living room with a sofa, a big table and a balcony full of herbs.', 'Fully equipped kitchen, bathroom with bathtub and a separate toilet.',
  'Supermarket, bakery and {transit} stop are all within three minutes.', 'The building has a lift and a bike room in the cellar.',
  'Rent includes heating, electricity and fast internet.', 'Contract for at least one year, deposit is two months of rent.',
];
const GREETINGS = [
  'Hi! Nice to match with you. Want to come by for a viewing?', 'Hey, thanks for the like! When could you move in?', 'Servus! Tell me a bit more about you?',
  'Hello! The room is still free, are you still searching?', 'Hi there! Do you have time for a quick video call this week?', 'Grüß dich! What are you studying?',
  'Hey! I liked your profile too. Any questions about the flat?', 'Hi! Is the location okay for you?',
];

// ---- builders -----------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const futureDate = () => {
  const d = new Date(Date.UTC(2026, 11, 1 + int(0, 140)));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

function person(i, role) {
  const origin = pick(ORIGIN_POOL);
  const g = rand();
  const gender = g < 0.47 ? 'female' : g < 0.94 ? 'male' : 'diverse';
  const name = gender === 'female' ? pick(origin.f) : gender === 'male' ? pick(origin.m) : pick(chance(0.5) ? origin.f : origin.m);
  const place = pick(CITY_POOL);
  const student = chance(role === 'seeker' ? 0.7 : 0.55);
  const age = student ? int(19, 27) : int(24, 38);

  let occupation, cv;
  let startYear = 2026 - int(0, 4);
  if (student) {
    const uni = pick(place.unis), subj = pick(UNI_SUBJECTS[uni]);
    const level = age > 23 ? 'MSc' : 'BSc';
    startYear = 2026 - Math.min(int(0, 3), age - 19);
    occupation = `${subj} student, ${uni}`;
    cv = [{ title: `${level} ${subj}`, place: uni, from: String(startYear), to: 'now' }];
    if (chance(0.5)) {
      const [job, where] = pick(JOBS);
      cv.push({ title: `Part-time ${job.toLowerCase()}`, place: `${where[0].toUpperCase()}${where.slice(1)}, ${place.city}`, from: String(startYear), to: 'now' });
    }
  } else {
    const [job, where, degree] = pick(JOBS);
    occupation = job;
    cv = [{ title: job, place: `${where[0].toUpperCase()}${where.slice(1)}, ${place.city}`, from: String(startYear), to: 'now' }];
    startYear = 2026 - Math.min(int(0, 5), age - 23);
    cv[0].from = String(startYear);
    if (degree) {
      const unis = Object.keys(UNI_SUBJECTS).filter((u) => UNI_SUBJECTS[u].includes(degree));
      cv.push({ title: `${pick(['BA', 'MA', 'BSc', 'MSc'])} ${degree}`, place: unis.length ? pick(unis) : pick(place.unis), from: String(startYear - 4), to: String(startYear) });
    } else {
      cv.push({ title: `Apprenticeship ${job.toLowerCase()}`, place: `Berufsschule ${place.city}`, from: String(startYear - 3), to: String(startYear) });
    }
  }

  const languages = [...new Set([...origin.lang, ...(origin.lang[0] === 'German' ? ['English'] : ['English', 'German']), ...(chance(0.25) ? [pick(['French', 'Spanish', 'Italian'])] : [])])];
  const interests = some(INTERESTS, 3, 6);
  const social = pick(['quiet', 'balanced', 'balanced', 'party']);
  const lifestyle = {
    smoker: chance(0.18), pets: chance(0.22), cleanliness: int(2, 5),
    schedule: pick(['early', 'night', 'flex', 'flex']), social,
  };
  const long = gender === 'female' ? chance(0.85) : gender === 'diverse' ? chance(0.5) : chance(0.1);
  const photo = personArt({ bg: pick(BG), shirt: pick(SHIRT), skin: pick(SKIN), hair: pick(HAIR), long, glasses: chance(0.25) });

  return { i, name, age, gender, place, occupation, cv, languages, interests, lifestyle, photo, student };
}

function seeker(i) {
  const p = person(i, 'seeker');
  const reason = p.student ? `my studies at ${p.cv[0].place}` : `a new job as ${/^[AEIOU]/.test(p.occupation) ? 'an' : 'a'} ${p.occupation.toLowerCase()}`;
  const hobby = p.interests.slice(0, 2).map((x) => INTERESTS_TEXT[x]);
  const bio = [pick(SEEKER_OPEN).replace('{city}', p.place.city).replace('{reason}', reason),
    `${hobby[0][0].toUpperCase()}${hobby[0].slice(1)} and ${hobby[1]}.`, pick(SEEKER_CLOSE)].join(' ');
  const [lo, hi] = p.place.rent;
  return {
    role: 'seeker', name: p.name, age: p.age, gender: p.gender, city: p.place.city, occupation: p.occupation, photo: p.photo,
    bio, languages: p.languages, interests: p.interests, lifestyle: p.lifestyle, cv: p.cv,
    seeker: {
      budgetMax: Math.round(int(lo + 40, hi + 60) / 10) * 10,
      moveIn: futureDate(),
      stay: p.student && chance(0.25) ? 'semester' : chance(0.1) ? 'short' : 'long',
      districts: chance(0.7) ? some(p.place.districts, 1, 3).join(', ') : `Anywhere with a good ${p.place.transit.replace(/^an? /, '')} connection`,
    },
  };
}

function host(i) {
  const p = person(i, 'host');
  const flatmates = int(1, 4);
  const district = pick(p.place.districts);
  const [lo, hi] = p.place.rent;
  const size = int(10, 24);
  const rent = Math.round((int(lo, hi) + (size - 15) * 8) / 5) * 5;
  const amenities = some(AMENITIES, 3, 6).filter((a) => a !== 'Near U-Bahn' || p.place.city === 'Wien');
  const hobby = INTERESTS_TEXT[p.interests[0]];
  const bio = [pick(HOST_OPEN).replace('{n}', flatmates + 1), `I am ${p.name}, ${p.student ? 'I study ' + p.cv[0].title.replace(/^\w+ /, '') + ' at ' + p.cv[0].place : 'I work as ' + (/^[AEIOU]/.test(p.occupation) ? 'an ' : 'a ') + p.occupation.toLowerCase()}, and ${hobby}.`, pick(HOST_CLOSE)].join(' ');
  const desc = some(ROOM_DESC, 2, 3).join(' ').replace('{transit}', p.place.transit);
  const wall = pick(['#f3e3c8', '#e8ecdf', '#dfe7e3', '#f6d9c5', '#e3eef2', '#efe1e1', '#fbe9c0', '#ece4f1', '#e6ecd9', '#f1ece2']);
  const floor = pick(['#c99a6b', '#b98b5e', '#a98467', '#b07d56', '#9c7a5b', '#a5795a', '#b08968']);
  const room = () => roomArt({ wall, floor, bed: pick(['#d8572a', '#3d6b8c', '#52796f', '#e76f51', '#bc4b51', '#6d597a', '#023047', '#3d405b', '#588157']), accent: pick(BG), night: chance(0.25) });
  return {
    role: 'host', name: p.name, age: p.age, gender: p.gender, city: p.place.city, occupation: p.occupation, photo: p.photo,
    bio, languages: p.languages, interests: p.interests, lifestyle: p.lifestyle, cv: p.cv,
    listing: {
      title: `${pick(ROOM_ADJ)} ${pick(ROOM_FEAT)} in ${district.replace(/^\d{4} /, '')}`,
      rent, size, district, availableFrom: futureDate(), flatmates, description: desc, amenities,
      photos: chance(0.45) ? [room(), room()] : [room()],
    },
  };
}

export function generatedProfiles() {
  const out = [];
  for (let i = 0; i < 100; i++) {
    const u = i % 2 === 0 ? host(i) : seeker(i);
    u.email = `demo${i + 1}@demo.zamm`;
    if (chance(0.45)) { u.autoLike = true; u.greeting = pick(GREETINGS); }
    out.push(u);
  }
  return out;
}
