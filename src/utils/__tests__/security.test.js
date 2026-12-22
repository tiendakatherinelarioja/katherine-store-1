import { describe, it, expect, vi } from 'vitest';
import {
  escapeHtml,
  sanitizeExternalUrl,
  openSafeExternalUrl,
  safeJsonParse,
  sanitizeText,
  sanitizePostgrestFilterValue,
  validateEmail,
  validatePhone,
  validatePositiveNumber,
  validateCouponCode
} from '../security';

describe('security utils', () => {
  describe('escapeHtml', () => {
    it('escapa caracteres especiales HTML para prevenir XSS', () => {
      expect(escapeHtml('<script>alert("xss" & \'1\')</script>')).toBe(
        '&lt;script&gt;alert(&quot;xss&quot; &amp; &#039;1&#039;)&lt;/script&gt;'
      );
    });

    it('retorna cadena vacia para null o undefined y convierte numeros', () => {
      expect(escapeHtml(null)).toBe('');
      expect(escapeHtml(undefined)).toBe('');
      expect(escapeHtml(1234)).toBe('1234');
    });
  });

  describe('sanitizeExternalUrl', () => {
    it('acepta protocolos https y http validos', () => {
      expect(sanitizeExternalUrl('https://katherine.com/shop?id=1')).toBe(
        'https://katherine.com/shop?id=1'
      );
      expect(sanitizeExternalUrl('  http://example.com/test  ')).toBe(
        'http://example.com/test'
      );
    });

    it('bloquea javascript:, data:, vbscript:, file: y entradas malformadas', () => {
      expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
      expect(sanitizeExternalUrl('JAVASCRIPT:alert(1)')).toBeNull();
      expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
      expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
      expect(sanitizeExternalUrl('file:///etc/passwd')).toBeNull();
      expect(sanitizeExternalUrl('https://example.com/\nfoo')).toBeNull();
      expect(sanitizeExternalUrl('not-a-url')).toBeNull();
      expect(sanitizeExternalUrl('')).toBeNull();
      expect(sanitizeExternalUrl(null)).toBeNull();
    });
  });

  describe('openSafeExternalUrl', () => {
    it('abre URL valida con noopener,noreferrer y anula opener', () => {
      const mockWindow = { opener: window };
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(mockWindow);

      const opened = openSafeExternalUrl('https://wa.me/5493804918672');
      expect(opened).toBe(true);
      expect(openSpy).toHaveBeenCalledWith(
        'https://wa.me/5493804918672',
        '_blank',
        'noopener,noreferrer'
      );
      expect(mockWindow.opener).toBeNull();
    });

    it('no abre ventana y retorna false para URL insegura', () => {
      const openSpy = vi.spyOn(window, 'open');
      expect(openSafeExternalUrl('javascript:alert(1)')).toBe(false);
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  describe('safeJsonParse', () => {
    it('parsea JSON valido correctamente', () => {
      expect(safeJsonParse('{"a":1,"b":[2,3]}', {})).toEqual({ a: 1, b: [2, 3] });
    });

    it('retorna fallback ante JSON corrupto, vacio o literal null', () => {
      expect(safeJsonParse('{invalid json', [])).toEqual([]);
      expect(safeJsonParse('', 'default')).toBe('default');
      expect(safeJsonParse('   ', 'default')).toBe('default');
      expect(safeJsonParse('null', 'fallback')).toBe('fallback');
      expect(safeJsonParse(null, 'fallback')).toBe('fallback');
    });
  });

  describe('sanitizeText', () => {
    it('elimina caracteres de control, normaliza saltos de linea y respeta maxLength', () => {
      const dirty = '  Hola\x00\x07\r\nMundo\x7F!  ';
      expect(sanitizeText(dirty, 50)).toBe('Hola\nMundo!');
      expect(sanitizeText('abcdef', 4)).toBe('abcd');
      expect(sanitizeText(null)).toBe('');
    });
  });

  describe('sanitizePostgrestFilterValue', () => {
    it('elimina caracteres peligrosos de PostgREST y limita a 120 caracteres', () => {
      expect(sanitizePostgrestFilterValue('labial,precio.gt.0(test)*%\\')).toBe(
        'labialprecio.gt.0test'
      );
      expect(sanitizePostgrestFilterValue('a'.repeat(200))).toHaveLength(120);
      expect(sanitizePostgrestFilterValue(undefined)).toBe('');
    });
  });

  describe('validateEmail', () => {
    it('valida correos validos y rechaza invalidos', () => {
      expect(validateEmail('cliente@ejemplo.com')).toBe(true);
      expect(validateEmail('nombre.apellido+tag@sub.dominio.com.ar')).toBe(true);
      expect(validateEmail('invalido@')).toBe(false);
      expect(validateEmail('doble..punto@dominio.com')).toBe(false);
      expect(validateEmail('con espacio@dominio.com')).toBe(false);
      expect(validateEmail('')).toBe(false);
      expect(validateEmail(null)).toBe(false);
    });
  });

  describe('validatePhone', () => {
    it('acepta telefonos de 7 a 15 digitos y rechaza formatos invalidos', () => {
      expect(validatePhone('+54 9 380 491-8672')).toBe(true);
      expect(validatePhone('(380) 4918672')).toBe(true);
      expect(validatePhone(3804918672)).toBe(true);
      expect(validatePhone('12345')).toBe(false);
      expect(validatePhone('1234567890123456')).toBe(false);
      expect(validatePhone('380-abc-1234')).toBe(false);
      expect(validatePhone('')).toBe(false);
    });
  });

  describe('validatePositiveNumber', () => {
    it('valida numeros positivos respetando allowZero y max', () => {
      expect(validatePositiveNumber(100)).toBe(true);
      expect(validatePositiveNumber('25.5')).toBe(true);
      expect(validatePositiveNumber(0)).toBe(false);
      expect(validatePositiveNumber(0, { allowZero: true })).toBe(true);
      expect(validatePositiveNumber(-1, { allowZero: true })).toBe(false);
      expect(validatePositiveNumber(500, { max: 100 })).toBe(false);
      expect(validatePositiveNumber('')).toBe(false);
      expect(validatePositiveNumber(true)).toBe(false);
      expect(validatePositiveNumber(NaN)).toBe(false);
      expect(validatePositiveNumber(Infinity)).toBe(false);
    });
  });

  describe('validateCouponCode', () => {
    it('acepta codigos alfanumericos con guion/guion bajo y rechaza caracteres especiales', () => {
      expect(validateCouponCode('VERANO_2026')).toBe(true);
      expect(validateCouponCode('desc-10')).toBe(true);
      expect(validateCouponCode('A')).toBe(false);
      expect(validateCouponCode('CUPON CON ESPACIO')).toBe(false);
      expect(validateCouponCode('<script>')).toBe(false);
      expect(validateCouponCode('A'.repeat(41))).toBe(false);
      expect(validateCouponCode(null)).toBe(false);
    });
  });
});
