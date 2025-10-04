const express = require('express');
const Table = require('../models/Table');
const RestaurantSettings = require('../models/RestaurantSettings');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all tables
router.get('/', auth, async (req, res) => {
  try {
    const tables = await Table.find()
      .populate('assignedServer', 'username')
      .populate('currentOrder');
    res.json(tables);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get available tables
router.get('/available', auth, async (req, res) => {
  try {
    const tables = await Table.find({ status: 'free' });
    res.json(tables);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update table count (manager only)
router.put('/count', auth, authorize('manager'), async (req, res) => {
  try {
    const { maxTables } = req.body;
    
    let settings = await RestaurantSettings.findOne();
    if (!settings) {
      settings = new RestaurantSettings({ maxTables, updatedBy: req.user._id });
    } else {
      settings.maxTables = maxTables;
      settings.updatedBy = req.user._id;
      settings.lastUpdated = new Date();
    }
    await settings.save();

    // Create or remove tables based on new count
    const currentTables = await Table.find();
    const currentCount = currentTables.length;

    if (maxTables > currentCount) {
      // Add new tables
      const tablesToAdd = [];
      for (let i = currentCount + 1; i <= maxTables; i++) {
        tablesToAdd.push({ tableNumber: i });
      }
      await Table.insertMany(tablesToAdd);
    } else if (maxTables < currentCount) {
      // Remove excess tables (only free ones)
      await Table.deleteMany({
        tableNumber: { $gt: maxTables },
        status: 'free'
      });
    }

    const updatedTables = await Table.find()
      .populate('assignedServer', 'username')
      .populate('currentOrder');

    req.io.emit('tables-updated', updatedTables);
    res.json({ message: 'Table count updated successfully', tables: updatedTables });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
