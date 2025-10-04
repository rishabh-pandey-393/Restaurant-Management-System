import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Chip,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  AccountCircle,
  Restaurant,
  WorkOff,
  Work,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { usersAPI } from '../services/api';

const Navbar = () => {
  const { user, logout, updateUserStatus } = useAuth();
  const queryClient = useQueryClient();
  const [anchorEl, setAnchorEl] = useState(null);
  const [workingStatus, setWorkingStatus] = useState(user?.isWorking || false);

  const handleMenu = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    handleClose();
  };

  const handleWorkStatusToggle = async () => {
    try {
      const response = await usersAPI.toggleWorkStatus();
      const newStatus = response.data.isWorking;
      setWorkingStatus(newStatus);
      updateUserStatus(newStatus);
      
      // Invalidate related queries
      queryClient.invalidateQueries(['serverOrders', user?.id]);
      queryClient.invalidateQueries('allTables');
      queryClient.invalidateQueries('staffMembers');
    } catch (error) {
      console.error('Error toggling work status:', error);
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'customer':
        return 'primary';
      case 'dish_server':
        return 'secondary';
      case 'chef':
        return 'warning';
      case 'manager':
        return 'error';
      default:
        return 'default';
    }
  };

  const formatRole = (role) => {
    return role?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || '';
  };

  return (
    <AppBar position="static">
      <Toolbar>
        <Restaurant sx={{ mr: 2 }} />
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          Restaurant Management System
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Chip
            label={formatRole(user?.role)}
            color={getRoleColor(user?.role)}
            variant="outlined"
            sx={{ color: 'white', borderColor: 'white' }}
          />

          {(user?.role === 'chef' || user?.role === 'dish_server') && (
            <FormControlLabel
              control={
                <Switch
                  checked={workingStatus}
                  onChange={handleWorkStatusToggle}
                  icon={<WorkOff />}
                  checkedIcon={<Work />}
                  color="secondary"
                />
              }
              label={workingStatus ? 'Working' : 'Off Duty'}
              sx={{ color: 'white' }}
            />
          )}

          <IconButton
            size="large"
            aria-label="account menu"
            aria-controls="menu-appbar"
            aria-haspopup="true"
            onClick={handleMenu}
            color="inherit"
          >
            <AccountCircle />
          </IconButton>
          <Menu
            id="menu-appbar"
            anchorEl={anchorEl}
            anchorOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
            keepMounted
            transformOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
            open={Boolean(anchorEl)}
            onClose={handleClose}
          >
            <MenuItem disabled>
              <Typography variant="body2">
                {user?.username} ({user?.email})
              </Typography>
            </MenuItem>
            <MenuItem onClick={handleLogout}>Logout</MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
