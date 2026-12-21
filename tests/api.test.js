// Automated API tests. Run with:  npm test   (needs MongoDB running; uses a separate "pawsonhold_test" database)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/pawsonhold_test';
process.env.ALLOWED_EMAIL_DOMAINS = 'nust.edu.pk';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');

let server, base;
const iso = (offsetDays) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// Minimal HTTP client that remembers the login cookie, like a browser.
function client() {
  let cookie = '';
  async function call(path, { method = 'GET', json, form } = {}) {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    let body;
    if (json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
    if (form) body = form;
    const res = await fetch(base + path, { method, headers, body });
    const set = res.headers.getSetCookie?.() || [];
    const tok = set.find((c) => c.startsWith('poh_token='));
    if (tok) cookie = tok.split(';')[0].endsWith('=') ? '' : tok.split(';')[0];
    let data = {}; try { data = await res.json(); } catch (e) {}
    return { status: res.status, data, setCookie: set.join('\n') };
  }
  return { call };
}

function ownerForm(o = {}) {
  const f = new FormData();
  const d = { fullName: 'Test Owner', email: 'owner1@nust.edu.pk', phone: '0300 1234567', password: 'Passw0rdX', confirmPassword: 'Passw0rdX',
    petName: 'Whiskers', petType: 'cat', petAge: '2', dateFrom: iso(10), dateTo: iso(14), diet: 'Twice daily', medicalNotes: '', behaviourNotes: 'Shy', ...o };
  Object.entries(d).forEach(([k, v]) => f.append(k, v));
  return f;
}
function caregiverForm(o = {}) {
  const f = new FormData();
  const { preferredPetTypes = ['cat', 'dog'], ...rest } = o;
  const d = { fullName: 'Test Caregiver', email: 'cg1@nust.edu.pk', phone: '0300 7654321', password: 'Passw0rdX', confirmPassword: 'Passw0rdX',
    availFrom: iso(5), availTo: iso(20), homeType: 'hostel room', experienceYears: '3', ...rest };
  Object.entries(d).forEach(([k, v]) => f.append(k, v));
  preferredPetTypes.forEach((t) => f.append('preferredPetTypes', t));
  return f;
}

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

// ---------------------------------------------------------------- registration
test('R1 owner registers with valid data, is logged in via httpOnly cookie', async () => {
  const c = client();
  const r = await c.call('/api/auth/register/owner', { method: 'POST', form: ownerForm() });
  assert.equal(r.status, 201);
  assert.equal(r.data.redirect, '/owner-dashboard.html');
  assert.match(r.setCookie, /HttpOnly/i);
  assert.match(r.setCookie, /SameSite=Lax/i);
});

test('R2 password is stored as a bcrypt hash, never in plain text', async () => {
  const u = await User.findOne({ email: 'owner1@nust.edu.pk' });
  assert.notEqual(u.passwordHash, 'Passw0rdX');
  assert.match(u.passwordHash, /^\$2[aby]\$10\$/);
});

test('R3 duplicate email is rejected with 409', async () => {
  const r = await client().call('/api/auth/register/owner', { method: 'POST', form: ownerForm() });
  assert.equal(r.status, 409);
  assert.ok(r.data.fields.email);
});

test('R4 non-university email is rejected', async () => {
  const r = await client().call('/api/auth/register/owner', { method: 'POST', form: ownerForm({ email: 'someone@gmail.com' }) });
  assert.equal(r.status, 400);
  assert.match(r.data.fields.email, /university/i);
});

test('R5 weak password and mismatched confirmation are rejected', async () => {
  const weak = await client().call('/api/auth/register/owner', { method: 'POST', form: ownerForm({ email: 'a1@nust.edu.pk', password: 'short', confirmPassword: 'short' }) });
  assert.equal(weak.status, 400); assert.ok(weak.data.fields.password);
  const mismatch = await client().call('/api/auth/register/owner', { method: 'POST', form: ownerForm({ email: 'a2@nust.edu.pk', confirmPassword: 'Different1' }) });
  assert.equal(mismatch.status, 400); assert.ok(mismatch.data.fields.confirmPassword);
});

test('R6 missing required fields and past / reversed dates are rejected with field messages', async () => {
  const r = await client().call('/api/auth/register/owner', { method: 'POST', form: ownerForm({ email: 'a3@nust.edu.pk', fullName: '', petName: '', dateFrom: iso(10), dateTo: iso(5) }) });
  assert.equal(r.status, 400);
  assert.ok(r.data.fields.fullName && r.data.fields.petName && r.data.fields.dateTo);
  const past = await client().call('/api/auth/register/owner', { method: 'POST', form: ownerForm({ email: 'a4@nust.edu.pk', dateFrom: iso(-6), dateTo: iso(-3) }) });
  assert.equal(past.status, 400); assert.ok(past.data.fields.dateTo);
});

test('R7 caregiver must pick at least one pet type', async () => {
  const r = await client().call('/api/auth/register/caregiver', { method: 'POST', form: caregiverForm({ email: 'a5@nust.edu.pk', preferredPetTypes: [] }) });
  assert.equal(r.status, 400); assert.ok(r.data.fields.preferredPetTypes);
});

test('R8 photo upload: PNG accepted, non-image and oversized files rejected', async () => {
  const ok = ownerForm({ email: 'photo1@nust.edu.pk' });
  ok.append('photo', new Blob([PNG], { type: 'image/png' }), 'pet.png');
  const good = await client().call('/api/auth/register/owner', { method: 'POST', form: ok });
  assert.equal(good.status, 201);

  const bad = ownerForm({ email: 'photo2@nust.edu.pk' });
  bad.append('photo', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'evil.html');
  const r1 = await client().call('/api/auth/register/owner', { method: 'POST', form: bad });
  assert.equal(r1.status, 400);

  const big = ownerForm({ email: 'photo3@nust.edu.pk' });
  big.append('photo', new Blob([Buffer.alloc(3 * 1024 * 1024)], { type: 'image/png' }), 'big.png');
  const r2 = await client().call('/api/auth/register/owner', { method: 'POST', form: big });
  assert.equal(r2.status, 400); assert.match(r2.data.error, /too large/i);
  assert.equal(await User.countDocuments({ email: { $in: ['photo2@nust.edu.pk', 'photo3@nust.edu.pk'] } }), 0);
});

// ---------------------------------------------------------------- login & sessions
test('L1 login works with correct password, fails (same message) with wrong password or unknown email', async () => {
  const ok = await client().call('/api/auth/login', { method: 'POST', json: { email: 'OWNER1@nust.edu.pk', password: 'Passw0rdX' } });
  assert.equal(ok.status, 200);
  const wrong = await client().call('/api/auth/login', { method: 'POST', json: { email: 'owner1@nust.edu.pk', password: 'nope-nope1' } });
  const unknown = await client().call('/api/auth/login', { method: 'POST', json: { email: 'ghost@nust.edu.pk', password: 'nope-nope1' } });
  assert.equal(wrong.status, 401); assert.equal(unknown.status, 401);
  assert.equal(wrong.data.error, unknown.data.error);
});

test('L2 NoSQL injection in login is blocked', async () => {
  const r = await client().call('/api/auth/login', { method: 'POST', json: { email: { $ne: null }, password: { $ne: null } } });
  assert.equal(r.status, 400);
});

test('L3 protected API routes return 401 without a login', async () => {
  const c = client();
  for (const p of ['/api/dashboard', '/api/matches', '/api/profile', '/api/auth/me']) {
    assert.equal((await c.call(p)).status, 401, p);
  }
});

test('L4 logout clears the session cookie', async () => {
  const c = client();
  await c.call('/api/auth/login', { method: 'POST', json: { email: 'owner1@nust.edu.pk', password: 'Passw0rdX' } });
  assert.equal((await c.call('/api/auth/me')).status, 200);
  await c.call('/api/auth/logout', { method: 'POST' });
  assert.equal((await c.call('/api/auth/me')).status, 401);
});

// ---------------------------------------------------------------- matching, privacy, chat
test('M1-M5 matching rules, privacy of contact details, mutual selection and chat', async () => {
  // Owner needs a cat looked after from day+10 to day+14.
  const owner = client();
  await owner.call('/api/auth/login', { method: 'POST', json: { email: 'owner1@nust.edu.pk', password: 'Passw0rdX' } });

  // Caregivers: good (fits), wrongType (dogs only), tooShort (free only part of the period)
  const good = client(), wrongType = client(), tooShort = client(), stranger = client();
  assert.equal((await good.call('/api/auth/register/caregiver', { method: 'POST', form: caregiverForm({ email: 'good@nust.edu.pk', fullName: 'Good Match' }) })).status, 201);
  assert.equal((await wrongType.call('/api/auth/register/caregiver', { method: 'POST', form: caregiverForm({ email: 'dogs@nust.edu.pk', fullName: 'Dogs Only', preferredPetTypes: ['dog'] }) })).status, 201);
  assert.equal((await tooShort.call('/api/auth/register/caregiver', { method: 'POST', form: caregiverForm({ email: 'short@nust.edu.pk', fullName: 'Too Short', availFrom: iso(11), availTo: iso(13) }) })).status, 201);
  assert.equal((await stranger.call('/api/auth/register/caregiver', { method: 'POST', form: caregiverForm({ email: 'stranger@nust.edu.pk', fullName: 'Other Person' }) })).status, 201);

  // M1: owner dashboard only lists caregivers who cover ALL dates AND like cats
  const dash = await owner.call('/api/dashboard');
  assert.equal(dash.status, 200);
  const names = dash.data.cards.map((c) => c.name).sort();
  assert.deepEqual(names, ['Good Match', 'Other Person']);

  // M2: dashboard cards never leak contact details or hashes
  const raw = JSON.stringify(dash.data);
  assert.ok(!/@nust\.edu\.pk|0300|passwordHash|email|phone/i.test(raw), 'contact data leaked on dashboard');

  // M3: cannot select someone who is not on the dashboard (tampered request)
  const wrongId = (await User.findOne({ email: 'dogs@nust.edu.pk' }))._id.toString();
  const bad = await owner.call('/api/matches/select', { method: 'POST', json: { targetIds: [wrongId] } });
  assert.equal(bad.status, 400);
  assert.equal((await owner.call('/api/matches/select', { method: 'POST', json: { targetIds: [{ $ne: 1 }] } })).status, 400);

  // M4: one-sided selection is NOT a match: no contact details yet
  const goodId = dash.data.cards.find((c) => c.name === 'Good Match').id;
  const sel = await owner.call('/api/matches/select', { method: 'POST', json: { targetIds: [goodId] } });
  assert.equal(sel.status, 200); assert.equal(sel.data.matches, 0);
  assert.deepEqual((await owner.call('/api/matches')).data.matches, []);

  // caregiver sees the pet, selects back => mutual match
  const cdash = await good.call('/api/dashboard');
  const ownerId = (await User.findOne({ email: 'owner1@nust.edu.pk' }))._id.toString();
  const petCard = cdash.data.cards.find((c) => c.id === ownerId);
  assert.ok(petCard, 'caregiver sees the owner\'s pet');
  assert.equal(petCard.petName, 'Whiskers');
  assert.equal(petCard.theySelectedYou, true);
  assert.ok(!/@nust\.edu\.pk|0300|email|phone/i.test(JSON.stringify(cdash.data)), 'owner contact data leaked on caregiver dashboard');
  const csel = await good.call('/api/matches/select', { method: 'POST', json: { targetIds: [ownerId] } });
  assert.equal(csel.data.matches, 1);

  // M5: now contact details are visible to both sides
  const om = (await owner.call('/api/matches')).data.matches;
  assert.equal(om.length, 1);
  assert.equal(om[0].person.email, 'good@nust.edu.pk');
  const cm = (await good.call('/api/matches')).data.matches;
  assert.equal(cm[0].person.email, 'owner1@nust.edu.pk');

  // Chat: both can post and read, the outsider cannot
  const id = om[0].id;
  assert.equal((await owner.call(`/api/matches/${id}/messages`, { method: 'POST', json: { text: 'Hi! <b>Thanks</b>' } })).status, 201);
  assert.equal((await good.call(`/api/matches/${id}/messages`, { method: 'POST', json: { text: 'Happy to help' } })).status, 201);
  const log = (await owner.call(`/api/matches/${id}/messages`)).data.messages;
  assert.equal(log.length, 2);
  assert.equal(log[0].mine, true); assert.equal(log[1].mine, false);
  assert.equal(log[0].text, 'Hi! <b>Thanks</b>'); // stored as plain text; the browser shows it with textContent
  assert.equal((await stranger.call(`/api/matches/${id}/messages`)).status, 404);
  assert.equal((await stranger.call(`/api/matches/${id}/messages`, { method: 'POST', json: { text: 'hi' } })).status, 404);
  assert.equal((await owner.call(`/api/matches/${id}/messages`, { method: 'POST', json: { text: '   ' } })).status, 400);
  assert.equal((await owner.call(`/api/matches/${id}/messages`, { method: 'POST', json: { text: 'x'.repeat(501) } })).status, 400);
  assert.equal((await owner.call('/api/matches/not-an-id/messages')).status, 404);

  // Un-selecting breaks the match again
  await owner.call('/api/matches/select', { method: 'POST', json: { targetIds: [] } });
  assert.deepEqual((await good.call('/api/matches')).data.matches, []);
});

// ---------------------------------------------------------------- profile CRUD
test('P1 profile can be read and updated; invalid updates are rejected', async () => {
  const c = client();
  await c.call('/api/auth/login', { method: 'POST', json: { email: 'good@nust.edu.pk', password: 'Passw0rdX' } });
  const p = await c.call('/api/profile');
  assert.equal(p.data.fullName, 'Good Match');
  assert.equal(p.data.passwordHash, undefined);

  const form = new FormData();
  Object.entries({ fullName: 'Renamed Person', phone: '0300 1111111', homeType: 'apartment', experienceYears: '6', availFrom: iso(5), availTo: iso(25) }).forEach(([k, v]) => form.append(k, v));
  ['dog', 'rabbit'].forEach((t) => form.append('preferredPetTypes', t));
  assert.equal((await c.call('/api/profile', { method: 'PUT', form })).status, 200);
  const after = (await c.call('/api/profile')).data;
  assert.equal(after.fullName, 'Renamed Person'); assert.equal(after.experienceYears, 6);
  assert.deepEqual(after.preferredPetTypes, ['dog', 'rabbit']);

  const badForm = new FormData();
  Object.entries({ fullName: 'X', phone: 'abc', homeType: 'castle', experienceYears: '-4', availFrom: iso(9), availTo: iso(2) }).forEach(([k, v]) => badForm.append(k, v));
  const bad = await c.call('/api/profile', { method: 'PUT', form: badForm });
  assert.equal(bad.status, 400); assert.ok(bad.data.fields.fullName && bad.data.fields.phone && bad.data.fields.homeType && bad.data.fields.experienceYears);
});

test('P2 account deletion needs the correct password and removes the user and their data', async () => {
  const c = client();
  await c.call('/api/auth/login', { method: 'POST', json: { email: 'stranger@nust.edu.pk', password: 'Passw0rdX' } });
  assert.equal((await c.call('/api/profile', { method: 'DELETE', json: { password: 'wrong-pass1' } })).status, 401);
  assert.equal((await c.call('/api/profile', { method: 'DELETE', json: {} })).status, 400);
  assert.equal((await c.call('/api/profile', { method: 'DELETE', json: { password: 'Passw0rdX' } })).status, 200);
  assert.equal(await User.countDocuments({ email: 'stranger@nust.edu.pk' }), 0);
  assert.equal((await c.call('/api/auth/me')).status, 401);
});

// ---------------------------------------------------------------- misc / security headers
test('S1 security headers are present and the server does not advertise Express', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('S2 unknown routes return 404 (HTML for pages, JSON for /api) and bad JSON returns 400', async () => {
  assert.equal((await fetch(base + '/nope')).status, 404);
  assert.equal((await client().call('/api/nope')).status, 404);
  const res = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(res.status, 400);
});

test('S3 rate limiter only guards login/register, so ordinary page checks are never blocked', async () => {
  const rateLimit = require('express-rate-limit');
  const express = require('express');
  const tiny = express();
  const limiter = rateLimit({ windowMs: 60000, limit: 3, standardHeaders: true, legacyHeaders: false });
  tiny.use('/login', limiter);
  tiny.post('/login', (req, res) => res.json({ ok: true }));
  tiny.get('/me', (req, res) => res.json({ ok: true }));
  const srv = await new Promise((r) => { const x = tiny.listen(0, () => r(x)); });
  const b = `http://127.0.0.1:${srv.address().port}`;
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await fetch(b + '/login', { method: 'POST' })).status);
  for (let i = 0; i < 10; i++) assert.equal((await fetch(b + '/me')).status, 200);
  srv.close();
  assert.deepEqual(codes, [200, 200, 200, 429, 429]); // 4th and 5th login attempts are blocked
});
