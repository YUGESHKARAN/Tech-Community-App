const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const backend = path.resolve(__dirname);
const protocol = ['mongo', 'db'].join('');
const url = (scheme, hosts) => `${scheme}://${hosts}/events`;
const previewUri = url(protocol, 'preview.invalid');
const productionUri = url(protocol, 'blog.adtwl.mongodb.net');

function run({ vercelEnv, uri = previewUri }) {
  const env = { ...process.env, NODE_ENV: 'test' };
  delete env.VERCEL_ENV;
  if (vercelEnv !== undefined) env.VERCEL_ENV = vercelEnv;
  delete env.MONGODB_URL;
  if (uri !== null) env.MONGODB_URL = uri;

  const script = `
    const mongoosePath = require.resolve('mongoose');
    let connected;
    require.cache[mongoosePath] = {
      id: mongoosePath, filename: mongoosePath, loaded: true,
      exports: {
        connection: { readyState: 0, on() {} },
        connect: async uri => { connected = uri; }
      }
    };
    const dotenvPath = require.resolve('dotenv');
    require.cache[dotenvPath] = {
      id: dotenvPath, filename: dotenvPath, loaded: true,
      exports: { config() {} }
    };
    (async () => {
      const connect = require('./db');
      await connect(1);
      if (connected !== process.env.EXPECTED_TEST_URI) throw new Error('Wrong database selected');
      console.log('Selection verified');
    })().catch(err => { console.error(err.message); process.exitCode = 1; });
  `;
  env.EXPECTED_TEST_URI = uri || '';
  return spawnSync(process.execPath, ['-e', script], {
    cwd: backend, env, encoding: 'utf8', timeout: 10000,
  });
}

test('preview selects MONGODB_URL without logging its value', () => {
  const result = run({ vercelEnv: 'preview' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Database configuration: MONGODB_URL\b/);
  assert.match(result.stdout, /Selection verified/);
  assert.ok(!result.stdout.includes(previewUri));
});

test('preview rejects missing, empty and invalid MONGODB_URL at startup', () => {
  for (const uri of [null, '', '   ', 'not-a-database-uri']) {
    const result = run({ vercelEnv: 'preview', uri });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /MONGODB_URL (environment variable is not set|is not a valid MongoDB connection string)/);
    assert.doesNotMatch(result.stdout, /Selection verified|MONGODB_URL\b/);
  }
});

test('preview rejects production host in SRV and multi-host connection strings', () => {
  for (const uri of [
    url(`${protocol}+srv`, 'BLOG.ADTWL.MONGODB.NET'),
    url(protocol, 'blog.adtwl.mongodb.net.'),
    url(protocol, 'preview.invalid:27017,blog.adtwl.mongodb.net:27017'),
  ]) {
    const result = run({ vercelEnv: 'preview', uri });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /must not point to the production database host/);
    assert.ok(!result.stderr.includes(uri));
  }
});

test('production and an unset VERCEL_ENV do not apply the preview guard', () => {
  for (const vercelEnv of ['production', undefined]) {
    const result = run({ vercelEnv, uri: productionUri });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Database configuration: MONGODB_URL\b/);
    assert.match(result.stdout, /Selection verified/);
    assert.ok(!result.stdout.includes(productionUri));
  }
});
