import React, { useState } from 'react';
import { useCart } from '../../context/CartContext';
import { Heart } from 'lucide-react';

export default function ProductCard({ product }) {
  const { addToCart, setSelectedProduct, setView } = useCart();
  const [liked, setLiked] = useState(false);
  const [added, setAdded] = useState(false);

  const handleAddToCart = (e) => {
    e.stopPropagation();
    if (product.stock > 0) {
      addToCart(product, 1);
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  };

  const handleCardClick = () => {
    setSelectedProduct(product);
    setView('product-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const displayPrice = `$${Math.round(product.price)}`;

  return (
    <div
      onClick={handleCardClick}
      className="group relative w-full max-w-sm overflow-hidden bg-white shadow-[0_12px_40px_rgba(0,0,0,0.04)] border border-gray-100 hover:border-gray-200 transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col justify-between h-full"
    >
      {/* Image Section */}
      <div className="relative aspect-[4/5] overflow-hidden bg-alabaster shrink-0">
        <img
          src={product.image}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
        />

        {/* Category Badge */}
        <div className="absolute top-6 left-6 z-10">
          <span className="border border-ink/5 bg-white px-3 py-1 font-inter text-[10px] font-medium uppercase tracking-[0.15em] text-ink shadow-xs">
            {product.category}
          </span>
        </div>

        {/* Favorite Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLiked(!liked);
          }}
          className="absolute top-6 right-6 z-10 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full border border-ink/5 bg-white/80 opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 hover:bg-white active:scale-95 shadow-xs"
          aria-label={liked ? "Quitar de favoritos" : "Agregar a favoritos"}
        >
          <Heart
            className={`h-4 w-4 transition-colors duration-300 ${
              liked ? "fill-rose-500 text-rose-500" : "text-ink"
            }`}
          />
        </button>

        {/* Status overlays / stock warnings */}
        {product.stock === 0 ? (
          <div className="absolute inset-0 bg-charcoal/50 backdrop-blur-xs flex items-center justify-center z-10">
            <span className="bg-white text-charcoal text-[10px] font-bold uppercase tracking-[0.2em] px-5 py-2.5 shadow-sm">
              Sin Stock
            </span>
          </div>
        ) : product.stock <= 5 ? (
          <div className="absolute bottom-6 left-6 z-10">
            <span className="bg-amber-500 text-white font-inter text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 shadow-sm animate-pulse rounded-xs">
              ¡Últimas {product.stock}!
            </span>
          </div>
        ) : null}
      </div>

      {/* Content Section */}
      <div className="flex flex-col items-center p-8 text-center flex-1 justify-between">
        <div className="flex flex-col items-center w-full">
          {/* Title */}
          <h3 className="font-serif text-2xl leading-tight text-ink mb-2 line-clamp-2">
            {product.name}
          </h3>

          {/* Subtitle / Description (Render conditionally) */}
          {product.description && product.description.trim() !== '' && (
            <p className="mb-6 mt-1 font-inter text-[11px] uppercase tracking-[0.2em] text-soft-gray line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex flex-col items-center w-full mt-auto">
          {/* Divider */}
          <div className="mb-6 h-px w-8 bg-gold/50" />

          {/* Price & CTA */}
          <div className="flex flex-col items-center gap-6 w-full">
            <span className="font-inter text-lg font-medium text-ink">
              {displayPrice}
            </span>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={product.stock === 0}
              className={`group/btn relative overflow-hidden border border-ink/10 px-10 py-3 transition-colors duration-300 hover:border-ink w-full max-w-[200px] ${
                product.stock === 0
                  ? 'bg-stone text-soft-gray border-stone cursor-not-allowed opacity-50'
                  : added
                    ? 'bg-emerald-500 border-emerald-500 text-white hover:border-emerald-500'
                    : 'bg-white hover:bg-ink hover:text-white'
              }`}
            >
              <span className={`relative z-10 font-inter text-[11px] font-medium uppercase tracking-[0.2em] transition-colors duration-300 ${
                !added && product.stock > 0 ? 'text-ink group-hover/btn:text-white' : 'text-current'
              }`}>
                {product.stock === 0 ? 'Agotado' : added ? '¡Agregado!' : 'Agregar'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Accent Line */}
      <div className="absolute bottom-0 left-0 h-1 w-full origin-left scale-x-0 transform bg-gold transition-transform duration-500 group-hover:scale-x-100" />
    </div>
  );
}
