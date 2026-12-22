import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { useWebDiscount } from '../hooks/useWebDiscount';

const CartContext = createContext();

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('katherine_cart');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && item.id !== undefined && item.id !== null)
        .map((item) => ({
          id: item.id,
          nombre: typeof item.nombre === 'string' ? item.nombre : '',
          precio: Number.isFinite(parseFloat(item.precio)) ? parseFloat(item.precio) : 0,
          imagen_url: typeof item.imagen_url === 'string' ? item.imagen_url : '',
          cantidad: Math.max(1, parseInt(item.cantidad, 10) || 1),
          categoria: typeof item.categoria === 'string' ? item.categoria : '',
          subcategoria: typeof item.subcategoria === 'string' ? item.subcategoria : '',
          stock: typeof item.stock === 'number' && Number.isFinite(item.stock) ? item.stock : undefined
        }));
    } catch {
      return [];
    }
  });

  // Applied promo coupon shared across CartDrawer, Cart view and Checkout
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  
  // Navigation states for client views & admin layout
  const [view, setView] = useState('home'); // 'home' | 'catalog' | 'cart' | 'checkout' | 'login' | 'admin'
  const [adminTab, setAdminTab] = useState('analytics'); // Default view for admin dashboard: 'analytics' (estadísticas)
  const [selectedProduct, setSelectedProduct] = useState(null); // For detail modals
  const [categoryFilter, setCategoryFilter] = useState('Todos');

  // Auth States
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  
  // Client Auth Modal States
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login'); // 'login' | 'register' | 'profile'

  // Minimalist Cart Toast State
  const [cartToast, setCartToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  const dismissCartToast = useCallback(() => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setCartToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('katherine_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage write errors in restricted browsing modes
    }
  }, [cart]);

  // Dynamic user role resolving function
  // SECURITY: Only reads from app_metadata (server-controlled, immutable by client).
  // user_metadata is writable by any authenticated user via supabase.auth.updateUser()
  // and must NEVER be used for authorization decisions.
  const resolveUserRole = async (currentUser) => {
    if (!currentUser) return null;
    
    // 1. ONLY check app_metadata — this field can only be modified via service_role (backend).
    //    user_metadata is intentionally excluded: it is writable by the user themselves.
    //    Early return here avoids all DB queries for users with a role set in app_metadata (normal prod case).
    const role = currentUser.app_metadata?.role ||
                 currentUser.app_metadata?.rol;
               
    if (role) return role.toLowerCase();

    // 2. Fallback: Query 'perfiles' table (protected by RLS — user sees only their own row)
    try {
      const { data, error } = await supabase
        .from('perfiles')
        .select('rol')
        .eq('id', currentUser.id)
        .single();
        
      if (!error && data?.rol) {
        return data.rol.toLowerCase();
      }
    } catch {
      // Silent fail — table may not exist yet, not a security concern
    }

    // 3. Fallback: Query 'profiles' table (protected by RLS — user sees only their own row)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', currentUser.id)
        .single();
        
      if (!error && data?.role) {
        return data.role.toLowerCase();
      }
    } catch {
      // Silent fail — table may not exist yet, not a security concern
    }

    return 'cliente'; // Default lowest-privilege role
  };

  // Auth session listener
  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          setUser(session.user);
          const role = await resolveUserRole(session.user);
          setUserRole(role);
          
          // If already authenticated as admin, keep in dashboard
          if (role === 'admin' || role === 'superadmin') {
            setView('admin');
          }
        }
      } catch (err) {
        console.error('Error in initial auth check:', err);
      } finally {
        setCheckingAuth(false);
      }
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        const role = await resolveUserRole(session.user);
        setUserRole(role);
      } else {
        setUser(null);
        setUserRole(null);
      }
      // Always mark auth check as done after any state change
      setCheckingAuth(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const loginAdmin = async (email, password) => {
    try {
      setCheckingAuth(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      if (data?.user) {
        const role = await resolveUserRole(data.user);
        
        if (role === 'admin' || role === 'superadmin') {
          setUserRole(role);
          setView('admin');
          return { success: true };
        } else {
          // Access denied: Role not allowed
          await supabase.auth.signOut();
          setUser(null);
          setUserRole(null);
          throw new Error('Acceso denegado. Se requieren permisos de administrador.');
        }
      }
      throw new Error('No se pudo autenticar el usuario.');
    } catch (err) {
      console.error('Error in loginAdmin:', err);
      return { success: false, error: err.message };
    } finally {
      setCheckingAuth(false);
    }
  };

  const logoutAdmin = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setUserRole(null);
      setView('home');
    } catch (err) {
      console.error('Error logging out:', err);
    }
  };

  const loginClient = async (email, password) => {
    try {
      setCheckingAuth(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      if (error) throw error;
      return { success: true };
    } catch (err) {
      console.error('Error in loginClient:', err);
      return { success: false, error: err.message };
    } finally {
      setCheckingAuth(false);
    }
  };

  const registerClient = async (email, password, metadata) => {
    try {
      setCheckingAuth(true);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nombre: metadata.nombre || '',
            telefono: metadata.telefono || '',
            direccion: metadata.direccion || '',
            rol: 'cliente'
          }
        }
      });
      if (error) throw error;
      return { success: true, user: data?.user };
    } catch (err) {
      console.error('Error in registerClient:', err);
      return { success: false, error: err.message };
    } finally {
      setCheckingAuth(false);
    }
  };

  const loginWithGoogle = async () => {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin
        }
      });
      if (error) throw error;
      return { success: true };
    } catch (err) {
      console.error('Error in loginWithGoogle:', err);
      return { success: false, error: err.message };
    }
  };

  const updateClientProfile = async (metadata) => {
    try {
      setCheckingAuth(true);
      const { data, error } = await supabase.auth.updateUser({
        data: {
          nombre: metadata.nombre,
          telefono: metadata.telefono,
          direccion: metadata.direccion
        }
      });
      if (error) throw error;
      if (data?.user) {
        setUser(data.user);
      }
      return { success: true };
    } catch (err) {
      console.error('Error in updateClientProfile:', err);
      return { success: false, error: err.message };
    } finally {
      setCheckingAuth(false);
    }
  };

  const addToCart = (product, quantity = 1) => {
    const safeQuantity = Math.max(1, parseInt(quantity, 10) || 1);
    const productStock =
      typeof product.stock === 'number' && Number.isFinite(product.stock)
        ? product.stock
        : undefined;
    const productCategory = product.category || product.categoria || '';
    const productSubcategory = product.subcategory || product.subcategoria || '';

    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        const resolvedStock = productStock !== undefined ? productStock : existing.stock;
        const desiredQty = existing.cantidad + safeQuantity;
        const nextQty =
          typeof resolvedStock === 'number' && resolvedStock > 0
            ? Math.min(desiredQty, resolvedStock)
            : desiredQty;

        return prev.map((item) =>
          item.id === product.id
            ? {
                ...item,
                cantidad: nextQty,
                categoria: productCategory || item.categoria || '',
                subcategoria: productSubcategory || item.subcategoria || '',
                stock: resolvedStock
              }
            : item
        );
      }

      const initialQty =
        typeof productStock === 'number' && productStock > 0
          ? Math.min(safeQuantity, productStock)
          : safeQuantity;

      const newItem = {
        id: product.id,
        nombre: product.name || product.nombre || '',
        precio: parseFloat(product.price || product.precio || 0),
        imagen_url: product.image_url || product.image || '',
        cantidad: initialQty,
        categoria: productCategory,
        subcategoria: productSubcategory,
        stock: productStock
      };

      return [...prev, newItem];
    });

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setCartToast({
      id: Date.now() + Math.random(),
      name: product.name || product.nombre || 'Producto',
      quantity: safeQuantity,
      image: product.image_url || product.image || ''
    });
    toastTimeoutRef.current = setTimeout(() => {
      setCartToast(null);
      toastTimeoutRef.current = null;
    }, 3200);
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const updateQuantity = (id, cantidad) => {
    const parsedQty = parseInt(cantidad, 10);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      removeFromCart(id);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty =
          typeof item.stock === 'number' && item.stock > 0
            ? Math.min(parsedQty, item.stock)
            : parsedQty;
        return { ...item, cantidad: nextQty };
      })
    );
  };

  const clearAppliedCoupon = () => {
    setAppliedCoupon(null);
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  // Web global discount hook integration
  const {
    config: webDiscountConfig,
    loading: webDiscountLoading,
    error: webDiscountError,
    isDiscountActive: isWebDiscountActive,
    calculateDiscount: calculateWebDiscount,
    updateConfig: updateWebDiscountConfig,
    refreshConfig: refreshWebDiscount
  } = useWebDiscount();

  const cartTotal = cart.reduce((total, item) => total + item.precio * item.cantidad, 0);
  const cartCount = cart.reduce((count, item) => count + item.cantidad, 0);
  const webDiscountAmount = isWebDiscountActive ? calculateWebDiscount(cartTotal) : 0;
  const cartTotalWithWebDiscount = Math.max(0, cartTotal - webDiscountAmount);

  const couponDiscountAmount =
    appliedCoupon && cartTotalWithWebDiscount > 0
      ? Math.min(
          cartTotalWithWebDiscount,
          appliedCoupon.tipo === 'porcentaje'
            ? cartTotalWithWebDiscount *
                (Math.min(100, Math.max(0, parseFloat(appliedCoupon.valor) || 0)) / 100)
            : Math.max(0, parseFloat(appliedCoupon.valor) || 0)
        )
      : 0;

  const totalDiscountAmount = webDiscountAmount + couponDiscountAmount;
  const finalTotal = Math.max(0, cartTotal - totalDiscountAmount);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartTotal,
        cartCount,
        cartToast,
        dismissCartToast,
        appliedCoupon,
        setAppliedCoupon,
        clearAppliedCoupon,
        couponDiscountAmount,
        totalDiscountAmount,
        finalTotal,
        webDiscountConfig,
        webDiscountLoading,
        webDiscountError,
        isWebDiscountActive,
        webDiscountAmount,
        cartTotalWithWebDiscount,
        calculateWebDiscount,
        updateWebDiscountConfig,
        refreshWebDiscount,
        view,
        setView,
        adminTab,
        setAdminTab,
        selectedProduct,
        setSelectedProduct,
        categoryFilter,
        setCategoryFilter,
        user,
        userRole,
        checkingAuth,
        loginAdmin,
        logoutAdmin,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalTab,
        setAuthModalTab,
        loginClient,
        registerClient,
        loginWithGoogle,
        updateClientProfile
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
