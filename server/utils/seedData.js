const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const path = require('path');

// Load environment variables from .env file
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Order = require('../models/Order');
const RestaurantSettings = require('../models/RestaurantSettings');

const connectDB = require('../config/database');

const seedData = async () => {
  try {
    await connectDB();

    // Clear existing data
    await User.deleteMany({});
    await MenuItem.deleteMany({});
    await Table.deleteMany({});
    await Order.deleteMany({});
    await RestaurantSettings.deleteMany({});

    console.log('Existing data cleared...');

    // Create sample users
    const hashedPassword = await bcrypt.hash('password123', 12);

    const users = [
      {
        username: 'manager',
        email: 'manager@restaurant.com',
        password: hashedPassword,
        role: 'manager'
      },
      {
        username: 'chef1',
        email: 'chef1@restaurant.com',
        password: hashedPassword,
        role: 'chef',
        isWorking: true
      },
      {
        username: 'chef2',
        email: 'chef2@restaurant.com',
        password: hashedPassword,
        role: 'chef',
        isWorking: false
      },
      {
        username: 'server1',
        email: 'server1@restaurant.com',
        password: hashedPassword,
        role: 'dish_server',
        isWorking: true
      },
      {
        username: 'server2',
        email: 'server2@restaurant.com',
        password: hashedPassword,
        role: 'dish_server',
        isWorking: false
      },
      {
        username: 'customer1',
        email: 'customer1@example.com',
        password: hashedPassword,
        role: 'customer'
      },
      {
        username: 'customer2',
        email: 'customer2@example.com',
        password: hashedPassword,
        role: 'customer'
      }
    ];

    await User.insertMany(users);
    console.log('Sample users created...');

    // Create sample menu items
    const menuItems = [
      // Appetizers
      {
        name: 'Caesar Salad',
        description: 'Fresh romaine lettuce with parmesan cheese, croutons, and Caesar dressing',
        price: 12.99,
        category: 'appetizer',
        nutritionalInfo: {
          calories: 350,
          allergens: ['dairy', 'gluten'],
          dietaryRestrictions: ['vegetarian']
        },
        preparationTime: 10
      },
      {
        name: 'Buffalo Wings',
        description: 'Spicy chicken wings served with blue cheese dressing',
        price: 14.99,
        category: 'appetizer',
        nutritionalInfo: {
          calories: 480,
          allergens: ['dairy'],
          dietaryRestrictions: []
        },
        preparationTime: 15
      },
      {
        name: 'Mozzarella Sticks',
        description: 'Crispy breaded mozzarella with marinara sauce',
        price: 9.99,
        category: 'appetizer',
        nutritionalInfo: {
          calories: 420,
          allergens: ['dairy', 'gluten'],
          dietaryRestrictions: ['vegetarian']
        },
        preparationTime: 12
      },

      // Main Courses
      {
        name: 'Grilled Salmon',
        description: 'Fresh Atlantic salmon with lemon herb seasoning, served with vegetables',
        price: 24.99,
        category: 'main_course',
        nutritionalInfo: {
          calories: 520,
          allergens: ['fish'],
          dietaryRestrictions: ['gluten_free']
        },
        preparationTime: 20
      },
      {
        name: 'Ribeye Steak',
        description: '12oz premium ribeye steak grilled to perfection with garlic butter',
        price: 32.99,
        category: 'main_course',
        nutritionalInfo: {
          calories: 680,
          allergens: ['dairy'],
          dietaryRestrictions: ['gluten_free']
        },
        preparationTime: 25
      },
      {
        name: 'Chicken Parmesan',
        description: 'Breaded chicken breast with marinara sauce and melted mozzarella',
        price: 19.99,
        category: 'main_course',
        nutritionalInfo: {
          calories: 590,
          allergens: ['dairy', 'gluten'],
          dietaryRestrictions: []
        },
        preparationTime: 18
      },
      {
        name: 'Vegetarian Pasta',
        description: 'Penne pasta with roasted vegetables in garlic olive oil',
        price: 16.99,
        category: 'main_course',
        nutritionalInfo: {
          calories: 450,
          allergens: ['gluten'],
          dietaryRestrictions: ['vegetarian', 'vegan']
        },
        preparationTime: 15
      },

      // Desserts
      {
        name: 'Chocolate Lava Cake',
        description: 'Warm chocolate cake with molten center, served with vanilla ice cream',
        price: 8.99,
        category: 'dessert',
        nutritionalInfo: {
          calories: 520,
          allergens: ['dairy', 'gluten', 'eggs'],
          dietaryRestrictions: ['vegetarian']
        },
        preparationTime: 12
      },
      {
        name: 'Tiramisu',
        description: 'Classic Italian dessert with coffee-soaked ladyfingers and mascarpone',
        price: 7.99,
        category: 'dessert',
        nutritionalInfo: {
          calories: 380,
          allergens: ['dairy', 'gluten', 'eggs'],
          dietaryRestrictions: ['vegetarian']
        },
        preparationTime: 5
      },

      // Beverages
      {
        name: 'Fresh Orange Juice',
        description: 'Freshly squeezed orange juice',
        price: 4.99,
        category: 'beverage',
        nutritionalInfo: {
          calories: 120,
          allergens: [],
          dietaryRestrictions: ['vegetarian', 'vegan', 'gluten_free']
        },
        preparationTime: 3
      },
      {
        name: 'Coffee',
        description: 'Premium roasted coffee beans, served hot',
        price: 2.99,
        category: 'beverage',
        nutritionalInfo: {
          calories: 5,
          allergens: [],
          dietaryRestrictions: ['vegetarian', 'vegan', 'gluten_free']
        },
        preparationTime: 5
      },
      {
        name: 'Craft Beer',
        description: 'Local craft beer selection',
        price: 6.99,
        category: 'beverage',
        nutritionalInfo: {
          calories: 180,
          allergens: ['gluten'],
          dietaryRestrictions: []
        },
        preparationTime: 2
      },

      // Salads
      {
        name: 'Greek Salad',
        description: 'Mixed greens with feta cheese, olives, tomatoes, and Greek dressing',
        price: 13.99,
        category: 'salad',
        nutritionalInfo: {
          calories: 320,
          allergens: ['dairy'],
          dietaryRestrictions: ['vegetarian', 'gluten_free']
        },
        preparationTime: 8
      },
      {
        name: 'Garden Salad',
        description: 'Fresh mixed greens with seasonal vegetables and choice of dressing',
        price: 10.99,
        category: 'salad',
        nutritionalInfo: {
          calories: 180,
          allergens: [],
          dietaryRestrictions: ['vegetarian', 'vegan', 'gluten_free']
        },
        preparationTime: 7
      }
    ];

    await MenuItem.insertMany(menuItems);
    console.log('Sample menu items created...');

    // Create restaurant settings
    const settings = new RestaurantSettings({
      maxTables: 8,
      restaurantName: 'The Modern Bistro'
    });
    await settings.save();

    // Create tables
    const tables = [];
    for (let i = 1; i <= 8; i++) {
      tables.push({
        tableNumber: i,
        status: 'free'
      });
    }
    await Table.insertMany(tables);
    console.log('Tables created...');

    // Get created data for order creation
    const createdUsers = await User.find({});
    const createdMenuItems = await MenuItem.find({});
    const createdTables = await Table.find({});

    const manager = createdUsers.find(u => u.role === 'manager');
    const chef1 = createdUsers.find(u => u.username === 'chef1');
    const chef2 = createdUsers.find(u => u.username === 'chef2');
    const server1 = createdUsers.find(u => u.username === 'server1');
    const server2 = createdUsers.find(u => u.username === 'server2');
    const customer1 = createdUsers.find(u => u.username === 'customer1');
    const customer2 = createdUsers.find(u => u.username === 'customer2');

    // Get some menu items for orders
    const caesarSalad = createdMenuItems.find(m => m.name === 'Caesar Salad');
    const grilledSalmon = createdMenuItems.find(m => m.name === 'Grilled Salmon');
    const ribeyeSteak = createdMenuItems.find(m => m.name === 'Ribeye Steak');
    const chickenParmesan = createdMenuItems.find(m => m.name === 'Chicken Parmesan');
    const chocolateCake = createdMenuItems.find(m => m.name === 'Chocolate Lava Cake');
    const coffee = createdMenuItems.find(m => m.name === 'Coffee');
    const buffaloWings = createdMenuItems.find(m => m.name === 'Buffalo Wings');
    const vegetarianPasta = createdMenuItems.find(m => m.name === 'Vegetarian Pasta');
    const mozzarellaSticks = createdMenuItems.find(m => m.name === 'Mozzarella Sticks');
    const tiramisu = createdMenuItems.find(m => m.name === 'Tiramisu');
    const greekSalad = createdMenuItems.find(m => m.name === 'Greek Salad');
    const orangeJuice = createdMenuItems.find(m => m.name === 'Fresh Orange Juice');
    const craftBeer = createdMenuItems.find(m => m.name === 'Craft Beer');

    // Create sample orders with different dates for analytics
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const fourDaysAgo = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
    const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);

    const sampleOrders = [
      // Order 1 - Completed and paid (server1, chef1)
      {
        customer: customer1._id,
        table: createdTables[0]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: caesarSalad._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: yesterday,
            completedTime: yesterday
          },
          {
            menuItem: grilledSalmon._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: yesterday,
            completedTime: yesterday
          }
        ],
        totalAmount: parseFloat((caesarSalad.price + grilledSalmon.price).toFixed(2)),
        status: 'paid',
        createdAt: yesterday,
        completedAt: yesterday,
        paidAt: yesterday,
        feedback: {
          rating: 5,
          comment: 'Excellent food and service!',
          submittedAt: yesterday
        }
      },

      // Order 2 - Completed and paid (server2, chef1)
      {
        customer: customer2._id,
        table: createdTables[1]._id,
        assignedServer: server2._id,
        dishes: [
          {
            menuItem: buffaloWings._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: yesterday,
            completedTime: yesterday
          },
          {
            menuItem: ribeyeSteak._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: yesterday,
            completedTime: yesterday
          },
          {
            menuItem: coffee._id,
            quantity: 2,
            status: 'done',
            assignedChef: chef1._id,
            startTime: yesterday,
            completedTime: yesterday
          }
        ],
        totalAmount: parseFloat((buffaloWings.price + ribeyeSteak.price + (coffee.price * 2)).toFixed(2)),
        status: 'paid',
        createdAt: yesterday,
        completedAt: yesterday,
        paidAt: yesterday,
        feedback: {
          rating: 4,
          comment: 'Great steak, wings were a bit spicy for my taste.',
          submittedAt: yesterday
        }
      },

      // Order 3 - Completed and paid (server1, chef2)
      {
        customer: customer1._id,
        table: createdTables[2]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: chickenParmesan._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: twoDaysAgo,
            completedTime: twoDaysAgo
          },
          {
            menuItem: chocolateCake._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: twoDaysAgo,
            completedTime: twoDaysAgo
          }
        ],
        totalAmount: parseFloat((chickenParmesan.price + chocolateCake.price).toFixed(2)),
        status: 'paid',
        createdAt: twoDaysAgo,
        completedAt: twoDaysAgo,
        paidAt: twoDaysAgo,
        feedback: {
          rating: 5,
          comment: 'Perfect dinner! The dessert was amazing.',
          submittedAt: twoDaysAgo
        }
      },

      // Order 4 - Completed and paid (server1, chef1)
      {
        customer: customer2._id,
        table: createdTables[3]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: vegetarianPasta._id,
            quantity: 2,
            status: 'done',
            assignedChef: chef1._id,
            startTime: threeDaysAgo,
            completedTime: threeDaysAgo
          }
        ],
        totalAmount: parseFloat((vegetarianPasta.price * 2).toFixed(2)),
        status: 'paid',
        createdAt: threeDaysAgo,
        completedAt: threeDaysAgo,
        paidAt: threeDaysAgo,
        feedback: {
          rating: 4,
          comment: 'Good vegetarian option, would come back.',
          submittedAt: threeDaysAgo
        }
      },

      // Order 5 - Recent completed order (server2, chef1)
      {
        customer: customer1._id,
        table: createdTables[4]._id,
        assignedServer: server2._id,
        dishes: [
          {
            menuItem: caesarSalad._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: now,
            completedTime: now
          },
          {
            menuItem: ribeyeSteak._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: now,
            completedTime: now
          }
        ],
        totalAmount: parseFloat((caesarSalad.price + ribeyeSteak.price).toFixed(2)),
        status: 'paid',
        createdAt: now,
        completedAt: now,
        paidAt: now,
        feedback: {
          rating: 5,
          comment: 'Always consistent quality!',
          submittedAt: now
        }
      },

      // Order 6 - Another recent order (server1, chef2)
      {
        customer: customer2._id,
        table: createdTables[5]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: grilledSalmon._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: now,
            completedTime: now
          },
          {
            menuItem: chocolateCake._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: now,
            completedTime: now
          }
        ],
        totalAmount: parseFloat((grilledSalmon.price + chocolateCake.price).toFixed(2)),
        status: 'paid',
        createdAt: now,
        completedAt: now,
        paidAt: now
      },

      // Order 7 - Additional server1 order (4 days ago)
      {
        customer: customer1._id,
        table: createdTables[6]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: mozzarellaSticks._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: fourDaysAgo,
            completedTime: fourDaysAgo
          },
          {
            menuItem: greekSalad._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: fourDaysAgo,
            completedTime: fourDaysAgo
          },
          {
            menuItem: craftBeer._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: fourDaysAgo,
            completedTime: fourDaysAgo
          }
        ],
        totalAmount: parseFloat((mozzarellaSticks.price + greekSalad.price + craftBeer.price).toFixed(2)),
        status: 'paid',
        createdAt: fourDaysAgo,
        completedAt: fourDaysAgo,
        paidAt: fourDaysAgo,
        feedback: {
          rating: 4,
          comment: 'Nice appetizers and salad combination.',
          submittedAt: fourDaysAgo
        }
      },

      // Order 8 - Additional server1 order (5 days ago)
      {
        customer: customer2._id,
        table: createdTables[7]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: buffaloWings._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: fiveDaysAgo,
            completedTime: fiveDaysAgo
          },
          {
            menuItem: chickenParmesan._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: fiveDaysAgo,
            completedTime: fiveDaysAgo
          },
          {
            menuItem: tiramisu._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef2._id,
            startTime: fiveDaysAgo,
            completedTime: fiveDaysAgo
          },
          {
            menuItem: orangeJuice._id,
            quantity: 2,
            status: 'done',
            assignedChef: chef2._id,
            startTime: fiveDaysAgo,
            completedTime: fiveDaysAgo
          }
        ],
        totalAmount: parseFloat((buffaloWings.price + chickenParmesan.price + tiramisu.price + (orangeJuice.price * 2)).toFixed(2)),
        status: 'paid',
        createdAt: fiveDaysAgo,
        completedAt: fiveDaysAgo,
        paidAt: fiveDaysAgo,
        feedback: {
          rating: 5,
          comment: 'Fantastic meal! The tiramisu was perfect.',
          submittedAt: fiveDaysAgo
        }
      },

      // Order 9 - Additional server1 order (6 days ago)
      {
        customer: customer1._id,
        table: createdTables[0]._id,
        assignedServer: server1._id,
        dishes: [
          {
            menuItem: caesarSalad._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: sixDaysAgo,
            completedTime: sixDaysAgo
          },
          {
            menuItem: ribeyeSteak._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: sixDaysAgo,
            completedTime: sixDaysAgo
          },
          {
            menuItem: coffee._id,
            quantity: 1,
            status: 'done',
            assignedChef: chef1._id,
            startTime: sixDaysAgo,
            completedTime: sixDaysAgo
          }
        ],
        totalAmount: parseFloat((caesarSalad.price + ribeyeSteak.price + coffee.price).toFixed(2)),
        status: 'paid',
        createdAt: sixDaysAgo,
        completedAt: sixDaysAgo,
        paidAt: sixDaysAgo,
        feedback: {
          rating: 5,
          comment: 'Excellent steak as always!',
          submittedAt: sixDaysAgo
        }
      }
    ];

    await Order.insertMany(sampleOrders);
    console.log('Sample orders created...');

    console.log('✅ Database seeded successfully!');
    console.log('\n🔐 Sample login credentials:');
    console.log('Manager: manager@restaurant.com / password123');
    console.log('Chef: chef1@restaurant.com / password123');
    console.log('Server: server1@restaurant.com / password123');
    console.log('Customer: customer1@example.com / password123');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

// Run if called directly
if (require.main === module) {
  seedData();
}

module.exports = seedData;
