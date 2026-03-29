const mongoose = require('mongoose');

const hallBookingSchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  functionName: { type: String, required: true },
  date: { type: String, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  members: { type: Number, required: true },
  cabin: { type: Number, required: true },
  pricingMode: { type: String, required: true }, // 'hour' or 'person'
  baseAmount: { type: Number, required: true },
  amountDetail: { type: String },
  totalAmount: { type: Number, required: true },
  bookedOn: { type: String },
  bookedAt: { type: String },
  extraCharge: { type: Number, default: 0 },
  extraNote: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('HallBooking', hallBookingSchema);
