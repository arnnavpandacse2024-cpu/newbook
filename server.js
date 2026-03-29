require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Import Models
const Settings = require('./models/Settings');
const MenuItem = require('./models/MenuItem');
const FoodOrder = require('./models/FoodOrder');
const HallBooking = require('./models/HallBooking');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve static files from root (index.html, script.js, style.css)

// Database Connection
mongoose.connect(process.env.MONGODB_URI)
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB Connection Error:', err));

// --- API ROUTES ---

// 1. Settings Routes
app.get('/api/settings', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({}); // Create default if it doesn't exist
    }
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching settings' });
  }
});

app.post('/api/settings', async (req, res) => {
  try {
    const updateData = req.body;
    let settings = await Settings.findOne();
    if (settings) {
      settings = await Settings.findOneAndUpdate({}, updateData, { new: true });
    } else {
      settings = await Settings.create(updateData);
    }
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: 'Server error updating settings' });
  }
});

// 2. Menu Routes
app.get('/api/menu', async (req, res) => {
  try {
    const items = await MenuItem.find();
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching menu' });
  }
});

app.post('/api/menu', async (req, res) => {
  try {
    const newItem = await MenuItem.create(req.body);
    res.status(201).json(newItem);
  } catch (error) {
    res.status(500).json({ error: 'Server error creating menu item' });
  }
});

app.put('/api/menu/:id', async (req, res) => {
  try {
    const updated = await MenuItem.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Server error updating menu item' });
  }
});

app.delete('/api/menu/:id', async (req, res) => {
  try {
    await MenuItem.findOneAndDelete({ id: req.params.id });
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Server error deleting menu item' });
  }
});

// 3. Food Order Routes
app.get('/api/food-orders', async (req, res) => {
  try {
    const orders = await FoodOrder.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching food orders' });
  }
});

app.post('/api/food-orders', async (req, res) => {
  try {
    const order = await FoodOrder.create(req.body);
    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ error: 'Server error storing food order' });
  }
});

// 4. Hall Booking Routes
app.get('/api/hall-bookings', async (req, res) => {
  try {
    const bookings = await HallBooking.find().sort({ createdAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: 'Server error fetching hall bookings' });
  }
});

app.post('/api/hall-bookings', async (req, res) => {
  try {
    const booking = await HallBooking.create(req.body);
    res.status(201).json(booking);
  } catch (error) {
    res.status(500).json({ error: 'Server error storing hall booking' });
  }
});

app.put('/api/hall-bookings/:id', async (req, res) => {
  try {
    const updated = await HallBooking.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Server error updating hall booking' });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
