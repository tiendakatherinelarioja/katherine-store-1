import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';

export default function CartToast({ toast, onDismiss, onOpenCart }) {
  return (
    <div
      className="fixed top-24 right-4 left-4 sm:left-auto sm:right-6 sm:w-[350px] z-50 pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto bg-white/95 backdrop-blur-md border border-black/10 shadow-[0_14px_36px_rgba(0,0,0,0.10)] rounded-2xl p-3.5 flex items-center gap-3 font-jakarta"
          >
            {toast.image ? (
              <div className="relative w-12 h-12 rounded-xl bg-[#F0EEED] overflow-hidden shrink-0">
                <img
                  src={toast.image}
                  alt={toast.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-charcoal text-white flex items-center justify-center border-2 border-white">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-charcoal text-white flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 stroke-[2.5]" />
              </div>
            )}

            <div className="flex-1 min-w-0 text-left">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
                Agregado al carrito
              </p>
              <p className="text-sm font-semibold text-charcoal truncate mt-0.5">
                {toast.quantity > 1 ? `${toast.quantity}x ` : ''}
                {toast.name}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenCart && (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss?.();
                    onOpenCart();
                  }}
                  className="text-xs font-bold text-charcoal px-2.5 py-1.5 rounded-full bg-[#F0F0F0] hover:bg-charcoal hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ver carrito
                </button>
              )}
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Cerrar aviso"
                className="p-1.5 text-neutral-400 hover:text-charcoal rounded-full hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
