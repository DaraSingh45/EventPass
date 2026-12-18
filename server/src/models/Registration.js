const crypto = require('crypto');
const mongoose = require('mongoose');

// 128 random bits, hex encoded. The QR code contains only this value, so it is
// impossible to guess another person's ticket and it reveals no personal data.
function generateTicketCode() {
  return `EP-${crypto.randomBytes(16).toString('hex').toUpperCase()}`;
}

const registrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ticketCode: { type: String, required: true, unique: true, default: generateTicketCode },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    checkedInAt: { type: Date, default: null },
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// One registration document per user per event. A cancelled registration is
// re-activated (with a fresh ticket code) instead of creating a duplicate.
registrationSchema.index({ event: 1, user: 1 }, { unique: true });
registrationSchema.index({ event: 1, checkedInAt: -1 });

module.exports = mongoose.model('Registration', registrationSchema);
module.exports.generateTicketCode = generateTicketCode;
