const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { generateTicketCode } = require('../models/Registration');
const AppError = require('../utils/AppError');

const EVENT_FIELDS = 'title venue startsAt endsAt category status organizer';

// Gives one seat back (used when we reserved a seat but then couldn't create the ticket).
function releaseSeat(eventId) {
  return Event.updateOne({ _id: eventId, registeredCount: { $gt: 0 } }, { $inc: { registeredCount: -1 } });
}

// POST /api/events/:id/register
//
// How overbooking is prevented:
// 1. The seat is reserved with ONE atomic update: "add 1 to registeredCount,
//    but only if registeredCount is still below capacity". MongoDB runs this
//    condition + increment as a single operation, so if 50 people press
//    "Register" for the last seat at the same moment, exactly one update matches.
// 2. Only after a seat is secured do we create the ticket. If that fails
//    (e.g. the same user double-clicked), the seat is released again.
async function registerForEvent(req, res) {
  const event = await Event.findById(req.params.id);
  if (!event) throw new AppError('Event not found', 404);
  if (event.status === 'cancelled') throw new AppError('This event has been cancelled', 400);
  if (event.endsAt < new Date()) throw new AppError('This event has already ended', 400);
  if (event.organizer.equals(req.user._id)) {
    throw new AppError("You're the organiser of this event, so you don't need a ticket", 400);
  }

  const existing = await Registration.findOne({ event: event._id, user: req.user._id });
  if (existing && existing.status === 'confirmed') {
    throw new AppError("You're already registered for this event", 409, {
      registrationId: existing._id,
    });
  }

  // Step 1: atomically reserve a seat.
  const reserved = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: 'published',
      capacity: event.capacity, // guards against a capacity edit landing at the same time
      registeredCount: { $lt: event.capacity },
    },
    { $inc: { registeredCount: 1 } },
    { returnDocument: 'after' }
  );
  if (!reserved) {
    throw new AppError('Sorry, this event is sold out', 409, { reason: 'SOLD_OUT' });
  }

  // Step 2: create (or re-activate) the ticket.
  let registration;
  try {
    if (existing) {
      registration = await Registration.findOneAndUpdate(
        { _id: existing._id, status: 'cancelled' },
        {
          $set: {
            status: 'confirmed',
            ticketCode: generateTicketCode(), // old QR codes stop working
            checkedInAt: null,
            checkedInBy: null,
          },
        },
        { returnDocument: 'after' }
      );
      if (!registration) throw new AppError("You're already registered for this event", 409);
    } else {
      registration = await Registration.create({ event: event._id, user: req.user._id });
    }
  } catch (err) {
    await releaseSeat(event._id);
    if (err.code === 11000) throw new AppError("You're already registered for this event", 409);
    throw err;
  }

  await registration.populate('event', EVENT_FIELDS);
  res.status(201).json({ registration, seatsLeft: reserved.capacity - reserved.registeredCount });
}

// DELETE /api/events/:id/register  -> cancel my registration and free the seat
async function cancelRegistration(req, res) {
  const event = await Event.findById(req.params.id);
  if (!event) throw new AppError('Event not found', 404);
  if (event.startsAt < new Date()) {
    throw new AppError('This event has already started, so the registration can no longer be cancelled', 400);
  }

  // Only a confirmed ticket that hasn't been used can be cancelled; the
  // condition and the change happen in one atomic step.
  const registration = await Registration.findOneAndUpdate(
    { event: event._id, user: req.user._id, status: 'confirmed', checkedInAt: null },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );

  if (!registration) {
    const current = await Registration.findOne({ event: event._id, user: req.user._id });
    if (current && current.checkedInAt) throw new AppError('This ticket has already been used', 400);
    throw new AppError("You're not registered for this event", 404);
  }

  await releaseSeat(event._id);
  res.json({ message: 'Registration cancelled', registration });
}

// GET /api/tickets  -> my tickets, upcoming first
async function myTickets(req, res) {
  const registrations = await Registration.find({ user: req.user._id, status: 'confirmed' })
    .populate('event', EVENT_FIELDS)
    .sort({ createdAt: -1 });

  const now = new Date();
  const withEvent = registrations.filter((r) => r.event); // skip tickets whose event was deleted
  const upcoming = withEvent
    .filter((r) => r.event.endsAt >= now)
    .sort((a, b) => a.event.startsAt - b.event.startsAt);
  const past = withEvent
    .filter((r) => r.event.endsAt < now)
    .sort((a, b) => b.event.startsAt - a.event.startsAt);

  res.json({ upcoming, past });
}

// GET /api/tickets/:id  -> one ticket (only its owner can see it)
async function getTicket(req, res) {
  const registration = await Registration.findOne({ _id: req.params.id, user: req.user._id })
    .populate({ path: 'event', select: EVENT_FIELDS, populate: { path: 'organizer', select: 'name' } })
    .populate('user', 'name email');

  if (!registration) throw new AppError('Ticket not found', 404);
  res.json({ registration });
}

module.exports = { registerForEvent, cancelRegistration, myTickets, getTicket };
