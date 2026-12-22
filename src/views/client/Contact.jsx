import React, { useState } from 'react';
import { Mail, Phone, MapPin, Globe, CheckCircle2, AlertCircle } from 'lucide-react';
import { STORE_CONFIG, buildWhatsAppUrl, formatWhatsAppDisplay } from '../../config/storeConfig';
import { sanitizeText, validateEmail } from '../../utils/security';

export default function Contact() {
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    mensaje: ''
  });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanNombre = sanitizeText(formData.nombre, 80);
    const cleanEmail = sanitizeText(formData.email, 120).toLowerCase();
    const cleanMensaje = sanitizeText(formData.mensaje, 1000);

    const nextErrors = {};
    if (cleanNombre.length < 2) {
      nextErrors.nombre = 'Ingresa tu nombre completo (mínimo 2 caracteres).';
    }
    if (!validateEmail(cleanEmail)) {
      nextErrors.email = 'Ingresa un correo electrónico válido.';
    }
    if (cleanMensaje.length < 10) {
      nextErrors.mensaje = 'Escribe un mensaje de al menos 10 caracteres.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitted(false);
      return;
    }

    setErrors({});
    setSubmitted(true);
    setFormData({ nombre: '', email: '', mensaje: '' });
    setTimeout(() => setSubmitted(false), 5000);
  };

  const whatsappDirectUrl = buildWhatsAppUrl();
  const whatsappDisplay = formatWhatsAppDisplay();
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(STORE_CONFIG.storeAddress)}&t=&z=17&ie=UTF8&iwloc=&output=embed`;

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16 md:py-24 font-sans text-gray-800">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 items-start">
        
        {/* Left Column: Spacing & Details */}
        <div className="space-y-10 text-left">
          {/* Main Title */}
          <div>
            <h1 className="text-4xl md:text-5xl font-semibold text-gray-900 tracking-tight mb-4">
              Contacto
            </h1>
            <p className="text-gray-500 text-sm leading-relaxed max-w-sm">
              ¿Tenes alguna duda sobre nuestros productos, envíos o showroom? Escribinos o visítanos.
            </p>
          </div>

          {/* Details list */}
          <div className="space-y-8 pt-4">
            
            {/* Address */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-900 uppercase tracking-widest flex items-center gap-2">
                <MapPin className="w-4 h-4 text-gray-900" />
                Dirección
              </span>
              <p className="text-sm text-gray-500 leading-relaxed pl-6 max-w-md">
                {STORE_CONFIG.storeAddress} ({STORE_CONFIG.storeName}). Showroom y retiros.
              </p>
            </div>

            {/* Email */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-900 uppercase tracking-widest flex items-center gap-2">
                <Mail className="w-4 h-4 text-gray-900" />
                Correo Electrónico
              </span>
              <p className="text-sm text-gray-500 pl-6">
                <a href={`mailto:${STORE_CONFIG.storeEmail}`} className="hover:text-black hover:underline transition-colors">
                  {STORE_CONFIG.storeEmail}
                </a>
              </p>
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-900 uppercase tracking-widest flex items-center gap-2">
                <Phone className="w-4 h-4 text-gray-900" />
                Teléfono / WhatsApp
              </span>
              <p className="text-sm text-gray-500 pl-6">
                <a href={whatsappDirectUrl} target="_blank" rel="noopener noreferrer" className="hover:text-black hover:underline transition-colors font-medium">
                  {whatsappDisplay}
                </a>
              </p>
            </div>

            {/* Socials */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-gray-900 uppercase tracking-widest flex items-center gap-2">
                <Globe className="w-4 h-4 text-gray-900" />
                Redes Sociales
              </span>
              
              {/* Minimal social icons in row */}
              <div className="flex items-center gap-3 pl-6">
                <a 
                  href={STORE_CONFIG.instagramUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="w-9 h-9 rounded-full bg-pink-600 hover:bg-pink-700 text-white flex items-center justify-center transition-all hover:scale-105"
                  title={`Instagram ${STORE_CONFIG.instagramHandle}`}
                >
                  <svg className="w-4 h-4" stroke="currentColor" fill="none" strokeWidth="2.2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </a>
              </div>
            </div>

          </div>
        </div>

        {/* Right Column: Spacing & Form */}
        <div className="text-left space-y-6">
          {submitted && (
            <div className="bg-green-50/70 border border-green-150 p-4 rounded-xl flex items-start gap-3 text-green-800 animate-fade-in">
              <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-xs block">¡Mensaje enviado!</span>
                <p className="text-[11px] text-green-700 mt-0.5 leading-relaxed">
                  Gracias por escribirnos. Responderemos tu consulta a la brevedad.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            
            {/* Full Name */}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-2">Nombre completo</label>
              <input
                type="text"
                required
                maxLength={80}
                value={formData.nombre}
                onChange={(e) => handleFieldChange('nombre', e.target.value)}
                placeholder="Ej: María Pérez"
                className={`w-full px-4 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-1 transition-all placeholder-gray-400 font-medium ${
                  errors.nombre
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-200 focus:border-zinc-800 focus:ring-zinc-800'
                }`}
              />
              {errors.nombre && (
                <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errors.nombre}
                </p>
              )}
            </div>

            {/* Email Address */}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-2">Dirección de correo electrónico</label>
              <input
                type="email"
                required
                maxLength={120}
                value={formData.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="maria@ejemplo.com"
                className={`w-full px-4 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-1 transition-all placeholder-gray-400 font-medium ${
                  errors.email
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-200 focus:border-zinc-800 focus:ring-zinc-800'
                }`}
              />
              {errors.email && (
                <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errors.email}
                </p>
              )}
            </div>

            {/* Message */}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-2">Mensaje</label>
              <textarea
                rows="5"
                required
                maxLength={1000}
                value={formData.mensaje}
                onChange={(e) => handleFieldChange('mensaje', e.target.value)}
                placeholder="Escribe aquí tu consulta..."
                className={`w-full px-4 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-1 transition-all placeholder-gray-400 resize-none font-medium ${
                  errors.mensaje
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-200 focus:border-zinc-800 focus:ring-zinc-800'
                }`}
              />
              {errors.mensaje && (
                <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errors.mensaje}
                </p>
              )}
            </div>

            {/* Submit Button (Black Pill) */}
            <button
              type="submit"
              className="bg-zinc-950 text-white hover:bg-black rounded-full px-8 py-3.5 text-xs font-bold uppercase tracking-wider transition-all active:scale-95 shadow-sm hover:shadow-md cursor-pointer block"
            >
              Enviar mensaje
            </button>

          </form>
        </div>

      </div>

      {/* Map Section */}
      <div className="mt-16 w-full">
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-widest flex items-center gap-2 mb-4">
          <MapPin className="w-4 h-4 text-gray-900" />
          Nuestra Ubicación
        </h3>
        <div className="border border-gray-200/60 rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 bg-gray-50">
          <iframe
            src={mapEmbedUrl}
            width="100%"
            height="400"
            style={{ border: 0, display: 'block' }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Ubicación de ${STORE_CONFIG.storeName}`}
            className="grayscale-[15%] hover:grayscale-0 transition-all duration-500"
          />
        </div>
      </div>

    </div>
  );
}
