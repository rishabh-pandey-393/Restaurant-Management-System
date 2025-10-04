import { useState, useEffect, useCallback } from 'react';

const useCart = () => {
  const [cart, setCart] = useState(() => {
    const savedCart = localStorage.getItem('restaurant-cart');
    return savedCart ? JSON.parse(savedCart) : [];
  });

  useEffect(() => {
    localStorage.setItem('restaurant-cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback((menuItem, quantity = 1) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.menuItem._id === menuItem._id);
      
      if (existingItem) {
        return prevCart.map(item =>
          item.menuItem._id === menuItem._id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      } else {
        return [...prevCart, { menuItem, quantity }];
      }
    });
    
    return true;
  }, []);

  const updateCartQuantity = useCallback((menuItemId, newQuantity) => {
    setCart(prevCart => {
      if (newQuantity <= 0) {
        return prevCart.filter(item => item.menuItem._id !== menuItemId);
      } else {
        return prevCart.map(item =>
          item.menuItem._id === menuItemId
            ? { ...item, quantity: newQuantity }
            : item
        );
      }
    });
  }, []);



  const removeFromCart = useCallback((menuItemId) => {
    setCart(prevCart => prevCart.filter(item => item.menuItem._id !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const calculateTotal = useCallback(() => {
    return cart.reduce((total, item) => total + (item.menuItem.price * item.quantity), 0);
  }, [cart]);

  const getTotalItems = useCallback(() => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  }, [cart]);

  return {
    cart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    calculateTotal,
    getTotalItems,
  };
};

export default useCart;
