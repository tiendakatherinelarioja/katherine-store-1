import React, { useState, useEffect } from 'react';
import { useCart } from '../../context/CartContext';
import { ArrowRight, Clock, Sparkles } from 'lucide-react';

export default function PromoCountdownBanner() {
  const { setView } = useCart();

  // Target date: 10 de Septiembre
  const calculateTimeLeft = () => {
    const target = new Date('2026-09-10T23:59:59');
    const now = new Date();
    const difference = target - now;

    if (difference <= 0) {
      return { dias: 0, horas: 0, minutos: 0, segundos: 0, finalizado: true };
    }

    return {
      dias: Math.floor(difference / (1000 * 60 * 60 * 24)),
      horas: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutos: Math.floor((difference / 1000 / 60) % 60),
      segundos: Math.floor((difference / 1000) % 60),
      finalizado: false
    };
  };

  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleBannerClick = () => {
    setView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (timeLeft.finalizado) return null;

  return (
    <div
      onClick={handleBannerClick}
      className="w-full bg-zinc-950 text-white border-b border-zinc-800/80 cursor-pointer select-none transition-all duration-300 hover:bg-zinc-900 font-sans relative overflow-hidden group"
    >
      {/* Subtle glowing ambient gradient on background */}
      <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 via-rose-500/5 to-amber-500/5 opacity-80 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 text-center sm:text-left relative z-10">
        
        {/* Left: Beautiful Metallic Shimmer Typography */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center">
            <span className="relative z-10 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-amber-200 to-yellow-400 text-zinc-950 shadow-sm">
              20% OFF
            </span>
            <span className="absolute inset-0 rounded-full bg-amber-400/30 blur-xs animate-pulse" />
          </div>

          <span className="text-xs sm:text-sm lg:text-[15px] font-bold tracking-wide uppercase bg-gradient-to-r from-amber-200 via-white to-amber-300 bg-clip-text text-transparent drop-shadow-xs">
            Comprando desde la web
          </span>
        </div>

        {/* Right: Minimalist Timer & Link */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] font-medium hidden md:flex">
            <Clock className="w-3.5 h-3.5 text-amber-400/80" />
            <span className="tracking-wide">Termina en:</span>
          </div>

          {/* Minimalist Countdown Units with subtle gold accents */}
          <div className="flex items-center gap-1 font-mono text-[11px] sm:text-xs text-zinc-300">
            <span className="bg-zinc-900/90 border border-zinc-800 px-2 py-0.5 rounded text-amber-200 font-bold shadow-xs">
              {String(timeLeft.dias).padStart(2, '0')}<span className="text-[10px] text-zinc-400 font-sans ml-0.5">d</span>
            </span>
            <span className="text-zinc-600 font-bold">:</span>
            <span className="bg-zinc-900/90 border border-zinc-800 px-2 py-0.5 rounded text-zinc-100 font-bold shadow-xs">
              {String(timeLeft.horas).padStart(2, '0')}<span className="text-[10px] text-zinc-400 font-sans ml-0.5">h</span>
            </span>
            <span className="text-zinc-600 font-bold">:</span>
            <span className="bg-zinc-900/90 border border-zinc-800 px-2 py-0.5 rounded text-zinc-100 font-bold shadow-xs">
              {String(timeLeft.minutos).padStart(2, '0')}<span className="text-[10px] text-zinc-400 font-sans ml-0.5">m</span>
            </span>
            <span className="text-zinc-600 font-bold">:</span>
            <span className="bg-zinc-900/90 border border-zinc-800 px-2 py-0.5 rounded text-emerald-400 font-bold shadow-xs">
              {String(timeLeft.segundos).padStart(2, '0')}<span className="text-[10px] text-zinc-400 font-sans ml-0.5">s</span>
            </span>
          </div>

          <span className="text-xs font-semibold text-amber-300/80 group-hover:text-amber-300 flex items-center gap-1 transition-colors ml-1.5 hidden sm:flex">
            Ver catálogo <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>

      </div>
    </div>
  );
}
