const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.AWS_ACCESS_KEY_ID = 'LOCALTEST';
process.env.AWS_SECRET_ACCESS_KEY = 'local-only-test-key';
delete process.env.AWS_SESSION_TOKEN;
process.env.AWS_REGION = 'us-east-1';

const redisPath = require.resolve('../../../middleware/redis');
require.cache[redisPath] = {
  id: redisPath, filename: redisPath, loaded: true,
  exports: { incr: async () => 1 },
};
const Reservation = require('../../../models/events/eventCoverReservation');
const { createCoverUpload } = require('../media.Controller');

test('presigned create-cover upload binds all required headers and persists its reservation', async (t) => {
  let reservation;
  t.mock.method(Reservation, 'create', async (data) => { reservation = data; });
  const authorId = new mongoose.Types.ObjectId();
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(data) { this.data = data; return this; },
  };
  const before = Date.now();
  await createCoverUpload({
    user: { role: 'admin', tenantId: 'tenant' },
    authorDoc: { _id: authorId },
    body: { contentType: 'image/png' },
  }, res);

  assert.equal(res.statusCode, 201);
  const headers = new URL(res.data.uploadUrl).searchParams.get('X-Amz-SignedHeaders').split(';');
  for (const header of ['content-type', 'if-none-match', 'x-amz-tagging']) {
    assert.ok(headers.includes(header), `${header} must be signed`);
  }
  assert.deepEqual(res.data.headers, {
    'Content-Type': 'image/png', 'If-None-Match': '*', 'x-amz-tagging': 'cover-status=pending',
  });
  assert.equal(reservation._id, res.data.eventId);
  assert.equal(reservation.key, res.data.key);
  assert.equal(reservation.reservedBy, authorId);
  assert.equal(reservation.tenantId, 'tenant');
  assert.ok(reservation.expiresAt.getTime() >= before + 24 * 60 * 60 * 1000);
});
