const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const https = require('node:https');

const dbPath = require.resolve('../../../db');
let connections = 0;
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: async () => { connections++; },
};
const reconciliationPath = require.resolve('../../../utils/events/coverTagReconciliation');
let result = { processed: 0, failed: 0 };
require.cache[reconciliationPath] = {
  id: reconciliationPath, filename: reconciliationPath, loaded: true,
  exports: { reconcileCoverTags: async () => result },
};
const { reconcileCovers } = require('../coverReconciliation.Controller');

const response = () => ({
  status(code) { this.statusCode = code; return this; },
  json(data) { this.data = data; return this; },
});

test('cron authenticates and reports successful and failed runs to the monitor', async (t) => {
  const oldSecret = process.env.CRON_SECRET;
  const oldUrl = process.env.EVENT_COVER_HEALTHCHECK_URL;
  t.after(() => {
    if (oldSecret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = oldSecret;
    if (oldUrl === undefined) delete process.env.EVENT_COVER_HEALTHCHECK_URL; else process.env.EVENT_COVER_HEALTHCHECK_URL = oldUrl;
  });
  process.env.CRON_SECRET = 'local-test-secret';
  process.env.EVENT_COVER_HEALTHCHECK_URL = 'https://hc-ping.com/local-test';
  const calls = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(https, 'get', (url, callback) => {
    calls.push(url.pathname);
    const req = new EventEmitter();
    req.setTimeout = () => req;
    queueMicrotask(() => callback({ statusCode: 200, resume() {} }));
    return req;
  });

  let res = response();
  await reconcileCovers({ get: () => 'Bearer wrong' }, res);
  assert.equal(res.statusCode, 401);
  assert.equal(connections, 0);
  assert.deepEqual(calls, []);

  res = response();
  await reconcileCovers({ get: () => 'Bearer local-test-secret' }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls, ['/local-test']);

  result = { processed: 0, failed: 1 };
  res = response();
  await reconcileCovers({ get: () => 'Bearer local-test-secret' }, res);
  assert.equal(res.statusCode, 500);
  assert.deepEqual(calls, ['/local-test', '/local-test/fail']);
});
