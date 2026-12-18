const Event = require('../models/Event');
const Registration = require('../models/Registration');
const AppError = require('../utils/AppError');
const { escapeRegex, getOwnedEvent } = require('../utils/helpers');

const EDITABLE_FIELDS = ['title', 'description', 'category', 'venue', 'startsAt', 'endsAt', 'capacity'];

// GET /api/events?q=&category=&when=upcoming|past|all&page=1&limit=12
async function listEvents(req, res) {
  const { q, category, when = 'upcoming' } = req.query;
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
  const now = new Date();

  const filter = { status: 'published' };
  if (when === 'upcoming') filter.endsAt = { $gte: now };
  if (when === 'past') filter.endsAt = { $lt: now };
  if (category) filter.category = category;
  if (q && q.trim()) {
    const pattern = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ title: pattern }, { venue: pattern }, { description: pattern }];
  }

  const sort = when === 'past' ? { startsAt: -1 } : { startsAt: 1 };

  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('organizer', 'name'),
    Event.countDocuments(filter),
  ]);

  res.json({ events, page, total, totalPages: Math.max(Math.ceil(total / limit), 1) });
}

// GET /api/events/:id  (public; if logged in, also returns your registration)
async function getEvent(req, res) {
  const event = await Event.findById(req.params.id).populate('organizer', 'name');
  if (!event) throw new AppError('Event not found', 404);

  let myRegistration = null;
  if (req.user) {
    const reg = await Registration.findOne({
      event: event._id,
      user: req.user._id,
      status: 'confirmed',
    });
    if (reg) myRegistration = { id: reg._id, checkedInAt: reg.checkedInAt };
  }

  const isOrganizer = Boolean(req.user && event.organizer && event.organizer._id.equals(req.user._id));
  res.json({ event, myRegistration, isOrganizer });
}

// POST /api/events  (organisers only)
async function createEvent(req, res) {
  const data = {};
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) data[field] = req.body[field];
  });

  const event = await Event.create({ ...data, organizer: req.user._id });
  res.status(201).json({ event });
}

// PATCH /api/events/:id  (organiser of this event only)
async function updateEvent(req, res) {
  const event = await getOwnedEvent(req.params.id, req.user);
  if (event.status === 'cancelled') throw new AppError('A cancelled event cannot be edited', 400);
  if (event.endsAt < new Date()) throw new AppError('This event has already ended', 400);

  const updates = {};
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const startsAt = new Date(updates.startsAt ?? event.startsAt);
  const endsAt = new Date(updates.endsAt ?? event.endsAt);
  if (endsAt <= startsAt) throw new AppError('End time must be after the start time', 400);
  const startChanged = startsAt.getTime() !== event.startsAt.getTime();
  if (startChanged && startsAt < new Date()) {
    throw new AppError('The new start time must be in the future', 400);
  }

  // Capacity can never drop below the seats already taken. The condition is part
  // of the update itself, so a registration that lands at the same moment can't
  // slip through between a check and the save.
  const condition = { _id: event._id };
  if (updates.capacity !== undefined) condition.registeredCount = { $lte: Number(updates.capacity) };

  const updated = await Event.findOneAndUpdate(
    condition,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  ).populate('organizer', 'name');

  if (!updated) {
    const fresh = await Event.findById(event._id);
    throw new AppError(
      `Capacity can't be lower than the ${fresh.registeredCount} people already registered`,
      400
    );
  }

  res.json({ event: updated });
}

// POST /api/events/:id/cancel  (organiser only). Keeps registrations so attendees
// see "Event cancelled" on their tickets instead of the ticket disappearing.
async function cancelEvent(req, res) {
  const event = await getOwnedEvent(req.params.id, req.user);
  if (event.status === 'cancelled') throw new AppError('This event is already cancelled', 400);

  event.status = 'cancelled';
  await event.save();
  res.json({ event });
}

// GET /api/events/mine  (organiser dashboard)
async function myEvents(req, res) {
  const events = await Event.find({ organizer: req.user._id }).sort({ startsAt: -1 });
  const now = new Date();

  const stats = events.reduce(
    (acc, e) => {
      acc.totalEvents += 1;
      if (e.status === 'published' && e.endsAt >= now) acc.upcoming += 1;
      acc.registrations += e.registeredCount;
      acc.checkIns += e.checkedInCount;
      return acc;
    },
    { totalEvents: 0, upcoming: 0, registrations: 0, checkIns: 0 }
  );

  res.json({ events, stats });
}

module.exports = { listEvents, getEvent, createEvent, updateEvent, cancelEvent, myEvents };
