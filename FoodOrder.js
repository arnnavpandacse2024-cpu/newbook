const mongoose = require('mongoose');

const foodOrderSchema = new mongoose.Schema({
  orderId: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  location: { type: String, required: true },
  distance: { type: Number, required: true },
  mapLink: { type: String },
  items: [{
    name: String,
    price: Number,
    qty: Number,
    total: Number,
  }],
  foodTotal: { type: Number },
  deliveryCharge: { type: Number },
  grandTotal: { type: Number },
  kmRate: { type: Number },
  upi: { type: String },
  date: { type: String },
  time: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('FoodOrder', foodOrderSchema);
