import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

const miniCategories = [
  {
    name: 'Bazar',
    image: '/imagenes/Bazar.webp',
  },
  {
    name: 'Cuidado Personal',
    image: '/imagenes/Cuidado Personal.webp',
  },
  {
    name: 'Electronica',
    displayName: 'Electrónica',
    image: '/imagenes/Electronica.webp',
  },
  {
    name: 'Gorras',
    image: '/imagenes/Gorras.webp',
  },
  {
    name: 'Marroquineria',
    displayName: 'Marroquinería',
    image: '/imagenes/Marroquineria.webp',
  },
  {
    name: 'Medias',
    image: '/imagenes/Medias.webp',
  },
  {
    name: 'Mochilas',
    image: '/imagenes/Mochilas.webp',
  }
];

export default function MiniCategoryCarousel({ onExplore }) {
  const scrollRef = useRef(null);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollAmount = clientWidth * 0.75;
      scrollRef.current.scrollTo({
        left: direction === 'left' ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-32 bg-white w-full">
      <div className="flex justify-between items-start mb-12 gap-6">
        <div>
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="flex items-center gap-3 mb-4"
          >
            <div className="w-8 h-[1px] bg-taupe" />
            <span className="text-[10px] font-bold tracking-[0.4em] uppercase text-taupe">Más Rubros</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.05 }}
            className="text-3xl sm:text-4xl font-jakarta font-medium text-charcoal tracking-tighter leading-tight"
          >
            Explorá otras categorías.
          </motion.h2>
        </div>
      </div>

      {/* Carousel Container */}
      <div className="relative w-full group/carousel-wrapper">
        {/* Left Fade */}
        <div className="absolute left-0 top-0 bottom-6 w-16 bg-gradient-to-r from-white to-transparent pointer-events-none z-10" />
        
        {/* Right Fade */}
        <div className="absolute right-0 top-0 bottom-6 w-16 bg-gradient-to-l from-white to-transparent pointer-events-none z-10" />

        {/* Left Floating Button */}
        <button
          onClick={() => scroll('left')}
          className="absolute left-4 top-[110px] sm:top-[130px] -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/95 border border-gray-150 shadow-md flex items-center justify-center text-charcoal hover:bg-black hover:text-white transition-all duration-300 cursor-pointer opacity-0 group-hover/carousel-wrapper:opacity-100 focus:opacity-100 hidden sm:flex"
          aria-label="Desplazar izquierda"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Right Floating Button */}
        <button
          onClick={() => scroll('right')}
          className="absolute right-4 top-[110px] sm:top-[130px] -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/95 border border-gray-150 shadow-md flex items-center justify-center text-charcoal hover:bg-black hover:text-white transition-all duration-300 cursor-pointer opacity-0 group-hover/carousel-wrapper:opacity-100 focus:opacity-100 hidden sm:flex"
          aria-label="Desplazar derecha"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <div
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto scrollbar-none pb-6 px-4 scroll-smooth"
        >
          {miniCategories.map((cat, idx) => (
            <motion.div
              key={cat.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: idx * 0.05 }}
              onClick={() => onExplore(cat.name)}
              className="w-[160px] h-[220px] sm:w-[200px] sm:h-[260px] relative rounded-[1.5rem] overflow-hidden cursor-pointer group/card shrink-0 shadow-xs hover:shadow-md transition-all duration-500 hover:-translate-y-1"
            >
              {/* Background Image */}
              <img
                src={cat.image}
                alt={cat.displayName || cat.name}
                width={200}
                height={260}
                className="w-full h-full object-cover transition-all duration-1000 group-hover/card:scale-105"
                loading="lazy"
              />
              
              {/* Dark Overlay */}
              <div className="absolute inset-0 bg-charcoal/30 group-hover/card:bg-charcoal/50 transition-colors duration-500" />
              
              {/* Centered Content */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-alabaster p-6 text-center">
                <h3 className="text-lg sm:text-xl font-jakarta font-medium mb-1.5 tracking-tight">
                  {cat.displayName || cat.name}
                </h3>
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase opacity-0 group-hover/card:opacity-100 transition-all duration-500 translate-y-2 group-hover/card:translate-y-0">
                  Explorar <ArrowRight className="inline ml-1.5 w-3.5 h-3.5" />
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
