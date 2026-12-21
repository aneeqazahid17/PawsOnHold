const express = require('express');
const mongoose = require('mongoose');
const Pet = require('../models/Pet');
const Match = require('../models/Match');
const Message = require('../models/Message');
const { requireAuth } = require('../middleware/auth');
const { findCaregiversForPet, findPetsForCaregiver } = require('../utils/matching');

const router = express.Router();
router.use(requireAuth);

const isId = (s) => typeof s === 'string' && mongoose.isValidObjectId(s) && /^[0-9a-f]{24}$/i.test(s);

// POST /api/matches/select  { targetIds: [ ...ids shown on my dashboard that I picked ] }
// Replaces my current selection with this list. A mutual selection becomes a match.
router.post('/select', async (req, res, next) => {
  try {
    const { targetIds } = req.body || {};
    if (!Array.isArray(targetIds) || targetIds.length > 100 || !targetIds.every(isId)) {
      return res.status(400).json({ error: 'Invalid selection.' });
    }
    const me = req.user;
    const isOwner = me.role === 'owner';

    // Work out who this user is ALLOWED to select (same rules as the dashboard), so edited requests cannot add strangers.
    let allowed; // Map of counterpart user id -> pet id
    if (isOwner) {
      const pet = await Pet.findOne({ owner: me._id });
      if (!pet) return res.status(404).json({ error: 'No pet profile found.' });
      const list = await findCaregiversForPet(pet);
      allowed = new Map(list.map((c) => [c._id.toString(), pet._id]));
    } else {
      const list = await findPetsForCaregiver(me);
      allowed = new Map(list.map((p) => [p.owner.toString(), p._id]));
    }
    const chosen = [...new Set(targetIds)];
    if (!chosen.every((id) => allowed.has(id))) return res.status(400).json({ error: 'You can only select profiles shown on your dashboard.' });

    const myFlag = isOwner ? 'ownerSelected' : 'caregiverSelected';
    const myKey = isOwner ? 'owner' : 'caregiver';
    const otherKey = isOwner ? 'caregiver' : 'owner';

    await Promise.all(chosen.map((id) =>
      Match.updateOne(
        { [myKey]: me._id, [otherKey]: id },
        { $set: { [myFlag]: true, pet: allowed.get(id) } },
        { upsert: true }
      )
    ));
    // Anything I selected before but did not send this time is un-selected.
    await Match.updateMany({ [myKey]: me._id, [otherKey]: { $nin: chosen }, [myFlag]: true }, { $set: { [myFlag]: false } });
    await Match.deleteMany({ ownerSelected: false, caregiverSelected: false });

    const newMatches = await Match.countDocuments({ [myKey]: me._id, [otherKey]: { $in: chosen }, ownerSelected: true, caregiverSelected: true });
    res.json({ saved: chosen.length, matches: newMatches });
  } catch (err) { next(err); }
});

// GET /api/matches -> only MUTUAL matches. This is the only place contact details are ever returned.
router.get('/', async (req, res, next) => {
  try {
    const me = req.user;
    const matches = await Match.find({
      [me.role]: me._id, ownerSelected: true, caregiverSelected: true,
    })
      .populate('owner', 'fullName email phone photo')
      .populate('caregiver', 'fullName email phone photo homeType')
      .populate('pet', 'name type age dateFrom dateTo diet medicalNotes behaviourNotes photo')
      .sort({ updatedAt: -1 });

    res.json({
      matches: matches.map((m) => {
        const other = me.role === 'owner' ? m.caregiver : m.owner;
        return {
          id: m._id,
          person: { name: other.fullName, email: other.email, phone: other.phone, photo: other.photo },
          pet: m.pet && { name: m.pet.name, type: m.pet.type, age: m.pet.age, dateFrom: m.pet.dateFrom, dateTo: m.pet.dateTo, photo: m.pet.photo },
        };
      }),
    });
  } catch (err) { next(err); }
});

// Finds a mutual match that the logged-in user belongs to, otherwise 404 (we do not reveal that it exists).
async function loadMyMatch(req, res) {
  if (!isId(req.params.id)) { res.status(404).json({ error: 'Match not found.' }); return null; }
  const match = await Match.findOne({
    _id: req.params.id, [req.user.role]: req.user._id, ownerSelected: true, caregiverSelected: true,
  });
  if (!match) res.status(404).json({ error: 'Match not found.' });
  return match;
}

// GET /api/matches/:id/messages
router.get('/:id/messages', async (req, res, next) => {
  try {
    const match = await loadMyMatch(req, res);
    if (!match) return;
    const messages = await Message.find({ match: match._id }).sort({ createdAt: -1 }).limit(100);
    res.json({
      messages: messages.reverse().map((m) => ({ id: m._id, text: m.text, mine: m.sender.equals(req.user._id), createdAt: m.createdAt })),
    });
  } catch (err) { next(err); }
});

// POST /api/matches/:id/messages  { text }
router.post('/:id/messages', async (req, res, next) => {
  try {
    const match = await loadMyMatch(req, res);
    if (!match) return;
    const text = req.body && req.body.text;
    if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Type a message first.' });
    if (text.trim().length > 500) return res.status(400).json({ error: 'Messages can be at most 500 characters.' });
    const msg = await Message.create({ match: match._id, sender: req.user._id, text });
    res.status(201).json({ message: { id: msg._id, text: msg.text, mine: true, createdAt: msg.createdAt } });
  } catch (err) { next(err); }
});

module.exports = router;
