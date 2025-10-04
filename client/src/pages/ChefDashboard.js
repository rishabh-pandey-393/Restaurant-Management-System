import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  Chip,
  Badge,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Alert,
  CircularProgress,
  Snackbar,
  Switch,
  FormControlLabel,
  AppBar,
  Tabs,
  Tab,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  CheckCircle,
  Assignment,
  Kitchen,
  Timer,
  MoreVert,
  AccessTime,
  DoneAll,
  Schedule,

} from '@mui/icons-material';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';
import { ordersAPI, usersAPI } from '../services/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const ChefDashboard = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  
  const [currentTab, setCurrentTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    return tabParam ? parseInt(tabParam, 10) : 0;
  });
  const [selectedDishes, setSelectedDishes] = useState([]);
  const [groupedView, setGroupedView] = useState(true);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

  
  const { socket } = useSocket();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Utility functions
  const showSnackbar = useCallback((message, severity) => {
    setSnackbar({ open: true, message, severity });
  }, []);



  // Fetch chef queue
  const { data: queue = [], isLoading: queueLoading, refetch: refetchQueue } = useQuery({
    queryKey: ['chef-queue'],
    queryFn: () => usersAPI.getChefQueue().then(res => res.data),
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Fetch chef's current orders
  const { data: orders = [], isLoading: ordersLoading, refetch: refetchOrders } = useQuery({
    queryKey: ['chef-orders'],
    queryFn: () => ordersAPI.getAll().then(res => res.data),
    refetchInterval: 30000,
  });

  // Update dish status mutation
  const updateDishStatusMutation = useMutation({
    mutationFn: ({ orderId, dishIndex, status }) => 
      ordersAPI.updateDishStatus(orderId, dishIndex, status),
    onSuccess: () => {
      queryClient.invalidateQueries(['chef-orders']);
      queryClient.invalidateQueries(['chef-queue']);
      showSnackbar('Dish status updated successfully', 'success');
    },
    onError: (error) => {
      showSnackbar('Failed to update dish status', 'error');
    },
  });

  // Accept dish from queue mutation
  const acceptDishMutation = useMutation({
    mutationFn: ({ orderId, dishIndex }) => 
      usersAPI.acceptDish(orderId, dishIndex),
    onSuccess: () => {
      queryClient.invalidateQueries(['chef-queue']);
      queryClient.invalidateQueries(['chef-orders']);
      showSnackbar('Dish accepted successfully', 'success');
    },
    onError: (error) => {
      showSnackbar('Failed to accept dish', 'error');
    },
  });



  // Socket listeners
  useEffect(() => {
    if (socket) {
      socket.on('new-order', () => {
        refetchQueue();
        refetchOrders();
        showSnackbar('New order received!', 'info');
      });

      socket.on('new-dish-assigned', () => {
        refetchQueue();
        showSnackbar('New dish assigned to queue!', 'info');
      });

      socket.on('dish-status-updated', () => {
        refetchOrders();
        refetchQueue();
      });

      socket.on('dish-accepted', () => {
        refetchQueue();
        refetchOrders();
      });

      return () => {
        socket.off('new-order');
        socket.off('new-dish-assigned');
        socket.off('dish-status-updated');
        socket.off('dish-accepted');
      };
    }
  }, [socket, refetchQueue, refetchOrders, showSnackbar]);

  const handleAcceptDish = useCallback((dish) => {
    acceptDishMutation.mutate({
      orderId: dish.orderId,
      dishIndex: dish.dishIndex,
    });
  }, [acceptDishMutation]);

  const handleUpdateStatus = useCallback((orderId, dishIndex, newStatus) => {
    updateDishStatusMutation.mutate({
      orderId,
      dishIndex,
      status: newStatus,
    });
  }, [updateDishStatusMutation]);

  const handleBatchAccept = useCallback(() => {
    selectedDishes.forEach(dish => {
      handleAcceptDish(dish);
    });
    setSelectedDishes([]);
  }, [selectedDishes, handleAcceptDish]);

  const handleTabChange = useCallback((event, newValue) => {
    setCurrentTab(newValue);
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

  const getMyDishes = useMemo(() => {
    const myDishes = [];
    orders.forEach(order => {
      order.dishes.forEach((dish, index) => {
        if (dish.assignedChef === user._id && dish.status !== 'done') {
          myDishes.push({
            ...dish,
            orderId: order._id,
            dishIndex: index,
            table: order.table,
            orderTime: order.createdAt,
          });
        }
      });
    });
    return myDishes;
  }, [orders, user._id]);

  const groupDishesByItem = (dishes) => {
    const grouped = {};
    dishes.forEach(dish => {
      const key = dish.menuItem._id;
      if (!grouped[key]) {
        grouped[key] = {
          menuItem: dish.menuItem,
          dishes: [],
          totalQuantity: 0,
          status: dish.status,
          // For action purposes, use the first dish's IDs
          orderId: dish.orderId,
          dishIndex: dish.dishIndex,
          table: dish.table,
          orderTime: dish.orderTime,
        };
      }
      grouped[key].dishes.push(dish);
      grouped[key].totalQuantity += dish.quantity;
    });
    return Object.values(grouped);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'queue': return 'default';
      case 'pre_active': return 'warning';
      case 'active': return 'info';
      case 'done': return 'success';
      default: return 'default';
    }
  };

  const getNextStatus = (currentStatus) => {
    switch (currentStatus) {
      case 'pre_active': return 'active';
      case 'active': return 'done';
      default: return null;
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'queue': return <Assignment />;
      case 'pre_active': return <Schedule />;
      case 'active': return <Timer />;
      case 'done': return <CheckCircle />;
      default: return <Assignment />;
    }
  };

  const formatTime = (date) => {
    if (!date) return 'N/A';
    const now = new Date();
    const diff = Math.floor((now - new Date(date)) / 1000 / 60); // minutes
    return `${diff}m ago`;
  };

  const myDishes = getMyDishes;
  const preActiveDishes = myDishes.filter(dish => dish.status === 'pre_active');
  const activeDishes = myDishes.filter(dish => dish.status === 'active');
  const doneDishes = myDishes.filter(dish => dish.status === 'done');

  // Calculate today's completed dishes from all orders
  const todayCompletedDishes = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let completedCount = 0;
    orders.forEach(order => {
      order.dishes.forEach(dish => {
        if (dish.assignedChef === user._id && 
            dish.status === 'done' && 
            dish.completedTime) {
          const completedDate = new Date(dish.completedTime);
          if (completedDate >= today && completedDate < tomorrow) {
            completedCount++;
          }
        }
      });
    });
    return completedCount;
  }, [orders, user._id]);

  const todayStats = {
    completed: todayCompletedDishes,
    active: activeDishes.length,
    pending: preActiveDishes.length,
  };

  const TabPanel = ({ children, value, index }) => (
    <div hidden={value !== index}>
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );

  const GroupedDishCard = ({ group }) => {
    const [cardAnchorEl, setCardAnchorEl] = useState(null);
    
    const handleMenuOpen = (event) => {
      event.stopPropagation();
      setCardAnchorEl(event.currentTarget);
    };
    
    const handleMenuClose = () => {
      setCardAnchorEl(null);
    };
    
    const handleBatchStatusUpdate = (newStatus) => {
      // Update all dishes in the group to the same status
      group.dishes.forEach(dish => {
        handleUpdateStatus(dish.orderId, dish.dishIndex, newStatus);
      });
      handleMenuClose();
    };
    
    return (
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="start">
            <Box flex={1}>
              <Typography variant="h6" component="div">
                {group.menuItem.name}
                <Chip
                  label={`${group.dishes.length} orders • ${group.totalQuantity} items`}
                  size="small"
                  color="primary"
                  sx={{ ml: 1 }}
                />
              </Typography>
              <Typography color="text.secondary" gutterBottom>
                Tables: {[...new Set(group.dishes.map(dish => dish.table?.tableNumber).filter(Boolean))]
                  .sort((a, b) => a - b)
                  .join(', ') || 'N/A'}
              </Typography>
              
              {/* Show individual orders */}
              <Box mt={1}>
                {group.dishes.map((dish, index) => (
                  <Typography key={index} variant="body2" color="text.secondary">
                    • Table {dish.table?.tableNumber || 'N/A'}: {dish.quantity}x
                    {dish.specialInstructions && ` (${dish.specialInstructions})`}
                  </Typography>
                ))}
              </Box>
              
              <Box display="flex" alignItems="center" gap={1} mt={1}>
                <Chip
                  icon={getStatusIcon(group.status)}
                  label={group.status.replace('_', ' ').toUpperCase()}
                  color={getStatusColor(group.status)}
                  size="small"
                />
                <Typography variant="body2" color="text.secondary">
                  Total Quantity: {group.totalQuantity}
                </Typography>
              </Box>
            </Box>
            <Box>
              <IconButton
                aria-label="dish actions"
                aria-controls={Boolean(cardAnchorEl) ? `grouped-dish-menu-${group.menuItem._id}` : undefined}
                aria-haspopup="true"
                onClick={handleMenuOpen}
              >
                <MoreVert />
              </IconButton>
              <Menu
                id={`grouped-dish-menu-${group.menuItem._id}`}
                anchorEl={cardAnchorEl}
                open={Boolean(cardAnchorEl)}
                onClose={handleMenuClose}
                anchorOrigin={{
                  vertical: 'bottom',
                  horizontal: 'left',
                }}
                transformOrigin={{
                  vertical: 'top',
                  horizontal: 'left',
                }}
              >
                {getNextStatus(group.status) && (
                  <MenuItem onClick={() => handleBatchStatusUpdate(getNextStatus(group.status))}>
                    Mark all as {getNextStatus(group.status).replace('_', ' ')}
                  </MenuItem>
                )}
              </Menu>
            </Box>
          </Box>
        </CardContent>
      </Card>
    );
  };

  const DishCard = ({ dish, showActions = true, isGrouped = false }) => {
    const [cardAnchorEl, setCardAnchorEl] = useState(null);
    
    const handleMenuOpen = (event) => {
      event.stopPropagation();
      setCardAnchorEl(event.currentTarget);
    };
    
    const handleMenuClose = () => {
      setCardAnchorEl(null);
    };
    
    const handleStatusUpdate = (newStatus) => {
      handleUpdateStatus(dish.orderId, dish.dishIndex, newStatus);
      handleMenuClose();
    };
    
    return (
      <Card sx={{ mb: 2, border: selectedDishes.includes(dish) ? '2px solid #1976d2' : 'none' }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="start">
            <Box flex={1}>
              <Typography variant="h6" component="div">
                {dish.menuItem.name}
                {isGrouped && (
                  <Chip
                    label={`x${dish.totalQuantity}`}
                    size="small"
                    color="primary"
                    sx={{ ml: 1 }}
                  />
                )}
              </Typography>
              <Typography color="text.secondary" gutterBottom>
                Table {dish.table?.tableNumber || 'N/A'} • Qty: {dish.quantity}
              </Typography>
              {dish.specialInstructions && (
                <Typography variant="body2" color="text.secondary">
                  Instructions: {dish.specialInstructions}
                </Typography>
              )}
              <Box display="flex" alignItems="center" gap={1} mt={1}>
                <Chip
                  icon={getStatusIcon(dish.status)}
                  label={dish.status.replace('_', ' ').toUpperCase()}
                  color={getStatusColor(dish.status)}
                  size="small"
                />
                {dish.startTime && (
                  <Chip
                    icon={<AccessTime />}
                    label={formatTime(dish.startTime)}
                    size="small"
                    variant="outlined"
                  />
                )}
              </Box>
            </Box>
            {showActions && (
              <Box>
                <IconButton
                  aria-label="dish actions"
                  aria-controls={Boolean(cardAnchorEl) ? `dish-menu-${dish.orderId}-${dish.dishIndex}` : undefined}
                  aria-haspopup="true"
                  onClick={handleMenuOpen}
                >
                  <MoreVert />
                </IconButton>
                <Menu
                  id={`dish-menu-${dish.orderId}-${dish.dishIndex}`}
                  anchorEl={cardAnchorEl}
                  open={Boolean(cardAnchorEl)}
                  onClose={handleMenuClose}
                  anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'left',
                  }}
                  transformOrigin={{
                    vertical: 'top',
                    horizontal: 'left',
                  }}
                >
                  {getNextStatus(dish.status) && (
                    <MenuItem onClick={() => handleStatusUpdate(getNextStatus(dish.status))}>
                      Mark as {getNextStatus(dish.status).replace('_', ' ')}
                    </MenuItem>
                  )}
                </Menu>
              </Box>
            )}
          </Box>
        </CardContent>
      </Card>
    );
  };

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Chef Dashboard
        </Typography>
        <Box display="flex" alignItems="center" gap={2}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" align="center">
              Today's Stats
            </Typography>
            <Box display="flex" gap={2} mt={1}>
              <Box textAlign="center">
                <Typography variant="h4" color="success.main">
                  {todayStats.completed}
                </Typography>
                <Typography variant="caption">Completed</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="info.main">
                  {todayStats.active}
                </Typography>
                <Typography variant="caption">Active</Typography>
              </Box>
              <Box textAlign="center">
                <Typography variant="h4" color="warning.main">
                  {todayStats.pending}
                </Typography>
                <Typography variant="caption">Pending</Typography>
              </Box>
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* Tabs */}
      <Paper>
        <AppBar position="static" color="default" elevation={0}>
          <Tabs
            value={currentTab}
            onChange={handleTabChange}
            indicatorColor="primary"
            textColor="primary"
          >
            <Tab
              label={
                <Badge badgeContent={queue.length} color="error">
                  Queue
                </Badge>
              }
              icon={<Assignment />}
            />
            <Tab
              label={
                <Badge badgeContent={preActiveDishes.length} color="warning">
                  Prep
                </Badge>
              }
              icon={<Schedule />}
            />
            <Tab
              label={
                <Badge badgeContent={activeDishes.length} color="info">
                  Active
                </Badge>
              }
              icon={<Timer />}
            />
            <Tab
              label="Overview"
              icon={<Kitchen />}
            />
          </Tabs>
        </AppBar>

        {/* Queue Tab */}
        <TabPanel value={currentTab} index={0}>
          <Box p={3}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                Dish Queue ({queue.length} items)
              </Typography>
              <Box display="flex" gap={1}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={groupedView}
                      onChange={(e) => setGroupedView(e.target.checked)}
                    />
                  }
                  label="Group Similar"
                />
                {selectedDishes.length > 0 && (
                  <Button
                    variant="contained"
                    onClick={handleBatchAccept}
                    startIcon={<DoneAll />}
                  >
                    Accept Selected ({selectedDishes.length})
                  </Button>
                )}
              </Box>
            </Box>

            {queueLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : queue.length === 0 ? (
              <Alert severity="info">No dishes in queue</Alert>
            ) : (
              <Grid container spacing={2}>
                {(groupedView ? groupDishesByItem(queue.map(dish => ({ ...dish, status: 'queue' }))) : queue.map(dish => ({ dishes: [{ ...dish, status: 'queue' }], menuItem: dish.menuItem }))).map((group, index) => (
                  <Grid item xs={12} md={6} lg={4} key={index}>
                    {groupedView ? (
                      <Card>
                        <CardContent>
                          <Typography variant="h6">{group.menuItem.name}</Typography>
                          <Typography color="text.secondary">
                            {group.dishes.length} orders • Total qty: {group.totalQuantity}
                          </Typography>
                          <Box mt={2}>
                            <Button
                              variant="contained"
                              fullWidth
                              onClick={() => {
                                group.dishes.forEach(dish => handleAcceptDish(dish));
                              }}
                              disabled={acceptDishMutation.isLoading}
                            >
                              Accept All
                            </Button>
                          </Box>
                          <List dense sx={{ mt: 1 }}>
                          {group.dishes.map((dish, dishIndex) => (
                          <ListItem key={dishIndex} divider>
                          <ListItemText
                          primary={`Table ${dish.table?.tableNumber} • Qty: ${dish.quantity}`}
                          secondary={dish.specialInstructions || 'No special instructions'}
                          />
                          </ListItem>
                          ))}
                          </List>
                        </CardContent>
                      </Card>
                    ) : (
                      <DishCard
                        dish={group.dishes[0]}
                        showActions={false}
                      />
                    )}
                    <Box mt={1}>
                      <Button
                        variant="outlined"
                        fullWidth
                        onClick={() => handleAcceptDish(group.dishes[0])}
                        disabled={acceptDishMutation.isLoading}
                      >
                        Accept
                      </Button>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>
        </TabPanel>

        {/* Prep Tab */}
        <TabPanel value={currentTab} index={1}>
          <Box p={3}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                Preparation Queue ({preActiveDishes.length} items)
              </Typography>
              <FormControlLabel
                control={
                  <Switch
                    checked={groupedView}
                    onChange={(e) => setGroupedView(e.target.checked)}
                  />
                }
                label="Group Similar"
              />
            </Box>
            {ordersLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : preActiveDishes.length === 0 ? (
              <Alert severity="info">No dishes in preparation</Alert>
            ) : (
              <Grid container spacing={2}>
                {(groupedView ? groupDishesByItem(preActiveDishes) : preActiveDishes).map((item, index) => (
                  <Grid item xs={12} md={6} lg={4} key={index}>
                    {groupedView && item.dishes ? (
                      <GroupedDishCard group={item} />
                    ) : (
                      <DishCard dish={item} />
                    )}
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>
        </TabPanel>

        {/* Active Tab */}
        <TabPanel value={currentTab} index={2}>
          <Box p={3}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                Active Cooking ({activeDishes.length} items)
              </Typography>
              <FormControlLabel
                control={
                  <Switch
                    checked={groupedView}
                    onChange={(e) => setGroupedView(e.target.checked)}
                  />
                }
                label="Group Similar"
              />
            </Box>
            {ordersLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : activeDishes.length === 0 ? (
              <Alert severity="info">No active dishes</Alert>
            ) : (
              <Grid container spacing={2}>
                {(groupedView ? groupDishesByItem(activeDishes) : activeDishes).map((item, index) => (
                  <Grid item xs={12} md={6} lg={4} key={index}>
                    {groupedView && item.dishes ? (
                      <GroupedDishCard group={item} />
                    ) : (
                      <DishCard dish={item} />
                    )}
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>
        </TabPanel>

        {/* Overview Tab */}
        <TabPanel value={currentTab} index={3}>
          <Box p={3}>
            <Typography variant="h6" gutterBottom>
              Kitchen Overview
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} md={4}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6" color="error.main">
                    Queue: {queue.length}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Dishes waiting for assignment
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={12} md={4}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6" color="warning.main">
                    Prep: {preActiveDishes.length}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Dishes ready to cook
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={12} md={4}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6" color="info.main">
                    Active: {activeDishes.length}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Dishes currently cooking
                  </Typography>
                </Paper>
              </Grid>
            </Grid>

            <Box mt={3}>
              <Typography variant="h6" gutterBottom>
                Recent Activity
              </Typography>
              <List>
                {[...preActiveDishes, ...activeDishes].slice(0, 5).map((dish, index) => (
                  <ListItem key={index} divider>
                    <ListItemText
                      primary={`${dish.menuItem.name} - Table ${dish.table?.tableNumber}`}
                      secondary={`Status: ${dish.status} • ${formatTime(dish.orderTime)}`}
                    />
                    <Chip
                      color={getStatusColor(dish.status)}
                      label={dish.status.replace('_', ' ').toUpperCase()}
                      size="small"
                    />
                  </ListItem>
                ))}
              </List>
            </Box>
          </Box>
        </TabPanel>
      </Paper>



      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        message={snackbar.message}
      />
    </Container>
  );
};

export default ChefDashboard;
