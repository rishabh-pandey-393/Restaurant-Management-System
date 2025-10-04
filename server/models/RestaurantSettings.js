const mongoose = require('mongoose');

const restaurantSettingsSchema = new mongoose.Schema({
  maxTables: {
    type: Number,
    required: true,
    min: 1,
    default: 10
  },
  restaurantName: {
    type: String,
    default: 'Restaurant Management System'
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

module.exports = mongoose.model('RestaurantSettings', restaurantSettingsSchema);
