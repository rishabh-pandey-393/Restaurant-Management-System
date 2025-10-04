import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Container,
  Grid,
  Typography,
  Box,
  AppBar,
  Tabs,
  Tab,
  Card,
  CardContent,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  Divider,
  Alert,
  CircularProgress,
  Snackbar,

  Badge,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  LinearProgress,
  Avatar,
  Tooltip,
} from '@mui/material';
import {
  TableRestaurant,
  Assignment,
  ExpandMore,
  Person,
  AccessTime,
  CheckCircle,
  Pending,
  Schedule,
  Restaurant,
  MonetizationOn,
  Notifications,
  Info,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { ordersAPI, tablesAPI } from '../services/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

const DishServerDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // State management - initialize activeTab from URL params
  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    return tabParam ? parseInt(tabParam, 10) : 0;
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [notifications, setNotifications] = useState([]);

  // Utility functions
  const showSnackbar = useCallback((message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  }, []);

  const handleCloseSnackbar = useCallback(() => {
    setSnackbar(prev => ({ ...prev, open: false }));
  }, []);

  const addNotification = useCallback((message, type) => {
    const notification = {
      id: Date.now(),
      message,
      type,
      timestamp: new Date()
    };
    setNotifications(prev => [notification, ...prev.slice(0, 9)]); // Keep last 10 notifications
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  // Fetch server's assigned orders
  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['serverOrders', user?._id],
    queryFn: () => ordersAPI.getAll().then(res => res.data.filter(order => 
      order.assignedServer && 
      (order.assignedServer._id === user?._id || order.assignedServer === user?._id)
    )),
    enabled: !!user?._id && user?.role === 'dish_server'
  });

  // Fetch all tables to show assigned ones
  const { data: allTables = [] } = useQuery({
    queryKey: ['allTables'],
    queryFn: () => tablesAPI.getAll().then(res => res.data)
  });



  // Socket listeners for real-time updates
  useEffect(() => {
    if (socket && user?._id) {
      // Join the dish_server room
      socket.emit('join-role', 'dish_server');

      // Listen for new orders assigned to this server
      socket.on('order-assigned', (order) => {
        const serverMatch = order.assignedServer && 
          (order.assignedServer._id === user?._id || order.assignedServer === user?._id);
        if (serverMatch) {
          addNotification(`New order #${order._id.slice(-6)} assigned to Table ${order.table.tableNumber}`, 'info');
          queryClient.invalidateQueries(['serverOrders', user?._id]);
          queryClient.invalidateQueries(['allTables']);
        }
      });

      // Listen for new orders in general (to update tables)
      socket.on('new-order', (order) => {
        const serverMatch = order.assignedServer && 
          (order.assignedServer._id === user?._id || order.assignedServer === user?._id);
        if (serverMatch) {
          queryClient.invalidateQueries(['serverOrders', user?._id]);
          queryClient.invalidateQueries(['allTables']);
        }
      });

      // Listen for order status updates
      socket.on('order-updated', (order) => {
        const serverMatch = order.assignedServer && 
          (order.assignedServer._id === user?._id || order.assignedServer === user?._id);
        if (serverMatch) {
          queryClient.invalidateQueries(['serverOrders', user?._id]);
          if (order.status === 'completed') {
            addNotification(`Order #${order._id.slice(-6)} is ready for Table ${order.table.tableNumber}!`, 'success');
          }
        }
      });

      // Listen for dish status updates
      socket.on('dish-status-updated', (data) => {
        // Check if this order is assigned to this server
        const affectedOrder = orders.find(order => order._id === data.orderId);
        if (affectedOrder && affectedOrder.assignedServer === user?._id) {
          queryClient.invalidateQueries(['serverOrders', user?._id]);
          
          // Show notification for dish progress
          if (data.status === 'active') {
            addNotification(`Dish is now being prepared for Order #${data.orderId.slice(-6)}`, 'info');
          } else if (data.status === 'done') {
            addNotification(`Dish ready for Order #${data.orderId.slice(-6)}!`, 'success');
          }
        }
      });

      // Listen for payment completed
      socket.on('payment-completed', (data) => {
        const affectedOrder = orders.find(order => order._id === data.orderId);
        const serverMatch = affectedOrder && affectedOrder.assignedServer && 
          (affectedOrder.assignedServer._id === user?._id || affectedOrder.assignedServer === user?._id);
        if (serverMatch) {
          addNotification(`Payment completed for Table ${data.tableNumber}`, 'success');
          queryClient.invalidateQueries(['serverOrders', user?._id]);
          queryClient.invalidateQueries(['allTables']);
        }
      });

      return () => {
        socket.off('order-assigned');
        socket.off('new-order');
        socket.off('order-updated');
        socket.off('dish-status-updated');
        socket.off('payment-completed');
      };
    }
  }, [socket, user?._id, queryClient, orders, addNotification]);

  const handleTabChange = useCallback((event, newValue) => {
    setActiveTab(newValue);
    setSearchParams(prev => {
      const newParams = new URLSearchParams(prev);
      if (newValue === 0) {
        newParams.delete('tab');
      } else {
        newParams.set('tab', newValue.toString());
      }
      return newParams;
    });
  }, [setSearchParams]);

  // Filter data based on server assignment - get tables from active orders only
  const assignedTables = useMemo(() => {
    const activeOrders = orders.filter(order => order.status !== 'completed' && order.status !== 'paid');
    const tableIds = new Set(activeOrders.map(order => order.table?._id).filter(Boolean));
    return allTables.filter(table => tableIds.has(table._id));
  }, [allTables, orders]);

  const { pendingOrders, activeOrders, completedOrders } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return {
      pendingOrders: orders.filter(order => order.status === 'pending'),
      activeOrders: orders.filter(order => order.status === 'in_progress'),
      completedOrders: orders.filter(order => {
        if (order.status !== 'paid') return false;
        const orderDate = new Date(order.completedAt || order.createdAt);
        return orderDate >= today && orderDate < tomorrow;
      })
    };
  }, [orders]);

  // Calculate statistics
  const statistics = useMemo(() => ({
    totalTables: assignedTables.length,
    totalOrders: pendingOrders.length + activeOrders.length, // Only count non-completed orders
    totalRevenue: completedOrders.reduce((sum, order) => sum + order.totalAmount, 0)
  }), [assignedTables.length, pendingOrders.length, activeOrders.length, completedOrders]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'warning';
      case 'in_progress': return 'info';
      case 'completed': return 'success';
      default: return 'default';
    }
  };

  const getDishStatusColor = (status) => {
    switch (status) {
      case 'queue': return 'default';
      case 'pre_active': return 'warning';
      case 'active': return 'info';
      case 'done': return 'success';
      default: return 'default';
    }
  };

  const getDishStatusIcon = (status) => {
    switch (status) {
      case 'queue': return <Schedule />;
      case 'pre_active': return <Pending />;
      case 'active': return <Restaurant />;
      case 'done': return <CheckCircle />;
      default: return <Info />;
    }
  };

  const canStopWorking = !user?.isWorking || assignedTables.length === 0;

  const TabPanel = ({ children, value, index }) => (
    <div hidden={value !== index} style={{ padding: '20px 0' }}>
      {value === index && children}
    </div>
  );

  const TableCard = React.memo(({ table }) => {
    const currentOrder = orders.find(order => order.table._id === table._id && order.status !== 'paid');
    const isOccupied = !!currentOrder;
    
    return (
      <Card sx={{ mb: 2, border: isOccupied ? '2px solid #2196f3' : '1px solid #e0e0e0' }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TableRestaurant color={isOccupied ? 'primary' : 'disabled'} />
              <Typography variant="h6">
                Table {table.tableNumber}
              </Typography>
            </Box>
            <Chip 
              label={isOccupied ? 'occupied' : 'free'} 
              color={isOccupied ? 'primary' : 'default'}
              size="small"
            />
          </Box>

          <Typography variant="body2" color="text.secondary" gutterBottom>
            Capacity: {table.capacity} people
          </Typography>

          {currentOrder && (
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Customer: {currentOrder.customer?.username || 'Unknown'}
            </Typography>
          )}
        </CardContent>
      </Card>
    );
  });

  const OrderCard = React.memo(({ order, showCustomer = true }) => {
    const allDishesReady = order.dishes.every(dish => dish.status === 'done');
    
    return (
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6">
              Order #{order._id.slice(-6)}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              {allDishesReady && order.status === 'in_progress' && (
                <Chip label="Ready for Payment!" color="warning" size="small" />
              )}
              {order.status === 'completed' && (
                <Chip label="Paid" color="success" size="small" />
              )}
              <Chip 
                label={order.status.replace('_', ' ')} 
                color={getStatusColor(order.status)}
                size="small"
              />
            </Box>
          </Box>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} sm={6}>
              <Typography variant="body2" color="text.secondary">
                <TableRestaurant sx={{ fontSize: 16, mr: 1 }} />
                Table: {order.table?.tableNumber || 'Unknown'}
              </Typography>
            </Grid>
            {showCustomer && (
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  <Person sx={{ fontSize: 16, mr: 1 }} />
                  Customer: {order.customer?.username || 'Unknown'}
                </Typography>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Typography variant="body2" color="text.secondary">
                <AccessTime sx={{ fontSize: 16, mr: 1 }} />
                Ordered: {new Date(order.createdAt).toLocaleTimeString()}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="body2" color="text.secondary">
                <MonetizationOn sx={{ fontSize: 16, mr: 1 }} />
                Total: ${order.totalAmount.toFixed(2)}
              </Typography>
            </Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />

          <Typography variant="subtitle2" gutterBottom>
            Dishes ({order.dishes.length}):
          </Typography>

          {order.dishes.map((dish, index) => (
            <Box key={index} sx={{ mb: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="body1" fontWeight="medium">
                  {dish.menuItem?.name} x{dish.quantity}
                </Typography>
                <Chip 
                  icon={getDishStatusIcon(dish.status)}
                  label={dish.status.replace('_', ' ')} 
                  color={getDishStatusColor(dish.status)}
                  size="small"
                />
              </Box>
              
              {dish.specialInstructions && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Instructions: {dish.specialInstructions}
                </Typography>
              )}

              {dish.status === 'active' && (
                <Box sx={{ mt: 1 }}>
                  <Typography variant="body2" color="primary" gutterBottom>
                    Cooking in progress...
                  </Typography>
                  <LinearProgress />
                </Box>
              )}

              {dish.completedTime && (
                <Typography variant="body2" color="success.main">
                  Completed: {new Date(dish.completedTime).toLocaleTimeString()}
                </Typography>
              )}
            </Box>
          ))}

          {order.specialInstructions && (
            <Box sx={{ mt: 2, p: 2, bgcolor: 'warning.light', borderRadius: 1 }}>
              <Typography variant="subtitle2">Special Instructions:</Typography>
              <Typography variant="body2">{order.specialInstructions}</Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    );
  });

  const StatCard = ({ title, value, icon, color = 'primary' }) => (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Avatar sx={{ bgcolor: `${color}.main` }}>
            {icon}
          </Avatar>
          <Box>
            <Typography variant="h6" component="div">
              {value}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {title}
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );

  if (ordersLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" gutterBottom>
          Server Dashboard - {user?.username}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          {!canStopWorking && user?.isWorking && (
            <Tooltip title="Cannot stop working while serving tables">
              <Info color="warning" />
            </Tooltip>
          )}
        </Box>
      </Box>

      {/* Work Status Alert */}
      {!user?.isWorking && (
        <Alert severity="info" sx={{ mb: 3 }}>
          You are currently not working. Toggle your work status to start receiving table assignments.
        </Alert>
      )}

      {/* Statistics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard 
            title="Assigned Tables" 
            value={statistics.totalTables} 
            icon={<TableRestaurant />}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard 
            title="Currently Assigned Orders" 
            value={statistics.totalOrders} 
            icon={<Assignment />}
            color="info"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard 
            title="Completed Today" 
            value={completedOrders.length} 
            icon={<CheckCircle />}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard 
            title="Revenue Today" 
            value={`$${statistics.totalRevenue.toFixed(2)}`} 
            icon={<MonetizationOn />}
            color="warning"
          />
        </Grid>
      </Grid>

      {/* Notifications */}
      {notifications.length > 0 && (
        <Accordion sx={{ mb: 3 }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Badge badgeContent={notifications.length} color="error">
                <Notifications />
              </Badge>
              <Typography>Recent Notifications</Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            <List dense>
              {notifications.map((notification, index) => (
                <ListItem key={notification.id}>
                  <ListItemText 
                    primary={notification.message}
                    secondary={notification.timestamp.toLocaleTimeString()}
                  />
                </ListItem>
              ))}
            </List>
            <Button onClick={clearNotifications} size="small">
              Clear All
            </Button>
          </AccordionDetails>
        </Accordion>
      )}

      {/* Main Content Tabs */}
      <AppBar position="static" color="default" sx={{ mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab 
            label={`Tables (${statistics.totalTables})`} 
            icon={<TableRestaurant />} 
          />
          <Tab 
            label={`Pending Orders (${pendingOrders.length})`} 
            icon={<Pending />} 
          />
          <Tab 
            label={`Active Orders (${activeOrders.length})`} 
            icon={<Restaurant />} 
          />
          <Tab 
            label={`Completed (${completedOrders.length})`} 
            icon={<CheckCircle />} 
          />
        </Tabs>
      </AppBar>

      {/* Tables Tab */}
      <TabPanel value={activeTab} index={0}>
        <Typography variant="h6" gutterBottom>
          Your Assigned Tables
        </Typography>
        
        {assignedTables.length === 0 ? (
          <Alert severity="info">
            No tables currently assigned. {user?.isWorking ? 'Waiting for assignments...' : 'Start working to receive table assignments.'}
          </Alert>
        ) : (
          <Grid container spacing={3}>
            {assignedTables.map(table => (
              <Grid item xs={12} md={6} lg={4} key={table._id}>
                <TableCard table={table} />
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>

      {/* Pending Orders Tab */}
      <TabPanel value={activeTab} index={1}>
        <Typography variant="h6" gutterBottom>
          Pending Orders
        </Typography>
        
        {pendingOrders.length === 0 ? (
          <Alert severity="info">
            No pending orders at the moment.
          </Alert>
        ) : (
          pendingOrders
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
            .map(order => (
              <OrderCard key={order._id} order={order} />
            ))
        )}
      </TabPanel>

      {/* Active Orders Tab */}
      <TabPanel value={activeTab} index={2}>
        <Typography variant="h6" gutterBottom>
          Orders in Progress
        </Typography>
        
        {activeOrders.length === 0 ? (
          <Alert severity="info">
            No orders currently in progress.
          </Alert>
        ) : (
          activeOrders
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
            .map(order => (
              <OrderCard key={order._id} order={order} />
            ))
        )}
      </TabPanel>

      {/* Completed Orders Tab */}
      <TabPanel value={activeTab} index={3}>
        <Typography variant="h6" gutterBottom>
          Completed Orders
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom sx={{ mb: 2 }}>
          Orders completed today with payment received
        </Typography>
        
        {completedOrders.length === 0 ? (
          <Alert severity="info">
            No orders completed today.
          </Alert>
        ) : (
          completedOrders
            .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
            .map(order => (
              <OrderCard key={order._id} order={order} />
            ))
        )}
      </TabPanel>



      {/* Snackbar */}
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

export default DishServerDashboard;
