const express = require('express');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// Toggle work status (chef and dish_server only)
router.put('/work-status', auth, authorize('chef', 'dish_server'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    // Check if user can stop working (no active assignments)
    if (user.isWorking && user.assignedTables.length > 0) {
      return res.status(400).json({ 
        message: 'Cannot stop working while serving tables' 
      });
    }

    user.isWorking = !user.isWorking;
    await user.save();

    req.io.emit('staff-status-updated', {
      userId: user._id,
      username: user.username,
      role: user.role,
      isWorking: user.isWorking
    });

    res.json({ isWorking: user.isWorking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all staff (manager only)
router.get('/staff', auth, authorize('manager'), async (req, res) => {
  try {
    const staff = await User.find({ 
      role: { $in: ['chef', 'dish_server'] } 
    }).select('-password');
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update staff member (manager only)
router.put('/staff/:id', auth, authorize('manager'), async (req, res) => {
  try {
    const { id } = req.params;
    const { username, email, password, role } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'Staff member not found' });
    }

    // Check if user is trying to update to an invalid role
    if (role && !['chef', 'dish_server'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Check for duplicate username or email (excluding current user)
    const existingUser = await User.findOne({
      $and: [
        { _id: { $ne: id } },
        { $or: [{ email }, { username }] }
      ]
    });

    if (existingUser) {
      return res.status(400).json({ message: 'Username or email already exists' });
    }

    // Update user fields
    if (username) user.username = username;
    if (email) user.email = email;
    if (role) user.role = role;
    if (password) {
      // Password will be hashed by the pre-save middleware
      user.password = password;
    }

    await user.save();

    // Return user without password
    const updatedUser = await User.findById(id).select('-password');
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get chef queue
router.get('/chef-queue', auth, authorize('chef'), async (req, res) => {
  try {
    const Order = require('../models/Order');
    
    // Get dishes in queue that need assignment
    const queuedOrders = await Order.find({
      'dishes.status': 'queue'
    }).populate('dishes.menuItem table');

    const queue = [];
    queuedOrders.forEach(order => {
      order.dishes.forEach((dish, index) => {
        if (dish.status === 'queue') {
          queue.push({
            orderId: order._id,
            dishIndex: index,
            menuItem: dish.menuItem,
            quantity: dish.quantity,
            specialInstructions: dish.specialInstructions,
            table: order.table
          });
        }
      });
    });

    res.json(queue);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Accept dish from queue (chef only)
router.put('/accept-dish/:orderId/:dishIndex', auth, authorize('chef'), async (req, res) => {
  try {
    const Order = require('../models/Order');
    const { orderId, dishIndex } = req.params;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const dish = order.dishes[dishIndex];
    if (!dish || dish.status !== 'queue') {
      return res.status(400).json({ message: 'Dish not available for acceptance' });
    }

    // Assign the dish to the chef and update status
    dish.assignedChef = req.user._id;
    dish.status = 'pre_active';
    dish.acceptedTime = new Date();

    await order.save();

    req.io.emit('dish-accepted', { orderId, dishIndex, chefId: req.user._id });
    req.io.to('dish_server').emit('order-updated', order);

    res.json({ message: 'Dish accepted successfully', order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
