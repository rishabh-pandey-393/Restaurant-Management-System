# Restaurant Management System

A comprehensive MERN stack restaurant management system with real-time features, supporting multiple user roles and modern web technologies.

## 🚀 Features

### Multi-Role System
- **Customer**: Browse menu, place orders, track status, provide feedback
- **Dish Server**: Manage assigned tables, track orders, handle payments
- **Chef**: Manage order queue, update dish status, batch processing
- **Manager**: Analytics dashboard, staff management, table configuration

### Real-time Features
- Live order status updates via Socket.io
- Real-time table status synchronization
- Instant notifications for all user roles
- Live analytics and dashboard updates

### Modern UI/UX
- Material-UI components for consistent design
- Responsive design for all screen sizes
- Interactive charts and visualizations
- Intuitive user workflows

## 🛠️ Technology Stack

### Backend
- **Node.js** with Express.js
- **MongoDB** with Mongoose ODM
- **Socket.io** for real-time communication
- **JWT** authentication
- **bcryptjs** for password hashing

### Frontend
- **React** with functional components and hooks
- **Material-UI** for component library
- **React Router** for navigation
- **React Query** for state management and caching
- **Socket.io-client** for real-time updates
- **Axios** for API communication

## 📋 Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn package manager

## 🚀 Installation & Setup

### 1. Clone the repository
```bash
git clone <repository-url>
cd Restaurant_Management_System
```

### 2. Install dependencies
```bash
# Install root dependencies
npm install

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 3. Environment Setup
Create a `.env` file in the `server` directory:
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/restaurant-management
JWT_SECRET=your-super-secure-jwt-secret-key-here
```

### 4. Database Setup
Start MongoDB service, then run the seed script:
```bash
# From the root directory
npm run seed

# Or from the server directory
cd server
npm run seed
```

### 5. Start the application
```bash
# From the root directory, start both server and client
npm run dev

# Or start them separately:
# Terminal 1 - Start server
cd server && npm run dev

# Terminal 2 - Start client
cd client && npm start
```

The application will be available at:
- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:5000

## 👥 Sample Login Credentials

After running the seed script, you can log in with these accounts:

| Role | Email | Password |
|------|-------|----------|
| Manager | manager@restaurant.com | password123 |
| Chef | chef1@restaurant.com | password123 |
| Dish Server | server1@restaurant.com | password123 |
| Customer | customer1@example.com | password123 |

## 📱 User Workflows

### Customer Journey
1. **Register/Login** → Browse menu → Add items to cart
2. **Select table** → Place order → Track status in real-time
3. **Receive completion notification** → Pay bill → Submit feedback

### Dish Server Workflow
1. **Toggle work status** → Receive table assignments
2. **Monitor assigned tables** → Track order progress
3. **Process payments** → Free up tables

### Chef Workflow
1. **Toggle work status** → View order queue
2. **Accept dishes** → Progress through cooking stages
3. **Mark dishes complete** → Notify servers

### Manager Operations
1. **View analytics dashboard** → Monitor restaurant performance
2. **Manage staff accounts** → Configure table settings
3. **Track real-time operations** → Generate reports

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Customer registration
- `POST /api/auth/login` - User login
- `POST /api/auth/staff` - Create staff accounts (Manager only)

### Menu Management
- `GET /api/menu` - Get all menu items
- `POST /api/menu` - Create menu item (Manager only)
- `PUT /api/menu/:id` - Update menu item (Manager only)

### Order Management
- `GET /api/orders` - Get orders (role-based filtering)
- `POST /api/orders` - Create new order (Customer only)
- `PUT /api/orders/:id/dish/:index/status` - Update dish status (Chef only)
- `PUT /api/orders/:id/payment` - Process payment (Customer only)

### Table Management
- `GET /api/tables` - Get all tables
- `GET /api/tables/available` - Get available tables
- `PUT /api/tables/count` - Update table count (Manager only)

### Analytics
- `GET /api/analytics/dashboard` - Dashboard statistics (Manager only)
- `GET /api/analytics/sales` - Sales analytics (Manager only)
- `GET /api/analytics/staff-performance` - Staff metrics (Manager only)

## 🗂️ Project Structure

```
Restaurant_Management_System/
├── client/                 # React frontend
│   ├── public/
│   └── src/
│       ├── components/     # Reusable components
│       ├── contexts/       # React contexts
│       ├── hooks/          # Custom hooks
│       ├── pages/          # Page components
│       ├── services/       # API services
│       └── utils/          # Utility functions
├── server/                 # Node.js backend
│   ├── config/            # Database configuration
│   ├── controllers/       # Route controllers
│   ├── middleware/        # Custom middleware
│   ├── models/            # Mongoose models
│   ├── routes/            # API routes
│   └── utils/             # Utility functions
└── README.md
```

## 🔄 Real-time Events

### Socket.io Events
- `new-order` - New order placed
- `order-assigned` - Order assigned to server
- `dishes-assigned` - Dishes assigned to chef
- `dish-status-updated` - Dish cooking status changed
- `order-updated` - Order status changed
- `payment-completed` - Payment processed
- `tables-updated` - Table configuration changed
- `staff-status-updated` - Staff work status changed

## 🎯 Key Features Implementation

### Order Processing Flow
1. Customer selects table and places order
2. System validates table availability
3. Server assigned via round-robin algorithm
4. Dishes distributed to chefs using round-robin
5. Real-time status updates throughout cooking process
6. Payment processing with feedback collection

### Chef Assignment & Grouping
- Automatic round-robin assignment to available chefs
- Intelligent dish grouping for batch preparation
- Status-based workflow management
- Real-time queue updates

### Table Management
- Dynamic table count configuration
- Real-time status synchronization
- Automatic server assignment
- Capacity utilization tracking

## 🔒 Security Features

- JWT-based authentication
- Role-based access control
- Password hashing with bcryptjs
- Input validation and sanitization
- CORS configuration
- Environment variable protection

## 📊 Analytics & Reporting

- Real-time revenue tracking
- Popular dishes analysis
- Staff performance metrics
- Table utilization statistics
- Customer feedback aggregation
- Interactive charts and visualizations

## 🚀 Deployment

### Production Environment Variables
```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/restaurant-management
JWT_SECRET=your-production-jwt-secret
```

### Build Commands
```bash
# Build client for production
cd client && npm run build

# Start production server
cd server && npm start
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

**Built with ❤️ using the MERN stack**
