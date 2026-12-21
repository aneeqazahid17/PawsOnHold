// The matching rules live here so the dashboard AND the "select" route use exactly the same logic.
// An owner's pet and a caregiver are a fit when:
//   1. the caregiver is free for the WHOLE period the owner needs (availFrom <= dateFrom and availTo >= dateTo)
//   2. the caregiver is happy to look after that type of pet
const User = require('../models/User');
const Pet = require('../models/Pet');

const PUBLIC_CAREGIVER_FIELDS = 'fullName photo homeType experienceYears availFrom availTo preferredPetTypes';

function findCaregiversForPet(pet) {
  return User.find({
    role: 'caregiver',
    availFrom: { $lte: pet.dateFrom },
    availTo: { $gte: pet.dateTo },
    preferredPetTypes: pet.type,
  })
    .select(PUBLIC_CAREGIVER_FIELDS)
    .sort({ experienceYears: -1, fullName: 1 });
}

function findPetsForCaregiver(caregiver) {
  return Pet.find({
    type: { $in: caregiver.preferredPetTypes },
    dateFrom: { $gte: caregiver.availFrom },
    dateTo: { $lte: caregiver.availTo },
  })
    .sort({ dateFrom: 1, name: 1 });
}

module.exports = { findCaregiversForPet, findPetsForCaregiver };
