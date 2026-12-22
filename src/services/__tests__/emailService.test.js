import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockInvoke } = vi.hoisted(() => ({
  mockInvoke: vi.fn()
}));

vi.mock('../supabaseClient', () => ({
  supabase: {
    functions: {
      invoke: mockInvoke
    }
  }
}));

import { formatOrderEmailHtml, sendEmailNotification } from '../emailService';

describe('emailService', () => {
  beforeEach(() => {
    mockInvoke.mockReset();
  });

  describe('formatOrderEmailHtml', () => {
    it('escapa payloads XSS en cliente, direccion, producto y cupon, y calcula subtotales correctamente', () => {
      const html = formatOrderEmailHtml({
        id: 'orden-123456',
        cliente: '<script>alert("xss")</script>',
        estado: 'pendiente',
        telefono: '+54 380 4000000',
        metodoEnvio: 'envio',
        direccion: '<img src=x onerror=alert(1)>',
        metodoPago: 'transferencia',
        total: 4500,
        couponApplied: {
          codigo: '<b>PROMO10</b>',
          discountAmount: 500
        },
        items: [
          {
            name: 'Labial <svg onload=alert(2)>',
            quantity: 2,
            price: 1500
          },
          {
            name: 'Rimel "Pro"',
            quantity: 1,
            price: 2000
          }
        ]
      });

      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img src=x');
      expect(html).not.toContain('<svg onload');
      expect(html).not.toContain('<b>PROMO10</b>');

      expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(html).toContain('Labial &lt;svg onload=alert(2)&gt;');
      expect(html).toContain('&lt;b&gt;PROMO10&lt;/b&gt;');
      expect(html).toContain('-$500');
      expect(html).toContain('$1500');
      expect(html).toContain('$3000');
      expect(html).toContain('$2000');
      expect(html).toContain('Total: $4500');
      expect(html).toContain('Envío a Domicilio');
      expect(html).toContain('TRANSFERENCIA');
    });

    it('formatea retiro en local cuando metodoEnvio no es envio y omite bloque de cupon si no existe', () => {
      const html = formatOrderEmailHtml({
        id: '999999',
        cliente: 'Ana Perez',
        estado: 'pagado',
        telefono: '3804111222',
        metodoEnvio: 'retiro',
        direccion: 'Retiro en local',
        metodoPago: 'efectivo',
        total: 1000,
        items: [{ name: 'Esmalte', quantity: 1, price: 1000 }]
      });

      expect(html).toContain('Retiro en Local');
      expect(html).not.toContain('Cupón Aplicado');
    });
  });

  describe('sendEmailNotification', () => {
    it('retorna error sin invocar Supabase si no hay destinatario', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const res = await sendEmailNotification({ to: '', subject: 'Test', html: '<p>Hola</p>' });

      expect(res.success).toBe(false);
      expect(res.error).toContain('No recipient email');
      expect(mockInvoke).not.toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('invoca supabase.functions.invoke("send-email") exitosamente', async () => {
      mockInvoke.mockResolvedValueOnce({ data: { id: 'email-1' }, error: null });

      const res = await sendEmailNotification({
        to: 'cliente@test.com',
        subject: 'Pedido confirmado',
        html: '<p>Gracias</p>'
      });

      expect(mockInvoke).toHaveBeenCalledWith('send-email', {
        body: {
          to: 'cliente@test.com',
          subject: 'Pedido confirmado',
          html: '<p>Gracias</p>'
        }
      });
      expect(res).toEqual({ success: true, data: { id: 'email-1' } });
    });

    it('maneja errores retornados por la Edge Function', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockInvoke.mockResolvedValueOnce({
        data: null,
        error: new Error('Edge Function failed')
      });

      const res = await sendEmailNotification({
        to: 'cliente@test.com',
        subject: 'Pedido',
        html: '<p>Hola</p>'
      });

      expect(res).toEqual({ success: false, error: 'Edge Function failed' });
      errSpy.mockRestore();
    });
  });
});
