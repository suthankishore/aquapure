import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, ShoppingCart, Package, Wrench, User } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function BottomNav({ mode = 'customer' }) {
  const { retailTotals, wholesaleTotals } = useCart();

  if (mode === 'dealer') {
    return (
      <nav className="bottom-nav" aria-label="Dealer navigation">
        <NavLink to="/dealer" end className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <Home size={20} />
          <span>Wholesale</span>
        </NavLink>
        <NavLink to="/dealer/cart" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <ShoppingCart size={20} />
          {wholesaleTotals.itemKinds > 0 && <span className="nav-badge">{wholesaleTotals.itemKinds}</span>}
          <span>Bulk Cart</span>
        </NavLink>
        <NavLink to="/dealer/orders" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <Package size={20} />
          <span>Orders</span>
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <User size={20} />
          <span>Profile</span>
        </NavLink>
      </nav>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="Customer navigation">
      <NavLink to="/" end className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
        <Home size={20} />
        <span>Shop</span>
      </NavLink>
      <NavLink to="/cart" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
        <ShoppingCart size={20} />
        {retailTotals.totalCount > 0 && <span className="nav-badge">{retailTotals.totalCount}</span>}
        <span>Cart</span>
      </NavLink>
      <NavLink to="/orders" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
        <Package size={20} />
        <span>Orders</span>
      </NavLink>
      <NavLink to="/service" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
        <Wrench size={20} />
        <span>Service</span>
      </NavLink>
      <NavLink to="/profile" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
        <User size={20} />
        <span>Profile</span>
      </NavLink>
    </nav>
  );
}
