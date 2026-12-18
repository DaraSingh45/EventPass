// Fills the database with demo accounts, events, registrations and check-ins.
// Usage: npm run seed
// Safe to run again: it only removes data that belongs to the demo accounts
// (emails ending in @eventpass.demo) before recreating it.
const mongoose = require('mongoose');
const { loadEnv, env } = require('../config/env');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

const DEMO_DOMAIN = '@eventpass.demo';
const PASSWORD = 'demo1234';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function at(offsetMs, hour) {
  const d = new Date(Date.now() + offsetMs);
  if (hour !== undefined) d.setHours(hour, 0, 0, 0);
  return d;
}

const ATTENDEE_NAMES = [
  'Aarav Sharma', 'Diya Patel', 'Kabir Mehta', 'Ananya Iyer', 'Rohan Gupta', 'Meera Nair',
  'Arjun Reddy', 'Ishita Singh', 'Vihaan Joshi', 'Saanvi Rao', 'Aditya Verma', 'Kavya Menon',
  'Reyansh Das', 'Myra Kapoor', 'Ayaan Khan', 'Tara Bhat', 'Dev Malhotra', 'Riya Chatterjee',
];

async function clearDemoData() {
  const demoUsers = await User.find({ email: { $regex: `${DEMO_DOMAIN.replace('.', '\\.')}$` } }, '_id');
  const userIds = demoUsers.map((u) => u._id);
  const demoEvents = await Event.find({ organizer: { $in: userIds } }, '_id');
  const eventIds = demoEvents.map((e) => e._id);

  await Registration.deleteMany({ $or: [{ event: { $in: eventIds } }, { user: { $in: userIds } }] });
  await Event.deleteMany({ _id: { $in: eventIds } });
  await User.deleteMany({ _id: { $in: userIds } });
}

async function seed() {
  loadEnv();
  await mongoose.connect(env.mongoUri);
  await Registration.syncIndexes();
  console.log('Connected. Clearing old demo data…');
  await clearDemoData();

  const organizer = await User.create({
    name: 'Tech Club, NIT', email: `organizer${DEMO_DOMAIN}`, password: PASSWORD, role: 'organizer',
  });
  const student = await User.create({
    name: 'Priya Verma', email: `student${DEMO_DOMAIN}`, password: PASSWORD, role: 'attendee',
  });
  const attendees = await Promise.all(
    ATTENDEE_NAMES.map((name, i) =>
      User.create({ name, email: `attendee${i + 1}${DEMO_DOMAIN}`, password: PASSWORD, role: 'attendee' })
    )
  );

  const events = await Event.insertMany([
    {
      title: 'HackNight 2026: 12-Hour Hackathon',
      description:
        'Build something real in 12 hours with your team. Mentors from top startups, free food all night, and prizes worth ₹1,00,000. Bring your laptop and your wildest idea.',
      category: 'Tech', venue: 'Main Auditorium, Block A',
      startsAt: at(-1 * HOUR), endsAt: at(11 * HOUR), capacity: 120, organizer: organizer._id,
    },
    {
      title: 'Spring Fest Night: Live Indie Concert',
      description:
        'Three indie bands, one open-air stage. The biggest night of Spring Fest returns with a full light show. Gates open 30 minutes before the first act.',
      category: 'Music', venue: 'Open Air Theatre',
      startsAt: at(3 * DAY, 18), endsAt: at(3 * DAY, 22), capacity: 20, organizer: organizer._id,
    },
    {
      title: 'Intro to Machine Learning Workshop',
      description:
        'A hands-on, beginner-friendly workshop. Train your first model in Python, understand what is really happening under the hood, and leave with a working notebook.',
      category: 'Workshop', venue: 'Computer Lab 3, Block C',
      startsAt: at(5 * DAY, 10), endsAt: at(5 * DAY, 13), capacity: 40, organizer: organizer._id,
    },
    {
      title: 'Inter-College Football Finals',
      description:
        'The two best teams of the season face off for the trophy. Come early for good seats and bring your loudest cheers.',
      category: 'Sports', venue: 'University Sports Ground',
      startsAt: at(7 * DAY, 16), endsAt: at(7 * DAY, 19), capacity: 300, organizer: organizer._id,
    },
    {
      title: 'Startup Founders Panel',
      description:
        'Four founders share what they wish they had known in college: finding co-founders, raising the first round, and surviving the first year. Live Q&A at the end.',
      category: 'Seminar', venue: 'Seminar Hall 2',
      startsAt: at(9 * DAY, 15), endsAt: at(9 * DAY, 17), capacity: 80, organizer: organizer._id,
    },
    {
      title: 'Classical Dance Evening',
      description:
        'An evening of Bharatanatyam, Kathak and Odissi performances by the college cultural society, followed by a short talk on each form.',
      category: 'Cultural', venue: 'Main Auditorium, Block A',
      startsAt: at(12 * DAY, 18), endsAt: at(12 * DAY, 21), capacity: 150, organizer: organizer._id,
    },
    {
      title: 'Git & GitHub Bootcamp',
      description: 'Branches, pull requests, merge conflicts and a clean commit history. Completed last week.',
      category: 'Workshop', venue: 'Computer Lab 1, Block C',
      startsAt: at(-6 * DAY, 10), endsAt: at(-6 * DAY, 13), capacity: 50, organizer: organizer._id,
    },
  ]);

  // Registrations: [event index, number of attendees, how many of them checked in]
  const plan = [
    [0, 16, 9],
    [1, 18, 0], // almost sold out (student takes 19th, 1 seat left)
    [2, 10, 0],
    [3, 7, 0],
    [4, 12, 0],
    [6, 14, 12],
  ];

  for (const [index, count, checkedIn] of plan) {
    const event = events[index];
    for (let i = 0; i < count; i += 1) {
      const isCheckedIn = i < checkedIn;
      await Registration.create({
        event: event._id,
        user: attendees[i]._id,
        checkedInAt: isCheckedIn ? new Date(Math.min(Date.now(), event.startsAt.getTime() + i * 4 * 60 * 1000)) : null,
        checkedInBy: isCheckedIn ? organizer._id : null,
      });
    }
    event.registeredCount = count;
    event.checkedInCount = checkedIn;
  }

  // The demo student already has tickets for the hackathon (live now) and the concert.
  for (const index of [0, 1, 2]) {
    await Registration.create({ event: events[index]._id, user: student._id });
    events[index].registeredCount += 1;
  }

  await Promise.all(events.map((e) => e.save()));

  console.log('\nDemo data ready ✔');
  console.log('  Organiser login:', `organizer${DEMO_DOMAIN}`, '/', PASSWORD);
  console.log('  Student login:  ', `student${DEMO_DOMAIN}`, '/', PASSWORD);
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seeding failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
