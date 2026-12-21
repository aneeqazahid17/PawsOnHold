// Loads demo data so the dashboards are not empty:  npm run seed
// Only touches accounts whose email starts with "seed." or "demo." - it never wipes real users.
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const User = require('../src/models/User');
const Pet = require('../src/models/Pet');
const Match = require('../src/models/Match');
const Message = require('../src/models/Message');

// Dates are relative to today so the demo data never goes stale.
const D = (daysFromToday) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + daysFromToday); return d; };
const PASSWORD = 'Demo1234';

// Caregivers use the sample people from the wireframes. All are free 20-31 Dec.
const caregivers = [
  ['Ayesha Mobeen', 'hostel room', 2], ['Sara Fawad', 'hostel room', 1], ['Aneeqa Zahid', 'apartment', 2],
  ['Sukaina Nasir', 'hostel room', 5], ['Haqiq Azeem', 'house with yard', 4], ['Zia Khan', 'hostel room', 7],
];
const pets = [
  ['Milo', 'cat', 2, 'Feed twice daily', ''], ['Bruno', 'dog', 1, 'Walk every morning', ''],
  ['Coco', 'cat', 3, '', 'Needs medication'], ['Lily', 'dog', 5, '', 'Gentle with kids'],
  ['Max', 'cat', 3, 'Walk every morning', ''], ['Kiwi', 'dog', 4, 'Feed twice daily', ''],
];

(async () => {
  await mongoose.connect(config.mongoUri);
  const old = await User.find({ email: /^(seed|demo)\./ }).select('_id');
  const ids = old.map((u) => u._id);
  const oldMatches = await Match.find({ $or: [{ owner: { $in: ids } }, { caregiver: { $in: ids } }] }).select('_id');
  await Message.deleteMany({ match: { $in: oldMatches.map((m) => m._id) } });
  await Match.deleteMany({ _id: { $in: oldMatches.map((m) => m._id) } });
  await Pet.deleteMany({ owner: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const cg = [];
  for (const [i, [name, home, years]] of caregivers.entries()) {
    cg.push(await User.create({
      role: 'caregiver', fullName: name, email: `seed.caregiver${i + 1}@nust.edu.pk`, phone: `0300-100000${i + 1}`, passwordHash,
      availFrom: D(0), availTo: D(14), homeType: home, experienceYears: years, preferredPetTypes: ['cat', 'dog'],
    }));
  }
  for (const [i, [name, type, age, diet, med]] of pets.entries()) {
    const o = await User.create({
      role: 'owner', fullName: `Seed Owner ${i + 1}`, email: `seed.owner${i + 1}@nust.edu.pk`, phone: `0300-200000${i + 1}`, passwordHash,
    });
    await Pet.create({ owner: o._id, name, type, age, dateFrom: D(2), dateTo: D(6), diet, medicalNotes: med });
  }

  // Two demo logins
  const demoOwner = await User.create({ role: 'owner', fullName: 'Demo Owner', email: 'demo.owner@nust.edu.pk', phone: '0300-3000001', passwordHash });
  const demoPet = await Pet.create({ owner: demoOwner._id, name: 'Biscuit', type: 'cat', age: 2, dateFrom: D(2), dateTo: D(6), diet: 'Feed twice daily', behaviourNotes: 'Shy at first' });
  await User.create({
    role: 'caregiver', fullName: 'Demo Caregiver', email: 'demo.caregiver@nust.edu.pk', phone: '0300-3000002', passwordHash,
    availFrom: D(0), availTo: D(14), homeType: 'hostel room', experienceYears: 3, preferredPetTypes: ['cat', 'dog'],
  });
  // Sara has already picked the demo owner, so when the demo owner picks Sara the match (and chat) unlocks.
  await Match.create({ owner: demoOwner._id, caregiver: cg[1]._id, pet: demoPet._id, caregiverSelected: true });

  console.log('Seed data loaded. Demo logins (password for all: ' + PASSWORD + '):');
  console.log('  owner:     demo.owner@nust.edu.pk');
  console.log('  caregiver: demo.caregiver@nust.edu.pk');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
