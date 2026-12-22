import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useCart } from '../../context/CartContext';
import { useAnnouncements } from '../../hooks/useAnnouncements';
import { useSeasonalHero } from '../../hooks/useSeasonalHero';
import ProductCard from '../../components/product/ProductCard';
import { ChevronRight, Megaphone, Award, Sparkles } from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import { openSafeExternalUrl, sanitizeExternalUrl, safeJsonParse } from '../../utils/security';

// Home Components (HeroSection original intacto; ChristmasHero cargado bajo demanda con lazy)
import HeroSection from '../../components/home/HeroSection';
import CategoryMasonry from '../../components/home/CategoryMasonry';
import ServiceHighlights from '../../components/home/ServiceHighlights';
import MiniCategoryCarousel from '../../components/home/MiniCategoryCarousel';

const ChristmasHero = lazy(() => import('../../components/home/ChristmasHero'));

export default function Home({ products }) {
  const { setView, setCategoryFilter } = useCart();
  const { announcements } = useAnnouncements();
  const { config: seasonalHeroConfig, isHeroActive: isSeasonalHeroActive } = useSeasonalHero();

  // Announcements Banner States
  const [currentAnnIndex, setCurrentAnnIndex] = useState(0);
  const activeAnnouncements = announcements.filter(ann => ann.activo);

  // Auto-slide Announcements
  useEffect(() => {
    if (activeAnnouncements.length <= 1) return;
    const annTimer = setInterval(() => {
      setCurrentAnnIndex((prev) => (prev + 1) % activeAnnouncements.length);
    }, 4500);
    return () => clearInterval(annTimer);
  }, [activeAnnouncements.length]);

  const navigateToCatalog = (categoryName = 'Todos') => {
    setCategoryFilter(categoryName);
    setView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Fetch sales counts for dynamic Best Sellers (Destacados) with local cache
  const [salesCounts, setSalesCounts] = useState(() => {
    const parsed = safeJsonParse(sessionStorage.getItem('katherine_sales_counts_cache'), {});
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  });

  useEffect(() => {
    const fetchSalesCounts = async () => {
      try {
        const cached = safeJsonParse(sessionStorage.getItem('katherine_sales_counts_cache'), null);
        if (cached && typeof cached === 'object' && !Array.isArray(cached)) return; // Keep cached counts for session

        const { data, error } = await supabase
          .from('detalles_pedido')
          .select('producto_id, cantidad')
          .limit(100);

        if (!error && data) {
          const counts = {};
          data.forEach((row) => {
            const pId = row.producto_id;
            counts[pId] = (counts[pId] || 0) + (row.cantidad || 0);
          });
          setSalesCounts(counts);
          sessionStorage.setItem('katherine_sales_counts_cache', JSON.stringify(counts));
        }
      } catch (err) {
        console.error('Error fetching sales counts:', err);
      }
    };
    fetchSalesCounts();
  }, []);


  // Filter products for New Arrivals (Novedades) ordered by created_at desc
  const newArrivals = React.useMemo(() => {
    return [...products]
      .filter((p) => p.stock > 0 && p.activo !== false)
      .sort((a, b) => {
        if (!a.created_at || !b.created_at) {
          // BUG 7 FIX: id may be a numeric integer from PostgreSQL, cast to string before localeCompare
          return String(b.id).localeCompare(String(a.id));
        }
        return new Date(b.created_at) - new Date(a.created_at);
      })
      .slice(0, 4);
  }, [products]);

  // Más Vendidos: products marked as 'relevante' take priority, then by stock availability.
  // No extra Supabase query needed — 'relevante' is already part of the products payload.
  const featuredProducts = React.useMemo(() => {
    return [...products]
      .filter((p) => p.stock > 0 && p.activo !== false)
      .sort((a, b) => {
        // Prioritize products marked as relevant/featured
        if (b.relevante !== a.relevante) return (b.relevante ? 1 : 0) - (a.relevante ? 1 : 0);
        // Secondary: by stock quantity as a popularity proxy
        return b.stock - a.stock;
      })
      .slice(0, 4);
  }, [products]);

  const gridVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <div className="flex flex-col bg-white">
      {/* 1. Hero Section - Original intacto o Hero Estacional (lazy) cuando esta activo */}
      {isSeasonalHeroActive ? (
        <Suspense fallback={<HeroSection onExplore={navigateToCatalog} />}>
          <ChristmasHero onExplore={navigateToCatalog} config={seasonalHeroConfig} />
        </Suspense>
      ) : (
        <HeroSection onExplore={navigateToCatalog} />
      )}

      {/* 2. Announcement Banner — full-width strip below Hero */}
      {activeAnnouncements.length > 0 && (
        <div className="w-full bg-charcoal border-t border-white/5 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-center gap-6 min-h-[52px]">

            {/* Dot indicators (when multiple announcements) */}
            {activeAnnouncements.length > 1 && (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                {activeAnnouncements.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentAnnIndex(i)}
                    className={`w-1.5 h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      i === currentAnnIndex ? 'bg-gold w-4' : 'bg-alabaster/20 hover:bg-alabaster/40'
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Announcement text */}
            {(() => {
              const safeAnnIndex = currentAnnIndex % activeAnnouncements.length;
              const currentAnnouncement = activeAnnouncements[safeAnnIndex];
              const rawLink = (currentAnnouncement?.link || '').trim();
              const safeExternalLink = sanitizeExternalUrl(rawLink);
              const isInternalCatalogLink =
                Boolean(rawLink) &&
                rawLink !== '#' &&
                !rawLink.includes(':');

              return (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={safeAnnIndex}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.35, ease: 'easeInOut' }}
                    className="flex items-center justify-center gap-2.5"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-gold shrink-0" />
                    <span className="text-[12px] font-semibold text-alabaster/90 tracking-wide">
                      {currentAnnouncement.texto}
                    </span>
                    {(safeExternalLink || isInternalCatalogLink) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (safeExternalLink) {
                            openSafeExternalUrl(safeExternalLink);
                          } else {
                            navigateToCatalog('Todos');
                          }
                        }}
                        className="text-[11px] font-bold text-gold border-b border-gold/40 hover:border-gold pb-px transition-colors cursor-pointer shrink-0 inline-flex items-center gap-0.5"
                      >
                        Ver más
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                  </motion.div>
                </AnimatePresence>
              );
            })()}

            {/* Nav arrows (when multiple) */}
            {activeAnnouncements.length > 1 && (
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  onClick={() => setCurrentAnnIndex((prev) => (prev - 1 + activeAnnouncements.length) % activeAnnouncements.length)}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-alabaster/30 hover:text-alabaster hover:bg-white/10 transition-all cursor-pointer text-xs"
                >‹</button>
                <button
                  onClick={() => setCurrentAnnIndex((prev) => (prev + 1) % activeAnnouncements.length)}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-alabaster/30 hover:text-alabaster hover:bg-white/10 transition-all cursor-pointer text-xs"
                >›</button>
              </div>
            )}
          </div>
        </div>
      )}


      {/* 3. Category Section - Asymmetric Grid */}
      <CategoryMasonry onExplore={navigateToCatalog} />

      {/* 3.5. Mini Categories Carousel */}
      <MiniCategoryCarousel onExplore={navigateToCatalog} />

      {/* 4. Separador */}
      <div className="w-full border-t border-gray-200" />

      {/* 5. Novedades Section */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-32">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-16 gap-6">
          <div className="text-left">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex items-center gap-3 mb-4"
            >
              <Sparkles className="w-4 h-4 text-gold" />
              <span className="text-[10px] font-bold text-taupe uppercase tracking-[0.4em] block">Nuestra Selección</span>
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-4xl sm:text-5xl font-jakarta font-medium text-charcoal tracking-tighter"
            >
              Nuestras <span className="text-gray-300">Novedades.</span>
            </motion.h2>
          </div>
          <motion.button
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            onClick={() => navigateToCatalog('Todos')}
            className="group flex items-center gap-2 text-xs font-bold text-charcoal hover:text-taupe transition-colors cursor-pointer border-b border-transparent hover:border-taupe pb-1"
          >
            Ver Catálogo Completo
            <ChevronRight className="w-4 h-4 translate-x-0 group-hover:translate-x-1 transition-transform" />
          </motion.button>
        </div>

        {newArrivals.length === 0 ? (
          <div className="text-center py-20 bg-alabaster rounded-[2rem] border border-gray-100">
            <Sparkles className="w-10 h-10 mx-auto text-gray-200 mb-4" />
            <p className="text-sm font-medium text-gray-400">No hay novedades cargadas en este momento</p>
          </div>
        ) : (
          <motion.div
            variants={gridVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10"
          >
            {newArrivals.map((product) => (
              <motion.div key={product.id} variants={cardVariants}>
                <ProductCard product={product} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

      {/* 6. Service Highlights Block */}
      <ServiceHighlights />

      {/* 7. Featured Section */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-32">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-16 gap-6 text-center md:text-left">
          <div className="max-w-lg mx-auto md:mx-0">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex items-center justify-center md:justify-start gap-3 mb-4"
            >
              <Award className="w-4 h-4 text-gold" />
              <span className="text-[10px] font-bold text-taupe uppercase tracking-[0.4em] block">Favoritos de la Comunidad</span>
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-4xl sm:text-5xl font-jakarta font-medium text-charcoal tracking-tighter"
            >
              Nuestros <span className="text-gray-300">Más Vendidos.</span>
            </motion.h2>
          </div>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="text-center py-20 bg-alabaster rounded-[2rem] border border-gray-100">
            <Award className="w-10 h-10 mx-auto text-gray-200 mb-4" />
            <p className="text-sm font-medium text-gray-400">Cargando destacados...</p>
          </div>
        ) : (
          <motion.div
            variants={gridVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10"
          >
            {featuredProducts.map((product) => (
              <motion.div key={product.id} variants={cardVariants}>
                <ProductCard product={product} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

    </div>
  );
}
