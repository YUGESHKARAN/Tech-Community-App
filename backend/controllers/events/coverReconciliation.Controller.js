const crypto = require('crypto');
const https = require('https');
const connectToDatabase = require('../../db');
const { reconcileCoverTags } = require('../../utils/events/coverTagReconciliation');

function healthcheckUrl() {
  let url;
  try {
    url = new URL(process.env.EVENT_COVER_HEALTHCHECK_URL);
  } catch {
    throw new Error('Invalid event cover healthcheck URL');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'hc-ping.com' ||
      url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid event cover healthcheck URL');
  }
  return url;
}

function pingHealthcheck(baseUrl, failed) {
  const url = new URL(baseUrl);
  if (failed) url.pathname = `${url.pathname.replace(/\/$/, '')}/fail`;
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      response.resume();
      if (response.statusCode < 200 || response.statusCode >= 300) {
        reject(new Error(`Healthcheck returned HTTP ${response.statusCode}`));
      } else {
        resolve();
      }
    });
    request.setTimeout(5000, () => request.destroy(new Error('Healthcheck timed out')));
    request.on('error', (err) => {
      const code = typeof err.code === 'string' && /^[A-Z0-9_]+$/.test(err.code) ? err.code : 'unknown';
      reject(new Error(`Healthcheck request failed (${code})`));
    });
  });
}

const reconcileCovers = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ message: 'Cron secret is not configured' });
  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(req.get('authorization') || '');
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  let url;
  try {
    url = healthcheckUrl();
    await connectToDatabase();
    const result = await reconcileCoverTags();
    if (result.failed) throw new Error(`${result.failed} cover tags could not be committed`);
    await pingHealthcheck(url, false);
    return res.status(200).json(result);
  } catch (err) {
    console.error('Cover reconciliation run failed:', err.message);
    if (url) {
      try {
        await pingHealthcheck(url, true);
      } catch (pingError) {
        console.error('Cover reconciliation failure alert failed:', pingError.message);
      }
    }
    return res.status(500).json({ message: 'Cover reconciliation failed' });
  }
};

module.exports = { reconcileCovers };
