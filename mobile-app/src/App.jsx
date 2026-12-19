import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import NotificationListener from './components/NotificationListener';
import CartToast from './components/CartToast';

import Login from './pages/Login';
import Signup from './pages/Signup';

import Home from './pages/customer/Home';
import ProductDetail from './pages/customer/ProductDetail';
import CartCheckout from './pages/customer/CartCheckout';
import Orders from './pages/customer/Orders';
import ServiceBooking from './pages/customer/ServiceBooking';
import Profile from './pages/customer/Profile';

import DealerCatalog from './pages/dealer/DealerCatalog';
import DealerCart from './pages/dealer/DealerCart';
import DealerOrders from './pages/dealer/DealerOrders';

export default function App() {
  return (
    <>
      <NotificationListener />
      <CartToast />
      <Routes>
        {/* Public Auth Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Customer Mobile App Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute allowedRoles={['Customer']}>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/product/:id"
          element={
            <ProtectedRoute allowedRoles={['Customer', 'Dealer']}>
              <ProductDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cart"
          element={
            <ProtectedRoute allowedRoles={['Customer']}>
              <CartCheckout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute allowedRoles={['Customer']}>
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/service"
          element={
            <ProtectedRoute allowedRoles={['Customer']}>
              <ServiceBooking />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['Customer', 'Dealer']}>
              <Profile />
            </ProtectedRoute>
          }
        />

        {/* Dealer Mobile App Routes */}
        <Route
          path="/dealer"
          element={
            <ProtectedRoute allowedRoles={['Dealer']}>
              <DealerCatalog />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dealer/cart"
          element={
            <ProtectedRoute allowedRoles={['Dealer']} requireApprovedDealer>
              <DealerCart />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dealer/orders"
          element={
            <ProtectedRoute allowedRoles={['Dealer']} requireApprovedDealer>
              <DealerOrders />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  );
}
