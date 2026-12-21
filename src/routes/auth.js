const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Pet = require('../models/Pet');
const upload = require('../middleware/upload');
const v = require('../utils/validate');
const { requireAuth, setLoginCookie, clearLoginCookie } = require('../middleware/auth');

const router = express.Router();
const BCRYPT_ROUNDS = 10;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-1', BCRYPT_ROUNDS); // makes unknown-email logins take as long as real ones

const photoPath = (file) => (file ? '/uploads/' + file.filename : '');

function publicUser(u) {
  return { id: u._id, role: u.role, fullName: u.fullName };
}

// POST /api/auth/register/owner   (multipart/form-data: owner details + pet details + pet photo)
router.post('/register/owner', upload.single('photo'), async (req, res, next) => {
  try {
    const b = req.body;
    const errors = {};
    const data = {
      fullName: v.text(errors, b, 'fullName', 'Full name', { min: 2, max: 80 }),
      email: v.email(errors, b),
      phone: v.phone(errors, b),
      password: v.password(errors, b),
    };
    const pet = {
      name: v.text(errors, b, 'petName', 'Pet name', { max: 40 }),
      type: v.oneOf(errors, b, 'petType', 'pet type', v.PET_TYPES),
      age: v.number(errors, b, 'petAge', 'Pet age', { min: 0, max: 60 }),
      diet: v.text(errors, b, 'diet', 'Diet', { max: 300, required: false }),
      medicalNotes: v.text(errors, b, 'medicalNotes', 'Medical notes', { max: 500, required: false }),
      behaviourNotes: v.text(errors, b, 'behaviourNotes', 'Behaviour notes', { max: 500, required: false }),
    };
    const range = v.dateRange(errors, b, 'dateFrom', 'dateTo', 'Care');
    v.throwIfErrors(errors);

    const user = await User.create({
      role: 'owner', fullName: data.fullName, email: data.email, phone: data.phone,
      passwordHash: await bcrypt.hash(data.password, BCRYPT_ROUNDS),
    });
    try {
      await Pet.create({ ...pet, owner: user._id, dateFrom: range.from, dateTo: range.to, photo: photoPath(req.file) });
    } catch (e) {
      await User.deleteOne({ _id: user._id }); // keep the database consistent if the second insert fails
      throw e;
    }
    setLoginCookie(res, user);
    res.status(201).json({ user: publicUser(user), redirect: '/owner-dashboard.html' });
  } catch (err) { next(err); }
});

// POST /api/auth/register/caregiver   (multipart/form-data)
router.post('/register/caregiver', upload.single('photo'), async (req, res, next) => {
  try {
    const b = req.body;
    const errors = {};
    const data = {
      fullName: v.text(errors, b, 'fullName', 'Full name', { min: 2, max: 80 }),
      email: v.email(errors, b),
      phone: v.phone(errors, b),
      password: v.password(errors, b),
      homeType: v.oneOf(errors, b, 'homeType', 'type of home', v.HOME_TYPES),
      experienceYears: v.number(errors, b, 'experienceYears', 'Experience', { min: 0, max: 60 }),
      preferredPetTypes: v.petTypes(errors, b),
    };
    const range = v.dateRange(errors, b, 'availFrom', 'availTo', 'Availability');
    v.throwIfErrors(errors);

    const user = await User.create({
      role: 'caregiver', fullName: data.fullName, email: data.email, phone: data.phone,
      passwordHash: await bcrypt.hash(data.password, BCRYPT_ROUNDS),
      homeType: data.homeType, experienceYears: data.experienceYears, preferredPetTypes: data.preferredPetTypes,
      availFrom: range.from, availTo: range.to, photo: photoPath(req.file),
    });
    setLoginCookie(res, user);
    res.status(201).json({ user: publicUser(user), redirect: '/caregiver-dashboard.html' });
  } catch (err) { next(err); }
});

// POST /api/auth/login  (JSON)
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    // typeof checks stop objects like {"$ne": null} from reaching the database query
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ error: 'Enter your email and password.' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'Incorrect email or password.' }); // same message for both cases
    setLoginCookie(res, user);
    res.json({ user: publicUser(user), redirect: user.role === 'owner' ? '/owner-dashboard.html' : '/caregiver-dashboard.html' });
  } catch (err) { next(err); }
});

router.post('/logout', (req, res) => {
  clearLoginCookie(res);
  res.json({ ok: true });
});

// GET /api/auth/me  -> used by every page to decide which header to show
router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
