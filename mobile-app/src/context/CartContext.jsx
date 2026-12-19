import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

function getCartKeys(uid) {
  return {
    retailKey: `aquapure_cart_${uid}_retail`,
    wholesaleKey: `aquapure_cart_${uid}_wholesale`,
  };
}

function readStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function CartProvider({ children }) {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;

  const [cartState, setCartState] = useState({
    uid: null,
    retail: [],
    wholesale: [],
  });

  // Immediately clear and swap cart whenever authenticated user UID changes or logs out
  useEffect(() => {
    try {
      localStorage.removeItem('aquapure_cart_retail');
      localStorage.removeItem('aquapure_cart_wholesale');
    } catch {
      // ignore storage errors
    }

    if (!uid) {
      setCartState({ uid: null, retail: [], wholesale: [] });
      return;
    }

    const { retailKey, wholesaleKey } = getCartKeys(uid);
    setCartState({
      uid,
      retail: readStorage(retailKey),
      wholesale: readStorage(wholesaleKey),
    });
  }, [uid]);

  // Only persist when state belongs to the currently active user UID
  useEffect(() => {
    if (!uid || cartState.uid !== uid) return;
    const { retailKey, wholesaleKey } = getCartKeys(uid);
    writeStorage(retailKey, cartState.retail);
    writeStorage(wholesaleKey, cartState.wholesale);
  }, [uid, cartState]);

  const addToCart = (product, qty = 1, isWholesale = false) => {
    if (!product || !uid) return;
    const minQty = isWholesale ? Math.max(1, Number(product.moq) || 1) : 1;
    const safeQty = Math.max(minQty, Number(qty) || minQty);
    const unitPrice = isWholesale
      ? Number(product.wholesalePrice ?? product.retailPrice ?? product.price ?? 0)
      : Number(product.retailPrice ?? product.price ?? 0);

    const bucket = isWholesale ? 'wholesale' : 'retail';

    setCartState((prev) => {
      const list = prev.uid === uid ? prev[bucket] : [];
      const existing = list.find((item) => item.id === product.id);
      const nextList = existing
        ? list.map((item) =>
            item.id === product.id
              ? { ...item, qty: item.qty + safeQty, price: unitPrice }
              : item
          )
        : [
            ...list,
            {
              id: product.id,
              name: product.name,
              category: product.category,
              imageUrl: product.imageUrl,
              price: unitPrice,
              moq: Number(product.moq) || 1,
              stock: Number(product.stock) || 50,
              qty: safeQty,
            },
          ];

      return { ...prev, uid, [bucket]: nextList };
    });
  };

  const updateQty = (productId, newQty, isWholesale = false) => {
    if (!uid) return;
    const bucket = isWholesale ? 'wholesale' : 'retail';

    setCartState((prev) => {
      const list = prev.uid === uid ? prev[bucket] : [];
      const nextList = list
        .map((item) => {
          if (item.id !== productId) return item;
          const minQty = isWholesale ? Math.max(1, Number(item.moq) || 1) : 1;
          if (newQty <= 0) return null;
          return { ...item, qty: Math.max(minQty, newQty) };
        })
        .filter(Boolean);

      return { ...prev, uid, [bucket]: nextList };
    });
  };

  const removeFromCart = (productId, isWholesale = false) => {
    if (!uid) return;
    const bucket = isWholesale ? 'wholesale' : 'retail';

    setCartState((prev) => {
      const list = prev.uid === uid ? prev[bucket] : [];
      return {
        ...prev,
        uid,
        [bucket]: list.filter((item) => item.id !== productId),
      };
    });
  };

  const clearCart = (isWholesale = false) => {
    const bucket = isWholesale ? 'wholesale' : 'retail';
    setCartState((prev) => ({
      ...prev,
      [bucket]: [],
    }));
  };

  const getTotals = (items) => {
    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const totalCount = items.reduce((sum, item) => sum + Number(item.qty), 0);
    return { subtotal, total: subtotal, totalCount, itemKinds: items.length };
  };

  const retailCart = cartState.uid === uid ? cartState.retail : [];
  const wholesaleCart = cartState.uid === uid ? cartState.wholesale : [];
  const retailTotals = getTotals(retailCart);
  const wholesaleTotals = getTotals(wholesaleCart);

  return (
    <CartContext.Provider
      value={{
        retailCart,
        wholesaleCart,
        retailTotals,
        wholesaleTotals,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
