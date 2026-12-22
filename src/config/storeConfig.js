const rawWhatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER || '5493804918672';

export const STORE_CONFIG = Object.freeze({
  whatsappNumber: String(rawWhatsappNumber).replace(/[^\d]/g, '') || '5493804918672',
  storeAddress: import.meta.env.VITE_STORE_ADDRESS || 'Pelagio B. Luna 619, F5300 La Rioja',
  storeEmail: import.meta.env.VITE_STORE_EMAIL || 'tiendakatherinelarioja@gmail.com',
  adminEmail: (import.meta.env.VITE_ADMIN_EMAIL || '').trim(),
  instagramUrl: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/katherine_larioja/',
  instagramHandle: import.meta.env.VITE_INSTAGRAM_HANDLE || '@katherine_larioja',
  storeName: import.meta.env.VITE_STORE_NAME || 'Katherine Store'
});

/**
 * Construye una URL segura de WhatsApp (wa.me) sanitizando el numero de telefono.
 * @param {string} [message=''] - Mensaje opcional prellenado
 * @param {string} [phone=STORE_CONFIG.whatsappNumber] - Numero destino
 * @returns {string}
 */
export function buildWhatsAppUrl(message = '', phone = STORE_CONFIG.whatsappNumber) {
  const cleanPhone = String(phone || STORE_CONFIG.whatsappNumber).replace(/[^\d]/g, '');
  const base = `https://wa.me/${cleanPhone}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

/**
 * Formatea un numero de WhatsApp argentino/internacional para mostrar en pantalla.
 * @param {string} [phone=STORE_CONFIG.whatsappNumber]
 * @returns {string}
 */
export function formatWhatsAppDisplay(phone = STORE_CONFIG.whatsappNumber) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (digits.length === 13 && digits.startsWith('549')) {
    return `+${digits.slice(0, 2)} ${digits.slice(2, 3)} ${digits.slice(3, 7)} ${digits.slice(7, 9)}-${digits.slice(9)}`;
  }
  return digits ? `+${digits}` : '';
}
