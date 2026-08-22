import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useCart } from '../../context/CartContext';

const PROMO_DURATION = 15; // 15 seconds max

export default function PromoModal() {
  const { setView } = useCart();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Show on session entry
    const hasSeenPromo = sessionStorage.getItem('katherine_promo_seen');
    if (!hasSeenPromo) {
      const showTimer = setTimeout(() => {
        setIsOpen(true);
        sessionStorage.setItem('katherine_promo_seen', 'true');
      }, 500);
      return () => clearTimeout(showTimer);
    }
  }, []);

  // 15 seconds auto-close timer
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      setIsOpen(false);
    }, PROMO_DURATION * 1000);

    return () => clearTimeout(timer);
  }, [isOpen]);

  // ESC key listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleImageClick = () => {
    setIsOpen(false);
    setView('catalog');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  // BUG 2 FIX: AnimatePresence must wrap the conditional content so exit animations work.
  // Previously the component returned null before AnimatePresence could run the exit transition.
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 select-none">
          
          {/* Dark Backdrop with blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-xs cursor-pointer"
          />

          {/* Minimal Clean Image Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 15 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="relative max-w-lg w-full z-10 flex flex-col items-center"
          >
            {/* Close button in top-right corner */}
            <button
              onClick={handleClose}
              aria-label="Cerrar promocion"
              className="absolute -top-3.5 -right-3.5 sm:-top-4 sm:-right-4 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/80 hover:bg-black text-white flex items-center justify-center shadow-xl border border-white/20 transition-all duration-200 cursor-pointer active:scale-90 hover:scale-105"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Pure Promo Image */}
            <div
              onClick={handleImageClick}
              className="w-full rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/10 cursor-pointer transition-transform duration-300 hover:scale-[1.01]"
            >
              <img
                src="/promo/promo.webp"
                alt="Promocion Especial"
                className="w-full h-auto max-h-[85vh] object-contain block"
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
