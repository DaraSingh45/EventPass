const h = require('./helpers');

const { app, request } = h;

beforeAll(h.startDatabase);
afterAll(h.stopDatabase);
afterEach(h.clearDatabase);

describe('Auth', () => {
  const valid = { name: 'Asha', email: 'Asha@Test.com', password: 'password123' };

  test('registers a user, lowercases the email and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@test.com', role: 'attendee' });
    expect(res.body.user.password).toBeUndefined();
  });

  test('stores a bcrypt hash, not the plain password', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const User = require('../src/models/User');
    const stored = await User.findOne({ email: 'asha@test.com' }).select('+password');

    expect(stored.password).not.toBe(valid.password);
    expect(stored.password.startsWith('$2')).toBe(true);
  });

  test('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/register').send({ ...valid, email: 'asha@test.com' });

    expect(res.status).toBe(409);
  });

  test('validates input and reports every invalid field', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: '123', role: 'admin' });

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password', 'role']));
  });

  test('logs in with the right password only', async () => {
    await request(app).post('/api/auth/register').send(valid);

    const wrong = await request(app).post('/api/auth/login').send({ email: valid.email, password: 'wrongpass1' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.message).toBe('Invalid email or password');

    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@test.com', password: 'password123' });
    expect(unknown.body.message).toBe(wrong.body.message); // no hint about which emails exist

    const ok = await request(app).post('/api/auth/login').send({ email: valid.email, password: valid.password });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeDefined();
  });

  test('GET /me needs a valid token', async () => {
    const { token } = await h.createUser();

    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(h.auth('garbage'))).status).toBe(401);

    const res = await request(app).get('/api/auth/me').set(h.auth(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toMatch(/@test\.com$/);
  });
});
