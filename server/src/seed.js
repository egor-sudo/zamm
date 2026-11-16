// Demo data: fictional people and flats so the app is not empty on first start.
// Users with a greeting like you back immediately and send a greeting, which
// makes the match + chat flow easy to demonstrate. Password for all: demo1234
import bcrypt from 'bcryptjs';
import { db, uid, saveNow } from './db.js';
import { personArt, roomArt } from './art.js';
import { generatedProfiles } from './generated.js';
import { enrichDemo } from './demo-extras.js';

const life = (smoker, pets, cleanliness, schedule, social) => ({ smoker, pets, cleanliness, schedule, social });
const P = (bg, shirt, skin, hair, extra = {}) => personArt({ bg, shirt, skin, hair, ...extra });
const R = (wall, floor, bed, accent, night = false) => roomArt({ wall, floor, bed, accent, night });

const hosts = [
  { name: 'Lena', age: 24, gender: 'female', city: 'Wien', occupation: 'Architecture student, TU Wien',
    photo: P('#e9c46a', '#264653', '#f1c7a5', '#5a3825', { long: true }),
    bio: 'We are three students in a bright Altbau flat. Sunday means shared brunch, the rest of the week everyone does their thing.',
    languages: ['German', 'English'], interests: ['Cooking', 'Bouldering', 'Film', 'Plants'], lifestyle: life(false, false, 4, 'flex', 'balanced'),
    cv: [{ title: 'MSc Architecture', place: 'TU Wien', from: '2024', to: 'now' }, { title: 'Working student', place: 'Studio Praxmarer', from: '2023', to: 'now' }],
    listing: { title: 'Sunny Altbau room near Neubaugasse', rent: 540, size: 18, district: '1070 Neubau', availableFrom: '2027-01-01', flatmates: 2,
      description: 'High ceilings, herringbone parquet and a big double window facing the courtyard. Shared kitchen with a huge table, U3 is three minutes away.',
      amenities: ['Furnished', 'Washing machine', 'Dishwasher', 'Near U-Bahn', 'Internet included'],
      photos: [R('#f3e3c8', '#c99a6b', '#d8572a', '#e9c46a'), R('#e8ecdf', '#b98b5e', '#3d6b8c', '#d8572a', true)] },
    greeting: 'Hi! Nice that we matched. Want to come by for a coffee and see the room this week?' },
  { name: 'Matthias', age: 28, gender: 'male', city: 'Wien', occupation: 'Software developer',
    photo: P('#84a98c', '#f4f1de', '#e0ac84', '#2b2118', { glasses: true }),
    bio: 'Two working people, calm flat. I work from home twice a week, so a considerate flatmate would be great.',
    languages: ['German', 'English', 'Italian'], interests: ['Cycling', 'Board games', 'Coffee', 'Hiking'], lifestyle: life(false, false, 5, 'early', 'quiet'),
    cv: [{ title: 'Backend developer', place: 'Fintech start-up, Wien', from: '2022', to: 'now' }, { title: 'BSc Computer Science', place: 'Uni Wien', from: '2017', to: '2021' }],
    listing: { title: 'Quiet room with balcony in Leopoldstadt', rent: 620, size: 16, district: '1020 Leopoldstadt', availableFrom: '2026-12-15', flatmates: 1,
      description: 'Renovated flat on the 4th floor with a lift. Your room opens onto a small balcony. Prater and Donaukanal are around the corner.',
      amenities: ['Balcony', 'Elevator', 'Dishwasher', 'Washing machine', 'Bike storage'],
      photos: [R('#dfe7e3', '#a98467', '#52796f', '#f2b544')] },
    greeting: 'Servus! Thanks for the like. When would you want to move in?' },
  { name: 'Sophie', age: 22, gender: 'female', city: 'Graz', occupation: 'Psychology student, Uni Graz',
    photo: P('#f4a261', '#fffdf8', '#f1c7a5', '#c98b3d', { long: true }),
    bio: 'Lively four-person WG looking for number four. We cook together a lot and sometimes host flat parties.',
    languages: ['German', 'English', 'Spanish'], interests: ['Cooking', 'Music', 'Yoga', 'Travel'], lifestyle: life(false, true, 3, 'night', 'party'),
    cv: [{ title: 'BSc Psychology', place: 'Uni Graz', from: '2023', to: 'now' }],
    listing: { title: 'Room in a cheerful WG by Lendplatz', rent: 410, size: 14, district: 'Lend', availableFrom: '2027-02-01', flatmates: 3,
      description: 'Colourful flat above the farmers market. We have a cat called Knödel. Tram stop in front of the house.',
      amenities: ['Furnished', 'Washing machine', 'Garden', 'Internet included'],
      photos: [R('#f6d9c5', '#b07d56', '#e76f51', '#2a9d8f')] },
    greeting: 'Hey hey! Knödel the cat approves. Tell us a bit about you?' },
  { name: 'David', age: 26, gender: 'male', city: 'Innsbruck', occupation: 'PhD student, geology',
    photo: P('#8ecae6', '#bc4b51', '#d9a074', '#3b2a20'),
    bio: 'Mountain people. If the weather is good, the flat is empty. Looking for someone who likes the outdoors as much as we do.',
    languages: ['German', 'English'], interests: ['Skiing', 'Hiking', 'Bouldering', 'Photography'], lifestyle: life(false, false, 3, 'early', 'balanced'),
    cv: [{ title: 'PhD candidate', place: 'Uni Innsbruck', from: '2024', to: 'now' }, { title: 'MSc Earth Sciences', place: 'Uni Innsbruck', from: '2021', to: '2024' }],
    listing: { title: 'Room with Nordkette view', rent: 590, size: 15, district: 'Wilten', availableFrom: '2027-01-15', flatmates: 2,
      description: 'You see the mountains from your desk. Ski storage in the cellar, ten minutes by bike to the university.',
      amenities: ['Balcony', 'Bike storage', 'Washing machine', 'Furnished'],
      photos: [R('#e3eef2', '#9c7a5b', '#bc4b51', '#8ecae6')] },
    greeting: 'Griaß di! Do you ski or board?' },
  { name: 'Hannah', age: 25, gender: 'female', city: 'Salzburg', occupation: 'Musician, Mozarteum',
    photo: P('#b56576', '#f8edeb', '#f1c7a5', '#1f1a17', { long: true }),
    bio: 'I practise the cello at home (daytime only, promise). Looking for a relaxed flatmate who does not mind music.',
    languages: ['German', 'English', 'French'], interests: ['Music', 'Art', 'Film', 'Baking'], lifestyle: life(false, false, 4, 'night', 'quiet'),
    cv: [{ title: 'MA Cello', place: 'Universität Mozarteum', from: '2024', to: 'now' }],
    listing: { title: 'Room in two-person flat near the Salzach', rent: 560, size: 17, district: 'Andräviertel', availableFrom: '2026-12-01', flatmates: 1,
      description: 'Old building with thick walls, wooden floors and a little reading corner in the hallway. Five minutes on foot to the old town.',
      amenities: ['Dishwasher', 'Washing machine', 'Internet included'],
      photos: [R('#efe1e1', '#a5795a', '#6d597a', '#b56576', true)] } },
  { name: 'Felix', age: 23, gender: 'male', city: 'Linz', occupation: 'Mechatronics student, JKU',
    photo: P('#ffb703', '#023047', '#e0ac84', '#7a4a21'),
    bio: 'Big five-person WG close to campus. PlayStation in the living room, a shared cleaning plan that actually works.',
    languages: ['German', 'English'], interests: ['Gaming', 'Football', 'Cooking', 'Tech'], lifestyle: life(true, false, 3, 'night', 'party'),
    cv: [{ title: 'BSc Mechatronics', place: 'JKU Linz', from: '2022', to: 'now' }],
    listing: { title: 'Affordable room close to JKU', rent: 360, size: 13, district: 'Urfahr', availableFrom: '2027-03-01', flatmates: 4,
      description: 'Not the biggest room but the cheapest you will find near campus. Large shared living room and a garden with a grill.',
      amenities: ['Garden', 'Washing machine', 'Bike storage', 'Furnished'],
      photos: [R('#fbe9c0', '#b08968', '#023047', '#ffb703')] },
    greeting: 'Servas! FIFA or Mario Kart?' },
  { name: 'Amira', age: 27, gender: 'female', city: 'Wien', occupation: 'UX designer',
    photo: P('#cdb4db', '#3d405b', '#c68e63', '#1f1a17', { long: true, glasses: true }),
    bio: 'International flat, we mostly speak English at home. Vegetarian kitchen, lots of plants, zero drama.',
    languages: ['English', 'German', 'Arabic'], interests: ['Art', 'Plants', 'Yoga', 'Travel', 'Coffee'], lifestyle: life(false, false, 4, 'flex', 'balanced'),
    cv: [{ title: 'UX designer', place: 'Agency, Wien', from: '2023', to: 'now' }, { title: 'BA Design', place: 'FH Joanneum', from: '2018', to: '2022' }],
    listing: { title: 'Bright room in international WG, Ottakring', rent: 495, size: 15, district: '1160 Ottakring', availableFrom: '2027-01-01', flatmates: 2,
      description: 'Top-floor flat near Brunnenmarkt. Your room has a built-in wardrobe and morning sun.',
      amenities: ['Furnished', 'Elevator', 'Dishwasher', 'Near U-Bahn'],
      photos: [R('#ece4f1', '#a98467', '#3d405b', '#cdb4db')] },
    greeting: 'Hi there! Happy to show you the flat on a video call first if you are not in Vienna yet.' },
  { name: 'Jakob', age: 30, gender: 'male', city: 'Graz', occupation: 'Nurse',
    photo: P('#a3b18a', '#fffdf8', '#f1c7a5', '#8d5b2e'),
    bio: 'I work shifts, so the flat is often quiet during the day. Dog-friendly: Bruno the labrador lives here too.',
    languages: ['German', 'English'], interests: ['Hiking', 'Cooking', 'Dogs', 'Cycling'], lifestyle: life(false, true, 4, 'flex', 'quiet'),
    cv: [{ title: 'Registered nurse', place: 'LKH Graz', from: '2019', to: 'now' }],
    listing: { title: 'Large room with garden access, Geidorf', rent: 470, size: 20, district: 'Geidorf', availableFrom: '2026-12-01', flatmates: 1,
      description: 'Ground floor with direct garden access. The room is unfurnished and the biggest in the flat.',
      amenities: ['Garden', 'Washing machine', 'Dishwasher', 'Bike storage'],
      photos: [R('#e6ecd9', '#9c7a5b', '#588157', '#f2b544')] } },
];

const seekers = [
  { name: 'Jonas', age: 21, gender: 'male', city: 'Wien', occupation: 'Business student, WU Wien',
    photo: P('#90be6d', '#fffdf8', '#f1c7a5', '#6b4423'),
    bio: 'Moving from Vorarlberg for my bachelor. Tidy, easy-going, and I make a decent Käsespätzle.',
    languages: ['German', 'English'], interests: ['Football', 'Cooking', 'Skiing', 'Board games'], lifestyle: life(false, false, 4, 'early', 'balanced'),
    cv: [{ title: 'BSc Business & Economics', place: 'WU Wien', from: '2026', to: 'now' }, { title: 'Civil service', place: 'Rotes Kreuz Bregenz', from: '2025', to: '2026' }],
    seeker: { budgetMax: 560, moveIn: '2027-01-01', stay: 'long', districts: '2., 7., 9. district' },
    greeting: 'Hi! The room looks great. Is it still free?' },
  { name: 'Elif', age: 24, gender: 'female', city: 'Wien', occupation: 'Medical student, MedUni Wien',
    photo: P('#f28482', '#f7ede2', '#d9a074', '#1f1a17', { long: true }),
    bio: 'Long days at the hospital, so I mostly need a calm home. I love shared dinners on weekends.',
    languages: ['German', 'English', 'Turkish'], interests: ['Yoga', 'Baking', 'Film', 'Travel'], lifestyle: life(false, false, 5, 'early', 'quiet'),
    cv: [{ title: 'Human medicine', place: 'MedUni Wien', from: '2021', to: 'now' }],
    seeker: { budgetMax: 650, moveIn: '2026-12-15', stay: 'long', districts: 'Close to AKH' },
    greeting: 'Hello! I would love to see the flat. I am free after 6 pm most days.' },
  { name: 'Luca', age: 23, gender: 'male', city: 'Graz', occupation: 'Erasmus student from Bologna',
    photo: P('#577590', '#f9c74f', '#e0ac84', '#2b2118'),
    bio: 'In Graz for two semesters. I cook real carbonara and I am learning German, be patient with me.',
    languages: ['Italian', 'English', 'German'], interests: ['Cooking', 'Music', 'Football', 'Travel'], lifestyle: life(true, false, 3, 'night', 'party'),
    cv: [{ title: 'Erasmus, Mechanical Engineering', place: 'TU Graz', from: '2026', to: '2027' }],
    seeker: { budgetMax: 450, moveIn: '2027-02-01', stay: 'semester', districts: 'Anywhere near TU' },
    greeting: 'Ciao! Is the room available for two semesters?' },
  { name: 'Marie', age: 26, gender: 'female', city: 'Salzburg', occupation: 'Junior marketing manager',
    photo: P('#ffcad4', '#6d6875', '#f1c7a5', '#b5651d', { long: true, glasses: true }),
    bio: 'New job in Salzburg starting in December. I run in the mornings and read too many novels.',
    languages: ['German', 'English', 'French'], interests: ['Running', 'Art', 'Coffee', 'Hiking'], lifestyle: life(false, false, 4, 'early', 'balanced'),
    cv: [{ title: 'Junior marketing manager', place: 'Tourism company, Salzburg', from: '2026', to: 'now' }, { title: 'MA Communication', place: 'Uni Salzburg', from: '2022', to: '2024' }],
    seeker: { budgetMax: 600, moveIn: '2026-12-01', stay: 'long', districts: 'Central, near the river' } },
  { name: 'Tobias', age: 22, gender: 'male', city: 'Innsbruck', occupation: 'Sports science student',
    photo: P('#48cae4', '#03045e', '#f1c7a5', '#d4a35a'),
    bio: 'Came for the mountains, staying for the degree. I am out of the house by seven on powder days.',
    languages: ['German', 'English'], interests: ['Skiing', 'Bouldering', 'Hiking', 'Cycling'], lifestyle: life(false, false, 3, 'early', 'balanced'),
    cv: [{ title: 'BSc Sports Science', place: 'Uni Innsbruck', from: '2024', to: 'now' }],
    seeker: { budgetMax: 600, moveIn: '2027-01-15', stay: 'long', districts: 'Wilten, Pradl' },
    greeting: 'Hey! Nordkette view sounds unreal. Can I come by?' },
  { name: 'Nina', age: 20, gender: 'female', city: 'Linz', occupation: 'Art student, Kunstuni Linz',
    photo: P('#e07a5f', '#f4f1de', '#f1c7a5', '#3d2c2e', { long: true }),
    bio: 'I paint, I thrift, I own too many plants. Looking for a creative and open flat.',
    languages: ['German', 'English'], interests: ['Art', 'Plants', 'Music', 'Film'], lifestyle: life(true, true, 2, 'night', 'party'),
    cv: [{ title: 'BA Fine Arts', place: 'Kunstuniversität Linz', from: '2025', to: 'now' }],
    seeker: { budgetMax: 400, moveIn: '2027-03-01', stay: 'long', districts: 'Urfahr or centre' },
    greeting: 'Hi! Is a small studio corner in the room okay?' },
  { name: 'Arjun', age: 27, gender: 'male', city: 'Wien', occupation: 'Data scientist',
    photo: P('#2a9d8f', '#e9c46a', '#b0764f', '#1f1a17', { glasses: true }),
    bio: 'Relocating from Bangalore for work. Vegetarian, quiet, happy to share a good chai.',
    languages: ['English', 'Hindi', 'German'], interests: ['Cooking', 'Tech', 'Photography', 'Coffee'], lifestyle: life(false, false, 5, 'flex', 'quiet'),
    cv: [{ title: 'Data scientist', place: 'Energy company, Wien', from: '2026', to: 'now' }, { title: 'MSc Data Science', place: 'IISc Bangalore', from: '2021', to: '2023' }],
    seeker: { budgetMax: 700, moveIn: '2026-12-15', stay: 'long', districts: 'Good U-Bahn connection' },
    greeting: 'Hello! I am arriving in mid-December. Would a video viewing be possible?' },
  { name: 'Clara', age: 25, gender: 'female', city: 'Graz', occupation: 'Trainee teacher',
    photo: P('#f9c74f', '#577590', '#f1c7a5', '#7b3f00', { long: true }),
    bio: 'Starting my teaching year in Graz. I have a small, very polite dog called Mila.',
    languages: ['German', 'English'], interests: ['Dogs', 'Hiking', 'Baking', 'Board games'], lifestyle: life(false, true, 4, 'early', 'balanced'),
    cv: [{ title: 'Trainee teacher', place: 'BG/BRG Graz', from: '2026', to: 'now' }, { title: 'Teaching degree', place: 'Uni Graz', from: '2020', to: '2025' }],
    seeker: { budgetMax: 500, moveIn: '2026-12-01', stay: 'long', districts: 'Geidorf, St. Leonhard' },
    greeting: 'Hi! Mila and I would love to visit. Is a dog really okay?' },
];

// Adds every demo user that is not in the database yet (matched by e-mail),
// so new demo profiles also appear in an existing database.
export function seed() {
  const passwordHash = bcrypt.hashSync('demo1234', 10);
  const adminHash = bcrypt.hashSync('admin1234', 10);
  const known = new Set(db.users.map((u) => u.email));
  let added = 0;
  const add = (u) => {
    if (known.has(u.email)) return;
    db.users.push({
      id: uid(), passwordHash,
      seeker: null, listing: null,
      demo: true,
      createdAt: Date.now(),
      ...u,
      autoLike: u.autoLike ?? !!u.greeting,
    });
    added++;
  };
  const named = (role) => (u) => ({ ...u, role, email: `${u.name.toLowerCase()}@demo.zamm` });
  hosts.map(named('host')).forEach(add);
  seekers.map(named('seeker')).forEach(add);
  generatedProfiles().forEach(add);
  const enriched = enrichDemo(passwordHash, adminHash);
  if (!added && !enriched) return;
  saveNow();
  if (added) console.log(`Added ${added} demo users, ${db.users.length} users in total (demo password: demo1234, admin: admin@zamm.at / admin1234)`);
}
