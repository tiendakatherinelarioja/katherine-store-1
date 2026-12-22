import { useEffect, useState } from 'react';
import { X, Tag, ArrowRight, Trash2, ShoppingBag, Share2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useCoupons } from '../../hooks/useCoupons';
import CartItem from './CartItem';

function CartDrawerContent({ onClose }) {
  const {
    cart,
    cartCount,
    cartTotal,
    clearCart,
    setView,
    isWebDiscountActive,
    webDiscountAmount,
    webDiscountConfig,
    appliedCoupon,
    setAppliedCoupon,
    clearAppliedCoupon,
    couponDiscountAmount,
    finalTotal
  } = useCart();

  const { validateCoupon } = useCoupons();
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState(null);
  const [couponSuccess, setCouponSuccess] = useState(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleCheckoutClick = () => {
    setView('checkout');
    onClose();
  };

  const handleViewFullCart = () => {
    setView('cart');
    onClose();
  };

  const handleGoToCatalog = () => {
    setView('catalog');
    onClose();
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    setCouponError(null);
    setCouponSuccess(null);

    const cleaned = couponCode.trim();
    if (!cleaned) {
      setCouponError('Ingresá un código promocional.');
      return;
    }

    setValidatingCoupon(true);
    try {
      const res = await validateCoupon(cleaned);
      if (res.success && res.coupon) {
        setAppliedCoupon(res.coupon);
        setCouponCode('');
        setCouponSuccess(`Cupón ${res.coupon.codigo} aplicado.`);
      } else {
        setCouponError(res.error || 'El cupón no es válido.');
      }
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    clearAppliedCoupon();
    setCouponError(null);
    setCouponSuccess(null);
  };

  const handleShareCart = () => {
    let message = `*Mi carrito en Katherine Store*\n\n`;
    cart.forEach((item) => {
      message += `- ${item.cantidad}x ${item.nombre} ($${Math.round(item.precio)} c/u)\n`;
    });

    message += `\nSubtotal: $${Math.round(cartTotal)}\n`;

    if (isWebDiscountActive && webDiscountAmount > 0) {
      const discountLabel =
        webDiscountConfig.tipo === 'porcentaje'
          ? `${webDiscountConfig.valor}%`
          : `$${webDiscountConfig.valor}`;
      message += `Descuento Web (${discountLabel}): -$${Math.round(webDiscountAmount)}\n`;
    }

    if (appliedCoupon && couponDiscountAmount > 0) {
      message += `Cupón (${appliedCoupon.codigo}): -$${Math.round(couponDiscountAmount)}\n`;
    }

    message += `Envío: A coordinar\n`;
    message += `*Total estimado: $${Math.round(finalTotal)}*`;

    const shareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Carrito de compras">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-xs transition-opacity animate-fade-in"
        onClick={onClose}
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-4 sm:pl-10">
        {/* Drawer container */}
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col animate-slide-in-right">
          {/* Header */}
          <div className="px-5 sm:px-6 py-5 border-b border-black/10 flex items-center justify-between">
            <div>
              <h3 className="font-cart-display font-light text-xl sm:text-2xl uppercase tracking-[0.06em] text-black">
                TU CARRITO
              </h3>
              <p className="text-xs font-jakarta text-neutral-500 mt-1">
                {cartCount === 0
                  ? 'Sin productos agregados'
                  : `${cartCount} ${cartCount === 1 ? 'unidad' : 'unidades'} (${cart.length} ${cart.length === 1 ? 'producto' : 'productos'})`}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-neutral-500 hover:text-black rounded-full hover:bg-[#F0F0F0] transition-colors cursor-pointer"
              aria-label="Cerrar carrito"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-12">
                <div className="w-16 h-16 bg-[#F0EEED] rounded-full flex items-center justify-center mb-4 text-black">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <h4 className="font-jakarta font-bold text-lg text-black mb-1.5">
                  Tu carrito está vacío
                </h4>
                <p className="font-jakarta text-sm text-neutral-500 max-w-[250px] mb-6">
                  Agregá productos del catálogo para comenzar tu pedido.
                </p>
                <button
                  type="button"
                  onClick={handleGoToCatalog}
                  className="bg-black hover:bg-neutral-800 text-white font-jakarta font-medium text-sm rounded-full px-6 py-3 inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Ir al Catálogo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="divide-y divide-black/10">
                  {cart.map((item) => (
                    <CartItem key={item.id} item={item} compact />
                  ))}
                </div>

                <div className="py-3 flex justify-end border-t border-black/10">
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-jakarta font-medium text-neutral-500 hover:text-[#FF3333] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Vaciar carrito</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer: Order Summary & Actions */}
          {cart.length > 0 && (
            <div className="px-5 sm:px-6 py-5 border-t border-black/10 bg-white">
              <h4 className="font-jakarta font-bold text-base text-black mb-3">
                Resumen del Pedido
              </h4>

              <div className="space-y-2 font-jakarta text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Subtotal</span>
                  <span className="font-bold text-black">${Math.round(cartTotal)}</span>
                </div>

                {isWebDiscountActive && webDiscountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500">
                      Descuento Web (
                      {webDiscountConfig.tipo === 'porcentaje'
                        ? `-${webDiscountConfig.valor}%`
                        : `-$${webDiscountConfig.valor}`}
                      )
                    </span>
                    <span className="font-semibold text-[#FF3333] shrink-0">
                      -${Math.round(webDiscountAmount)}
                    </span>
                  </div>
                )}

                {appliedCoupon && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-neutral-500 truncate">
                        Cupón ({appliedCoupon.codigo})
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-[11px] font-medium text-neutral-400 hover:text-[#FF3333] underline cursor-pointer shrink-0"
                      >
                        Quitar
                      </button>
                    </div>
                    <span className="font-semibold text-[#FF3333] shrink-0">
                      -${Math.round(couponDiscountAmount)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Envío</span>
                  <span className="font-bold text-black">A coordinar</span>
                </div>
              </div>

              {/* Mini Promo Code Box */}
              <form onSubmit={handleApplyCoupon} className="mt-3.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-2 bg-[#F0F0F0] rounded-full px-3.5 py-2 focus-within:ring-1 focus-within:ring-black/25">
                    <Tag className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value);
                        if (couponError) setCouponError(null);
                        if (couponSuccess) setCouponSuccess(null);
                      }}
                      placeholder="Agregar código promocional"
                      maxLength={40}
                      className="w-full bg-transparent text-xs font-jakarta text-black placeholder:text-neutral-400 focus:outline-none"
                      aria-label="Código promocional"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={validatingCoupon}
                    className="bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-jakarta font-medium text-xs rounded-full px-4 py-2 transition-colors cursor-pointer shrink-0"
                  >
                    {validatingCoupon ? '...' : 'Aplicar'}
                  </button>
                </div>

                {couponError && (
                  <p className="mt-1.5 text-[11px] font-jakarta font-medium text-[#FF3333] pl-2">
                    {couponError}
                  </p>
                )}
                {couponSuccess && (
                  <p className="mt-1.5 text-[11px] font-jakarta font-medium text-emerald-700 pl-2">
                    {couponSuccess}
                  </p>
                )}
              </form>

              <div className="border-t border-black/10 my-3.5" />

              <div className="flex items-center justify-between font-jakarta mb-4">
                <span className="text-base font-medium text-black">Total</span>
                <span className="text-xl font-bold text-black tracking-tight">
                  ${Math.round(finalTotal)}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleCheckoutClick}
                  className="w-full bg-black hover:bg-neutral-800 text-white font-jakarta font-medium text-sm rounded-full py-3.5 px-5 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Ir al Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleViewFullCart}
                  className="w-full border border-black/15 hover:border-black text-black font-jakarta font-medium text-sm rounded-full py-2.5 px-5 transition-colors cursor-pointer"
                >
                  Ver carrito completo
                </button>

                <button
                  type="button"
                  onClick={handleShareCart}
                  className="w-full py-1 text-xs font-jakarta font-medium text-neutral-500 hover:text-black inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartir por WhatsApp</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CartDrawer({ isOpen, onClose }) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return <CartDrawerContent onClose={onClose} />;
}
