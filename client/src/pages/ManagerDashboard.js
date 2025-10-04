import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Box,
  AppBar,
  Tabs,
  Tab,
  Card,
  CardContent,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Snackbar,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Avatar,
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  Dashboard,
  People,
  TableRestaurant,
  Analytics,
  Person,
  Restaurant,
  Kitchen,
  AttachMoney,
  TrendingUp,
  Star,
  EventSeat,
  Add,
  Edit,
  Visibility,
} from '@mui/icons-material';
import {
  LineChart,
  BarChart,
  PieChart,
} from '@mui/x-charts';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { analyticsAPI, usersAPI, tablesAPI, authAPI, ordersAPI } from '../services/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const ManagerDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // State management - initialize activeTab from URL params
  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    return tabParam ? parseInt(tabParam, 10) : 0;
  });
  const [dateRange, setDateRange] = useState('week');
  const [staffDialog, setStaffDialog] = useState({ open: false, type: 'create', data: null });
  const [tableConfigDialog, setTableConfigDialog] = useState(false);
  const [maxTables, setMaxTables] = useState(10);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  // Utility functions
  const showSnackbar = useCallback((message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  }, []);

  const handleCloseSnackbar = useCallback(() => {
    setSnackbar(prev => ({ ...prev, open: false }));
  }, []);

  // Form state for staff creation
  const [staffForm, setStaffForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'server',
  });

  // Fetch dashboard data
  const { data: dashboardData, isLoading: dashboardLoading } = useQuery({
    queryKey: ['dashboard', dateRange],
    queryFn: () => analyticsAPI.getDashboard().then(res => res.data),
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchInterval: false
  });

  // Fetch staff data
  const { data: staffData = [], refetch: refetchStaff } = useQuery({
    queryKey: ['staffMembers'],
    queryFn: () => usersAPI.getStaff().then(res => res.data),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  // Fetch tables data
  const { data: tablesData = [], refetch: refetchTables } = useQuery({
    queryKey: ['tables'],
    queryFn: () => tablesAPI.getAll().then(res => res.data),
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  // Fetch all orders for analytics
  const { data: allOrders = [] } = useQuery({
    queryKey: ['allOrders'],
    queryFn: () => ordersAPI.getAll().then(res => res.data)
  });

  // Calculate sales data from orders based on dateRange
  const salesData = useMemo(() => {
    const today = new Date();
    let startDate;
    
    switch (dateRange) {
      case 'today':
        startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        break;
      case 'week':
        startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(today.getFullYear(), today.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(today.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    
    const filteredOrders = allOrders.filter(order => 
      (order.status === 'paid' || order.status === 'completed') &&
      new Date(order.paidAt || order.completedAt || order.createdAt) >= startDate
    );
    
    const dailyData = {};
    filteredOrders.forEach(order => {
      const date = new Date(order.paidAt || order.completedAt || order.createdAt).toISOString().split('T')[0];
      if (!dailyData[date]) {
        dailyData[date] = { date, revenue: 0, orders: 0 };
      }
      dailyData[date].revenue += order.totalAmount;
      dailyData[date].orders += 1;
    });
    
    return Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date));
  }, [allOrders, dateRange]);

  // Staff performance data
  const { data: staffPerformance = [] } = useQuery({
    queryKey: ['staffPerformance'],
    queryFn: () => analyticsAPI.getStaffPerformance().then(res => res.data)
  });

  // Create staff mutation
  const createStaffMutation = useMutation({
    mutationFn: (staffData) => authAPI.createStaff(staffData),
    onSuccess: () => {
      refetchStaff();
      setStaffDialog({ open: false, type: 'create', data: null });
      setStaffForm({ username: '', email: '', password: '', role: 'server' });
      showSnackbar('Staff member created successfully!', 'success');
    },
    onError: (error) => {
      showSnackbar(error.response?.data?.message || 'Failed to create staff', 'error');
    }
  });

  // Update staff mutation (if you want to add this functionality later)
  const updateStaffMutation = useMutation({
    mutationFn: ({ id, data }) => usersAPI.updateStaff(id, data),
    onSuccess: () => {
      refetchStaff();
      setStaffDialog({ open: false, type: 'edit', data: null });
      setStaffForm({ username: '', email: '', password: '', role: 'server' });
      showSnackbar('Staff member updated successfully!', 'success');
    },
    onError: (error) => {
      showSnackbar(error.response?.data?.message || 'Failed to update staff', 'error');
    }
  });

  // Update table count mutation
  const updateTableCountMutation = useMutation({
    mutationFn: (count) => tablesAPI.updateCount(count),
    onSuccess: () => {
      refetchTables();
      setTableConfigDialog(false);
      showSnackbar('Table configuration updated!', 'success');
    },
    onError: (error) => {
      showSnackbar(error.response?.data?.message || 'Failed to update tables', 'error');
    }
  });

  // Real-time socket listeners
  useEffect(() => {
    if (socket) {
      const handleOrderUpdate = () => {
        queryClient.invalidateQueries(['dashboard', dateRange]);
        queryClient.invalidateQueries(['allOrders']);
        queryClient.invalidateQueries(['staffPerformance']);
      };

      const handleStaffUpdate = () => {
        queryClient.invalidateQueries(['staffMembers']);
        queryClient.invalidateQueries(['staffPerformance']);
      };

      const handleTableUpdate = () => {
        queryClient.invalidateQueries(['tables']);
      };

      // Listen to actual socket events emitted by the server
      socket.on('new-order', handleOrderUpdate);
      socket.on('order-assigned', handleOrderUpdate);
      socket.on('dish-status-updated', handleOrderUpdate);
      socket.on('order-updated', handleOrderUpdate);
      socket.on('payment-completed', handleOrderUpdate);
      socket.on('dishes-assigned', handleOrderUpdate);
      socket.on('dish-accepted', handleOrderUpdate);
      socket.on('staff-status-updated', handleStaffUpdate);
      socket.on('tables-updated', handleTableUpdate);

      return () => {
        socket.off('new-order', handleOrderUpdate);
        socket.off('order-assigned', handleOrderUpdate);
        socket.off('dish-status-updated', handleOrderUpdate);
        socket.off('order-updated', handleOrderUpdate);
        socket.off('payment-completed', handleOrderUpdate);
        socket.off('dishes-assigned', handleOrderUpdate);
        socket.off('dish-accepted', handleOrderUpdate);
        socket.off('staff-status-updated', handleStaffUpdate);
        socket.off('tables-updated', handleTableUpdate);
      };
    }
  }, [socket, queryClient, dateRange]);

  const handleCreateStaff = useCallback(() => {
    if (!staffForm.username || !staffForm.email) {
      showSnackbar('Please fill all required fields', 'error');
      return;
    }
    
    if (staffDialog.type === 'create' && !staffForm.password) {
      showSnackbar('Password is required for new staff', 'error');
      return;
    }

    if (staffDialog.type === 'edit') {
      // Update existing staff
      const updateData = {
        username: staffForm.username,
        email: staffForm.email,
        role: staffForm.role === 'server' ? 'dish_server' : staffForm.role
      };
      if (staffForm.password) {
        updateData.password = staffForm.password;
      }
      updateStaffMutation.mutate({ id: staffDialog.data._id, data: updateData });
    } else {
      // Create new staff
      const createData = {
        ...staffForm,
        role: staffForm.role === 'server' ? 'dish_server' : staffForm.role
      };
      createStaffMutation.mutate(createData);
    }
  }, [staffForm, staffDialog, createStaffMutation, updateStaffMutation, showSnackbar]);

  const handleUpdateTables = useCallback(() => {
    updateTableCountMutation.mutate(maxTables);
  }, [maxTables, updateTableCountMutation]);

  const handleStaffFormChange = useCallback((field, value) => {
    setStaffForm(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleMaxTablesChange = useCallback((value) => {
    setMaxTables(value);
  }, []);

  const handleTabChange = useCallback((event, newValue) => {
    setActiveTab(newValue);
    setSearchParams(prev => {
      const newParams = new URLSearchParams(prev);
      if (newValue === 0) {
        newParams.delete('tab'); // Remove tab param for default tab
      } else {
        newParams.set('tab', newValue.toString());
      }
      return newParams;
    });
  }, [setSearchParams]);

  const handleViewStaff = useCallback((staff) => {
    setStaffDialog({ open: true, type: 'view', data: staff });
  }, []);

  const handleEditStaff = useCallback((staff) => {
    setStaffForm({
      username: staff.username,
      email: staff.email,
      password: '', // Don't pre-fill password for security
      role: staff.role === 'dish_server' ? 'server' : staff.role
    });
    setStaffDialog({ open: true, type: 'edit', data: staff });
  }, []);

  // Chart colors
  const colors = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#413ea0'];

  // Calculate metrics based on dateRange
  const calculateMetrics = useMemo(() => {
    const today = new Date();
    let startDate;
    
    switch (dateRange) {
      case 'today':
        startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        break;
      case 'week':
        startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(today.getFullYear(), today.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(today.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    // Calculate from actual orders data filtered by dateRange
    const completedOrders = allOrders.filter(order => 
      (order.status === 'paid' || order.status === 'completed') &&
      order.dishes && Array.isArray(order.dishes) && order.dishes.length > 0 &&
      new Date(order.paidAt || order.completedAt || order.createdAt) >= startDate
    );
    const totalRevenue = completedOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const totalOrders = completedOrders.length;
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    
    // Calculate table occupancy from actual table data
    const occupiedTables = tablesData.filter(table => table.status === 'occupied').length;
    const totalTables = tablesData.length;
    const occupancyRate = totalTables > 0 ? (occupiedTables / totalTables) * 100 : 0;

    // Calculate restaurant rating from feedback
    const ordersWithFeedback = allOrders
      .filter(order => order.feedback && order.feedback.rating)
      .sort((a, b) => new Date(b.feedback.submittedAt) - new Date(a.feedback.submittedAt));

    const averageRating = ordersWithFeedback.length > 0 
    ? ordersWithFeedback.reduce((sum, order) => sum + order.feedback.rating, 0) / ordersWithFeedback.length 
    : 0;

    // Calculate popular dishes
    const dishCounts = {};
    
    // Calculate revenue by category
    const categoryRevenue = {};
    let totalProcessedRevenue = 0;
    const unknownDishes = []; // Track dishes with unknown categories
    
    completedOrders.forEach((order, index) => {
    if (order.dishes && Array.isArray(order.dishes)) {
      // First, calculate the total value of dishes in this order (at menu prices)
      let orderDishTotal = 0;
      const orderDishCategories = {};
      
      order.dishes.forEach(dish => {
        let dishCategory = 'Unknown';
        let dishPrice = 0;
        let dishName = 'Unknown Dish';
        
        if (dish.menuItem && typeof dish.menuItem === 'object' && dish.menuItem.name) {
          dishName = dish.menuItem.name;
          dishCategory = dish.menuItem.category || 'Unknown';
          dishPrice = dish.menuItem.price || 0;
          
          // Track if category is still Unknown even with populated menuItem
          if (dishCategory === 'Unknown') {
            unknownDishes.push({
              orderId: order._id,
              dishName: dishName,
              reason: 'menuItem.category is missing or null',
              menuItem: dish.menuItem
            });
          }
        } else {
          // Track dishes with missing or invalid menuItem
          unknownDishes.push({
            orderId: order._id,
            dishName: dishName,
            reason: 'menuItem missing or not populated',
            menuItemType: typeof dish.menuItem,
            menuItemValue: dish.menuItem
          });
        }
        
        const dishValue = dishPrice * (dish.quantity || 1);
        orderDishTotal += dishValue;
        
        // Include ALL categories, including 'Unknown'
        if (!orderDishCategories[dishCategory]) {
          orderDishCategories[dishCategory] = 0;
        }
        orderDishCategories[dishCategory] += dishValue;
      });
      
      // Now distribute the actual order total proportionally across categories
      if (orderDishTotal > 0) {
        // Distribute proportionally based on menu prices
        Object.keys(orderDishCategories).forEach(category => {
          const proportion = orderDishCategories[category] / orderDishTotal;
          const categoryRevenuePortion = order.totalAmount * proportion;
          
          if (!categoryRevenue[category]) {
            categoryRevenue[category] = { category, revenue: 0 };
          }
          categoryRevenue[category].revenue += categoryRevenuePortion;
        });
        totalProcessedRevenue += order.totalAmount;
      } else {
        // If we can't determine dish values, put all revenue in 'Unknown' category
        if (!categoryRevenue['Unknown']) {
          categoryRevenue['Unknown'] = { category: 'Unknown', revenue: 0 };
        }
        categoryRevenue['Unknown'].revenue += order.totalAmount;
        totalProcessedRevenue += order.totalAmount;
        console.warn('Order with zero dish total, adding to Unknown:', order._id, order.totalAmount);
      }
    } else {
      // Order has no dishes array or it's not an array
      if (!categoryRevenue['Unknown']) {
        categoryRevenue['Unknown'] = { category: 'Unknown', revenue: 0 };
      }
      categoryRevenue['Unknown'].revenue += order.totalAmount;
      totalProcessedRevenue += order.totalAmount;
      console.warn('Order with no dishes, adding to Unknown:', order._id, order.totalAmount);
    }
      
    // Count dishes for popular dishes (separate loop for clarity) - only if dishes exist
    if (order.dishes && Array.isArray(order.dishes)) {
      order.dishes.forEach(dish => {
        let dishName = 'Unknown Dish';
        
        if (dish.menuItem) {
          if (typeof dish.menuItem === 'object' && dish.menuItem.name) {
            dishName = dish.menuItem.name;
          } else if (typeof dish.menuItem === 'string') {
            // If menuItem is just an ID, we can't get the name
            dishName = `Dish ID: ${dish.menuItem.slice(-6)}`;
          }
        }
        
        // Count dishes for popular dishes
        if (!dishCounts[dishName]) {
          dishCounts[dishName] = { name: dishName, count: 0 };
        }
        dishCounts[dishName].count += dish.quantity || 1;
      });
    }
  });
      
      const popularDishes = Object.values(dishCounts)
        .filter(dish => dish.name !== 'Unknown Dish' && dish.count > 0) // Filter out unknown dishes and zero counts
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      
      const revenueByCategory = Object.values(categoryRevenue)
        .sort((a, b) => b.revenue - a.revenue);
      
      // Verify revenue calculations match
      const categoryRevenueSum = revenueByCategory.reduce((sum, cat) => sum + cat.revenue, 0);
      
      // Only show debug info if there are still issues
      if (Math.abs(totalRevenue - categoryRevenueSum) > 0.01 || unknownDishes.length > 0) {
        console.log('=== REVENUE DEBUG ===');
        console.log('Total revenue from orders:', totalRevenue);
        console.log('Sum of category revenues:', categoryRevenueSum);
        console.log('Difference:', Math.abs(totalRevenue - categoryRevenueSum));
        
        if (unknownDishes.length > 0) {
          console.log('Unknown dishes found:', unknownDishes.length);
          console.log('Sample unknown dishes:', unknownDishes.slice(0, 3));
        }
      }

      return {
        totalRevenue,
        totalOrders,
        averageOrderValue,
        occupiedTables,
        totalTables,
        occupancyRate,
        averageRating,
        recentFeedback: ordersWithFeedback.slice(0, 10).map(order => order.feedback),
        popularDishes,
        revenueByCategory,
      };
  }, [allOrders, tablesData, dateRange]);

  const metrics = calculateMetrics;

  const TabPanel = ({ children, value, index }) => (
    <div hidden={value !== index} style={{ padding: '20px 0' }}>
      {value === index && children}
    </div>
  );

  // Dashboard Overview Tab
  const DashboardOverview = () => (
    <Grid container spacing={3}>
      {/* Key Metrics Cards */}
      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <AttachMoney color="primary" sx={{ fontSize: 40, mr: 2 }} />
              <Box>
                <Typography variant="h6">${metrics.totalRevenue?.toFixed(2) || '0.00'}</Typography>
                <Typography variant="body2" color="text.secondary">Total Revenue</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <Restaurant color="primary" sx={{ fontSize: 40, mr: 2 }} />
              <Box>
                <Typography variant="h6">{metrics.totalOrders || 0}</Typography>
                <Typography variant="body2" color="text.secondary">Total Orders</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <TrendingUp color="primary" sx={{ fontSize: 40, mr: 2 }} />
              <Box>
                <Typography variant="h6">${metrics.averageOrderValue?.toFixed(2) || '0.00'}</Typography>
                <Typography variant="body2" color="text.secondary">Avg Order Value</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={3}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center">
              <EventSeat color="primary" sx={{ fontSize: 40, mr: 2 }} />
              <Box>
                <Typography variant="h6">{metrics.occupancyRate?.toFixed(1) || '0'}%</Typography>
                <Typography variant="body2" color="text.secondary">Table Occupancy</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* Revenue Chart */}
      <Grid item xs={12} md={6}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>Revenue Trends</Typography>
          {salesData.length > 0 ? (
            <Box sx={{ height: 300 }}>
              <LineChart
                width={undefined}
                height={300}
                series={[
                  {
                    data: salesData.map(item => item.revenue),
                    label: 'Revenue',
                    color: '#8884d8'
                  }
                ]}
                xAxis={[{ 
                  scaleType: 'point', 
                  data: salesData.map(item => item.date) 
                }]}
              />
            </Box>
          ) : (
            <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Typography color="text.secondary">No sales data available</Typography>
            </Box>
          )}
        </Paper>
      </Grid>

      {/* Popular Dishes */}
      <Grid item xs={12} md={6}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>Popular Dishes</Typography>
          {metrics.popularDishes?.length > 0 ? (
            <Box sx={{ height: 300, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
              <Box sx={{ width: 300 }}>
                <PieChart
                  series={[
                    {
                      data: metrics.popularDishes.map((dish, index) => ({
                        id: index,
                        value: dish.count,
                        label: dish.name,
                        color: colors[index % colors.length]
                      })),
                    },
                  ]}
                  width={350}
                  height={300}
                  slotProps={{
                    legend: { hidden: true },
                  }}
                />
              </Box>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                {metrics.popularDishes.map((dish, index) => (
                  <Box key={index} sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        backgroundColor: colors[index % colors.length],
                        borderRadius: '50%',
                        mr: 1,
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="body2" sx={{ fontSize: '0.875rem', lineHeight: 1.3 }}>
                      {dish.name} ({dish.count})
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          ) : (
            <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Typography color="text.secondary">No dish data available</Typography>
            </Box>
          )}
        </Paper>
      </Grid>

      {/* Real-time Status */}
      <Grid item xs={12}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>Real-time Restaurant Status</Typography>
          <Grid container spacing={3}>
            {/* Active Orders */}
            <Grid item xs={12} md={4}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" gutterBottom>Active Orders</Typography>
                  <Typography variant="h4" color="primary">
                    {allOrders.filter(order => order.status === 'in_progress').length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            {/* Working Staff */}
            <Grid item xs={12} md={4}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" gutterBottom>Active Staff</Typography>
                  <Typography variant="h4" color="success.main">
                    {staffData.filter(staff => staff.isWorking).length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            {/* Available Tables */}
            <Grid item xs={12} md={4}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" gutterBottom>Available Tables</Typography>
                  <Typography variant="h4" color="info.main">
                    {tablesData.filter(table => table.status === 'free').length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Paper>
      </Grid>
    </Grid>
  );

  // Staff Management Tab
  const StaffManagement = () => (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Staff Management</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setStaffDialog({ open: true, type: 'create', data: null })}
        >
          Add Staff Member
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* Staff Overview */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Staff Members</Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Orders Handled</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {staffData.map((staff) => (
                    <TableRow key={staff._id}>
                      <TableCell>
                        <Box display="flex" alignItems="center">
                          <Avatar sx={{ mr: 2 }}>
                            {staff.role === 'chef' ? <Kitchen /> : <Person />}
                          </Avatar>
                          {staff.username}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          label={staff.role} 
                          color={staff.role === 'chef' ? 'primary' : 'secondary'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>{staff.email}</TableCell>
                      <TableCell>
                        <Chip 
                          label={staff.isWorking ? 'Working' : 'Off Duty'}
                          color={staff.isWorking ? 'success' : 'default'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        {staffPerformance.find(p => p._id === staff._id)?.ordersHandled || 0}
                      </TableCell>
                      <TableCell>
                        <IconButton 
                          size="small"
                          onClick={() => handleViewStaff(staff)}
                          title="View Staff Details"
                        >
                          <Visibility />
                        </IconButton>
                        <IconButton 
                          size="small"
                          onClick={() => handleEditStaff(staff)}
                          title="Edit Staff Member"
                        >
                          <Edit />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        {/* Staff Performance */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Staff Performance</Typography>
            {staffPerformance && staffPerformance.length > 0 ? (
              <Box sx={{ height: 300 }}>
                <BarChart
                  width={350}
                  height={300}
                  series={[
                    {
                      data: staffPerformance.map(staff => staff.ordersHandled || 0),
                      label: 'Orders/Dishes Handled',
                      color: '#8884d8'
                    }
                  ]}
                  xAxis={[{ 
                    scaleType: 'band', 
                    data: staffPerformance.map(staff => staff.username || 'Unknown') 
                  }]}
                  margin={{ left: 40, right: 40, top: 40, bottom: 60 }}
                />
              </Box>
            ) : staffData && staffData.length > 0 ? (
              <Box sx={{ height: 300 }}>
                <BarChart
                  width={350}
                  height={300}
                  series={[
                    {
                      data: staffData.map(() => 0),
                      label: 'Orders/Dishes Handled',
                      color: '#8884d8'
                    }
                  ]}
                  xAxis={[{ 
                    scaleType: 'band', 
                    data: staffData.map(staff => staff.username || 'Unknown') 
                  }]}
                  margin={{ left: 40, right: 40, top: 40, bottom: 60 }}
                />
              </Box>
            ) : (
              <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography color="text.secondary">
                  {staffPerformance === undefined ? 'Loading performance data...' : 'No staff data available'}
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );

  // Table Management Tab
  const TableManagement = () => (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Table Management</Typography>
        <Button
          variant="contained"
          startIcon={<Edit />}
          onClick={() => {
            setMaxTables(tablesData.length);
            setTableConfigDialog(true);
          }}
        >
          Configure Tables
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* Table Status Overview */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Table Status</Typography>
            <Grid container spacing={2}>
              {tablesData.map((table) => (
                <Grid item xs={6} sm={4} md={3} key={table._id}>
                  <Card 
                    variant="outlined"
                    sx={{
                      bgcolor: table.status === 'occupied' ? 'error.light' : 'success.light',
                      color: table.status === 'occupied' ? 'error.contrastText' : 'success.contrastText'
                    }}
                  >
                    <CardContent sx={{ textAlign: 'center', py: 2 }}>
                      <TableRestaurant sx={{ fontSize: 40, mb: 1 }} />
                      <Typography variant="h6">Table {table.tableNumber}</Typography>
                      <Typography variant="body2">
                        {table.status === 'occupied' ? 'Occupied' : 'Available'}
                      </Typography>
                      <Typography variant="caption">
                        Capacity: {table.capacity}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>

        {/* Table Utilization Chart */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Table Utilization</Typography>
            <Box sx={{ height: 300 }}>
              <PieChart
                series={[
                  {
                    data: [
                      { id: 0, value: metrics.occupiedTables, label: 'Occupied', color: '#ff4444' },
                      { id: 1, value: metrics.totalTables - metrics.occupiedTables, label: 'Available', color: '#44ff44' }
                    ],
                  },
                ]}
                width={320}
                height={300}
                margin={{ right: 120 }}
              />
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );

  // Sales Analytics Tab
  const SalesAnalytics = () => (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Sales Analytics</Typography>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Period</InputLabel>
          <Select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            label="Period"
          >
            <MenuItem value="today">Today</MenuItem>
            <MenuItem value="week">This Week</MenuItem>
            <MenuItem value="month">This Month</MenuItem>
            <MenuItem value="year">This Year</MenuItem>
          </Select>
        </FormControl>
      </Box>

      <Grid container spacing={3}>
        {/* Revenue Breakdown */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Revenue by Category</Typography>
            {metrics.revenueByCategory?.length > 0 ? (
              <Box sx={{ height: 300 }}>
                <BarChart
                  width={undefined}
                  height={300}
                  series={[
                    {
                      data: metrics.revenueByCategory.map(cat => cat.revenue),
                      label: 'Revenue',
                      color: '#82ca9d'
                    }
                  ]}
                  xAxis={[{ 
                    scaleType: 'band', 
                    data: metrics.revenueByCategory.map(cat => 
                      cat.category === 'Unknown' ? 'Unknown' :
                      cat.category.charAt(0).toUpperCase() + cat.category.slice(1).replace('_', ' ')
                    ) 
                  }]}
                />
              </Box>
            ) : (
              <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography color="text.secondary">No revenue data available</Typography>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Customer Feedback */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Customer Feedback</Typography>
            <Box sx={{ mb: 2 }}>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Typography variant="body1">Average Rating</Typography>
                <Box display="flex" alignItems="center">
                  <Star color="warning" sx={{ mr: 1 }} />
                  <Typography variant="h6">
                    {metrics.averageRating?.toFixed(1) || '0.0'}
                  </Typography>
                </Box>
              </Box>
            </Box>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" gutterBottom>Recent Reviews</Typography>
            <List>
              {metrics.recentFeedback?.slice(0, 5).map((feedback, index) => (
                <ListItem key={index} sx={{ px: 0 }}>
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center">
                        <Star color="warning" sx={{ mr: 1, fontSize: 16 }} />
                        <Typography variant="body2">{feedback.rating}/5</Typography>
                      </Box>
                    }
                    secondary={feedback.comment || 'No comment'}
                  />
                </ListItem>
              )) || (
                <ListItem>
                  <ListItemText primary="No recent feedback available" />
                </ListItem>
              )}
            </List>
          </Paper>
        </Grid>

        {/* Orders Timeline */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Orders Timeline</Typography>
            {salesData.length > 0 ? (
              <Box sx={{ height: 300 }}>
                <LineChart
                  width={undefined}
                  height={300}
                  series={[
                    {
                      data: salesData.map(item => item.orders),
                      label: 'Orders',
                      color: '#ffc658'
                    }
                  ]}
                  xAxis={[{ 
                    scaleType: 'point', 
                    data: salesData.map(item => item.date) 
                  }]}
                />
              </Box>
            ) : (
              <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography color="text.secondary">No order data available</Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );

  // Staff Creation Dialog
  const StaffDialog = useMemo(() => {
    const getDialogTitle = () => {
      switch (staffDialog.type) {
        case 'view': return 'Staff Member Details';
        case 'edit': return 'Edit Staff Member';
        default: return 'Create New Staff Member';
      }
    };

    const isReadOnly = staffDialog.type === 'view';

    return (
      <Dialog
        open={staffDialog.open}
        onClose={() => setStaffDialog({ open: false, type: 'create', data: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{getDialogTitle()}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
        <TextField
        fullWidth
        label="Username"
        value={isReadOnly ? (staffDialog.data?.username || '') : staffForm.username}
        onChange={(e) => handleStaffFormChange('username', e.target.value)}
        disabled={isReadOnly}
          sx={{ mb: 2 }}
        />
      <TextField
        fullWidth
        label="Email"
        type="email"
        value={isReadOnly ? (staffDialog.data?.email || '') : staffForm.email}
        onChange={(e) => handleStaffFormChange('email', e.target.value)}
          disabled={isReadOnly}
          sx={{ mb: 2 }}
      />
      {!isReadOnly && (
        <TextField
          fullWidth
          label={staffDialog.type === 'edit' ? 'New Password (leave blank to keep current)' : 'Password'}
          type="password"
            value={staffForm.password}
            onChange={(e) => handleStaffFormChange('password', e.target.value)}
          required={staffDialog.type === 'create'}
          sx={{ mb: 2 }}
      />
      )}
      <FormControl fullWidth>
        <InputLabel>Role</InputLabel>
      <Select
        value={isReadOnly ? (staffDialog.data?.role === 'dish_server' ? 'server' : staffDialog.data?.role || '') : staffForm.role}
          onChange={(e) => handleStaffFormChange('role', e.target.value)}
            label="Role"
              disabled={isReadOnly}
              >
                <MenuItem value="server">Server</MenuItem>
                <MenuItem value="chef">Chef</MenuItem>
              </Select>
            </FormControl>
            
            {isReadOnly && staffDialog.data && (
              <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
                <Typography variant="subtitle2" gutterBottom>Additional Information:</Typography>
                <Typography variant="body2">Status: {staffDialog.data.isWorking ? 'Working' : 'Off Duty'}</Typography>
                <Typography variant="body2">
                  Member since: {new Date(staffDialog.data.createdAt).toLocaleDateString()}
                </Typography>
                <Typography variant="body2">
                  Orders handled: {staffPerformance.find(p => p._id === staffDialog.data._id)?.ordersHandled || 0}
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStaffDialog({ open: false, type: 'create', data: null })}>
            {isReadOnly ? 'Close' : 'Cancel'}
          </Button>
          {!isReadOnly && (
            <Button
              variant="contained"
              onClick={handleCreateStaff}
              disabled={createStaffMutation.isLoading || updateStaffMutation.isLoading}
            >
              {staffDialog.type === 'edit' 
                ? (updateStaffMutation.isLoading ? 'Updating...' : 'Update Staff')
                : (createStaffMutation.isLoading ? 'Creating...' : 'Create Staff')
              }
            </Button>
          )}
        </DialogActions>
      </Dialog>
    );
  }, [staffDialog, staffForm, handleStaffFormChange, handleCreateStaff, createStaffMutation.isLoading, updateStaffMutation.isLoading, staffPerformance]);

  // Table Configuration Dialog
  const TableConfigDialog = useMemo(() => (
    <Dialog
      open={tableConfigDialog}
      onClose={() => setTableConfigDialog(false)}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>Configure Restaurant Tables</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          <TextField
            fullWidth
            label="Maximum Number of Tables"
            type="number"
            value={maxTables}
            onChange={(e) => handleMaxTablesChange(parseInt(e.target.value) || 0)}
            inputProps={{ min: 1, max: 50 }}
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Current tables: {tablesData.length}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setTableConfigDialog(false)}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleUpdateTables}
          disabled={updateTableCountMutation.isLoading}
        >
          {updateTableCountMutation.isLoading ? 'Updating...' : 'Update Tables'}
        </Button>
      </DialogActions>
    </Dialog>
  ), [tableConfigDialog, maxTables, handleMaxTablesChange, tablesData.length, handleUpdateTables, updateTableCountMutation.isLoading]);

  if (dashboardLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Typography variant="h4" gutterBottom>
        Manager Dashboard
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" gutterBottom>
        Welcome back, {user?.username}! Here's your restaurant overview.
      </Typography>

      <AppBar position="static" color="default" sx={{ mb: 3, mt: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Overview" icon={<Dashboard />} />
          <Tab label="Staff" icon={<People />} />
          <Tab label="Tables" icon={<TableRestaurant />} />
          <Tab label="Analytics" icon={<Analytics />} />
        </Tabs>
      </AppBar>

      <TabPanel value={activeTab} index={0}>
        <DashboardOverview />
      </TabPanel>

      <TabPanel value={activeTab} index={1}>
        <StaffManagement />
      </TabPanel>

      <TabPanel value={activeTab} index={2}>
        <TableManagement />
      </TabPanel>

      <TabPanel value={activeTab} index={3}>
        <SalesAnalytics />
      </TabPanel>

      {StaffDialog}
      {TableConfigDialog}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default ManagerDashboard;
