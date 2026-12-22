import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Snowflake, Sparkles } from 'lucide-react';
import Button from '../ui/Button';

// Copos deterministas (sin Math.random en render) para animacion CSS pura acelerada por GPU
const SNOWFLAKES = [
  { id: 1, left: '4%', size: 4, duration: '11s', delay: '-2s', drift: '16px', opacity: 0.55, gold: false },
  { id: 2, left: '11%', size: 6, duration: '14s', delay: '-6s', drift: '-14px', opacity: 0.45, gold: true },
  { id: 3, left: '18%', size: 3, duration: '9.5s', delay: '-1s', drift: '12px', opacity: 0.65, gold: false },
  { id: 4, left: '25%', size: 5, duration: '13s', delay: '-8s', drift: '-18px', opacity: 0.4, gold: false },
  { id: 5, left: '33%', size: 4, duration: '12s', delay: '-4s', drift: '20px', opacity: 0.5, gold: true },
  { id: 6, left: '41%', size: 3, duration: '10.5s', delay: '-7s', drift: '-10px', opacity: 0.6, gold: false },
  { id: 7, left: '49%', size: 5, duration: '15s', delay: '-3s', drift: '14px', opacity: 0.45, gold: false },
  { id: 8, left: '57%', size: 4, duration: '11.5s', delay: '-9s', drift: '-16px', opacity: 0.55, gold: true },
  { id: 9, left: '66%', size: 6, duration: '13.5s', delay: '-5s', drift: '18px', opacity: 0.4, gold: false },
  { id: 10, left: '74%', size: 3, duration: '10s', delay: '-2.5s', drift: '-12px', opacity: 0.65, gold: false },
  { id: 11, left: '82%', size: 5, duration: '12.5s', delay: '-6.5s', drift: '15px', opacity: 0.5, gold: true },
  { id: 12, left: '91%', size: 4, duration: '14.5s', delay: '-4.5s', drift: '-15px', opacity: 0.55, gold: false },
  { id: 13, left: '8%', size: 3, duration: '16s', delay: '-10s', drift: '10px', opacity: 0.35, gold: false },
  { id: 14, left: '29%', size: 4, duration: '12.8s', delay: '-1.8s', drift: '-20px', opacity: 0.45, gold: false },
  { id: 15, left: '45%', size: 6, duration: '17s', delay: '-11s', drift: '22px', opacity: 0.35, gold: true },
  { id: 16, left: '62%', size: 3, duration: '11.2s', delay: '-3.6s', drift: '-14px', opacity: 0.5, gold: false },
  { id: 17, left: '78%', size: 4, duration: '13.2s', delay: '-7.4s', drift: '16px', opacity: 0.45, gold: false },
  { id: 18, left: '95%', size: 3, duration: '10.8s', delay: '-5.2s', drift: '-12px', opacity: 0.6, gold: true }
];

export default function ChristmasHero({ onExplore, config }) {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkWidth = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  const etiqueta = config?.etiqueta || 'Especial Fiestas de Fin de Año';
  const titulo = config?.titulo || 'Felices Fiestas';
  const subtitulo =
    config?.subtitulo ||
    'Descubrí regalos, sets de maquillaje, manicura y accesorios pensados para celebrar esta temporada.';
  const showEffects = config?.efectos_activos !== false;

  // En movil reducimos copos a 10 para mantener consumo minimo de bateria/CPU
  const visibleFlakes = isDesktop ? SNOWFLAKES : SNOWFLAKES.slice(0, 10);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.12,
        delayChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] }
    }
  };

  return (
    <section
      aria-label="Anuncio estacional de fiestas"
      className="relative w-full min-h-[88vh] lg:min-h-screen flex flex-col lg:flex-row overflow-hidden bg-gradient-to-br from-[#0D1F18] via-[#132B22] to-[#1A372C] text-alabaster"
    >
      {/* Brillos calidos suaves confinados al hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-gold/10 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-[#8C2D38]/20 blur-[120px]"
      />

      {/* Efecto de nieve liviano en CSS puro confinado estrictamente a la seccion del hero */}
      {showEffects && (
        <div
          aria-hidden="true"
          data-testid="seasonal-snow-layer"
          className="pointer-events-none absolute inset-0 overflow-hidden z-10"
        >
          {visibleFlakes.map((flake) => (
            <span
              key={flake.id}
              className="seasonal-snowflake"
              style={{
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                backgroundColor: flake.gold ? '#E8DCC4' : '#FFFFFF',
                animationDuration: flake.duration,
                animationDelay: flake.delay,
                '--flake-drift': flake.drift,
                '--flake-opacity': flake.opacity
              }}
            />
          ))}
        </div>
      )}

      {/* Columna izquierda: Contenido editorial festivo */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center items-center lg:items-start px-8 sm:px-12 md:px-20 py-24 lg:py-0 z-20 min-h-[88vh] lg:min-h-0">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="max-w-xl text-center lg:text-left"
        >
          <motion.div
            variants={itemVariants}
            className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-gold/30 bg-white/5 backdrop-blur-xs mb-8"
          >
            <Snowflake className="w-3.5 h-3.5 text-gold shrink-0" />
            <span className="text-[10px] font-bold tracking-[0.32em] uppercase text-gold">
              {etiqueta}
            </span>
            <Sparkles className="w-3.5 h-3.5 text-gold/80 shrink-0" />
          </motion.div>

          <motion.h1
            variants={itemVariants}
            className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-jakarta font-medium text-alabaster leading-[0.9] tracking-tighter mb-8"
          >
            {titulo}
            <span className="block font-serif italic font-normal text-gold text-3xl sm:text-4xl md:text-5xl mt-3 tracking-normal">
              Katherine Store
            </span>
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="text-base sm:text-lg text-alabaster/75 font-sans leading-relaxed mb-12 max-w-md mx-auto lg:mx-0"
          >
            {subtitulo}
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center justify-center lg:justify-start gap-6"
          >
            <Button
              onClick={() => onExplore('Todos')}
              className="px-10 py-5 bg-gold text-charcoal rounded-none hover:bg-white transition-all-custom shadow-xl shadow-black/25 cursor-pointer"
            >
              Explorar Catálogo <ArrowRight className="ml-2 w-4 h-4" />
            </Button>

            <button
              type="button"
              onClick={() => onExplore('Maquillaje')}
              className="group text-sm font-bold text-alabaster flex items-center gap-2 py-2 cursor-pointer bg-transparent border-0"
            >
              <span className="border-b-2 border-gold/50 group-hover:border-gold transition-all">
                Ver Novedades
              </span>
              <ArrowRight className="w-3 h-3 text-gold translate-x-0 group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        </motion.div>
      </div>

      {/* Columna derecha: Composicion visual en escritorio reutilizando imagenes locales WebP */}
      {isDesktop && (
        <div className="lg:w-1/2 relative overflow-hidden z-20 flex items-center justify-center p-10 xl:p-14">
          <div className="relative w-full max-w-lg grid grid-cols-2 gap-5">
            <div className="flex flex-col gap-5">
              <div className="h-[340px] rounded-[2rem] overflow-hidden border border-gold/20 shadow-2xl relative">
                <img
                  src="/imagenes/Maquillaje.webp"
                  alt="Especial regalos de maquillaje"
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1F18]/50 via-transparent to-transparent" />
              </div>
              <div className="rounded-[1.5rem] border border-gold/25 bg-white/5 backdrop-blur-xs p-5 text-left">
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold block mb-1">
                  Edición de Temporada
                </span>
                <p className="text-xs text-alabaster/80 leading-relaxed">
                  Opciones listas para regalar con atención personalizada por WhatsApp.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-5 pt-12">
              <div className="rounded-[1.5rem] border border-gold/25 bg-[#8C2D38]/25 backdrop-blur-xs p-5 text-left">
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold block mb-1">
                  Detalles Únicos
                </span>
                <p className="text-xs text-alabaster/85 leading-relaxed">
                  Maquillaje, manicura, accesorios y marroquinería para estas fiestas.
                </p>
              </div>
              <div className="h-[340px] rounded-[2rem] overflow-hidden border border-gold/20 shadow-2xl relative">
                <img
                  src="/imagenes/Accesorios.webp"
                  alt="Especial accesorios festivos"
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1F18]/50 via-transparent to-transparent" />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
