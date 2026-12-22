import { Trash2, Minus, Plus } from 'lucide-react';
import { useCart } from '../../context/CartContext';

function formatCategoryLabel(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export default function CartItem({ item, compact = false }) {
  const { updateQuantity, removeFromCart } = useCart();
  const { id, nombre, precio, imagen_url, cantidad, categoria, subcategoria, stock } = item;

  const formattedCategory = formatCategoryLabel(categoria);
  const formattedSubcategory = formatCategoryLabel(subcategoria);
  const hasStockLimit = typeof stock === 'number' && stock > 0;
  const reachedMaxStock = hasStockLimit && cantidad >= stock;

  return (
    <div className={compact ? 'flex gap-3.5 py-4 items-stretch' : 'flex gap-4 sm:gap-5 py-5 sm:py-6 items-stretch'}>
      {/* Product Thumbnail */}
      <div
        className={
          compact
            ? 'w-20 h-20 rounded-xl bg-[#F0EEED] overflow-hidden shrink-0'
            : 'w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-[#F0EEED] overflow-hidden shrink-0'
        }
      >
        {imagen_url ? (
          <img
            src={imagen_url}
            alt={nombre}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[11px] font-jakarta text-neutral-400">
            Sin imagen
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          {/* Top Row: Name + Delete */}
          <div className="flex items-start justify-between gap-2">
            <h4
              className={
                compact
                  ? 'font-jakarta font-bold text-sm text-black leading-snug line-clamp-2'
                  : 'font-jakarta font-bold text-base sm:text-lg text-black leading-snug line-clamp-2'
              }
            >
              {nombre}
            </h4>

            <button
              type="button"
              onClick={() => removeFromCart(id)}
              className="text-[#FF3333] hover:bg-red-50 rounded-full p-1.5 -mt-1 -mr-1.5 transition-colors shrink-0 cursor-pointer"
              aria-label={`Quitar ${nombre} del carrito`}
              title="Eliminar producto"
            >
              <Trash2 className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} />
            </button>
          </div>

          {/* Real Product Metadata */}
          <div className="mt-1 space-y-0.5 font-jakarta">
            {formattedCategory && (
              <p className={compact ? 'text-xs text-black' : 'text-xs sm:text-sm text-black'}>
                Categoría: <span className="text-neutral-500">{formattedCategory}</span>
              </p>
            )}
            {formattedSubcategory && (
              <p className={compact ? 'text-xs text-black' : 'text-xs sm:text-sm text-black'}>
                Subcategoría: <span className="text-neutral-500">{formattedSubcategory}</span>
              </p>
            )}
            {(cantidad > 1 || (!formattedCategory && !formattedSubcategory)) && (
              <p className={compact ? 'text-xs text-black' : 'text-xs sm:text-sm text-black'}>
                Precio unitario: <span className="text-neutral-500">${Math.round(precio)}</span>
              </p>
            )}
          </div>
        </div>

        {/* Bottom Row: Price + Quantity Pill */}
        <div className="flex items-center justify-between gap-3 mt-3">
          <span
            className={
              compact
                ? 'text-base font-jakarta font-bold text-black tracking-tight'
                : 'text-lg sm:text-xl font-jakarta font-bold text-black tracking-tight'
            }
          >
            ${Math.round(precio * cantidad)}
          </span>

          <div
            className={
              compact
                ? 'bg-[#F0F0F0] rounded-full px-3 py-1.5 flex items-center gap-3'
                : 'bg-[#F0F0F0] rounded-full px-3.5 py-1.5 flex items-center gap-4'
            }
          >
            <button
              type="button"
              onClick={() => updateQuantity(id, cantidad - 1)}
              className="text-black hover:opacity-60 transition-opacity cursor-pointer focus:outline-none"
              aria-label="Disminuir cantidad"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <span className="text-sm font-jakarta font-medium text-black min-w-[16px] text-center select-none">
              {cantidad}
            </span>

            <button
              type="button"
              onClick={() => updateQuantity(id, cantidad + 1)}
              disabled={reachedMaxStock}
              className="text-black hover:opacity-60 transition-opacity cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none"
              aria-label="Aumentar cantidad"
              title={reachedMaxStock ? `Máximo disponible: ${stock}` : 'Aumentar cantidad'}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
