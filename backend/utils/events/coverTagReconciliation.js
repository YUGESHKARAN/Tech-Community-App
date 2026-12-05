const { Event } = require('../../models/events/event');
const { commitCoverTag } = require('../../controllers/events/media.Controller');

async function finalizeCoverTag(eventId, key) {
  if (typeof key !== 'string' || !key) throw new Error('Pending cover key is missing');
  await commitCoverTag(key);
  await Event.updateOne(
    { _id: eventId, coverTagPendingKey: key },
    { $set: { coverTagPendingKey: null } }
  );
}

async function reconcileCoverTags({ deadline = Date.now() + 40000 } = {}) {
  let lastId = null;
  let processed = 0;
  let failed = 0;

  while (Date.now() < deadline) {
    const filter = { coverTagPendingKey: { $type: 'string' } };
    if (lastId) filter._id = { $gt: lastId };
    const events = await Event.find(filter)
      .select('+coverTagPendingKey')
      .sort({ _id: 1 })
      .limit(50)
      .lean();
    if (!events.length) return { processed, failed };

    for (const event of events) {
      if (Date.now() >= deadline) throw new Error('Cover reconciliation exceeded its time limit');
      try {
        await finalizeCoverTag(event._id, event.coverTagPendingKey);
        processed++;
      } catch (err) {
        failed++;
        console.error('Cover reconciliation failed for event', String(event._id), err.message);
      }
      lastId = event._id;
    }
  }
  throw new Error('Cover reconciliation exceeded its time limit');
}

module.exports = { finalizeCoverTag, reconcileCoverTags };
