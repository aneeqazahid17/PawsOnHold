const express = require('express');
const Pet = require('../models/Pet');
const Match = require('../models/Match');
const { requireAuth } = require('../middleware/auth');
const { findCaregiversForPet, findPetsForCaregiver } = require('../utils/matching');

const router = express.Router();

// GET /api/dashboard -> the automatic matches for the logged-in user (caregivers for owners, pets for caregivers)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const me = req.user;
    if (me.role === 'owner') {
      const pet = await Pet.findOne({ owner: me._id });
      if (!pet) return res.status(404).json({ error: 'No pet profile found.' });
      const [caregivers, links] = await Promise.all([findCaregiversForPet(pet), Match.find({ owner: me._id })]);
      const byCaregiver = new Map(links.map((m) => [m.caregiver.toString(), m]));
      return res.json({
        role: 'owner',
        criteria: { dateFrom: pet.dateFrom, dateTo: pet.dateTo, petType: pet.type, petName: pet.name },
        cards: caregivers.map((c) => {
          const link = byCaregiver.get(c._id.toString());
          return {
            id: c._id, name: c.fullName, photo: c.photo, homeType: c.homeType, experienceYears: c.experienceYears,
            availFrom: c.availFrom, availTo: c.availTo,
            selected: !!link?.ownerSelected, theySelectedYou: !!link?.caregiverSelected,
          };
        }),
      });
    }

    const pets = await findPetsForCaregiver(me);
    const links = await Match.find({ caregiver: me._id });
    const byOwner = new Map(links.map((m) => [m.owner.toString(), m]));
    res.json({
      role: 'caregiver',
      criteria: { dateFrom: me.availFrom, dateTo: me.availTo, preferredPetTypes: me.preferredPetTypes },
      cards: pets.map((p) => {
        const link = byOwner.get(p.owner.toString());
        return {
          id: p.owner, // the owner's user id is what gets selected
          petName: p.name, petType: p.type, petAge: p.age, photo: p.photo,
          dateFrom: p.dateFrom, dateTo: p.dateTo,
          careNotes: [p.diet, p.medicalNotes, p.behaviourNotes].filter(Boolean).join(' · '),
          selected: !!link?.caregiverSelected, theySelectedYou: !!link?.ownerSelected,
        };
      }),
    });
  } catch (err) { next(err); }
});

module.exports = router;
