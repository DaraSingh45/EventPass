const h = require('./helpers');
const Event = require('../src/models/Event');

const { app, request } = h;

beforeAll(h.startDatabase);
afterAll(h.stopDatabase);
afterEach(h.clearDatabase);

async function setup() {
  const owner = await h.createUser('organizer');
  const attendee = await h.createUser('attendee', { name: 'Ravi Kumar' });
  const event = await h.createEvent(owner.token);
  const reg = await request(app).post(`/api/events/${event.id}/register`).set(h.auth(attendee.token));
  return { owner, attendee, event, ticket: reg.body.registration };
}

const scan = (eventId, token, ticketCode) =>
  request(app).post(`/api/events/${eventId}/check-in`).set(h.auth(token)).send({ ticketCode });

describe('Check-in', () => {
  test('admits a valid ticket and updates the live count', async () => {
    const { owner, event, ticket } = await setup();

    const res = await scan(event.id, owner.token, ticket.ticketCode);

    expect(res.status).toBe(200);
    expect(res.body.result).toBe('ADMITTED');
    expect(res.body.attendee.name).toBe('Ravi Kumar');
    expect(res.body.stats).toEqual({ checkedIn: 1, registered: 1 });
  });

  test('accepts codes typed in lowercase or with spaces', async () => {
    const { owner, event, ticket } = await setup();
    const res = await scan(event.id, owner.token, `  ${ticket.ticketCode.toLowerCase()} `);
    expect(res.status).toBe(200);
  });

  test('the same ticket cannot be used twice', async () => {
    const { owner, event, ticket } = await setup();
    await scan(event.id, owner.token, ticket.ticketCode);

    const second = await scan(event.id, owner.token, ticket.ticketCode);

    expect(second.status).toBe(409);
    expect(second.body.reason).toBe('ALREADY_CHECKED_IN');
    expect(second.body.attendee.name).toBe('Ravi Kumar');
    expect(second.body.checkedInAt).toBeDefined();
  });

  test('two gates scanning the same ticket at the same moment -> only one entry', async () => {
    const { owner, event, ticket } = await setup();

    const results = await Promise.all([
      scan(event.id, owner.token, ticket.ticketCode),
      scan(event.id, owner.token, ticket.ticketCode),
      scan(event.id, owner.token, ticket.ticketCode),
    ]);

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.body.reason === 'ALREADY_CHECKED_IN')).toHaveLength(2);
    expect((await Event.findById(event.id)).checkedInCount).toBe(1);
  });

  test('rejects fake codes, and tickets for a different event', async () => {
    const { owner, event, ticket } = await setup();
    const otherEvent = await h.createEvent(owner.token, { title: 'Other event' });

    const fake = await scan(event.id, owner.token, 'EP-00000000000000000000000000000000');
    expect(fake.status).toBe(404);
    expect(fake.body.reason).toBe('INVALID');

    const garbage = await scan(event.id, owner.token, 'hello');
    expect(garbage.body.reason).toBe('INVALID');

    const wrong = await scan(otherEvent.id, owner.token, ticket.ticketCode);
    expect(wrong.status).toBe(400);
    expect(wrong.body.reason).toBe('WRONG_EVENT');
  });

  test('a cancelled ticket is refused at the gate', async () => {
    const { owner, attendee, event, ticket } = await setup();
    await request(app).delete(`/api/events/${event.id}/register`).set(h.auth(attendee.token));

    const res = await scan(event.id, owner.token, ticket.ticketCode);
    expect(res.status).toBe(409);
    expect(res.body.reason).toBe('CANCELLED');
  });

  test('only the organiser of the event can scan tickets', async () => {
    const { attendee, event, ticket } = await setup();
    const otherOrganizer = await h.createUser('organizer');

    expect((await scan(event.id, attendee.token, ticket.ticketCode)).status).toBe(403);
    expect((await scan(event.id, otherOrganizer.token, ticket.ticketCode)).status).toBe(403);
  });

  test('a mistaken check-in can be undone', async () => {
    const { owner, event, ticket } = await setup();
    await scan(event.id, owner.token, ticket.ticketCode);

    const undo = await request(app)
      .delete(`/api/events/${event.id}/check-in/${ticket._id}`)
      .set(h.auth(owner.token));
    expect(undo.status).toBe(200);
    expect((await Event.findById(event.id)).checkedInCount).toBe(0);

    expect((await scan(event.id, owner.token, ticket.ticketCode)).status).toBe(200);
  });

  test('attendee list filters by status and CSV export is safe', async () => {
    const { owner, event, ticket } = await setup();
    const sneaky = await h.createUser('attendee', { name: '=HYPERLINK("http://evil")' });
    await request(app).post(`/api/events/${event.id}/register`).set(h.auth(sneaky.token));
    await scan(event.id, owner.token, ticket.ticketCode);

    const checked = await request(app).get(`/api/events/${event.id}/attendees?filter=checked-in`).set(h.auth(owner.token));
    expect(checked.body.attendees.map((a) => a.name)).toEqual(['Ravi Kumar']);
    expect(checked.body.stats).toMatchObject({ registered: 2, checkedIn: 1 });

    const csv = await request(app).get(`/api/events/${event.id}/attendees/export`).set(h.auth(owner.token));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toContain('"\'=HYPERLINK(""http://evil"")"'); // formula neutralised
  });
});
