const express = require('express');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Pet = require('../models/Pet');
const Match = require('../models/Match');
const Message = require('../models/Message');
const config = require('../config');
const upload = require('../middleware/upload');
const v = require('../utils/validate');
const { requireAuth, clearLoginCookie } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const removeFile = (p) => {
  if (!p || !p.startsWith('/uploads/')) return;
  fs.unlink(path.join(config.uploadDir, path.basename(p)), () => {});
};

// GET /api/profile (READ)
router.get('/', async (req, res, next) => {
  try {
    const u = req.user;
    const out = { role: u.role, fullName: u.fullName, email: u.email, phone: u.phone, photo: u.photo };
    if (u.role === 'owner') out.pet = await Pet.findOne({ owner: u._id });
    else Object.assign(out, { availFrom: u.availFrom, availTo: u.availTo, homeType: u.homeType, experienceYears: u.experienceYears, preferredPetTypes: u.preferredPetTypes });
    res.json(out);
  } catch (err) { next(err); }
});

// PUT /api/profile (UPDATE) - email and password cannot be changed here
router.put('/', upload.single('photo'), async (req, res, next) => {
  try {
    const b = req.body;
    const u = req.user;
    const errors = {};
    u.fullName = v.text(errors, b, 'fullName', 'Full name', { min: 2, max: 80 });
    u.phone = v.phone(errors, b);

    if (u.role === 'owner') {
      const pet = await Pet.findOne({ owner: u._id });
      const petData = {
        name: v.text(errors, b, 'petName', 'Pet name', { max: 40 }),
        type: v.oneOf(errors, b, 'petType', 'pet type', v.PET_TYPES),
        age: v.number(errors, b, 'petAge', 'Pet age', { min: 0, max: 60 }),
        diet: v.text(errors, b, 'diet', 'Diet', { max: 300, required: false }),
        medicalNotes: v.text(errors, b, 'medicalNotes', 'Medical notes', { max: 500, required: false }),
        behaviourNotes: v.text(errors, b, 'behaviourNotes', 'Behaviour notes', { max: 500, required: false }),
      };
      const range = v.dateRange(errors, b, 'dateFrom', 'dateTo', 'Care');
      v.throwIfErrors(errors);
      Object.assign(pet, petData, { dateFrom: range.from, dateTo: range.to });
      if (req.file) { removeFile(pet.photo); pet.photo = '/uploads/' + req.file.filename; }
      await pet.save();
      // The pet's type/dates may have changed, so old selections may no longer fit: clear this owner's un-matched selections.
      await Match.deleteMany({ owner: u._id, caregiverSelected: false });
      await Match.updateMany({ owner: u._id, caregiverSelected: true }, { $set: { ownerSelected: false } });
    } else {
      u.homeType = v.oneOf(errors, b, 'homeType', 'type of home', v.HOME_TYPES);
      u.experienceYears = v.number(errors, b, 'experienceYears', 'Experience', { min: 0, max: 60 });
      u.preferredPetTypes = v.petTypes(errors, b);
      const range = v.dateRange(errors, b, 'availFrom', 'availTo', 'Availability');
      v.throwIfErrors(errors);
      u.availFrom = range.from; u.availTo = range.to;
      if (req.file) { removeFile(u.photo); u.photo = '/uploads/' + req.file.filename; }
      await Match.deleteMany({ caregiver: u._id, ownerSelected: false });
      await Match.updateMany({ caregiver: u._id, ownerSelected: true }, { $set: { caregiverSelected: false } });
    }
    v.throwIfErrors(errors);
    await u.save();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// DELETE /api/profile (DELETE) - needs the password again
router.delete('/', async (req, res, next) => {
  try {
    const password = req.body && req.body.password;
    if (typeof password !== 'string' || !password) return res.status(400).json({ error: 'Enter your password to delete your account.' });
    const full = await User.findById(req.user._id);
    if (!(await bcrypt.compare(password, full.passwordHash))) return res.status(401).json({ error: 'Incorrect password.' });

    const myMatches = await Match.find({ [full.role]: full._id }).select('_id');
    await Message.deleteMany({ match: { $in: myMatches.map((m) => m._id) } });
    await Match.deleteMany({ [full.role]: full._id });
    const pet = await Pet.findOneAndDelete({ owner: full._id });
    if (pet) removeFile(pet.photo);
    removeFile(full.photo);
    await User.deleteOne({ _id: full._id });
    clearLoginCookie(res);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
