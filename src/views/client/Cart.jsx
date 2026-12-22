import { useState } from 'react';
import { ChevronRight, Tag, ArrowRight, Trash2, ShoppingBag, Share2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useCoupons } from '../../hooks/useCoupons';
import CartItem from '../../components/cart/CartItem';

export default function Cart() {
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
        setCouponSuccess(`Cupón ${res.coupon.codigo} aplicado correctamente.`);
      } else {
        setCouponError(res.error || 'El código ingresado no es válido.');
      }
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    clearAppliedCoupon();
    setCouponSuccess(null);
    setCouponError(null);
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
    <div className="min-h-[75vh] bg-[#FAF9F7] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm font-jakarta text-neutral-500 mb-4 sm:mb-5">
          <button
            type="button"
            onClick={() => setView('home')}
            className="hover:text-black transition-colors cursor-pointer"
          >
            Inicio
          </button>
          <ChevronRight className="w-4 h-4 text-neutral-400" />
          <span className="text-black font-medium">Carrito</span>
        </nav>

        {/* Page Title */}
        <h1 className="font-cart-display font-light text-3xl sm:text-4xl lg:text-[42px] tracking-[0.06em] uppercase text-black mb-6 sm:mb-8">
          TU CARRITO
        </h1>

        {cart.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-[20px] border border-black/10 px-6 py-16 sm:py-20 text-center flex flex-col items-center justify-center max-w-2xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-[#F0EEED] flex items-center justify-center text-black mb-5">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <h2 className="font-jakarta font-bold text-xl sm:text-2xl text-black mb-2">
              Tu carrito está vacío
            </h2>
            <p className="font-jakarta text-sm sm:text-base text-neutral-500 max-w-md mb-8">
              Aún no agregaste productos a tu compra. Explorá el catálogo para elegir tus favoritos.
            </p>
            <button
              type="button"
              onClick={() => setView('catalog')}
              className="bg-black hover:bg-neutral-800 text-white font-jakarta font-medium text-sm rounded-full px-8 py-3.5 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <span>Ir al Catálogo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* Cart 2-Column Layout */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Cart Items Card */}
            <section className="lg:col-span-7 bg-white rounded-[20px] border border-black/10 px-5 sm:px-6">
              <div className="divide-y divide-black/10">
                {cart.map((item) => (
                  <CartItem key={item.id} item={item} />
                ))}
              </div>

              {/* Subtle Footer */}
              <div className="border-t border-black/10 py-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-jakarta text-neutral-500">
                  {cartCount} {cartCount === 1 ? 'unidad' : 'unidades'} en tu carrito
                </span>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs sm:text-sm font-jakarta font-medium text-neutral-500 hover:text-[#FF3333] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vaciar carrito</span>
                </button>
              </div>
            </section>

            {/* Right Column: Order Summary Card */}
            <aside className="lg:col-span-5 bg-white rounded-[20px] border border-black/10 p-5 sm:p-6 lg:sticky lg:top-28">
              <h2 className="font-jakarta font-bold text-xl sm:text-2xl text-black mb-5">
                Resumen del Pedido
              </h2>

              <div className="space-y-4 font-jakarta">
                <div className="flex items-center justify-between text-base sm:text-lg">
                  <span className="text-neutral-500">Subtotal</span>
                  <span className="font-bold text-black">${Math.round(cartTotal)}</span>
                </div>

                {isWebDiscountActive && webDiscountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-base sm:text-lg">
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
                  <div className="flex items-center justify-between gap-2 text-base sm:text-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-neutral-500 truncate">
                        Cupón ({appliedCoupon.codigo})
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-xs font-medium text-neutral-400 hover:text-[#FF3333] underline cursor-pointer shrink-0"
                      >
                        Quitar
                      </button>
                    </div>
                    <span className="font-semibold text-[#FF3333] shrink-0">
                      -${Math.round(couponDiscountAmount)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-base sm:text-lg">
                  <span className="text-neutral-500">Envío</span>
                  <span className="font-bold text-black">A coordinar</span>
                </div>

                <div className="border-t border-black/10 my-4" />

                <div className="flex items-center justify-between">
                  <span className="text-base sm:text-lg text-black font-medium">Total</span>
                  <span className="text-xl sm:text-2xl font-bold text-black">
                    ${Math.round(finalTotal)}
                  </span>
                </div>
              </div>

              {/* Promo Code Form */}
              <form onSubmit={handleApplyCoupon} className="mt-6">
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex items-center gap-2.5 bg-[#F0F0F0] rounded-full px-4 py-3 focus-within:ring-1 focus-within:ring-black/25">
                    <Tag className="w-4 h-4 text-neutral-400 shrink-0" />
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
                      className="w-full bg-transparent text-sm font-jakarta text-black placeholder:text-neutral-400 focus:outline-none"
                      aria-label="Código promocional"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={validatingCoupon}
                    className="bg-black hover:bg-neutral-800 disabled:opacity-50 text-white font-jakarta font-medium text-sm rounded-full px-6 py-3 transition-colors cursor-pointer shrink-0"
                  >
                    {validatingCoupon ? 'Aplicando...' : 'Aplicar'}
                  </button>
                </div>

                {couponError && (
                  <p className="mt-2 text-xs font-jakarta font-medium text-[#FF3333] pl-2">
                    {couponError}
                  </p>
                )}
                {couponSuccess && (
                  <p className="mt-2 text-xs font-jakarta font-medium text-emerald-700 pl-2">
                    {couponSuccess}
                  </p>
                )}
              </form>

              {/* Main CTA */}
              <button
                type="button"
                onClick={() => setView('checkout')}
                className="mt-5 w-full bg-black hover:bg-neutral-800 text-white font-jakarta font-medium text-sm sm:text-base rounded-full py-4 px-6 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <span>Ir al Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Discreet Secondary Actions */}
              <div className="mt-4 pt-4 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm font-jakarta">
                <button
                  type="button"
                  onClick={handleShareCart}
                  className="text-neutral-500 hover:text-black inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartir carrito por WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('catalog')}
                  className="text-neutral-500 hover:text-black font-medium transition-colors cursor-pointer"
                >
                  Seguir comprando
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
