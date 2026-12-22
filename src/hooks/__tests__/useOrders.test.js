import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { mockFrom, mockRpc, mockClearCart, mockSendEmail } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  mockClearCart: vi.fn(),
  mockSendEmail: vi.fn()
}));

vi.mock('../../services/supabaseClient', () => ({
  supabase: {
    from: mockFrom,
    rpc: mockRpc,
    channel: vi.fn(),
    removeChannel: vi.fn()
  }
}));

vi.mock('../../context/CartContext', () => ({
  useCart: () => ({
    clearCart: mockClearCart
  })
}));

vi.mock('../../services/emailService', async () => {
  const actual = await vi.importActual('../../services/emailService');
  return {
    ...actual,
    sendEmailNotification: mockSendEmail
  };
});

import { useOrders } from '../useOrders';

function createChain(resolvedValue) {
  const chain = {
    select: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    update: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    then: (resolve, reject) => Promise.resolve(resolvedValue).then(resolve, reject)
  };
  return chain;
}

describe('useOrders', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockRpc.mockReset();
    mockClearCart.mockReset();
    mockSendEmail.mockReset();
  });

  it('fetchOrders obtiene y normaliza pedidos desde vista_pedidos_completos', async () => {
    const ordersChain = createChain({
      data: [
        {
          id: 'ord-000123',
          cliente_nombre: 'Lucia',
          cliente_apellido: 'Gomez',
          cliente_telefono: '3804123456',
          cliente_email: 'lucia@test.com',
          direccion_fisica: 'Av. Rivadavia 500',
          metodo_pago: 'efectivo_retiro',
          metodo_envio: 'retiro',
          estado: 'pendiente',
          created_at: '2026-03-01T15:00:00Z',
          items: [
            {
              producto_id: 1,
              nombre_producto: 'Labial Matte',
              cantidad: 2,
              precio_unitario: '2500'
            }
          ]
        }
      ],
      error: null
    });
    mockFrom.mockReturnValue(ordersChain);

    const { result } = renderHook(() => useOrders());

    await act(async () => {
      await result.current.fetchOrders();
    });

    expect(mockFrom).toHaveBeenCalledWith('vista_pedidos_completos');
    expect(result.current.orders).toHaveLength(1);
    expect(result.current.orders[0]).toMatchObject({
      id: 'ord-000123',
      cliente: 'Lucia Gomez',
      telefono: '3804123456',
      email: 'lucia@test.com',
      direccion: 'Av. Rivadavia 500',
      metodoPago: 'efectivo',
      metodoEnvio: 'retiro',
      estado: 'pendiente',
      total: 5000
    });
    expect(result.current.orders[0].items).toEqual([
      { id: 1, name: 'Labial Matte', quantity: 2, price: 2500 }
    ]);
  });

  it('checkoutAsGuest invoca RPC crear_pedido_invitado con direccion_fisica e items_carrito, limpia carrito y envia emails', async () => {
    mockRpc.mockResolvedValueOnce({ error: null });

    const { result } = renderHook(() => useOrders());

    const res = await act(async () =>
      result.current.checkoutAsGuest(
        {
          nombre: 'Maria',
          apellido: 'Lopez',
          telefono: '3804999888',
          email: 'maria@test.com',
          direccion: 'San Martin 123',
          metodoPago: 'efectivo',
          metodoEnvio: 'envio',
          cupon_codigo: 'PROMO10',
          descuento: 500,
          total_con_descuento: 4500
        },
        [{ id: 7, nombre: 'Rimel', precio: 2500, cantidad: 2 }]
      )
    );

    expect(res).toEqual({ success: true });
    expect(mockRpc).toHaveBeenCalledWith('crear_pedido_invitado', {
      cliente_info: expect.objectContaining({
        nombre: 'Maria',
        apellido: 'Lopez',
        direccion: 'San Martin 123',
        direccion_fisica: 'San Martin 123',
        metodo_pago: 'efectivo_retiro',
        metodo_envio: 'envio',
        cupon_codigo: 'PROMO10',
        descuento: 500,
        total_con_descuento: 4500
      }),
      items_carrito: [{ producto_id: 7, cantidad: 2, precio_unitario: 2500 }]
    });
    expect(mockClearCart).toHaveBeenCalledTimes(1);
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'maria@test.com'
      })
    );
  });

  it('checkoutAsGuest maneja errores RPC sin limpiar el carrito', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc.mockResolvedValueOnce({ error: new Error('Stock insuficiente') });

    const { result } = renderHook(() => useOrders());

    const res = await act(async () =>
      result.current.checkoutAsGuest(
        {
          nombre: 'Juan',
          apellido: 'Perez',
          telefono: '3804000000',
          metodoPago: 'transferencia',
          metodoEnvio: 'retiro'
        },
        [{ id: 9, nombre: 'Termo', precio: 10000, cantidad: 1 }]
      )
    );

    expect(res).toEqual({ success: false, error: 'Stock insuficiente' });
    expect(result.current.error).toBe('Stock insuficiente');
    expect(mockClearCart).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('updateOrderStatus actualiza el estado y escapa HTML en el correo de notificacion', async () => {
    const selectChain = createChain({
      data: [
        {
          id: 'ord-987654',
          cliente_nombre: '<script>alert(1)</script>',
          cliente_apellido: '',
          cliente_telefono: '3804111222',
          cliente_email: 'cliente@test.com',
          direccion_fisica: 'Calle Falsa 123',
          metodo_pago: 'transferencia',
          metodo_envio: 'envio',
          estado: 'pendiente',
          created_at: '2026-03-01T10:00:00Z',
          items: [
            { producto_id: 3, nombre_producto: 'Esmalte', cantidad: 1, precio_unitario: '1500' }
          ]
        }
      ],
      error: null
    });
    const updateChain = createChain({ error: null });

    mockFrom.mockReturnValueOnce(selectChain).mockReturnValueOnce(updateChain);

    const { result } = renderHook(() => useOrders());

    await act(async () => {
      await result.current.fetchOrders();
    });

    await act(async () => {
      await result.current.updateOrderStatus('ord-987654', 'enviado');
    });

    expect(updateChain.update).toHaveBeenCalledWith({ estado: 'enviado' });
    expect(updateChain.eq).toHaveBeenCalledWith('id', 'ord-987654');
    expect(result.current.orders[0].estado).toBe('enviado');

    const clientCall = mockSendEmail.mock.calls.find((c) => c[0].to === 'cliente@test.com');
    expect(clientCall).toBeDefined();
    expect(clientCall[0].html).not.toContain('<script>alert(1)</script>');
    expect(clientCall[0].html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
