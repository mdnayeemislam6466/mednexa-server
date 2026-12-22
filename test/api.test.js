const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'production';
const app = require('../src/app');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test('GET / returns the API identity and healthy status', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { name: 'MEDNEXA API', status: 'ok' });
});

test('GET /api/health returns healthy status and an ISO timestamp', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(typeof body.time, 'string');
  assert.equal(Number.isNaN(Date.parse(body.time)), false);
});

test('unknown paths return a JSON 404', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-real-route`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: 'Route not found: GET /api/not-a-real-route' });
});
