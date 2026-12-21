const mongoose = require('mongoose');

const PET_TYPES = ['dog', 'cat', 'rabbit', 'turtle', 'parrot'];
const HOME_TYPES = ['hostel room', 'apartment', 'house with yard', 'other'];

// One collection for both roles. Caregiver-only fields stay empty for owners.
const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['owner', 'caregiver'], required: true },
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true }, // bcrypt hash, never the real password
    photo: { type: String, default: '' }, // path under /uploads

    // caregiver-only
    availFrom: Date,
    availTo: Date,
    homeType: { type: String, enum: HOME_TYPES },
    experienceYears: { type: Number, min: 0, max: 60 },
    preferredPetTypes: [{ type: String, enum: PET_TYPES }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
module.exports.PET_TYPES = PET_TYPES;
module.exports.HOME_TYPES = HOME_TYPES;
