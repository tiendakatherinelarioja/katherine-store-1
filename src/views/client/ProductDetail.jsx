import React, { useState, useEffect, useMemo } from 'react';
import { useCart } from '../../context/CartContext';
import { useProducts } from '../../hooks/useProducts';
import Button from '../../components/ui/Button';

import ProductCard from '../../components/product/ProductCard';
import { ChevronLeft, MessageCircle, ShoppingCart, Plus, Minus, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

const ADMIN_WHATSAPP = '5493804918672';

export default function ProductDetail() {
  const { 
    selectedProduct: product, 
    setSelectedProduct, 
    setView, 
    addToCart 
  } = useCart();

  // Load client products for related recommendations
  const { products: allProducts } = useProducts(false);

  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('description');

  // Reset quantity when product changes
  useEffect(() => {
    setQuantity(1);
  }, [product]);

  // Filter related products (same category, excluding current product, in stock)
  const relatedProducts = useMemo(() => {
    if (!product || !allProducts) return [];
    return allProducts
      .filter((p) => p.category.toLowerCase() === product.category.toLowerCase() && p.id !== product.id && p.stock > 0)
      .slice(0, 4);
  }, [product, allProducts]);

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center font-inter">
        <p className="text-gray-500 font-bold mb-4">No se ha seleccionado ningún producto.</p>
        <Button onClick={() => setView('catalog')}>Ir al Catálogo</Button>
      </div>
    );
  }

  const handleAddToCartClick = () => {
    if (product.stock >= quantity) {
      addToCart(product, quantity);
      alert(`¡Agregado al carrito: ${quantity}x ${product.name}!`);
    }
  };

  const whatsappUrl = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(
    `¡Hola! Me gustaría realizar una consulta sobre el producto: *${product.name}* (Precio: $${Math.round(product.price)})`
  )}`;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }} 
      animate={{ opacity: 1, y: 0 }} 
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 text-ink"
    >
      {/* Breadcrumb & Back navigation */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-100/60 font-inter">
        <button
          onClick={() => {
            setView('catalog');
            setSelectedProduct(null);
          }}
          className="flex items-center gap-2 text-xs font-bold text-soft-gray hover:text-ink transition-colors focus:outline-none cursor-pointer group"
        >
          <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          Volver al Catálogo
        </button>
        <span className="text-[10px] font-bold text-soft-gray uppercase tracking-[0.15em] hidden sm:block">
          Inicio / Catálogo / {product.category}
        </span>
      </div>

      {/* Main product column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* Left Column: Image Container (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <motion.div 
            layoutId={`product-image-${product.id}`}
            className="aspect-[4/5] bg-alabaster border border-gray-100/60 overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.04)] relative"
          >
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover select-none"
            />
            {product.stock === 0 && (
              <div className="absolute inset-0 bg-charcoal/50 backdrop-blur-xs flex items-center justify-center">
                <span className="bg-white text-charcoal text-[10px] font-bold uppercase tracking-[0.2em] px-5 py-2.5 shadow-sm">
                  Sin Stock
                </span>
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Column: Information & Actions (6 cols) */}
        <div className="lg:col-span-6 space-y-6 text-left">
          {/* Tags row */}
          <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.15em] font-semibold text-soft-gray font-inter">
            <span>{product.category}</span>
            <span className="text-stone font-normal select-none">•</span>
            {product.stock === 0 ? (
              <span className="text-red-600 font-bold">Agotado</span>
            ) : product.stock <= 5 ? (
              <span className="text-amber-700 font-bold">¡Últimas {product.stock} unidades!</span>
            ) : (
              <span className="text-ink">Disponible</span>
            )}
          </div>

          {/* Product Header */}
          <div>
            <h1 className="text-3xl sm:text-4xl font-serif text-ink leading-tight">
              {product.name}
            </h1>
          </div>

          {/* Price display */}
          <div className="py-6 border-y border-gray-100/60">
            <span className="text-[10px] text-soft-gray block mb-1.5 uppercase tracking-[0.2em] font-medium font-inter">Precio Unitario</span>
            <span className="text-3xl font-medium text-ink tracking-tight font-inter">
              ${Math.round(product.price)}
            </span>
          </div>

          {/* Details / Tabs Panel */}
          <div className="space-y-4">
            <div className="flex gap-6 border-b border-gray-100/60 pb-2">
              <button 
                onClick={() => setActiveTab('description')}
                className={`text-xs font-medium uppercase tracking-[0.15em] pb-2 border-b-2 transition-all cursor-pointer font-inter ${
                  activeTab === 'description' ? 'border-ink text-ink' : 'border-transparent text-soft-gray hover:text-ink'
                }`}
              >
                Descripción
              </button>
              <button 
                onClick={() => setActiveTab('shipping')}
                className={`text-xs font-medium uppercase tracking-[0.15em] pb-2 border-b-2 transition-all cursor-pointer font-inter ${
                  activeTab === 'shipping' ? 'border-ink text-ink' : 'border-transparent text-soft-gray hover:text-ink'
                }`}
              >
                Envío y Retiro
              </button>
            </div>

            <div className="min-h-[80px] font-inter">
              {activeTab === 'description' ? (
                <p className="text-sm text-soft-gray leading-relaxed font-light">
                  {product.description || 'Este producto no cuenta con descripción adicional por el momento. Consulta disponibilidad de tonos, tamaños y stock a través de WhatsApp.'}
                </p>
              ) : (
                <p className="text-sm text-soft-gray leading-relaxed font-light">
                  Showroom ubicado en La Rioja - Pelagio B. Luna 619. Realizamos retiros en local coordinados o envíos a domicilio en toda la ciudad. Medios de pago disponibles: Transferencia Bancaria y Efectivo.
                </p>
              )}
            </div>
          </div>

          {/* Purchase Controls */}
          {product.stock > 0 ? (
            <div className="space-y-4 pt-4 border-t border-gray-100/60 font-inter">
              <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
                {/* Quantity selector */}
                <div className="flex items-center justify-between border border-ink/10 rounded-none px-5 py-3 bg-warm-white gap-6 w-full sm:w-auto shrink-0 select-none">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    className="text-soft-gray hover:text-ink font-semibold text-lg focus:outline-none cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-semibold text-ink w-6 text-center font-inter">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                    disabled={quantity >= product.stock}
                    className="text-soft-gray hover:text-ink font-semibold text-lg focus:outline-none cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Add to Cart button */}
                <button
                  type="button"
                  onClick={handleAddToCartClick}
                  className="flex-1 group/btn relative overflow-hidden border border-ink bg-ink text-white px-8 py-4 transition-colors duration-300 hover:bg-white hover:text-ink flex items-center justify-center gap-2 font-inter text-xs font-bold uppercase tracking-[0.15em] cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Añadir al Carrito (${Math.round(product.price * quantity)})
                </button>
              </div>

              {/* Consultation / Checkout directly */}
              <div className="flex gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 border border-ink/10 text-ink hover:border-ink transition-all flex items-center justify-center gap-2 font-inter text-xs font-bold uppercase tracking-[0.15em] cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 shrink-0 fill-current" />
                  Consultar por WhatsApp
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-6 border-t border-gray-100/60 font-inter">
              <div className="w-full text-left pl-4 py-3 border-l-2 border-ink text-ink font-medium uppercase tracking-[0.15em] text-[10px]">
                Agotado temporalmente
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-4 border border-ink text-ink hover:bg-ink hover:text-white transition-all flex items-center justify-center gap-2 font-inter text-xs font-bold uppercase tracking-[0.15em] cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0 fill-current" />
                Consultar Ingreso por WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Related products recommendations section */}
      {relatedProducts.length > 0 && (
        <div className="mt-28 border-t border-gray-100/60 pt-16 font-inter text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
            <div>
              <span className="text-[10px] font-bold text-soft-gray uppercase tracking-[0.2em] mb-1.5 block">Completa tu Estilo</span>
              <h3 className="text-2xl font-serif text-ink">
                Productos Relacionados <span className="text-soft-gray font-sans font-light text-base block sm:inline sm:ml-1">que te pueden gustar</span>
              </h3>
            </div>
            <button
              onClick={() => {
                setView('catalog');
                setSelectedProduct(null);
              }}
              className="text-xs font-medium text-ink pb-0.5 border-b border-ink/30 hover:border-ink transition-all flex items-center gap-1 cursor-pointer focus:outline-none self-start sm:self-center"
            >
              Ver catálogo completo
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
