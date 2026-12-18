// Test helpers: an in-memory MongoDB per test run, plus shortcuts for
// creating users and events through the real API.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

let mongod;

async function startDatabase() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await mongoose.connection.syncIndexes(); // unique indexes must exist for the tests
}

async function stopDatabase() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDatabase() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

let counter = 0;
async function createUser(role = 'attendee', overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}@test.com`,
    password: 'password123',
    role,
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`createUser failed: ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, password: body.password };
}

function futureEvent(overrides = {}) {
  const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  return {
    title: 'Test Event',
    description: 'A test event description',
    venue: 'Hall A',
    category: 'Tech',
    capacity: 10,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 3 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

async function createEvent(token, overrides = {}) {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send(futureEvent(overrides));
  if (res.status !== 201) throw new Error(`createEvent failed: ${JSON.stringify(res.body)}`);
  return res.body.event;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = {
  app,
  request,
  startDatabase,
  stopDatabase,
  clearDatabase,
  createUser,
  createEvent,
  futureEvent,
  auth,
};
