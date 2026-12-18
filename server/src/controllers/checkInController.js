const Event = require('../models/Event');
const Registration = require('../models/Registration');
const AppError = require('../utils/AppError');
const { getOwnedEvent, escapeRegex, csvCell } = require('../utils/helpers');

const TICKET_PATTERN = /^EP-[0-9A-F]{32}$/;

// POST /api/events/:id/check-in  { ticketCode }
//
// The ticket is marked as used with ONE atomic update whose condition is
// "this ticket, for this event, confirmed, and NOT yet checked in". If the same
// QR code is scanned twice (even on two phones at once), only the first
// update matches; the second gets a clear "already checked in" response.
async function checkIn(req, res) {
  const event = await getOwnedEvent(req.params.id, req.user);
  if (event.status === 'cancelled') throw new AppError('This event has been cancelled', 400);

  const ticketCode = String(req.body.ticketCode || '').trim().toUpperCase();
  if (!TICKET_PATTERN.test(ticketCode)) {
    throw new AppError("This isn't a valid EventPass ticket", 404, { reason: 'INVALID' });
  }

  const now = new Date();
  const admitted = await Registration.findOneAndUpdate(
    { ticketCode, event: event._id, status: 'confirmed', checkedInAt: null },
    { $set: { checkedInAt: now, checkedInBy: req.user._id } },
    { returnDocument: 'after' }
  ).populate('user', 'name email');

  if (admitted) {
    const updated = await Event.findByIdAndUpdate(
      event._id,
      { $inc: { checkedInCount: 1 } },
      { returnDocument: 'after' }
    );
    return res.json({
      result: 'ADMITTED',
      message: 'Entry allowed',
      attendee: { name: admitted.user.name, email: admitted.user.email },
      registrationId: admitted._id,
      checkedInAt: admitted.checkedInAt,
      stats: { checkedIn: updated.checkedInCount, registered: updated.registeredCount },
    });
  }

  // Not admitted: work out exactly why, so the volunteer at the gate knows what to say.
  const ticket = await Registration.findOne({ ticketCode })
    .populate('user', 'name email')
    .populate('checkedInBy', 'name');

  if (!ticket) {
    throw new AppError('Ticket not found', 404, { reason: 'INVALID' });
  }
  if (!ticket.event.equals(event._id)) {
    throw new AppError('This ticket is for a different event', 400, { reason: 'WRONG_EVENT' });
  }
  if (ticket.status === 'cancelled') {
    throw new AppError('This ticket was cancelled', 409, {
      reason: 'CANCELLED',
      attendee: { name: ticket.user.name, email: ticket.user.email },
    });
  }
  throw new AppError('Already checked in', 409, {
    reason: 'ALREADY_CHECKED_IN',
    attendee: { name: ticket.user.name, email: ticket.user.email },
    checkedInAt: ticket.checkedInAt,
    checkedInBy: ticket.checkedInBy ? ticket.checkedInBy.name : null,
  });
}

// DELETE /api/events/:id/check-in/:registrationId  -> undo a mistaken check-in
async function undoCheckIn(req, res) {
  const event = await getOwnedEvent(req.params.id, req.user);

  const registration = await Registration.findOneAndUpdate(
    { _id: req.params.registrationId, event: event._id, checkedInAt: { $ne: null } },
    { $set: { checkedInAt: null, checkedInBy: null } },
    { returnDocument: 'after' }
  );
  if (!registration) throw new AppError('This attendee is not checked in', 404);

  await Event.updateOne({ _id: event._id, checkedInCount: { $gt: 0 } }, { $inc: { checkedInCount: -1 } });
  res.json({ message: 'Check-in undone' });
}

// Shared by the attendee list and the CSV export.
async function findAttendees(event, { q, filter }) {
  const query = { event: event._id, status: 'confirmed' };
  if (filter === 'checked-in') query.checkedInAt = { $ne: null };
  if (filter === 'pending') query.checkedInAt = null;

  const registrations = await Registration.find(query)
    .populate('user', 'name email')
    .sort({ createdAt: 1 });

  let attendees = registrations
    .filter((r) => r.user)
    .map((r) => ({
      id: r._id,
      name: r.user.name,
      email: r.user.email,
      ticketCode: r.ticketCode,
      registeredAt: r.createdAt,
      checkedInAt: r.checkedInAt,
    }));

  if (q && q.trim()) {
    const pattern = new RegExp(escapeRegex(q.trim()), 'i');
    attendees = attendees.filter((a) => pattern.test(a.name) || pattern.test(a.email));
  }
  return attendees;
}

// GET /api/events/:id/attendees?q=&filter=all|checked-in|pending
async function listAttendees(req, res) {
  const event = await getOwnedEvent(req.params.id, req.user);
  const attendees = await findAttendees(event, req.query);

  const recentCheckIns = await Registration.find({ event: event._id, checkedInAt: { $ne: null } })
    .sort({ checkedInAt: -1 })
    .limit(8)
    .populate('user', 'name');

  res.json({
    event,
    stats: {
      capacity: event.capacity,
      registered: event.registeredCount,
      checkedIn: event.checkedInCount,
      seatsLeft: Math.max(event.capacity - event.registeredCount, 0),
    },
    attendees,
    recentCheckIns: recentCheckIns
      .filter((r) => r.user)
      .map((r) => ({ id: r._id, name: r.user.name, checkedInAt: r.checkedInAt })),
  });
}

// GET /api/events/:id/attendees/export -> CSV download
async function exportAttendees(req, res) {
  const event = await getOwnedEvent(req.params.id, req.user);
  const attendees = await findAttendees(event, req.query);

  const header = ['Name', 'Email', 'Ticket code', 'Registered at', 'Checked in at'];
  const rows = attendees.map((a) => [
    a.name,
    a.email,
    a.ticketCode,
    a.registeredAt.toISOString(),
    a.checkedInAt ? a.checkedInAt.toISOString() : '',
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');

  const safeName = event.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName || 'event'}-attendees.csv"`);
  res.send(`\uFEFF${csv}`); // BOM so Excel opens names in any language correctly
}

module.exports = { checkIn, undoCheckIn, listAttendees, exportAttendees };
