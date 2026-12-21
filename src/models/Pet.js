const mongoose = require('mongoose');
const { PET_TYPES } = require('./User');

// Each owner has one pet profile. "owner" is a reference to the User collection.
const petSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    type: { type: String, enum: PET_TYPES, required: true },
    age: { type: Number, required: true, min: 0, max: 60 },
    dateFrom: { type: Date, required: true },
    dateTo: { type: Date, required: true },
    diet: { type: String, trim: true, maxlength: 300, default: '' },
    medicalNotes: { type: String, trim: true, maxlength: 500, default: '' },
    behaviourNotes: { type: String, trim: true, maxlength: 500, default: '' },
    photo: { type: String, default: '' },
  },
  { timestamps: true }
);

petSchema.index({ type: 1, dateFrom: 1, dateTo: 1 }); // speeds up the caregiver matching query

module.exports = mongoose.model('Pet', petSchema);
