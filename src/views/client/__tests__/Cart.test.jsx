import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const {
  mockGetSession,
  mockOnAuthStateChange,
  mockFrom,
  mockValidateCoupon
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockOnAuthStateChange: vi.fn(),
  mockFrom: vi.fn(),
  mockValidateCoupon: vi.fn()
}));

vi.mock('../../../services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange
    },
    from: mockFrom
  }
}));

vi.mock('../../../hooks/useCoupons', () => ({
  useCoupons: () => ({
    coupons: [],
    loading: false,
    error: null,
    validateCoupon: mockValidateCoupon
  })
}));

import { CartProvider, useCart } from '../../../context/CartContext';
import Cart from '../Cart';
import CartDrawer from '../../../components/cart/CartDrawer';

function createQueryChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn(() => Promise.resolve(resolvedValue)),
    single: vi.fn(() => Promise.resolve(resolvedValue))
  };
  return chain;
}

function ViewObserver() {
  const { view } = useCart();
  return <div data-testid="current-view">{view}</div>;
}

function seedCartStorage(items) {
  localStorage.setItem('katherine_cart', JSON.stringify(items));
}

describe('Cart view y CartDrawer', () => {
  beforeEach(() => {
    localStorage.clear();
    mockValidateCoupon.mockReset();
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } }
    });
    mockFrom.mockReturnValue(createQueryChain({ data: null, error: null }));
  });

  describe('Vista completa Cart', () => {
    it('muestra estado vacio y permite navegar al catalogo', async () => {
      const user = userEvent.setup();
      render(
        <CartProvider>
          <ViewObserver />
          <Cart />
        </CartProvider>
      );

      expect(screen.getByText('TU CARRITO')).toBeInTheDocument();
      expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Ir al Catálogo/i }));
      expect(screen.getByTestId('current-view')).toHaveTextContent('catalog');
    });

    it('lista items, permite incrementar/decrementar, eliminar, aplicar cupon y navegar a checkout', async () => {
      const user = userEvent.setup();
      seedCartStorage([
        {
          id: 101,
          nombre: 'Gloss Hidratante',
          precio: 2000,
          imagen_url: 'https://cdn.example.com/gloss.webp',
          cantidad: 2,
          categoria: 'maquillaje',
          subcategoria: 'labios',
          stock: 5
        }
      ]);

      mockValidateCoupon.mockResolvedValueOnce({
        success: true,
        coupon: { codigo: 'KATH10', tipo: 'porcentaje', valor: 10 }
      });

      render(
        <CartProvider>
          <ViewObserver />
          <Cart />
        </CartProvider>
      );

      expect(screen.getByText('Gloss Hidratante')).toBeInTheDocument();
      expect(screen.getByText(/2 unidades en tu carrito/)).toBeInTheDocument();

      // Incrementar cantidad (2 -> 3)
      await user.click(screen.getByRole('button', { name: 'Aumentar cantidad' }));
      expect(screen.getByText(/3 unidades en tu carrito/)).toBeInTheDocument();

      // Decrementar cantidad (3 -> 2)
      await user.click(screen.getByRole('button', { name: 'Disminuir cantidad' }));
      expect(screen.getByText(/2 unidades en tu carrito/)).toBeInTheDocument();

      // Aplicar cupon mockeado (10% sobre $4000 = -$400 -> Total $3600)
      await user.type(screen.getByLabelText('Código promocional'), 'kath10');
      await user.click(screen.getByRole('button', { name: 'Aplicar' }));

      await waitFor(() => {
        expect(mockValidateCoupon).toHaveBeenCalledWith('kath10');
        expect(screen.getByText(/Cupón KATH10 aplicado correctamente/)).toBeInTheDocument();
      });
      expect(screen.getByText('-$400')).toBeInTheDocument();
      expect(screen.getByText('$3600')).toBeInTheDocument();

      // Navegar a checkout
      await user.click(screen.getByRole('button', { name: /Ir al Checkout/i }));
      expect(screen.getByTestId('current-view')).toHaveTextContent('checkout');

      // Eliminar item deja el carrito vacio
      await user.click(screen.getByRole('button', { name: /Quitar Gloss Hidratante del carrito/i }));
      expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument();
    });
  });

  describe('CartDrawer', () => {
    it('no renderiza contenido cuando isOpen es false', async () => {
      render(
        <CartProvider>
          <ViewObserver />
          <CartDrawer isOpen={false} onClose={vi.fn()} />
        </CartProvider>
      );

      await waitFor(() => {
        expect(mockGetSession).toHaveBeenCalled();
      });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('abre, permite cerrar y navega a la vista completa cart', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      seedCartStorage([
        {
          id: 202,
          nombre: 'Termo Clasico',
          precio: 8000,
          imagen_url: '',
          cantidad: 1,
          categoria: 'termos',
          subcategoria: '',
          stock: 4
        }
      ]);

      render(
        <CartProvider>
          <ViewObserver />
          <CartDrawer isOpen={true} onClose={onClose} />
        </CartProvider>
      );

      expect(screen.getByRole('dialog', { name: 'Carrito de compras' })).toBeInTheDocument();
      expect(screen.getByText('Termo Clasico')).toBeInTheDocument();

      // Navegar a vista completa de carrito
      await user.click(screen.getByRole('button', { name: 'Ver carrito completo' }));
      expect(screen.getByTestId('current-view')).toHaveTextContent('cart');
      expect(onClose).toHaveBeenCalledTimes(1);

      // Cerrar mediante boton X
      await user.click(screen.getByRole('button', { name: 'Cerrar carrito' }));
      expect(onClose).toHaveBeenCalledTimes(2);
    });
  });
});
