const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  kmPrice: { type: Number, default: 20 },
  upi: { type: String, default: '' },
  hallHourRate: { type: Number, default: 0 },
  hallPersonRate: { type: Number, default: 0 },
  foodOpen: { type: Boolean, default: true },
  hallOpen: { type: Boolean, default: true },
  adminPass: { type: String, default: 'admin123' },
});

module.exports = mongoose.model('Settings', settingsSchema);
