/**
 * Utilidades puras de seguridad, sanitizacion y validacion de entradas.
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;'
};

/**
 * Escapa caracteres especiales HTML para prevenir XSS / inyeccion HTML.
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);
}

/**
 * Verifica si una cadena contiene caracteres de control ASCII (0x00-0x1F o 0x7F).
 * @param {string} str
 * @returns {boolean}
 */
function hasControlChars(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1F || code === 0x7F) return true;
  }
  return false;
}

/**
 * Elimina caracteres de control ASCII preservando opcionalmente saltos de linea (\n).
 * @param {string} str
 * @param {boolean} [preserveNewlines=false]
 * @returns {string}
 */
function stripControlChars(str, preserveNewlines = false) {
  let result = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (preserveNewlines && code === 0x0A) {
      result += '\n';
      continue;
    }
    if (code <= 0x1F || code === 0x7F) {
      continue;
    }
    result += str[i];
  }
  return result;
}

/**
 * Valida y sanitiza una URL externa permitiendo exclusivamente protocolos http: y https:.
 * Rechaza javascript:, data:, vbscript:, caracteres de control y URLs malformadas.
 * @param {*} url
 * @returns {string|null}
 */
export function sanitizeExternalUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Rechazar caracteres de control ASCII que puedan evadir parsers
  if (hasControlChars(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Abre una URL externa validada en una pestana nueva con proteccion noopener,noreferrer.
 * @param {*} url
 * @returns {boolean} true si la URL era valida y se solicito abrirla
 */
export function openSafeExternalUrl(url) {
  const safeUrl = sanitizeExternalUrl(url);
  if (!safeUrl || typeof window === 'undefined') return false;

  const newWindow = window.open(safeUrl, '_blank', 'noopener,noreferrer');
  if (newWindow) {
    newWindow.opener = null;
  }
  return true;
}

/**
 * Parsea JSON de forma segura sin lanzar excepciones ante datos corruptos.
 * @param {*} raw
 * @param {*} [fallback=null]
 * @returns {*}
 */
export function safeJsonParse(raw, fallback = null) {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

/**
 * Limpia caracteres de control peligrosos, recorta espacios y limita la longitud maxima.
 * Preserva saltos de linea estandar (\n) para textos multilinea como mensajes de contacto.
 * @param {*} value
 * @param {number} [maxLength=200]
 * @returns {string}
 */
export function sanitizeText(value, maxLength = 200) {
  if (value === null || value === undefined) return '';
  const limit = Number.isInteger(maxLength) && maxLength > 0 ? maxLength : 200;
  const normalized = String(value).replace(/\r\n?/g, '\n');
  return stripControlChars(normalized, true)
    .trim()
    .slice(0, limit);
}

/**
 * Limpia caracteres especiales peligrosos antes de interpolar valores en filtros
 * .or() o .ilike() de Supabase PostgREST.
 * @param {*} value
 * @returns {string}
 */
export function sanitizePostgrestFilterValue(value) {
  if (value === null || value === undefined) return '';
  return stripControlChars(String(value), false)
    .replace(/[,()*%\\]/g, '')
    .trim()
    .slice(0, 120);
}

/**
 * Valida formato de correo electronico.
 * @param {*} email
 * @returns {boolean}
 */
export function validateEmail(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (trimmed.includes('..')) return false;
  return /^[^\s@<>()[\]\\,;:'"]+@[^\s@<>()[\]\\,;:'"]+\.[^\s@<>()[\]\\,;:'"]{2,}$/.test(trimmed);
}

/**
 * Valida formato de telefono (entre 7 y 15 digitos, permitiendo espacios, guiones, parentesis y + inicial).
 * @param {*} phone
 * @returns {boolean}
 */
export function validatePhone(phone) {
  if (typeof phone !== 'string' && typeof phone !== 'number') return false;
  const raw = String(phone).trim();
  if (!raw || !/^\+?[\d\s()-]+$/.test(raw)) return false;
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Valida que un valor sea un numero finito positivo dentro de los limites permitidos.
 * @param {*} val
 * @param {{ allowZero?: boolean, max?: number }} [options]
 * @returns {boolean}
 */
export function validatePositiveNumber(val, { allowZero = false, max = 1e9 } = {}) {
  if (val === null || val === undefined || val === '' || typeof val === 'boolean') {
    return false;
  }
  const num = Number(val);
  if (!Number.isFinite(num)) return false;
  if (allowZero ? num < 0 : num <= 0) return false;
  return num <= max;
}

/**
 * Valida que un codigo de cupon contenga solo caracteres alfanumericos, guion o guion bajo.
 * @param {*} code
 * @returns {boolean}
 */
export function validateCouponCode(code) {
  if (typeof code !== 'string') return false;
  const normalized = code.trim().toUpperCase();
  return /^[A-Z0-9_-]{2,40}$/.test(normalized);
}
