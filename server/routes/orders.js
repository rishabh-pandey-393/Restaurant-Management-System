const express = require('express');
const Order = require('../models/Order');
const Table = require('../models/Table');
const User = require('../models/User');
const MenuItem = require('../models/MenuItem');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// Get customer orders specifically
router.get('/customer', auth, authorize('customer'), async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user._id })
      .populate('dishes.menuItem')
      .populate('table', 'tableNumber')
      .populate('assignedServer', 'username')
      .sort({ createdAt: -1 });
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get orders based on user role
router.get('/', auth, async (req, res) => {
  try {
    let orders;
    
    switch (req.user.role) {
      case 'customer':
        orders = await Order.find({ customer: req.user._id })
          .populate('dishes.menuItem')
          .populate('table', 'tableNumber')
          .populate('assignedServer', 'username')
          .sort({ createdAt: -1 });
        break;
      
      case 'dish_server':
        orders = await Order.find({ assignedServer: req.user._id })
          .populate('dishes.menuItem')
          .populate('table', 'tableNumber')
          .populate('customer', 'username')
          .sort({ createdAt: -1 });
        break;
      
      case 'chef':
        // Get today's date range
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        orders = await Order.find({
          $or: [
            // Active and pre-active dishes
            {
              'dishes.assignedChef': req.user._id,
              'dishes.status': { $in: ['pre_active', 'active'] }
            },
            // Completed dishes from today
            {
              'dishes.assignedChef': req.user._id,
              'dishes.status': 'done',
              'dishes.completedTime': { $gte: today, $lt: tomorrow }
            }
          ]
        })
          .populate('dishes.menuItem')
          .populate('table', 'tableNumber')
          .sort({ createdAt: -1 });
        break;
      
      case 'manager':
        orders = await Order.find()
          .populate('dishes.menuItem')
          .populate('table', 'tableNumber')
          .populate('customer', 'username')
          .populate('assignedServer', 'username')
          .sort({ createdAt: -1 });
        break;
      
      default:
        return res.status(403).json({ message: 'Access denied' });
    }
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new order (customer only)
router.post('/', auth, authorize('customer'), async (req, res) => {
  try {
    const { table, dishes, specialInstructions, totalAmount } = req.body;

    // Check if customer has existing orders at a table
    const customerActiveOrders = await Order.find({
      customer: req.user._id,
      status: { $in: ['pending', 'in_progress'] }
    }).populate('table assignedServer');

    let tableDoc;
    let assignedServer;
    let isNewTableAssignment = false;

    if (customerActiveOrders.length > 0) {
      // Customer has active orders - use existing table and server
      const existingOrder = customerActiveOrders[0];
      tableDoc = existingOrder.table;
      assignedServer = existingOrder.assignedServer;
      
      // Verify the table ID matches what was sent (should be the same)
      if (tableDoc._id.toString() !== table.toString()) {
        return res.status(400).json({ message: 'Must use your current table for additional orders' });
      }
    } else {
      // Customer has no active orders - validate new table availability
      tableDoc = await Table.findById(table);
      if (!tableDoc || tableDoc.status !== 'free') {
        return res.status(400).json({ message: 'Table not available' });
      }
      isNewTableAssignment = true;
    }

    // Validate dishes and calculate total amount
    let calculatedTotal = 0;
    const orderDishes = [];

    for (const dish of dishes) {
      const menuItem = await MenuItem.findById(dish.menuItem);
      if (!menuItem || !menuItem.isAvailable) {
        return res.status(400).json({ message: `Menu item not available: ${dish.menuItem}` });
      }
      calculatedTotal += menuItem.price * dish.quantity;
      orderDishes.push({
        menuItem: dish.menuItem,
        quantity: dish.quantity,
        specialInstructions: dish.specialInstructions || ''
      });
    }

    // Verify total amount
    if (Math.abs(calculatedTotal - totalAmount) > 0.01) {
      return res.status(400).json({ message: 'Total amount mismatch' });
    }

    // Assign server if this is a new table assignment
    if (isNewTableAssignment) {
      const availableServers = await User.find({ 
        role: 'dish_server', 
        isWorking: true 
      }).sort({ assignedTables: 1 });

      if (availableServers.length === 0) {
        return res.status(400).json({ message: 'No servers available' });
      }

      assignedServer = availableServers[0];
    }

    // Create order
    const order = new Order({
      customer: req.user._id,
      table: tableDoc._id,
      assignedServer: assignedServer._id,
      dishes: orderDishes,
      totalAmount,
      specialInstructions: specialInstructions || '',
      status: 'pending'
    });

    await order.save();

    // Update table status only for new assignments
    if (isNewTableAssignment) {
      tableDoc.status = 'occupied';
      tableDoc.assignedServer = assignedServer._id;
      tableDoc.currentOrder = order._id;
      await tableDoc.save();

      // Update server's assigned tables
      assignedServer.assignedTables.push(tableDoc._id);
      await assignedServer.save();
    }

    // Assign dishes to chefs using round-robin
    await assignDishesToChefs(order._id, req.io);

    // Populate order data for response
    await order.populate('dishes.menuItem table assignedServer');

    req.io.emit('new-order', order);
    req.io.to('dish_server').emit('order-assigned', order);

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update dish status (chef only)
router.put('/:orderId/dish/:dishIndex/status', auth, authorize('chef'), async (req, res) => {
  try {
    const { orderId, dishIndex } = req.params;
    const { status } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const dish = order.dishes[dishIndex];
    if (!dish || dish.assignedChef.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    dish.status = status;
    if (status === 'active') {
      dish.startTime = new Date();
    } else if (status === 'done') {
      dish.completedTime = new Date();
    }

    await order.save();

    // Check if all dishes are done - but don't auto-complete the order
    const allDone = order.dishes.every(d => d.status === 'done');
    if (allDone && order.status === 'pending') {
      order.status = 'in_progress';
      await order.save();
    }

    req.io.emit('dish-status-updated', { orderId, dishIndex, status });
    req.io.to('dish_server').emit('order-updated', order);

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Process payment and feedback
router.put('/:orderId/payment', auth, authorize('customer'), async (req, res) => {
  try {
    const { rating, comment } = req.body;

    const order = await Order.findById(req.params.orderId)
      .populate('table assignedServer')
      .populate('dishes.menuItem');
    if (!order || order.customer.toString() !== req.user._id.toString()) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.status = 'paid'; // Changed from 'completed' to 'paid' for consistency
    order.paidAt = new Date();
    order.completedAt = new Date(); // Set completedAt to payment time
    order.feedback = {
      rating,
      comment,
      submittedAt: new Date()
    };

    await order.save();

    // Check if customer has any other unpaid orders at this table
    const otherActiveOrders = await Order.find({
      customer: order.customer,
      table: order.table._id,
      status: { $in: ['pending', 'in_progress'] },
      _id: { $ne: order._id }
    });

    // Only free the table if this was the customer's last unpaid order at this table
    if (otherActiveOrders.length === 0) {
      // Table is already populated, so we can directly modify it
      order.table.status = 'free';
      order.table.assignedServer = null;
      order.table.currentOrder = null;
      await order.table.save();

      // Remove table from server's assigned tables (server is also already populated)
      order.assignedServer.assignedTables = order.assignedServer.assignedTables.filter(
        tableId => tableId.toString() !== order.table._id.toString()
      );
      await order.assignedServer.save();
    }

    req.io.emit('payment-completed', { orderId: order._id, tableNumber: order.table.tableNumber });
    req.io.emit('order-updated', order);

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Helper function to assign dishes to chefs
async function assignDishesToChefs(orderId, io) {
  const order = await Order.findById(orderId);
  const availableChefs = await User.find({ 
    role: 'chef', 
    isWorking: true 
  }).sort({ currentOrders: 1 });

  if (availableChefs.length === 0) return;

  // Find existing pre_active dishes for grouping
  const existingOrders = await Order.find({
    'dishes.status': 'pre_active'
  }).populate('dishes.menuItem');

  // Create a map of menuItem -> chef assignments for pre_active dishes
  const menuItemToChef = {};
  existingOrders.forEach(existingOrder => {
    existingOrder.dishes.forEach(dish => {
      if (dish.status === 'pre_active' && dish.menuItem && dish.assignedChef) {
        menuItemToChef[dish.menuItem._id.toString()] = dish.assignedChef;
      }
    });
  });

  let chefIndex = 0;
  for (let i = 0; i < order.dishes.length; i++) {
    const menuItemId = order.dishes[i].menuItem.toString();
    
    // Check if this menuItem already has a chef working on it in pre_active status
    if (menuItemToChef[menuItemId]) {
      // Assign to the same chef who's already preparing this dish
      order.dishes[i].assignedChef = menuItemToChef[menuItemId];
    } else {
      // Assign to next available chef using round-robin
      const chef = availableChefs[chefIndex % availableChefs.length];
      order.dishes[i].assignedChef = chef._id;
      // Add this assignment to the map for potential future groupings
      menuItemToChef[menuItemId] = chef._id;
      chefIndex++;
    }
    
    order.dishes[i].status = 'pre_active';
  }

  await order.save();
  io.to('chef').emit('dishes-assigned', order);
}

module.exports = router;
