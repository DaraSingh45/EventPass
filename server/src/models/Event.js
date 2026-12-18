const mongoose = require('mongoose');

const CATEGORIES = ['Tech', 'Cultural', 'Sports', 'Workshop', 'Seminar', 'Music', 'Other'];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 100 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, default: 'Other' },
    venue: { type: String, required: [true, 'Venue is required'], trim: true, maxlength: 120 },
    startsAt: { type: Date, required: [true, 'Start time is required'] },
    endsAt: { type: Date, required: [true, 'End time is required'] },
    capacity: { type: Number, required: true, min: 1, max: 100000 },
    // Kept in sync atomically with $inc on register/cancel. Storing it (instead of
    // counting registrations every time) is what lets us reserve a seat in ONE
    // atomic database operation and makes overbooking impossible.
    registeredCount: { type: Number, default: 0, min: 0 },
    checkedInCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['published', 'cancelled'], default: 'published' },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

eventSchema.index({ status: 1, startsAt: 1 });

eventSchema.virtual('seatsLeft').get(function seatsLeft() {
  return Math.max(this.capacity - this.registeredCount, 0);
});

eventSchema.virtual('isPast').get(function isPast() {
  return this.endsAt < new Date();
});

module.exports = mongoose.model('Event', eventSchema);
module.exports.CATEGORIES = CATEGORIES;
