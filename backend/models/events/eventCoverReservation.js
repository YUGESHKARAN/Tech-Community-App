const mongoose = require('mongoose');

const eventCoverReservationSchema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, required: true },
  tenantId: { type: String, required: true, lowercase: true, trim: true },
  key: { type: String, required: true },
  reservedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: true },
  expiresAt: { type: Date, required: true },
  used: { type: Boolean, default: false },
}, { timestamps: true });

eventCoverReservationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('EventCoverReservation', eventCoverReservationSchema);
