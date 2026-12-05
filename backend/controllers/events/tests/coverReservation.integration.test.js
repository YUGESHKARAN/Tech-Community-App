const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { S3Client, HeadObjectCommand, PutObjectTaggingCommand } = require('@aws-sdk/client-s3');

const uri = process.env.LOCAL_EVENT_TEST_MONGO_URI;
const redisPath = require.resolve('../../../middleware/redis');
require.cache[redisPath] = {
  id: redisPath, filename: redisPath, loaded: true,
  exports: { get: async () => null, setEx: async () => {}, incr: async () => 1 },
};
const signerPath = require.resolve('@aws-sdk/s3-request-presigner');
require.cache[signerPath] = {
  id: signerPath, filename: signerPath, loaded: true,
  exports: { getSignedUrl: async () => 'https://upload.example.invalid' },
};

const { Event } = require('../../../models/events/event');
const Reservation = require('../../../models/events/eventCoverReservation');
const { createCoverUpload } = require('../media.Controller');
const { createEvent, updateEvent } = require('../event.Controller');
const { reconcileCoverTags } = require('../../../utils/events/coverTagReconciliation');

const objects = new Map();
let failTagging = false;
let originalSend;
const owner = new mongoose.Types.ObjectId();
const other = new mongoose.Types.ObjectId();
const response = () => ({
  status(code) { this.statusCode = code; return this; },
  json(data) { this.data = data; return this; },
});
const request = (body, author = owner, tenantId = 'tenant') => ({
  user: { tenantId, role: 'admin' }, authorDoc: { _id: author }, body,
});
const at = (hours) => new Date(Date.now() + hours * 3600000);
const eventBody = (eventId, key) => ({
  _id: eventId, coverKey: key, title: 'Local test', overview: 'Overview',
  category: 'hackathon', participation: { type: 'individual' },
  schedule: {
    registrationOpensAt: at(1), registrationClosesAt: at(2), eventStartsAt: at(3),
    eventEndsAt: at(4), submissionDeadlineAt: at(4), judgingStartsAt: at(5),
    judgingEndsAt: at(6), resultsPublishAt: at(7), themeRevealAt: at(3),
  },
});

before(async () => {
  if (!uri) return;
  const parsed = new URL(uri);
  if (parsed.protocol !== 'mongodb:' || parsed.hostname !== '127.0.0.1' ||
      parsed.username || parsed.password || !parsed.port) {
    throw new Error('Integration tests require a credential-free 127.0.0.1 MongoDB URI');
  }
  await mongoose.connect(uri, { dbName: 'local_event_cover_test' });
  await Event.init();
  await Reservation.init();
  const indexes = await Reservation.collection.indexes();
  assert.ok(indexes.some((index) => index.key.expiresAt === 1 && index.expireAfterSeconds === 0));
  originalSend = S3Client.prototype.send;
  S3Client.prototype.send = async (command) => {
    if (command instanceof HeadObjectCommand) {
      if (!objects.has(command.input.Key)) {
        throw Object.assign(new Error('missing'), { name: 'NotFound' });
      }
      return {};
    }
    if (command instanceof PutObjectTaggingCommand) {
      if (failTagging) throw new Error('local simulated tagging failure');
      assert.deepEqual(command.input.Tagging.TagSet, [{ Key: 'cover-status', Value: 'committed' }]);
      objects.set(command.input.Key, 'committed');
      return {};
    }
    throw new Error('Unexpected S3 command');
  };
});

after(async () => {
  if (originalSend) S3Client.prototype.send = originalSend;
  if (uri) await mongoose.disconnect();
});

async function reserve() {
  const res = response();
  await createCoverUpload(request({ contentType: 'image/png' }), res);
  assert.equal(res.statusCode, 201);
  objects.set(res.data.key, 'pending');
  return res.data;
}

test('reservation ownership, expiry and validation rollback are enforced', { skip: !uri }, async () => {
  const reserved = await reserve();
  const body = eventBody(reserved.eventId, reserved.key);
  for (const req of [request(body, other), request(body, owner, 'other-tenant')]) {
    const res = response();
    await createEvent(req, res);
    assert.equal(res.statusCode, 409);
  }
  let res = response();
  await createEvent(request({ ...body, title: '' }), res);
  assert.equal(res.statusCode, 400);
  assert.equal((await Reservation.findById(reserved.eventId)).used, false);
  assert.equal(await Event.countDocuments({ _id: reserved.eventId }), 0);

  await Reservation.updateOne({ _id: reserved.eventId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  res = response();
  await createEvent(request(body), res);
  assert.equal(res.statusCode, 409);
  assert.equal(await Event.countDocuments({ _id: reserved.eventId }), 0);
});

test('concurrent use creates one event and commits the cover tag', { skip: !uri }, async () => {
  const reserved = await reserve();
  const body = eventBody(reserved.eventId, reserved.key);
  const first = response();
  const second = response();
  await Promise.all([createEvent(request(body), first), createEvent(request(body), second)]);
  assert.deepEqual([first.statusCode, second.statusCode].sort(), [201, 409]);
  assert.equal((await Reservation.findById(reserved.eventId)).used, true);
  assert.equal(await Event.countDocuments({ _id: reserved.eventId }), 1);
  assert.equal(objects.get(reserved.key), 'committed');
  assert.equal((await Event.findById(reserved.eventId).select('+coverTagPendingKey')).coverTagPendingKey, null);
});

test('failed tag is retried without replacing a newer cover', { skip: !uri }, async (t) => {
  const reserved = await reserve();
  failTagging = true;
  t.mock.method(console, 'error', () => {});
  const res = response();
  await createEvent(request(eventBody(reserved.eventId, reserved.key)), res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.data.coverTagPending, true);
  assert.equal(res.data.event.coverTagPendingKey, undefined);
  assert.equal((await Event.findById(reserved.eventId).select('+coverTagPendingKey')).coverTagPendingKey, reserved.key);

  const replacement = `events/${reserved.eventId}/cover/replacement.png`;
  objects.set(replacement, 'committed');
  const edit = response();
  await updateEvent({
    ...request({ coverKey: replacement }),
    params: { eventId: reserved.eventId },
  }, edit);
  assert.equal(edit.statusCode, 200);
  assert.equal(JSON.stringify(edit.data.event).includes('coverTagPendingKey'), false);
  assert.equal((await Event.findById(reserved.eventId).select('+coverTagPendingKey')).coverTagPendingKey, reserved.key);
  assert.deepEqual(await reconcileCoverTags(), { processed: 0, failed: 1 });
  failTagging = false;
  assert.deepEqual(await reconcileCoverTags(), { processed: 1, failed: 0 });
  const event = await Event.findById(reserved.eventId).select('+coverTagPendingKey');
  assert.equal(event.coverKey, replacement);
  assert.equal(event.coverTagPendingKey, null);
  assert.equal(objects.get(reserved.key), 'committed');
});
