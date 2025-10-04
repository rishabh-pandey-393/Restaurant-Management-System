import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  CardMedia,
  CardActions,
  Button,
  Chip,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Badge,
  IconButton,
  Drawer,
  List,
  ListItem,
  ListItemText,
  Divider,
  Alert,
  Rating,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Snackbar,
  ButtonGroup,
  Fab,
  Collapse,
  LinearProgress,
} from '@mui/material';
import {
  ShoppingCart,
  Add,
  Remove,
  FilterList,
  TableRestaurant,
  History,
  Star,
  Feedback,
  Close,
  Search,
  LocalDining,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { menuAPI, ordersAPI, tablesAPI } from '../services/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useCart from '../hooks/useCart';

// Simple cart item component with local special instructions
const CartItem = React.memo(({ item, onQuantityUpdate, instructionsRef }) => {
  const [localInstructions, setLocalInstructions] = useState('');

  // Store instructions in ref for order submission (no useEffect to avoid render loop)
  const handleInstructionsChange = useCallback((e) => {
    const newValue = e.target.value;
    setLocalInstructions(newValue);
    // Directly update ref without useEffect to avoid render loop
    if (instructionsRef.current) {
      instructionsRef.current[item.menuItem._id] = newValue;
    }
  }, [item.menuItem._id, instructionsRef]);

  return (
    <ListItem sx={{ px: 0 }}>
      <Box sx={{ width: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="subtitle1">{item.menuItem.name}</Typography>
          <Typography variant="body1">
            ${(item.menuItem.price * item.quantity).toFixed(2)}
          </Typography>
        </Box>
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton
            size="small"
            onClick={() => onQuantityUpdate(item.menuItem._id, item.quantity - 1)}
          >
            <Remove />
          </IconButton>
          <Typography sx={{ minWidth: 20, textAlign: 'center' }}>
            {item.quantity}
          </Typography>
          <IconButton
            size="small"
            onClick={() => onQuantityUpdate(item.menuItem._id, item.quantity + 1)}
          >
            <Add />
          </IconButton>
        </Box>

        <TextField
          size="small"
          placeholder="Special instructions..."
          fullWidth
          value={localInstructions}
          onChange={handleInstructionsChange}
          sx={{ mt: 1 }}
        />
      </Box>
    </ListItem>
  );
});

const CustomerDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // Custom hooks
  const {
    cart,
    addToCart,
    updateCartQuantity,
    clearCart,
    calculateTotal,
    getTotalItems,
  } = useCart();

  // Ref to store special instructions for each cart item
  const itemInstructionsRef = useRef({});

  // State management - initialize activeTab from URL params
  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    return tabParam ? parseInt(tabParam, 10) : 0;
  });
  const [selectedTable, setSelectedTable] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState('');
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [feedbackDialog, setFeedbackDialog] = useState({ open: false, orderId: null });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [loading, setLoading] = useState(false);

  // Fetch menu items
  const { data: menuItems = [], isLoading: menuLoading } = useQuery({
    queryKey: ['menuItems'],
    queryFn: () => menuAPI.getAll().then(res => res.data),
    staleTime: 5 * 60 * 1000
  });

  // Fetch available tables
  const { data: availableTables = [], isLoading: tablesLoading, error: tablesError } = useQuery({
    queryKey: ['availableTables'],
    queryFn: () => tablesAPI.getAvailable().then(res => res.data)
  });

  // Debug logging
  React.useEffect(() => {
    console.log('🔍 Debug - Available tables:', availableTables);
    console.log('🔍 Debug - Tables loading:', tablesLoading);
    console.log('🔍 Debug - Tables error:', tablesError);
    if (tablesError) {
      console.error('🔍 Debug - Tables error details:', tablesError);
    }
  }, [availableTables, tablesLoading, tablesError]);

  // Fetch customer orders
  const { data: orders = [] } = useQuery({
    queryKey: ['customerOrders', user?._id],
    queryFn: () => ordersAPI.getAll().then(res => res.data),
    enabled: !!user
  });

  // Check if customer has active orders and get current table
  const activeOrders = useMemo(() => 
    orders.filter(order => order.status === 'pending' || order.status === 'in_progress'),
    [orders]
  );
  
  const currentTable = useMemo(() => 
    activeOrders.length > 0 ? activeOrders[0].table : null,
    [activeOrders]
  );

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: (orderData) => ordersAPI.create(orderData),
    onSuccess: () => {
      queryClient.invalidateQueries(['customerOrders']);
      queryClient.invalidateQueries(['availableTables']);
      clearCart();
      itemInstructionsRef.current = {}; // Clear instructions
      setSelectedTable('');
      setSpecialInstructions('');
      setOrderDialogOpen(false);
      showSnackbar('Order placed successfully!', 'success');
    },
    onError: (error) => {
      showSnackbar(error.response?.data?.message || 'Failed to place order', 'error');
    }
  });

  // Utility functions
  const showSnackbar = useCallback((message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  }, []);

  const handleCloseSnackbar = useCallback(() => {
    setSnackbar(prev => ({ ...prev, open: false }));
  }, []);

  // Process payment mutation
  const processPaymentMutation = useMutation({
    mutationFn: ({ orderId, feedback }) => ordersAPI.processPayment(orderId, feedback),
    onSuccess: () => {
      queryClient.invalidateQueries(['customerOrders']);
      setFeedbackDialog({ open: false, orderId: null });
      showSnackbar('Payment processed successfully!', 'success');
    },
    onError: (error) => {
      showSnackbar(error.response?.data?.message || 'Payment failed', 'error');
    }
  });

  // Socket listeners for real-time updates
  useEffect(() => {
    if (socket) {
      // Listen for new orders (when order is created)
      socket.on('new-order', (order) => {
        if (order.customer._id === user?._id) {
          queryClient.invalidateQueries(['customerOrders', user?._id]);
          queryClient.invalidateQueries(['availableTables']);
          showSnackbar(`Order #${order._id.slice(-6)} has been placed successfully!`, 'success');
        }
      });

      // Listen for dish status updates
      socket.on('dish-status-updated', (data) => {
        // Check if this update affects any of the customer's orders
        const affectedOrder = orders.find(order => order._id === data.orderId);
        if (affectedOrder) {
          queryClient.invalidateQueries(['customerOrders', user?._id]);
          
          // Notify customer about dish progress
          if (data.status === 'active') {
            showSnackbar(`Your dish is now being prepared!`, 'info');
          } else if (data.status === 'done') {
            showSnackbar(`One of your dishes is ready!`, 'success');
          }
        }
      });

      // Listen for order status updates 
      socket.on('order-updated', (order) => {
        if (order.customer._id === user?._id) {
          queryClient.invalidateQueries(['customerOrders', user?._id]);
          
          // Check if all dishes are done and order is in_progress
          const allDishesReady = order.dishes.every(dish => dish.status === 'done');
          if (order.status === 'in_progress' && allDishesReady) {
            showSnackbar(`Order #${order._id.slice(-6)} is ready! Please proceed to payment.`, 'success');
          } else if (order.status === 'completed') {
            showSnackbar(`Payment completed for Order #${order._id.slice(-6)}. Thank you!`, 'success');
          }
        }
      });

      // Listen for payment completion
      socket.on('payment-completed', (data) => {
        const affectedOrder = orders.find(order => order._id === data.orderId);
        if (affectedOrder) {
          queryClient.invalidateQueries(['customerOrders', user?._id]);
          queryClient.invalidateQueries(['availableTables']);
          showSnackbar(`Payment completed successfully! Thank you for dining with us.`, 'success');
        }
      });

      return () => {
        socket.off('new-order');
        socket.off('dish-status-updated');
        socket.off('order-updated');
        socket.off('payment-completed');
      };
    }
  }, [socket, orders, queryClient, user?._id, showSnackbar]);

  // Filter menu items
  const filteredMenuItems = useMemo(() => {
    return menuItems.filter(item => {
      const matchesCategory = !categoryFilter || item.category === categoryFilter;
      const matchesSearch = !searchQuery || 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesDietary = !dietaryFilter || 
        item.nutritionalInfo.dietaryRestrictions.includes(dietaryFilter);
      const isAvailable = item.isAvailable;
      
      return matchesCategory && matchesSearch && matchesDietary && isAvailable;
    });
  }, [menuItems, categoryFilter, searchQuery, dietaryFilter]);

  const categories = ['appetizer', 'main_course', 'dessert', 'beverage', 'salad'];
  const dietaryOptions = ['vegetarian', 'vegan', 'gluten_free', 'dairy_free', 'nut_free'];

  const handleAddToCart = useCallback((menuItem, quantity = 1) => {
    addToCart(menuItem, quantity);
    showSnackbar(`${menuItem.name} added to cart`, 'success');
  }, [addToCart, showSnackbar]);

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

  const handlePlaceOrder = () => {
    if (cart.length === 0) {
      showSnackbar('Cart is empty', 'error');
      return;
    }
    
    // Use current table if customer has active orders, otherwise require table selection
    const tableToUse = currentTable ? currentTable._id : selectedTable;
    
    if (!tableToUse) {
      showSnackbar('Please select a table', 'error');
      return;
    }

    const orderData = {
      dishes: cart.map(item => ({
        menuItem: item.menuItem._id,
        quantity: item.quantity,
        specialInstructions: itemInstructionsRef.current[item.menuItem._id] || ''
      })),
      table: tableToUse,
      specialInstructions,
      totalAmount: calculateTotal()
    };

    createOrderMutation.mutate(orderData);
  };

  const handlePayment = (orderId, rating, comment) => {
    const feedback = { rating, comment };
    processPaymentMutation.mutate({ orderId, feedback });
  };

  const TabPanel = ({ children, value, index }) => (
    <div hidden={value !== index} style={{ padding: '20px 0' }}>
      {value === index && children}
    </div>
  );

  const MenuItemCard = React.memo(({ item }) => {
    // Find if this item is in the cart and get its quantity
    const cartItem = cart.find(cartItem => cartItem.menuItem._id === item._id);
    const quantity = cartItem ? cartItem.quantity : 0;

    const handleQuantityChange = (newQuantity) => {
      if (newQuantity <= 0) {
        updateCartQuantity(item._id, 0); // This will remove the item
      } else {
        updateCartQuantity(item._id, newQuantity);
      }
    };

    return (
      <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <CardMedia
          component="div"
          sx={{
            height: 200,
            background: 'linear-gradient(45deg, #FE6B8B 30%, #FF8E53 90%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <LocalDining sx={{ fontSize: 60, color: 'white', opacity: 0.7 }} />
        </CardMedia>
        <CardContent sx={{ flexGrow: 1 }}>
          <Typography variant="h6" component="h2" gutterBottom>
            {item.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            {item.description}
          </Typography>
          <Box sx={{ mb: 2 }}>
            <Chip 
              label={item.category.replace('_', ' ')} 
              size="small" 
              sx={{ mr: 1, mb: 1 }} 
            />
            {item.nutritionalInfo.dietaryRestrictions.map(restriction => (
              <Chip 
                key={restriction}
                label={restriction.replace('_', ' ')}
                size="small"
                variant="outlined"
                sx={{ mr: 1, mb: 1 }}
              />
            ))}
          </Box>
          <Typography variant="body2" color="text.secondary">
            Calories: {item.nutritionalInfo.calories}
          </Typography>
          {item.nutritionalInfo.allergens.length > 0 && (
            <Typography variant="body2" color="error">
              Allergens: {item.nutritionalInfo.allergens.join(', ')}
            </Typography>
          )}
        </CardContent>
        <CardActions sx={{ justifyContent: 'space-between', p: 2 }}>
          <Typography variant="h6" color="primary">
            ${item.price.toFixed(2)}
          </Typography>
          
          {quantity === 0 ? (
            // Show Add to Cart button when not in cart
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => handleAddToCart(item)}
              size="small"
            >
              Add to Cart
            </Button>
          ) : (
            // Show quantity controls when item is in cart
            <ButtonGroup size="small" variant="outlined">
              <IconButton
                onClick={() => handleQuantityChange(quantity - 1)}
                size="small"
              >
                <Remove />
              </IconButton>
              <Box 
                sx={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  minWidth: 40,
                  px: 1,
                  border: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                  {quantity}
                </Typography>
              </Box>
              <IconButton
                onClick={() => handleQuantityChange(quantity + 1)}
                size="small"
              >
                <Add />
              </IconButton>
            </ButtonGroup>
          )}
        </CardActions>
      </Card>
    );
  });

  const OrderCard = React.memo(({ order }) => {
    const getStatusColor = (status) => {
      switch (status) {
        case 'pending': return 'warning';
        case 'in_progress': return 'info';
        case 'completed': return 'success';
        default: return 'default';
      }
    };

    // Check if all dishes are done and order is in_progress - ready for payment
    const allDishesReady = order.dishes.every(dish => dish.status === 'done');
    const canPayment = order.status === 'in_progress' && allDishesReady;

    return (
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">
              Order #{order._id.slice(-6)}
            </Typography>
            <Chip 
              label={order.status.replace('_', ' ')} 
              color={getStatusColor(order.status)}
            />
          </Box>
          
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Table: {order.table.tableNumber} | 
            Created: {new Date(order.createdAt).toLocaleString()}
          </Typography>

          <Divider sx={{ my: 2 }} />

          {order.dishes.map((dish, index) => (
            <Box key={`${order._id}-dish-${index}`} sx={{ mb: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body1">
                  {dish.menuItem.name} x{dish.quantity}
                </Typography>
                <Chip 
                  label={dish.status} 
                  size="small" 
                  color={dish.status === 'done' ? 'success' : 'default'}
                />
              </Box>
              {dish.specialInstructions && (
                <Typography variant="body2" color="text.secondary" sx={{ ml: 2 }}>
                  Instructions: {dish.specialInstructions}
                </Typography>
              )}
              {dish.status === 'active' && (
                <LinearProgress sx={{ mt: 1, height: 4 }} />
              )}
            </Box>
          ))}

          <Divider sx={{ my: 2 }} />

          <Typography variant="h6" align="right">
            Total: ${order.totalAmount.toFixed(2)}
          </Typography>

          {canPayment && (
            <Box sx={{ mt: 2, textAlign: 'right' }}>
              <Button
                variant="contained"
                color="success"
                onClick={() => setFeedbackDialog({ open: true, orderId: order._id })}
              >
                Pay & Provide Feedback
              </Button>
            </Box>
          )}

          {order.feedback && (
            <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
              <Typography variant="subtitle2">Your Feedback:</Typography>
              <Rating value={order.feedback.rating} readOnly size="small" />
              <Typography variant="body2">{order.feedback.comment}</Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    );
  });

  const CartDrawer = () => (
    <Drawer
      anchor="right"
      open={cartDrawerOpen}
      onClose={() => setCartDrawerOpen(false)}
      sx={{ '& .MuiDrawer-paper': { width: 400, p: 2 } }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">Shopping Cart</Typography>
        <IconButton onClick={() => setCartDrawerOpen(false)}>
          <Close />
        </IconButton>
      </Box>
      
      <Divider sx={{ mb: 2 }} />
      
      {cart.length === 0 ? (
        <Typography variant="body2" color="text.secondary" align="center">
          Your cart is empty
        </Typography>
      ) : (
        <>
          <List>
            {cart.map((item) => (
              <CartItem
                key={item.menuItem._id}
                item={item}
                onQuantityUpdate={updateCartQuantity}
                instructionsRef={itemInstructionsRef}
              />
            ))}
          </List>
          
          <Divider sx={{ my: 2 }} />
          
          <Typography variant="h6" align="right" gutterBottom>
            Total: ${calculateTotal().toFixed(2)}
          </Typography>
          
          <Button
            variant="contained"
            fullWidth
            onClick={() => {
              setCartDrawerOpen(false);
              setOrderDialogOpen(true);
            }}
            disabled={cart.length === 0}
          >
            Proceed to Order
          </Button>
        </>
      )}
    </Drawer>
  );

  const FeedbackDialog = () => {
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');

    return (
      <Dialog
        open={feedbackDialog.open}
        onClose={() => setFeedbackDialog({ open: false, orderId: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Payment & Feedback</DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            Please rate your experience and provide any comments:
          </Typography>
          
          <Box sx={{ my: 3, textAlign: 'center' }}>
            <Typography component="legend">Rating</Typography>
            <Rating
              value={rating}
              onChange={(event, newValue) => setRating(newValue)}
              size="large"
            />
          </Box>
          
          <TextField
            multiline
            rows={4}
            fullWidth
            label="Comments (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell us about your experience..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFeedbackDialog({ open: false, orderId: null })}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => handlePayment(feedbackDialog.orderId, rating, comment)}
            disabled={processPaymentMutation.isLoading}
          >
            {processPaymentMutation.isLoading ? 'Processing...' : 'Pay Now'}
          </Button>
        </DialogActions>
      </Dialog>
    );
  };

  if (menuLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Typography variant="h4" gutterBottom>
        Welcome, {user?.username}!
      </Typography>

      <AppBar position="static" color="default" sx={{ mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Menu" icon={<LocalDining />} />
          <Tab label="Order History" icon={<History />} />
        </Tabs>
      </AppBar>

      <TabPanel value={activeTab} index={0}>
        {/* Filters */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search menu items..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} />
                }}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Category</InputLabel>
                <Select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  label="Category"
                >
                  <MenuItem value="">All Categories</MenuItem>
                  {categories.map(category => (
                    <MenuItem key={category} value={category}>
                      {category.replace('_', ' ')}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Dietary</InputLabel>
                <Select
                  value={dietaryFilter}
                  onChange={(e) => setDietaryFilter(e.target.value)}
                  label="Dietary"
                >
                  <MenuItem value="">All Options</MenuItem>
                  {dietaryOptions.map(option => (
                    <MenuItem key={option} value={option}>
                      {option.replace('_', ' ')}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={2}>
              <Button
                fullWidth
                variant="outlined"
                onClick={() => {
                  setCategoryFilter('');
                  setSearchQuery('');
                  setDietaryFilter('');
                }}
              >
                Clear Filters
              </Button>
            </Grid>
          </Grid>
        </Paper>

        {/* Menu Items */}
        <Grid container spacing={3}>
          {filteredMenuItems.map(item => (
            <Grid item xs={12} sm={6} md={4} key={item._id}>
              <MenuItemCard item={item} />
            </Grid>
          ))}
        </Grid>

        {filteredMenuItems.length === 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>
            No menu items found matching your criteria.
          </Alert>
        )}
      </TabPanel>

      <TabPanel value={activeTab} index={1}>
        <Typography variant="h6" gutterBottom>
          Your Orders
        </Typography>
        
        {orders.length === 0 ? (
          <Alert severity="info">
            You haven't placed any orders yet.
          </Alert>
        ) : (
          orders
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map(order => (
              <OrderCard key={order._id} order={order} />
            ))
        )}
      </TabPanel>

      {/* Floating Cart Button */}
      <Fab
        color="primary"
        sx={{ position: 'fixed', bottom: 16, right: 16 }}
        onClick={() => setCartDrawerOpen(true)}
      >
        <Badge badgeContent={getTotalItems()} color="error">
          <ShoppingCart />
        </Badge>
      </Fab>

      {/* Order Dialog */}
      <Dialog
        open={orderDialogOpen}
        onClose={() => setOrderDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Complete Your Order</DialogTitle>
        <DialogContent>
          {currentTable ? (
            // Customer has active orders - show current table info
            <Box sx={{ mb: 3, p: 2, bgcolor: 'info.light', borderRadius: 1 }}>
              <Typography variant="h6" gutterBottom>
                Current Table: {currentTable.tableNumber}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Your order will be added to your current table since you have active orders.
              </Typography>
            </Box>
          ) : (
            // Customer has no active orders - show table selection
            <FormControl fullWidth sx={{ mb: 3 }}>
              <InputLabel>Select Table</InputLabel>
              <Select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                label="Select Table"
                disabled={tablesLoading}
              >
                {tablesLoading ? (
                  <MenuItem disabled>Loading tables...</MenuItem>
                ) : tablesError ? (
                  <MenuItem disabled>Error loading tables</MenuItem>
                ) : availableTables.length > 0 ? (
                  availableTables.map(table => (
                    <MenuItem key={table._id} value={table._id}>
                      Table {table.tableNumber} (Capacity: {table.capacity})
                    </MenuItem>
                  ))
                ) : (
                  <MenuItem disabled>No tables available</MenuItem>
                )}
              </Select>
            </FormControl>
          )}

          <TextField
            fullWidth
            multiline
            rows={3}
            label="Special Instructions (Optional)"
            value={specialInstructions}
            onChange={(e) => setSpecialInstructions(e.target.value)}
            sx={{ mb: 2 }}
          />

          <Typography variant="h6" align="right">
            Total: ${calculateTotal().toFixed(2)}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOrderDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handlePlaceOrder}
            disabled={createOrderMutation.isLoading || (!currentTable && !selectedTable)}
          >
            {createOrderMutation.isLoading ? 'Placing Order...' : 'Place Order'}
          </Button>
        </DialogActions>
      </Dialog>

      <CartDrawer />
      <FeedbackDialog />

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

export default CustomerDashboard;
