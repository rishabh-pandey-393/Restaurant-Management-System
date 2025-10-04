const express = require('express');
const Order = require('../models/Order');
const User = require('../models/User');
const Table = require('../models/Table');
const { auth, authorize } = require('../middleware/auth');
const moment = require('moment');

const router = express.Router();

// Get dashboard stats (manager only)
router.get('/dashboard', auth, authorize('manager'), async (req, res) => {
  try {
    const today = moment().startOf('day');
    const thisMonth = moment().startOf('month');
    
    // Revenue analytics
    const todayRevenue = await Order.aggregate([
      {
        $match: {
          status: 'paid',
          paidAt: { $gte: today.toDate() }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$totalAmount' }
        }
      }
    ]);

    const monthlyRevenue = await Order.aggregate([
      {
        $match: {
          status: 'paid',
          paidAt: { $gte: thisMonth.toDate() }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Table status
    const tableStats = await Table.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Staff status
    const staffStats = await User.aggregate([
      {
        $match: {
          role: { $in: ['chef', 'dish_server'] }
        }
      },
      {
        $group: {
          _id: { role: '$role', isWorking: '$isWorking' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Popular dishes
    const popularDishes = await Order.aggregate([
      { $unwind: '$dishes' },
      {
        $lookup: {
          from: 'menuitems',
          localField: 'dishes.menuItem',
          foreignField: '_id',
          as: 'menuItem'
        }
      },
      { $unwind: '$menuItem' },
      {
        $group: {
          _id: '$menuItem._id',
          name: { $first: '$menuItem.name' },
          totalOrdered: { $sum: '$dishes.quantity' },
          revenue: { $sum: { $multiply: ['$dishes.quantity', '$menuItem.price'] } }
        }
      },
      { $sort: { totalOrdered: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      revenue: {
        today: todayRevenue[0]?.total || 0,
        monthly: monthlyRevenue[0]?.total || 0
      },
      tables: tableStats,
      staff: staffStats,
      popularDishes
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get sales analytics with date range
router.get('/sales', auth, authorize('manager'), async (req, res) => {
  try {
    const { period, startDate, endDate } = req.query;
    
    let dateFilter = {};
    
    switch (period) {
      case 'daily':
        dateFilter = {
          paidAt: {
            $gte: moment().startOf('day').toDate(),
            $lte: moment().endOf('day').toDate()
          }
        };
        break;
      case 'monthly':
        dateFilter = {
          paidAt: {
            $gte: moment().startOf('month').toDate(),
            $lte: moment().endOf('month').toDate()
          }
        };
        break;
      case 'yearly':
        dateFilter = {
          paidAt: {
            $gte: moment().startOf('year').toDate(),
            $lte: moment().endOf('year').toDate()
          }
        };
        break;
      case 'custom':
        if (startDate && endDate) {
          dateFilter = {
            paidAt: {
              $gte: moment(startDate).startOf('day').toDate(),
              $lte: moment(endDate).endOf('day').toDate()
            }
          };
        }
        break;
    }

    const salesData = await Order.aggregate([
      {
        $match: {
          status: 'paid',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$paidAt' }
          },
          totalRevenue: { $sum: '$totalAmount' },
          orderCount: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(salesData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get staff performance metrics
router.get('/staff-performance', auth, authorize('manager'), async (req, res) => {
  try {
    const weekStart = moment().startOf('week');
    
    const staffPerformance = await User.aggregate([
      {
        $match: {
          role: { $in: ['chef', 'dish_server'] }
        }
      },
      {
        $lookup: {
          from: 'orders',
          let: { userId: '$_id', userRole: '$role' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $gte: ['$createdAt', weekStart.toDate()] },
                    {
                      $or: [
                        // For servers: match assignedServer
                        {
                          $and: [
                            { $eq: ['$$userRole', 'dish_server'] },
                            { $eq: ['$assignedServer', '$$userId'] }
                          ]
                        },
                        // For chefs: match assignedChef in dishes
                        {
                          $and: [
                            { $eq: ['$$userRole', 'chef'] },
                            {
                              $gt: [
                                {
                                  $size: {
                                    $filter: {
                                      input: '$dishes',
                                      cond: { $eq: ['$$this.assignedChef', '$$userId'] }
                                    }
                                  }
                                },
                                0
                              ]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                }
              }
            }
          ],
          as: 'assignedOrders'
        }
      },
      {
        $addFields: {
          // For chefs, count dishes assigned to them
          assignedDishes: {
            $cond: {
              if: { $eq: ['$role', 'chef'] },
              then: {
                $reduce: {
                  input: '$assignedOrders',
                  initialValue: 0,
                  in: {
                    $add: [
                      '$$value',
                      {
                        $size: {
                          $filter: {
                            input: '$$this.dishes',
                            cond: { $eq: ['$$this.assignedChef', '$_id'] }
                          }
                        }
                      }
                    ]
                  }
                }
              },
              else: 0
            }
          }
        }
      },
      {
        $project: {
          username: 1,
          role: 1,
          isWorking: 1,
          ordersHandled: {
            $cond: {
              if: { $eq: ['$role', 'chef'] },
              then: '$assignedDishes',
              else: { $size: '$assignedOrders' }
            }
          },
          weeklyRevenue: {
            $sum: '$assignedOrders.totalAmount'
          }
        }
      }
    ]);

    res.json(staffPerformance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
