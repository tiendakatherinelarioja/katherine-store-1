import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

const {
  mockGetSession,
  mockOnAuthStateChange,
  mockSignInWithPassword,
  mockSignOut,
  mockFrom
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockOnAuthStateChange: vi.fn(),
  mockSignInWithPassword: vi.fn(),
  mockSignOut: vi.fn(),
  mockFrom: vi.fn()
}));

vi.mock('../../services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange,
      signInWithPassword: mockSignInWithPassword,
      signOut: mockSignOut
    },
    from: mockFrom
  }
}));

import { CartProvider, useCart } from '../CartContext';

function createQueryChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn(() => Promise.resolve(resolvedValue)),
    single: vi.fn(() => Promise.resolve(resolvedValue))
  };
  return chain;
}

const wrapper = ({ children }) => <CartProvider>{children}</CartProvider>;

describe('CartContext', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetSession.mockReset();
    mockOnAuthStateChange.mockReset();
    mockSignInWithPassword.mockReset();
    mockSignOut.mockReset();
    mockFrom.mockReset();

    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } }
    });
    mockSignOut.mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table) => {
      if (table === 'configuracion_descuento_web') {
        return createQueryChain({ data: null, error: null });
      }
      return createQueryChain({ data: null, error: { code: 'PGRST116' } });
    });
  });

  it('soporta addToCart con acumulacion, conservacion de categoria/subcategoria/stock y tope de stock', async () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.checkingAuth).toBe(false));

    const product = {
      id: 1,
      name: 'Labial Satinado',
      price: 3000,
      image: 'https://cdn.example.com/labial.webp',
      category: 'maquillaje',
      subcategory: 'labios',
      stock: 3
    };

    act(() => {
      result.current.addToCart(product, 2);
    });

    expect(result.current.cart).toHaveLength(1);
    expect(result.current.cart[0]).toMatchObject({
      id: 1,
      nombre: 'Labial Satinado',
      precio: 3000,
      cantidad: 2,
      categoria: 'maquillaje',
      subcategoria: 'labios',
      stock: 3
    });

    // Acumula pero respeta el tope de stock = 3
    act(() => {
      result.current.addToCart(product, 5);
    });

    expect(result.current.cart[0].cantidad).toBe(3);
    expect(result.current.cartToast).toMatchObject({
      name: 'Labial Satinado',
      quantity: 5
    });

    act(() => {
      result.current.dismissCartToast();
    });
    expect(result.current.cartToast).toBeNull();
    expect(result.current.cartCount).toBe(3);
    expect(result.current.cartTotal).toBe(9000);
  });

  it('updateQuantity respeta stock y elimina cuando cantidad <= 0; removeFromCart y clearCart limpian estado y cupon', async () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.checkingAuth).toBe(false));

    act(() => {
      result.current.addToCart({ id: 1, name: 'Item A', price: 1000, stock: 4 }, 1);
      result.current.addToCart({ id: 2, name: 'Item B', price: 2000, stock: 5 }, 1);
      result.current.setAppliedCoupon({ codigo: 'PROMO10', tipo: 'porcentaje', valor: 10 });
    });

    act(() => {
      result.current.updateQuantity(1, 10);
    });
    expect(result.current.cart.find((i) => i.id === 1).cantidad).toBe(4);

    act(() => {
      result.current.updateQuantity(1, 0);
    });
    expect(result.current.cart.find((i) => i.id === 1)).toBeUndefined();

    act(() => {
      result.current.addToCart({ id: 3, name: 'Item C', price: 500 }, 1);
    });
    act(() => {
      result.current.removeFromCart(3);
    });
    expect(result.current.cart.find((i) => i.id === 3)).toBeUndefined();

    act(() => {
      result.current.clearCart();
    });
    expect(result.current.cart).toEqual([]);
    expect(result.current.appliedCoupon).toBeNull();
  });

  it('calcula correctamente webDiscountAmount + couponDiscountAmount + finalTotal combinados', async () => {
    mockFrom.mockImplementation((table) => {
      if (table === 'configuracion_descuento_web') {
        return createQueryChain({
          data: {
            id: 1,
            activo: true,
            tipo: 'porcentaje',
            valor: 10,
            con_fechas: false
          },
          error: null
        });
      }
      return createQueryChain({ data: null, error: null });
    });

    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.isWebDiscountActive).toBe(true));

    act(() => {
      result.current.addToCart({ id: 10, name: 'Termo Acero', price: 10000, stock: 10 }, 1);
      result.current.setAppliedCoupon({ codigo: 'EXTRA20', tipo: 'porcentaje', valor: 20 });
    });

    // Subtotal 10000 -> 10% web = 1000 -> subtotal con web = 9000 -> 20% cupon sobre 9000 = 1800 -> final = 7200
    expect(result.current.cartTotal).toBe(10000);
    expect(result.current.webDiscountAmount).toBe(1000);
    expect(result.current.couponDiscountAmount).toBe(1800);
    expect(result.current.totalDiscountAmount).toBe(2800);
    expect(result.current.finalTotal).toBe(7200);
  });

  it('es resiliente ante JSON corrupto en localStorage', async () => {
    localStorage.setItem('katherine_cart', '{corrupto!!!');

    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.checkingAuth).toBe(false));

    expect(result.current.cart).toEqual([]);
  });

  describe('resolveUserRole seguridad', () => {
    it('ignora user_metadata.role y asigna cliente si no existe app_metadata ni perfil admin', async () => {
      mockGetSession.mockResolvedValueOnce({
        data: {
          session: {
            user: {
              id: 'user-spoof',
              email: 'attacker@test.com',
              user_metadata: { role: 'admin', rol: 'superadmin' },
              app_metadata: {}
            }
          }
        }
      });

      const { result } = renderHook(() => useCart(), { wrapper });
      await waitFor(() => expect(result.current.checkingAuth).toBe(false));

      expect(result.current.userRole).toBe('cliente');
      expect(result.current.view).toBe('home');
    });

    it('respeta app_metadata.role = admin y redirige a vista admin', async () => {
      mockGetSession.mockResolvedValueOnce({
        data: {
          session: {
            user: {
              id: 'user-admin',
              email: 'admin@test.com',
              app_metadata: { role: 'ADMIN' }
            }
          }
        }
      });

      const { result } = renderHook(() => useCart(), { wrapper });
      await waitFor(() => expect(result.current.checkingAuth).toBe(false));

      expect(result.current.userRole).toBe('admin');
      expect(result.current.view).toBe('admin');
    });

    it('usa fallback a tabla perfiles cuando app_metadata no define rol', async () => {
      mockGetSession.mockResolvedValueOnce({
        data: {
          session: {
            user: {
              id: 'user-perfil-admin',
              email: 'admin2@test.com',
              app_metadata: {}
            }
          }
        }
      });

      mockFrom.mockImplementation((table) => {
        if (table === 'perfiles') {
          return createQueryChain({ data: { rol: 'admin' }, error: null });
        }
        return createQueryChain({ data: null, error: null });
      });

      const { result } = renderHook(() => useCart(), { wrapper });
      await waitFor(() => expect(result.current.checkingAuth).toBe(false));

      expect(mockFrom).toHaveBeenCalledWith('perfiles');
      expect(result.current.userRole).toBe('admin');
      expect(result.current.view).toBe('admin');
    });
  });
});
