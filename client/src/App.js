import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './contexts/AuthContext';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import CustomerDashboard from './pages/CustomerDashboard';
import DishServerDashboard from './pages/DishServerDashboard';
import ChefDashboard from './pages/ChefDashboard';
import ManagerDashboard from './pages/ManagerDashboard';

// Components
import Navbar from './components/Navbar';

function App() {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="100vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const getDashboard = () => {
    switch (user?.role) {
      case 'customer':
        return <CustomerDashboard />;
      case 'dish_server':
        return <DishServerDashboard />;
      case 'chef':
        return <ChefDashboard />;
      case 'manager':
        return <ManagerDashboard />;
      default:
        return <Navigate to="/login" replace />;
    }
  };

  return (
    <Box>
      <Navbar />
      <Routes>
        <Route path="/" element={getDashboard()} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Box>
  );
}

export default App;
