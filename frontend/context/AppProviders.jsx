'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ToastCtx = createContext(null);
const CartCtx = createContext(null);
const AuthCtx = createContext(null);

export function useToast() { return useContext(ToastCtx); }
export function useCart() { return useContext(CartCtx); }
export function useAuth() { return useContext(AuthCtx); }

export default function AppProviders({ children }) {
  const [toast, setToast] = useState({ msg: '', show: false });
  const [cart, setCart] = useState([]);
  const [user, setUser] = useState(null);

  // Load cart from localStorage once
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('enz-cart') || '[]');
      setCart(saved);
      const u = JSON.parse(localStorage.getItem('enz-user') || 'null');
      if (u) setUser(u);
    } catch {}
  }, []);

  const showToast = useCallback((msg) => {
    setToast({ msg, show: true });
    setTimeout(() => setToast((t) => ({ ...t, show: false })), 2800);
  }, []);

  const addToCart = useCallback((id) => {
    setCart((c) => {
      if (c.includes(id)) {
        showToast('Already in cart');
        return c;
      }
      const next = [...c, id];
      try { localStorage.setItem('enz-cart', JSON.stringify(next)); } catch {}
      showToast('🛒 Added to cart');
      return next;
    });
  }, [showToast]);

  const removeFromCart = useCallback((id) => {
    setCart((c) => {
      const next = c.filter((x) => x !== id);
      try { localStorage.setItem('enz-cart', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const setUserSaved = useCallback((u) => {
    setUser(u);
    try {
      if (u) localStorage.setItem('enz-user', JSON.stringify(u));
      else localStorage.removeItem('enz-user');
    } catch {}
  }, []);

  return (
    <ToastCtx.Provider value={{ showToast }}>
      <CartCtx.Provider value={{ cart, addToCart, removeFromCart }}>
        <AuthCtx.Provider value={{ user, setUser: setUserSaved }}>
          {children}
          <div className={`toast ${toast.show ? 'show' : ''}`}>
            <div className="ico">✓</div>
            <span>{toast.msg}</span>
          </div>
        </AuthCtx.Provider>
      </CartCtx.Provider>
    </ToastCtx.Provider>
  );
}
