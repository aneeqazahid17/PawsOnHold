const mongoose = require('mongoose');

// A Match document records the "select" clicks between one owner and one caregiver.
// When BOTH sides have selected, it becomes a real match: contact details and chat unlock.
const matchSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    caregiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: true },
    ownerSelected: { type: Boolean, default: false },
    caregiverSelected: { type: Boolean, default: false },
  },
  { timestamps: true }
);

matchSchema.index({ owner: 1, caregiver: 1 }, { unique: true });
matchSchema.virtual('isMutual').get(function () {
  return this.ownerSelected && this.caregiverSelected;
});

module.exports = mongoose.model('Match', matchSchema);
