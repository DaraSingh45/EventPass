const Event = require('../models/Event');
const AppError = require('./AppError');

// Escapes user input before it is used inside a RegExp, so a search for
// "c++" or ".*" is treated as plain text (prevents ReDoS / regex injection).
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Loads an event and checks that the logged-in user organises it.
async function getOwnedEvent(eventId, user) {
  const event = await Event.findById(eventId);
  if (!event) throw new AppError('Event not found', 404);
  if (!event.organizer.equals(user._id)) {
    throw new AppError('Only the organiser of this event can do this', 403);
  }
  return event;
}

// Makes one CSV cell safe: quotes it, and neutralises values that spreadsheet
// apps would run as formulas (CSV injection), e.g. "=HYPERLINK(...)".
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

module.exports = { escapeRegex, getOwnedEvent, csvCell };
