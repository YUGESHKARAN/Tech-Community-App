const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { S3Client, HeadObjectCommand, PutObjectCommand, PutObjectTaggingCommand } = require('@aws-sdk/client-s3');

const redisPath = require.resolve('../../../middleware/redis');
const redisClient = {
  get: async () => null,
  setEx: async () => {},
  incr: async () => 1,
};
require.cache[redisPath] = {
  id: redisPath,
  filename: redisPath,
  loaded: true,
  exports: redisClient,
};

const signerPath = require.resolve('@aws-sdk/s3-request-presigner');
let signedCommand;
require.cache[signerPath] = {
  id: signerPath,
  filename: signerPath,
  loaded: true,
  exports: {
    getSignedUrl: async (_client, command) => {
      signedCommand = command;
      return 'https://upload.example.invalid';
    },
  },
};

const { Event } = require('../../../models/events/event');
const EventCoverReservation = require('../../../models/events/eventCoverReservation');
const EventPartner = require('../../../models/events/eventPartner');
const { createEvent, getViewerRole, listEvents, getEvent, updateEvent } = require('../event.Controller');
const { createCoverUpload, createUpload } = require('../media.Controller');

test('viewer role route authenticates and is registered before the event parameter route', () => {
  const router = require('../../../routes/events.Route');
  const roleIndex = router.stack.findIndex((layer) => layer.route?.path === '/events/me/role');
  const eventIndex = router.stack.findIndex((layer) => layer.route?.path === '/events/:eventId');
  const route = router.stack[roleIndex]?.route;

  assert.ok(roleIndex >= 0);
  assert.ok(eventIndex >= 0);
  assert.ok(roleIndex < eventIndex);
  assert.ok(route.methods.get);
  assert.ok(route.stack.some((layer) => layer.handle === require('../../../middleware/authMiddleware')));
  assert.equal(route.stack.at(-1).handle, getViewerRole);
});

test('viewer role handler returns only role and impersonation status', () => {
  const res = response();
  getViewerRole({ user: { role: 'admin', email: 'private@example.test' }, isImpersonation: true }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.data, { role: 'admin', impersonating: true });
});

test('event write routes guard impersonated sessions except judge-token redemption', () => {
  const router = require('../../../routes/events.Route');
  const writeMethods = new Set(['post', 'put', 'patch', 'delete']);
  const writeRoutes = router.stack
    .filter((layer) => layer.route && Object.keys(layer.route.methods).some((method) => writeMethods.has(method)))
    .filter((layer) => layer.route.path !== '/events/judge/redeem');

  assert.ok(writeRoutes.length > 0);
  for (const layer of writeRoutes) {
    assert.ok(
      layer.route.stack.some((handler) => handler.handle.name === 'eventWriteGuard'),
      `Missing impersonation write guard on ${Object.keys(layer.route.methods).join(',')} ${layer.route.path}`
    );
  }

  const guard = writeRoutes[0].route.stack.find((handler) => handler.handle.name === 'eventWriteGuard').handle;
  const blocked = response();
  let blockedNext = false;
  guard({ isImpersonation: true }, blocked, () => { blockedNext = true; });
  assert.equal(blocked.statusCode, 403);
  assert.equal(blockedNext, false);

  const allowed = response();
  let allowedNext = false;
  guard({ isImpersonation: false }, allowed, () => { allowedNext = true; });
  assert.equal(allowedNext, true);
});

test('authentication middleware rejects viewer-role requests without a token', async () => {
  const authenticateToken = require('../../../middleware/authMiddleware');
  const res = response();
  let nextCalled = false;

  await authenticateToken({ headers: {} }, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.data, { error: 'TOKEN_EXPIRED', message: 'Token expired' });
  assert.equal(nextCalled, false);
});

test('cover reservation route requires authentication and admin authorization', () => {
  const router = require('../../../routes/events.Route');
  const route = router.stack.find((layer) => layer.route?.path === '/events/cover-upload')?.route;
  assert.ok(route?.methods.post);
  const handlers = route.stack.map((layer) => layer.handle);
  assert.ok(handlers.includes(require('../../../middleware/authMiddleware')));
  assert.ok(handlers.includes(require('../../../middleware/requireAdmin')));
  assert.equal(handlers.at(-1), createCoverUpload);
});

const id = () => new mongoose.Types.ObjectId();
const ownerId = id();
const coId = id();
const outsiderId = id();
const at = (hours) => new Date(Date.now() + hours * 3600000);

function eventData(eventId = id()) {
  return {
    _id: eventId,
    tenantId: 'tenant',
    slug: 'test',
    title: 'Test',
    overview: 'Overview',
    category: 'hackathon',
    participation: { type: 'individual' },
    schedule: {
      registrationOpensAt: at(1),
      registrationClosesAt: at(2),
      eventStartsAt: at(3),
      eventEndsAt: at(4),
      submissionDeadlineAt: at(4),
      judgingStartsAt: at(5),
      judgingEndsAt: at(6),
      resultsPublishAt: at(7),
      themeRevealAt: at(3),
    },
    themes: ['Secret'],
    organizers: [
      { authorId: ownerId, role: 'owner' },
      { authorId: coId, role: 'co_organizer' },
    ],
    createdBy: ownerId,
  };
}

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(data) { this.data = data; return this; },
  };
}

function request(body = {}, authorId = ownerId) {
  return { user: { tenantId: 'tenant', role: 'admin' }, authorDoc: { _id: authorId }, body };
}

test('getEvent identifies the viewer and preserves hidden themes', async (t) => {
  const event = new Event(eventData());
  t.mock.method(Event, 'findOne', async () => event);
  t.mock.method(EventPartner, 'find', () => ({
    sort() { return this; },
    populate() { return this; },
    async lean() { return []; },
  }));
  for (const [authorId, role] of [[ownerId, 'owner'], [coId, 'co_organizer'], [outsiderId, null]]) {
    const res = response();
    await getEvent({ ...request({}, authorId), params: { eventId: String(event._id) } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.event.viewerOrganizerRole, role);
    assert.deepEqual(res.data.event.themes, role ? ['Secret'] : []);
  }
});

test('tagline and venue default, trim and enforce length', async () => {
  const event = new Event(eventData());
  assert.equal(event.tagline, '');
  assert.equal(event.venue, '');
  event.tagline = '  tagline  ';
  event.venue = '  venue  ';
  await event.validate();
  assert.equal(event.tagline, 'tagline');
  assert.equal(event.venue, 'venue');
  event.tagline = 'x'.repeat(201);
  event.venue = 'x'.repeat(201);
  await assert.rejects(event.validate(), (err) => Boolean(err.errors.tagline && err.errors.venue));
});

test('event list returns tagline and venue on cache miss and cache hit', async (t) => {
  const event = { ...eventData(), tagline: 'A tagline', venue: 'A venue' };
  let cached = null;
  t.mock.method(redisClient, 'get', async (key) => key.endsWith(':recent') ? cached : null);
  t.mock.method(redisClient, 'setEx', async (_key, _ttl, value) => { cached = value; });
  let reads = 0;
  t.mock.method(Event, 'find', () => {
    reads++;
    return {
      select(fields) {
        const selected = fields.split(' ');
        this.result = Object.fromEntries(Object.entries(event).filter(([key]) => selected.includes(key) || key === '_id' || key === 'schedule'));
        return this;
      },
      sort() { return this; },
      limit() { return this; },
      async lean() { return [this.result]; },
    };
  });
  for (let i = 0; i < 2; i++) {
    const res = response();
    await listEvents({ user: { tenantId: 'tenant' }, query: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.events[0].tagline, 'A tagline');
    assert.equal(res.data.events[0].venue, 'A venue');
  }
  assert.equal(reads, 1);
});

test('cover reservation and creation enforce upload and preserve text fields', async (t) => {
  let headError = null;
  let creates = 0;
  let reservation;
  t.mock.method(S3Client.prototype, 'send', async (command) => {
    assert.ok(command instanceof HeadObjectCommand || command instanceof PutObjectTaggingCommand);
    if (command instanceof HeadObjectCommand && headError) throw headError;
    return {};
  });
  t.mock.method(EventCoverReservation, 'create', async (data) => {
    reservation = { ...data, used: false };
    return reservation;
  });
  t.mock.method(EventCoverReservation, 'findOneAndUpdate', async (filter) => {
    if (!reservation || String(reservation._id) !== filter._id ||
        reservation.tenantId !== filter.tenantId || reservation.key !== filter.key ||
        String(reservation.reservedBy) !== String(filter.reservedBy) ||
        reservation.used || reservation.expiresAt <= filter.expiresAt.$gt) return null;
    reservation.used = true;
    return reservation;
  });
  t.mock.method(mongoose, 'startSession', async () => ({
    async withTransaction(fn) { await fn(); },
    async endSession() {},
  }));
  t.mock.method(Event, 'updateOne', async () => ({ modifiedCount: 1 }));
  t.mock.method(Event, 'exists', async () => false);
  t.mock.method(Event, 'create', async ([data]) => {
    creates++;
    const event = new Event(data);
    await event.validate();
    return [event];
  });

  let res = response();
  await createCoverUpload({ ...request({ contentType: 'image/png' }), user: { role: 'student' } }, res);
  assert.equal(res.statusCode, 403);
  res = response();
  await createCoverUpload(request({ contentType: 'application/pdf' }), res);
  assert.equal(res.statusCode, 400);
  res = response();
  await createCoverUpload(request({ contentType: 'image/png' }), res);
  assert.equal(res.statusCode, 201);
  assert.match(res.data.eventId, /^[0-9a-f]{24}$/);
  assert.match(res.data.key, new RegExp(`^events/${res.data.eventId}/cover/[^/]+\\.png$`));
  assert.ok(signedCommand instanceof PutObjectCommand);
  assert.equal(signedCommand.input.Key, res.data.key);
  assert.equal(signedCommand.input.ContentType, 'image/png');
  assert.equal(signedCommand.input.IfNoneMatch, '*');
  assert.equal(signedCommand.input.Tagging, 'cover-status=pending');
  assert.equal(res.data.headers['If-None-Match'], '*');
  assert.equal(res.data.headers['x-amz-tagging'], 'cover-status=pending');
  assert.equal(creates, 0);

  const { eventId, key } = res.data;
  const body = { ...eventData(eventId), _id: eventId, coverKey: key, tagline: '  hello  ', venue: '  hall  ' };
  res = response();
  await createEvent({ ...request(body), user: { tenantId: 'tenant', role: 'student' } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(creates, 0);
  for (const bad of [{ _id: 'bad' }, { coverKey: undefined }, { coverKey: `events/${id()}/cover/image.png` }]) {
    res = response();
    await createEvent(request({ ...body, ...bad }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(creates, 0);
  }
  headError = Object.assign(new Error('missing'), { name: 'NotFound' });
  res = response();
  await createEvent(request(body), res);
  assert.equal(res.statusCode, 409);
  assert.equal(creates, 0);
  headError = new Error('S3 unavailable');
  t.mock.method(console, 'error', () => {});
  res = response();
  await createEvent(request(body), res);
  assert.equal(res.statusCode, 500);
  assert.equal(creates, 0);
  headError = null;
  res = response();
  await createEvent(request(body, outsiderId), res);
  assert.equal(res.statusCode, 409);
  assert.equal(creates, 0);
  res = response();
  await createEvent(request(body), res);
  assert.equal(res.statusCode, 201);
  assert.equal(String(res.data.event._id), eventId);
  assert.equal(res.data.event.tagline, 'hello');
  assert.equal(res.data.event.venue, 'hall');
  assert.equal(res.data.event.coverKey, key);
  assert.equal(String(res.data.event.organizers[0].authorId), String(ownerId));
  assert.equal(res.data.event.organizers[0].role, 'owner');
  assert.equal(res.data.event.coverTagPendingKey, undefined);
  assert.equal(res.data.coverTagPending, false);
  res = response();
  await createEvent(request(body), res);
  assert.equal(res.statusCode, 409);
  assert.equal(creates, 1);
});

test('cover edits require organiser access, matching key and existing object', async (t) => {
  const event = new Event(eventData());
  let headError = null;
  let heads = 0;
  let saves = 0;
  t.mock.method(Event, 'findOne', async () => event);
  t.mock.method(event, 'save', async () => { saves++; return event; });
  t.mock.method(S3Client.prototype, 'send', async (command) => {
    assert.ok(command instanceof HeadObjectCommand);
    heads++;
    if (headError) throw headError;
    return {};
  });
  const invoke = async (body, authorId = ownerId) => {
    const res = response();
    await updateEvent({ ...request(body, authorId), params: { eventId: String(event._id) } }, res);
    return res;
  };
  let res = await invoke({ coverKey: `events/${event._id}/cover/new.png` }, outsiderId);
  assert.equal(res.statusCode, 403);
  assert.equal(heads, 0);
  res = await invoke({ coverKey: `events/${id()}/cover/new.png` });
  assert.equal(res.statusCode, 400);
  assert.equal(heads, 0);
  headError = Object.assign(new Error('missing'), { $metadata: { httpStatusCode: 404 } });
  res = await invoke({ coverKey: `events/${event._id}/cover/new.png` });
  assert.equal(res.statusCode, 409);
  assert.equal(saves, 0);
  headError = null;
  res = response();
  await createUpload({ ...request({ kind: 'cover', contentType: 'image/webp' }, coId), params: { eventId: String(event._id) } }, res);
  assert.equal(res.statusCode, 201);
  const key = res.data.key;
  assert.match(key, new RegExp(`^events/${event._id}/cover/[^/]+\\.webp$`));
  res = await invoke({ coverKey: key, tagline: 'updated', venue: 'updated venue' }, coId);
  assert.equal(res.statusCode, 200);
  assert.equal(event.coverKey, key);
  assert.equal(event.tagline, 'updated');
  assert.equal(event.venue, 'updated venue');
  assert.equal(saves, 1);
  event.cancelledAt = new Date();
  res = await invoke({ coverKey: key }, coId);
  assert.equal(res.statusCode, 409);
  assert.equal(saves, 1);
});
