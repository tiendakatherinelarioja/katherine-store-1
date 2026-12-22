import { useState } from 'react';
import { useAnnouncements } from '../../hooks/useAnnouncements';
import {
  useSeasonalHero,
  SEASONAL_THEMES
} from '../../hooks/useSeasonalHero';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import {
  Trash2,
  Plus,
  RefreshCw,
  Megaphone,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  Copy,
  Check,
  Snowflake,
  Calendar,
  Save
} from 'lucide-react';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

export default function AnnouncementsPanel() {
  const [activeTab, setActiveTab] = useState('announcements'); // 'announcements' | 'seasonal-hero'

  const {
    announcements,
    loading,
    usingFallback,
    refreshAnnouncements,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement
  } = useAnnouncements();

  const {
    config: heroConfig,
    loading: heroLoading,
    tableMissing: heroTableMissing,
    updateConfig: updateHeroConfig,
    refreshConfig: refreshHeroConfig
  } = useSeasonalHero({ bypassCache: true });

  // Announcements form states
  const [newText, setNewText] = useState('');
  const [newLink, setNewLink] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [annToDelete, setAnnToDelete] = useState(null);

  const mapConfigToForm = (cfg) => ({
    activo: Boolean(cfg?.activo),
    tema: cfg?.tema || 'navidad',
    con_fechas: Boolean(cfg?.con_fechas),
    fecha_inicio: cfg?.fecha_inicio ? String(cfg.fecha_inicio).substring(0, 16) : '',
    fecha_fin: cfg?.fecha_fin ? String(cfg.fecha_fin).substring(0, 16) : '',
    efectos_activos:
      cfg?.efectos_activos !== undefined ? Boolean(cfg.efectos_activos) : true,
    etiqueta: cfg?.etiqueta || SEASONAL_THEMES[0].defaultEtiqueta,
    titulo: cfg?.titulo || SEASONAL_THEMES[0].defaultTitulo,
    subtitulo: cfg?.subtitulo || SEASONAL_THEMES[0].defaultSubtitulo
  });

  // Seasonal Hero form states
  const [heroForm, setHeroForm] = useState(() => mapConfigToForm(heroConfig));
  const [syncedHeroConfig, setSyncedHeroConfig] = useState(heroConfig);
  const [heroSaving, setHeroSaving] = useState(false);
  const [heroSavedMsg, setHeroSavedMsg] = useState(false);
  const [heroFormError, setHeroFormError] = useState('');

  if (heroConfig !== syncedHeroConfig) {
    setSyncedHeroConfig(heroConfig);
    setHeroForm(mapConfigToForm(heroConfig));
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newText.trim()) return;
    const res = await addAnnouncement(newText, newLink);
    if (res?.success) {
      setNewText('');
      setNewLink('');
    }
  };

  const handleToggleActive = async (id, currentStatus) => {
    await updateAnnouncement(id, { activo: !currentStatus });
  };

  const handleDelete = (id) => {
    setAnnToDelete(id);
  };

  const confirmDeleteAction = async () => {
    if (annToDelete) {
      await deleteAnnouncement(annToDelete);
      setAnnToDelete(null);
    }
  };

  const handleThemeSelect = (themeId) => {
    const meta = SEASONAL_THEMES.find((t) => t.id === themeId);
    if (!meta || !meta.available) return;
    setHeroForm((prev) => ({
      ...prev,
      tema: themeId,
      etiqueta: meta.defaultEtiqueta,
      titulo: meta.defaultTitulo,
      subtitulo: meta.defaultSubtitulo
    }));
  };

  const buildHeroPayload = (form) => ({
    ...form,
    fecha_inicio:
      form.con_fechas && form.fecha_inicio
        ? new Date(form.fecha_inicio).toISOString()
        : null,
    fecha_fin:
      form.con_fechas && form.fecha_fin
        ? new Date(form.fecha_fin).toISOString()
        : null
  });

  const handleToggleHeroActive = async (nextActive) => {
    setHeroFormError('');
    setHeroSavedMsg(false);

    if (nextActive && heroForm.con_fechas) {
      if (!heroForm.fecha_inicio || !heroForm.fecha_fin) {
        setHeroFormError('Si activás el modo por fechas, debés indicar inicio y fin.');
        return;
      }
      if (new Date(heroForm.fecha_inicio) >= new Date(heroForm.fecha_fin)) {
        setHeroFormError('La fecha de fin debe ser posterior a la fecha de inicio.');
        return;
      }
    }

    const previousForm = heroForm;
    const nextForm = { ...heroForm, activo: nextActive };
    setHeroForm(nextForm);
    setHeroSaving(true);

    const res = await updateHeroConfig(buildHeroPayload(nextForm));
    setHeroSaving(false);

    if (res.success) {
      setHeroSavedMsg(true);
      setTimeout(() => setHeroSavedMsg(false), 3500);
    } else {
      setHeroForm(previousForm);
      setHeroFormError(res.error || 'No se pudo guardar el estado del Hero Estacional.');
    }
  };

  const handleSaveSeasonalHero = async (e) => {
    e.preventDefault();
    setHeroFormError('');
    setHeroSavedMsg(false);

    if (heroForm.con_fechas) {
      if (!heroForm.fecha_inicio || !heroForm.fecha_fin) {
        setHeroFormError('Si activás el modo por fechas, debés indicar inicio y fin.');
        return;
      }
      if (new Date(heroForm.fecha_inicio) >= new Date(heroForm.fecha_fin)) {
        setHeroFormError('La fecha de fin debe ser posterior a la fecha de inicio.');
        return;
      }
    }

    setHeroSaving(true);
    const res = await updateHeroConfig(buildHeroPayload(heroForm));
    setHeroSaving(false);

    if (res.success) {
      setHeroSavedMsg(true);
      setTimeout(() => setHeroSavedMsg(false), 4000);
    } else {
      setHeroFormError(res.error || 'Error al guardar la configuración.');
    }
  };

  const getHeroStatusBadge = () => {
    if (!heroForm.activo) return <Badge variant="neutral">Inactivo (Hero Original)</Badge>;
    if (!heroForm.con_fechas) return <Badge variant="success">Activo Manual</Badge>;
    const now = new Date();
    const start = heroForm.fecha_inicio ? new Date(heroForm.fecha_inicio) : null;
    const end = heroForm.fecha_fin ? new Date(heroForm.fecha_fin) : null;
    if (start && now < start) return <Badge variant="warning">Programado</Badge>;
    if (end && now > end) return <Badge variant="danger">Expirado</Badge>;
    return <Badge variant="success">Activo en Rango</Badge>;
  };

  const sqlCode = `CREATE TABLE IF NOT EXISTS public.anuncios (
  id SERIAL PRIMARY KEY,
  texto TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT true,
  link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(sqlCode);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200/80 shadow-xs h-full flex flex-col overflow-hidden text-left">
      {/* Header + Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-zinc-900" />
            Anuncios y Hero Estacional
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Administrá la franja de anuncios y activá el Hero festivo estacional sin modificar el diseño original.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('announcements')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'announcements'
                  ? 'bg-zinc-950 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              Anuncios
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('seasonal-hero')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'seasonal-hero'
                  ? 'bg-zinc-950 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              Hero Estacional
            </button>
          </div>

          <button
            type="button"
            onClick={activeTab === 'announcements' ? refreshAnnouncements : refreshHeroConfig}
            disabled={activeTab === 'announcements' ? loading : heroLoading}
            className="p-2 text-gray-500 hover:text-black hover:bg-gray-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            title="Recargar datos"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                (activeTab === 'announcements' ? loading : heroLoading) ? 'animate-spin' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* TAB 1: ANUNCIOS */}
      {activeTab === 'announcements' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto lg:overflow-hidden min-h-0">
          {/* Left Side: Create / Fallback info */}
          <div className="space-y-6 overflow-y-auto pr-2">
            {usingFallback && (
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs space-y-3">
                <div className="flex items-center gap-2 text-amber-800 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>Modo Local Activo (Local Storage)</span>
                </div>
                <p className="text-amber-700 leading-relaxed">
                  La tabla de base de datos `anuncios` no está creada en Supabase. Los anuncios se guardan de forma local en tu navegador.
                </p>
                <div className="space-y-1.5">
                  <span className="font-bold text-gray-700 block">
                    Ejecutá este SQL en Supabase para sincronizar:
                  </span>
                  <div className="relative bg-gray-900 text-gray-300 font-mono text-[9px] p-2.5 rounded-lg overflow-x-auto pr-10">
                    <pre>{sqlCode}</pre>
                    <button
                      type="button"
                      onClick={copyToClipboard}
                      className="absolute top-2 right-2 p-1 bg-gray-800 hover:bg-gray-700 rounded text-gray-400 hover:text-white transition-colors"
                      title="Copiar código SQL"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-gray-50/50 border border-gray-150 p-5 rounded-2xl">
              <h3 className="font-bold text-gray-900 text-xs uppercase tracking-wide mb-4">
                Nuevo Anuncio
              </h3>

              <form onSubmit={handleCreate} className="space-y-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-gray-800">Texto del Anuncio *</label>
                  <textarea
                    required
                    rows="3"
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-gray-200 focus:ring-2 focus:ring-zinc-800/20 focus:border-zinc-800 focus:outline-none transition-all text-xs bg-white text-gray-800 font-medium placeholder-gray-400 resize-none"
                    placeholder="Ej: 15% OFF abonando con transferencia bancaria"
                  />
                </div>

                <Input
                  label="Enlace del Anuncio (Opcional)"
                  className="rounded-md text-xs font-semibold"
                  value={newLink}
                  onChange={(e) => setNewLink(e.target.value)}
                  placeholder="Ej: #promociones o https://..."
                />

                <Button
                  type="submit"
                  className="w-full text-xs py-2.5 rounded-md flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Crear Anuncio
                </Button>
              </form>
            </div>
          </div>

          {/* Right Side: List and state management */}
          <div className="lg:col-span-2 flex flex-col lg:overflow-hidden min-h-[300px] lg:min-h-0">
            <h3 className="font-bold text-gray-900 text-xs uppercase tracking-wide mb-4 shrink-0">
              Listado de Anuncios ({announcements.length})
            </h3>

            <div className="flex-1 overflow-y-auto min-h-0 divide-y divide-gray-100 pr-1">
              {loading ? (
                <div className="flex justify-center items-center py-10">
                  <span className="text-xs font-bold text-gray-400 animate-pulse">
                    Cargando anuncios...
                  </span>
                </div>
              ) : announcements.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-400">
                  <Megaphone className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                  <p className="text-xs font-bold">No hay anuncios configurados</p>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Creá un anuncio en la sección izquierda para empezar.
                  </p>
                </div>
              ) : (
                announcements.map((ann) => (
                  <div key={ann.id} className="py-4 flex items-center justify-between gap-4 group">
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-xs font-bold text-gray-900 break-words leading-relaxed ${
                          !ann.activo ? 'opacity-40 line-through' : ''
                        }`}
                      >
                        {ann.texto}
                      </p>
                      {ann.link && ann.link !== '#' && (
                        <span className="text-[10px] text-green-600 font-medium truncate block mt-0.5">
                          Link: {ann.link}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="hidden sm:block">
                        {ann.activo ? (
                          <Badge variant="success">Activo</Badge>
                        ) : (
                          <Badge variant="neutral">Inactivo</Badge>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(ann.id, ann.activo)}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          ann.activo
                            ? 'text-green-600 hover:bg-green-50'
                            : 'text-gray-400 hover:bg-gray-150'
                        }`}
                        title={ann.activo ? 'Desactivar anuncio' : 'Activar anuncio'}
                      >
                        {ann.activo ? (
                          <ToggleRight className="w-6 h-6" />
                        ) : (
                          <ToggleLeft className="w-6 h-6" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(ann.id)}
                        className="p-1.5 text-gray-400 hover:text-red-650 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        title="Eliminar anuncio"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HERO ESTACIONAL */}
      {activeTab === 'seasonal-hero' && (
        <div className="flex-1 overflow-y-auto pr-1 space-y-6">
          {heroTableMissing && (
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <span className="font-bold block mb-1">
                  Tabla `configuracion_hero_estacional` pendiente en Supabase
                </span>
                <p className="text-amber-700 leading-relaxed">
                  Ejecutá el archivo `supabase/migrations/seasonal_hero.sql` en el SQL Editor de Supabase para habilitar el guardado y activación del Hero estacional.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSaveSeasonalHero} className="space-y-6">
            {/* Master Toggle */}
            <div className="bg-gray-50/80 p-5 rounded-2xl border border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-gray-900 text-sm">
                    Estado del Hero Estacional
                  </span>
                  {getHeroStatusBadge()}
                </div>
                <p className="text-xs text-gray-500 max-w-xl leading-relaxed">
                  Cuando está activado, reemplaza el Hero principal por encima de la franja de anuncios con el diseño de temporada. Al desactivarlo, vuelve inmediatamente al Hero original sin modificarlo.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={heroForm.activo}
                  disabled={heroSaving || heroLoading}
                  onChange={(e) => handleToggleHeroActive(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none rounded-full peer peer-disabled:opacity-60 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-emerald-600" />
                <span className="ml-3 text-xs font-bold text-gray-800">
                  {heroSaving
                    ? 'Guardando...'
                    : heroForm.activo
                      ? 'Activado'
                      : 'Desactivado'}
                </span>
              </label>
            </div>

            {heroFormError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700">
                {heroFormError}
              </div>
            )}

            {heroSavedMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                Configuración del Hero Estacional guardada correctamente.
              </div>
            )}

            {/* Season selector & texts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-2xl border border-gray-200">
              <div>
                <label className="text-xs font-bold text-gray-800 mb-1.5 block">
                  Temporada / Diseño *
                </label>
                <select
                  value={heroForm.tema}
                  onChange={(e) => handleThemeSelect(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-zinc-800/20 focus:border-zinc-800 transition-all cursor-pointer text-gray-800 font-semibold"
                >
                  {SEASONAL_THEMES.map((theme) => (
                    <option key={theme.id} value={theme.id} disabled={!theme.available}>
                      {theme.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-400 mt-1.5">
                  Las estaciones restantes quedan preparadas en la base de datos para agregar sus diseños a futuro.
                </p>
              </div>

              <div className="flex flex-col justify-center">
                <label className="flex items-center gap-3 p-4 rounded-2xl border border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={heroForm.efectos_activos}
                    onChange={(e) =>
                      setHeroForm((prev) => ({
                        ...prev,
                        efectos_activos: e.target.checked
                      }))
                    }
                    className="w-4 h-4 text-zinc-950 rounded cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-gray-900 block">
                      Efecto de nieve liviano en el Hero
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Animación CSS pura confinada solo al Hero (respeta ahorro de movimiento).
                    </span>
                  </div>
                </label>
              </div>

              <Input
                label="Etiqueta superior"
                value={heroForm.etiqueta}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, etiqueta: e.target.value }))
                }
                maxLength={80}
                placeholder="Especial Fiestas de Fin de Año"
              />

              <Input
                label="Título principal"
                value={heroForm.titulo}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, titulo: e.target.value }))
                }
                maxLength={80}
                placeholder="Felices Fiestas"
              />

              <div className="md:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-bold text-gray-800">Subtítulo descriptivo</label>
                <textarea
                  rows="2"
                  maxLength={220}
                  value={heroForm.subtitulo}
                  onChange={(e) =>
                    setHeroForm((prev) => ({ ...prev, subtitulo: e.target.value }))
                  }
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-zinc-800/20 focus:border-zinc-800 focus:outline-none transition-all text-sm bg-white text-gray-800 resize-none"
                  placeholder="Descubrí regalos, sets de maquillaje, manicura y accesorios pensados para celebrar esta temporada."
                />
              </div>

              {/* Scheduling Mode */}
              <div className="md:col-span-2 border-t border-gray-150 pt-5 space-y-4">
                <label className="text-xs font-bold text-gray-800 block">
                  Modalidad de activación
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    onClick={() =>
                      setHeroForm((prev) => ({ ...prev, con_fechas: false }))
                    }
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      !heroForm.con_fechas
                        ? 'border-zinc-950 bg-zinc-950/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-gray-900 mb-1">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          !heroForm.con_fechas
                            ? 'border-zinc-950 bg-zinc-950'
                            : 'border-gray-400'
                        }`}
                      >
                        {!heroForm.con_fechas && (
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      Manual / Permanente
                    </div>
                    <p className="text-xxs text-gray-500 ml-5.5">
                      Se muestra mientras el interruptor esté encendido y se quita al apagarlo.
                    </p>
                  </div>

                  <div
                    onClick={() =>
                      setHeroForm((prev) => ({ ...prev, con_fechas: true }))
                    }
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      heroForm.con_fechas
                        ? 'border-zinc-950 bg-zinc-950/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-gray-900 mb-1">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          heroForm.con_fechas
                            ? 'border-zinc-950 bg-zinc-950'
                            : 'border-gray-400'
                        }`}
                      >
                        {heroForm.con_fechas && (
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      Automático por Rango de Fechas
                    </div>
                    <p className="text-xxs text-gray-500 ml-5.5">
                      Se activa y vuelve automáticamente al Hero original según las fechas definidas.
                    </p>
                  </div>
                </div>

                {heroForm.con_fechas && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <div>
                      <label className="text-xs font-bold text-gray-800 mb-1.5 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-500" />
                        Fecha y Hora de Inicio *
                      </label>
                      <input
                        type="datetime-local"
                        value={heroForm.fecha_inicio}
                        onChange={(e) =>
                          setHeroForm((prev) => ({
                            ...prev,
                            fecha_inicio: e.target.value
                          }))
                        }
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-zinc-800 text-gray-800 font-semibold"
                        required={heroForm.con_fechas}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-800 mb-1.5 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-500" />
                        Fecha y Hora de Fin *
                      </label>
                      <input
                        type="datetime-local"
                        value={heroForm.fecha_fin}
                        onChange={(e) =>
                          setHeroForm((prev) => ({
                            ...prev,
                            fecha_fin: e.target.value
                          }))
                        }
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-zinc-800 text-gray-800 font-semibold"
                        required={heroForm.con_fechas}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {heroFormError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700">
                {heroFormError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <div className="text-xs text-gray-500">
                {heroSavedMsg && (
                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    Configuración del Hero Estacional guardada correctamente.
                  </span>
                )}
              </div>

              <Button
                type="submit"
                disabled={heroSaving || heroLoading}
                className="gap-2 px-8 py-3 w-full sm:w-auto text-xs"
              >
                <Save className="w-4 h-4" />
                {heroSaving ? 'Guardando...' : 'Guardar Configuración'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!annToDelete}
        onClose={() => setAnnToDelete(null)}
        onConfirm={confirmDeleteAction}
        title="¿Eliminar Anuncio?"
        description="¿Estás seguro de que deseas eliminar este anuncio? Esta acción no se puede deshacer."
        type="danger"
        confirmText="Eliminar"
        cancelText="Cancelar"
      />
    </div>
  );
}
