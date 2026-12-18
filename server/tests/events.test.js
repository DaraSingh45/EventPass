const h = require('./helpers');
const Event = require('../src/models/Event');

const { app, request } = h;

beforeAll(h.startDatabase);
afterAll(h.stopDatabase);
afterEach(h.clearDatabase);

describe('Events', () => {
  test('only organisers can create events', async () => {
    const attendee = await h.createUser('attendee');
    const res = await request(app).post('/api/events').set(h.auth(attendee.token)).send(h.futureEvent());
    expect(res.status).toBe(403);

    const organizer = await h.createUser('organizer');
    const ok = await request(app).post('/api/events').set(h.auth(organizer.token)).send(h.futureEvent());
    expect(ok.status).toBe(201);
    expect(ok.body.event).toMatchObject({ title: 'Test Event', registeredCount: 0, seatsLeft: 10 });
  });

  test('rejects invalid events (past start, end before start, bad capacity)', async () => {
    const { token } = await h.createUser('organizer');
    const past = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const cases = [
      h.futureEvent({ startsAt: past }),
      h.futureEvent({ endsAt: past }),
      h.futureEvent({ capacity: 0 }),
      h.futureEvent({ title: '' }),
    ];
    for (const body of cases) {
      const res = await request(app).post('/api/events').set(h.auth(token)).send(body);
      expect(res.status).toBe(400);
    }
  });

  test('lists upcoming events publicly, with search and category filters', async () => {
    const { token } = await h.createUser('organizer');
    await h.createEvent(token, { title: 'Robotics Expo', category: 'Tech' });
    await h.createEvent(token, { title: 'Dance Night', category: 'Cultural' });

    const all = await request(app).get('/api/events');
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);

    const search = await request(app).get('/api/events?q=robot');
    expect(search.body.events.map((e) => e.title)).toEqual(['Robotics Expo']);

    const category = await request(app).get('/api/events?category=Cultural');
    expect(category.body.events.map((e) => e.title)).toEqual(['Dance Night']);

    // Special regex characters are treated as plain text, not as a pattern
    const weird = await request(app).get(`/api/events?q=${encodeURIComponent('.*(')}`);
    expect(weird.status).toBe(200);
    expect(weird.body.total).toBe(0);
  });

  test('only the organiser of an event can edit it', async () => {
    const owner = await h.createUser('organizer');
    const other = await h.createUser('organizer');
    const event = await h.createEvent(owner.token);

    const forbidden = await request(app).patch(`/api/events/${event.id}`).set(h.auth(other.token)).send({ title: 'Hacked' });
    expect(forbidden.status).toBe(403);

    const ok = await request(app).patch(`/api/events/${event.id}`).set(h.auth(owner.token)).send({ title: 'Renamed' });
    expect(ok.status).toBe(200);
    expect(ok.body.event.title).toBe('Renamed');
  });

  test('capacity cannot be lowered below the number of registrations', async () => {
    const owner = await h.createUser('organizer');
    const event = await h.createEvent(owner.token, { capacity: 5 });
    for (let i = 0; i < 3; i += 1) {
      const u = await h.createUser();
      await request(app).post(`/api/events/${event.id}/register`).set(h.auth(u.token));
    }

    const tooLow = await request(app).patch(`/api/events/${event.id}`).set(h.auth(owner.token)).send({ capacity: 2 });
    expect(tooLow.status).toBe(400);

    const ok = await request(app).patch(`/api/events/${event.id}`).set(h.auth(owner.token)).send({ capacity: 3 });
    expect(ok.status).toBe(200);
    expect(ok.body.event.seatsLeft).toBe(0);
  });

  test('a cancelled event disappears from the list and blocks registration', async () => {
    const owner = await h.createUser('organizer');
    const attendee = await h.createUser();
    const event = await h.createEvent(owner.token);

    const cancel = await request(app).post(`/api/events/${event.id}/cancel`).set(h.auth(owner.token));
    expect(cancel.status).toBe(200);

    const list = await request(app).get('/api/events');
    expect(list.body.total).toBe(0);

    const reg = await request(app).post(`/api/events/${event.id}/register`).set(h.auth(attendee.token));
    expect(reg.status).toBe(400);
  });

  test('returns 404 for an unknown event and 400 for a malformed ID', async () => {
    expect((await request(app).get('/api/events/64b7f0f0f0f0f0f0f0f0f0f0')).status).toBe(404);
    expect((await request(app).get('/api/events/not-an-id')).status).toBe(400);
  });

  test('organiser dashboard shows only their own events with totals', async () => {
    const owner = await h.createUser('organizer');
    const other = await h.createUser('organizer');
    await h.createEvent(owner.token);
    await h.createEvent(owner.token);
    await h.createEvent(other.token);

    const res = await request(app).get('/api/events/mine').set(h.auth(owner.token));
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(2);
    expect(res.body.stats).toMatchObject({ totalEvents: 2, upcoming: 2 });
    expect(await Event.countDocuments()).toBe(3);
  });
});
