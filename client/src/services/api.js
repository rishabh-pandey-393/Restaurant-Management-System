import axios from 'axios';

const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000';

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

// Add token to requests automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add token to requests automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear all auth data
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      
      // Only redirect if we're not already on login/register pages
      const currentPath = window.location.pathname;
      if (!currentPath.includes('/login') && !currentPath.includes('/register')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Menu API
export const menuAPI = {
  getAll: () => api.get('/menu'),
  create: (data) => api.post('/menu', data),
  update: (id, data) => api.put(`/menu/${id}`, data),
  delete: (id) => api.delete(`/menu/${id}`),
};

// Orders API
export const ordersAPI = {
  getAll: () => api.get('/orders'),
  getCustomerOrders: () => api.get('/orders/customer'),
  getServerOrders: () => api.get('/orders'), // Gets orders based on user role
  create: (data) => api.post('/orders', data),
  updateDishStatus: (orderId, dishIndex, status) => 
    api.put(`/orders/${orderId}/dish/${dishIndex}/status`, { status }),
  processPayment: (orderId, feedback) => 
    api.put(`/orders/${orderId}/payment`, feedback),
  submitFeedback: (orderId, feedback) =>
    api.put(`/orders/${orderId}/feedback`, feedback),
};

// Tables API
export const tablesAPI = {
  getAll: () => api.get('/tables'),
  getAvailable: () => api.get('/tables/available'),
  updateCount: (maxTables) => api.put('/tables/count', { maxTables }),
};

// Users API
export const usersAPI = {
  toggleWorkStatus: () => api.put('/users/work-status'),
  getStaff: () => api.get('/users/staff'),
  getChefQueue: () => api.get('/users/chef-queue'),
  acceptDish: (orderId, dishIndex) => api.put(`/users/accept-dish/${orderId}/${dishIndex}`),
  updateStaff: (id, data) => api.put(`/users/staff/${id}`, data),
};

// Analytics API
export const analyticsAPI = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getSales: (params) => api.get('/analytics/sales', { params }),
  getStaffPerformance: () => api.get('/analytics/staff-performance'),
};

// Auth API
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  createStaff: (data) => api.post('/auth/staff', data),
};

export default api;
