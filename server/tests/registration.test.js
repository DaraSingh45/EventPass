const h = require('./helpers');
const Event = require('../src/models/Event');
const Registration = require('../src/models/Registration');

const { app, request } = h;

beforeAll(h.startDatabase);
afterAll(h.stopDatabase);
afterEach(h.clearDatabase);

const register = (eventId, token) => request(app).post(`/api/events/${eventId}/register`).set(h.auth(token));

describe('Registration', () => {
  test('registers an attendee and issues a unique ticket code', async () => {
    const owner = await h.createUser('organizer');
    const attendee = await h.createUser();
    const event = await h.createEvent(owner.token, { capacity: 3 });

    const res = await register(event.id, attendee.token);

    expect(res.status).toBe(201);
    expect(res.body.registration.ticketCode).toMatch(/^EP-[0-9A-F]{32}$/);
    expect(res.body.seatsLeft).toBe(2);
  });

  test('the same person cannot register twice', async () => {
    const owner = await h.createUser('organizer');
    const attendee = await h.createUser();
    const event = await h.createEvent(owner.token);

    await register(event.id, attendee.token);
    const again = await register(event.id, attendee.token);

    expect(again.status).toBe(409);
    expect((await Event.findById(event.id)).registeredCount).toBe(1);
  });

  test('a double-click (two requests at once) still creates only one ticket', async () => {
    const owner = await h.createUser('organizer');
    const attendee = await h.createUser();
    const event = await h.createEvent(owner.token);

    const results = await Promise.all([register(event.id, attendee.token), register(event.id, attendee.token)]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Registration.countDocuments({ event: event.id })).toBe(1);
    expect((await Event.findById(event.id)).registeredCount).toBe(1); // the extra seat was released
  });

  test('never overbooks: 15 people racing for 5 seats -> exactly 5 tickets', async () => {
    const owner = await h.createUser('organizer');
    const event = await h.createEvent(owner.token, { capacity: 5 });
    const users = await Promise.all(Array.from({ length: 15 }, () => h.createUser()));

    const results = await Promise.all(users.map((u) => register(event.id, u.token)));
    const succeeded = results.filter((r) => r.status === 201);
    const soldOut = results.filter((r) => r.status === 409 && r.body.reason === 'SOLD_OUT');

    expect(succeeded).toHaveLength(5);
    expect(soldOut).toHaveLength(10);
    expect(await Registration.countDocuments({ event: event.id, status: 'confirmed' })).toBe(5);
    expect((await Event.findById(event.id)).registeredCount).toBe(5);
  });

  test('organisers cannot register for their own event', async () => {
    const owner = await h.createUser('organizer');
    const event = await h.createEvent(owner.token);

    expect((await register(event.id, owner.token)).status).toBe(400);
  });

  test('cancelling frees the seat, and registering again gives a new ticket code', async () => {
    const owner = await h.createUser('organizer');
    const first = await h.createUser();
    const second = await h.createUser();
    const event = await h.createEvent(owner.token, { capacity: 1 });

    const original = await register(event.id, first.token);
    expect((await register(event.id, second.token)).body.reason).toBe('SOLD_OUT');

    const cancel = await request(app).delete(`/api/events/${event.id}/register`).set(h.auth(first.token));
    expect(cancel.status).toBe(200);
    expect((await Event.findById(event.id)).registeredCount).toBe(0);

    expect((await register(event.id, second.token)).status).toBe(201);

    // first user is now sold out; after second cancels, first can come back with a NEW code
    await request(app).delete(`/api/events/${event.id}/register`).set(h.auth(second.token));
    const again = await register(event.id, first.token);
    expect(again.status).toBe(201);
    expect(again.body.registration.ticketCode).not.toBe(original.body.registration.ticketCode);
  });

  test('cannot cancel after the event has started', async () => {
    const owner = await h.createUser('organizer');
    const attendee = await h.createUser();
    const event = await h.createEvent(owner.token);
    await register(event.id, attendee.token);

    await Event.updateOne({ _id: event.id }, { startsAt: new Date(Date.now() - 60 * 1000) });

    const res = await request(app).delete(`/api/events/${event.id}/register`).set(h.auth(attendee.token));
    expect(res.status).toBe(400);
  });

  test('my tickets lists only my confirmed tickets; others cannot open them', async () => {
    const owner = await h.createUser('organizer');
    const me = await h.createUser();
    const stranger = await h.createUser();
    const event = await h.createEvent(owner.token);
    const reg = await register(event.id, me.token);
    const ticketId = reg.body.registration._id;

    const mine = await request(app).get('/api/tickets').set(h.auth(me.token));
    expect(mine.body.upcoming).toHaveLength(1);

    expect((await request(app).get(`/api/tickets/${ticketId}`).set(h.auth(me.token))).status).toBe(200);
    expect((await request(app).get(`/api/tickets/${ticketId}`).set(h.auth(stranger.token))).status).toBe(404);
  });

  test('event page tells a logged-in attendee that they are registered', async () => {
    const owner = await h.createUser('organizer');
    const attendee = await h.createUser();
    const event = await h.createEvent(owner.token);
    await register(event.id, attendee.token);

    const guest = await request(app).get(`/api/events/${event.id}`);
    expect(guest.body.myRegistration).toBeNull();

    const loggedIn = await request(app).get(`/api/events/${event.id}`).set(h.auth(attendee.token));
    expect(loggedIn.body.myRegistration).not.toBeNull();
  });
});
