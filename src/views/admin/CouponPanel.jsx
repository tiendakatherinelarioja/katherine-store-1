import React, { useState, useEffect } from 'react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import { Tag, Plus, Trash2, Ticket, ChevronLeft, ChevronRight, Globe, Calendar, Check, Save, AlertCircle, Sparkles } from 'lucide-react';
import { useCoupons } from '../../hooks/useCoupons';
import { useWebDiscount } from '../../hooks/useWebDiscount';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

export default function CouponPanel() {
  const { coupons, loading: couponsLoading, addCoupon, deleteCoupon } = useCoupons();
  const {
    config: webDiscountConfig,
    loading: webDiscountLoading,
    updateConfig: updateWebDiscountConfig,
    isDiscountActive
  } = useWebDiscount();

  const [activeTab, setActiveTab] = useState('web-discount'); // 'web-discount' | 'coupons'

  // Web Discount Form State
  const [webDiscountState, setWebDiscountState] = useState({
    activo: false,
    tipo: 'porcentaje',
    valor: 10,
    titulo: 'Descuento Exclusivo Compra Web',
    descripcion: 'Descuento aplicado en el total del pedido por comprar en la web.',
    con_fechas: false,
    fecha_inicio: '',
    fecha_fin: ''
  });

  const [webDiscountSavedMessage, setWebDiscountSavedMessage] = useState(false);
  const [webDiscountSaving, setWebDiscountSaving] = useState(false);

  // Sync state when config loads
  useEffect(() => {
    if (webDiscountConfig) {
      setWebDiscountState({
        activo: Boolean(webDiscountConfig.activo),
        tipo: webDiscountConfig.tipo || 'porcentaje',
        valor: webDiscountConfig.valor !== undefined ? webDiscountConfig.valor : 10,
        titulo: webDiscountConfig.titulo || 'Descuento Exclusivo Compra Web',
        descripcion: webDiscountConfig.descripcion || '',
        con_fechas: Boolean(webDiscountConfig.con_fechas),
        fecha_inicio: webDiscountConfig.fecha_inicio ? webDiscountConfig.fecha_inicio.substring(0, 16) : '',
        fecha_fin: webDiscountConfig.fecha_fin ? webDiscountConfig.fecha_fin.substring(0, 16) : ''
      });
    }
  }, [webDiscountConfig]);

  const handleSaveWebDiscount = async (e) => {
    e.preventDefault();
    setWebDiscountSaving(true);
    setWebDiscountSavedMessage(false);

    const val = parseFloat(webDiscountState.valor);
    if (isNaN(val) || val <= 0) {
      alert('Por favor ingresa un valor de descuento válido mayor a 0.');
      setWebDiscountSaving(false);
      return;
    }

    if (webDiscountState.tipo === 'porcentaje' && val > 100) {
      alert('El porcentaje no puede ser mayor al 100%.');
      setWebDiscountSaving(false);
      return;
    }

    if (webDiscountState.con_fechas) {
      if (!webDiscountState.fecha_inicio || !webDiscountState.fecha_fin) {
        alert('Si seleccionas rango de fechas, debes especificar fecha de inicio y fin.');
        setWebDiscountSaving(false);
        return;
      }
      if (new Date(webDiscountState.fecha_inicio) >= new Date(webDiscountState.fecha_fin)) {
        alert('La fecha de fin debe ser posterior a la fecha de inicio.');
        setWebDiscountSaving(false);
        return;
      }
    }

    const payload = {
      ...webDiscountState,
      valor: val,
      fecha_inicio: webDiscountState.con_fechas ? new Date(webDiscountState.fecha_inicio).toISOString() : null,
      fecha_fin: webDiscountState.con_fechas ? new Date(webDiscountState.fecha_fin).toISOString() : null
    };

    const res = await updateWebDiscountConfig(payload);
    setWebDiscountSaving(false);
    if (res.success) {
      setWebDiscountSavedMessage(true);
      setTimeout(() => setWebDiscountSavedMessage(false), 4000);
    } else {
      alert('Error al guardar: ' + res.error);
    }
  };

  // Coupons state
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState('porcentaje');
  const [newValue, setNewValue] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const handleAddCoupon = async (e) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    const val = parseFloat(newValue);

    if (!code || isNaN(val) || val <= 0) {
      alert('Por favor completa todos los campos con valores válidos.');
      return;
    }

    if (newType === 'porcentaje' && val > 100) {
      alert('El valor del porcentaje no puede exceder el 100%.');
      return;
    }

    const res = await addCoupon({ codigo: code, tipo: newType, valor: val });
    if (res.success) {
      setNewCode('');
      setNewValue('');
      setCurrentPage(1);
    }
  };

  const handleDeleteCoupon = async (id) => {
    const res = await deleteCoupon(id);
    if (res.success) {
      setDeletingId(null);
    }
  };

  const totalPages = Math.ceil(coupons.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedCoupons = coupons.slice(startIndex, startIndex + itemsPerPage);

  const getPromoStatusBadge = () => {
    if (!webDiscountState.activo) {
      return <Badge variant="neutral">Inactivo</Badge>;
    }
    if (!webDiscountState.con_fechas) {
      return <Badge variant="success">Activo Permanente</Badge>;
    }
    const now = new Date();
    const start = webDiscountState.fecha_inicio ? new Date(webDiscountState.fecha_inicio) : null;
    const end = webDiscountState.fecha_fin ? new Date(webDiscountState.fecha_fin) : null;

    if (start && now < start) {
      return <Badge variant="warning">Programado</Badge>;
    }
    if (end && now > end) {
      return <Badge variant="danger">Expirado</Badge>;
    }
    return <Badge variant="success">Activo en Rango</Badge>;
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200/80 shadow-xs h-full flex flex-col overflow-hidden text-left">
      
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-150 pb-5">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Ticket className="w-5 h-5 text-gray-700" />
            Descuentos y Promociones
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Configura el descuento general automático para compras web o gestiona cupones con código.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-gray-100 p-1 rounded-xl shrink-0">
          <button
            onClick={() => setActiveTab('web-discount')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'web-discount'
                ? 'bg-zinc-950 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Descuento Web Global
          </button>
          <button
            onClick={() => setActiveTab('coupons')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'coupons'
                ? 'bg-zinc-950 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            Cupones con Código
          </button>
        </div>
      </div>

      {/* TAB 1: WEB DISCOUNT AUTOMATIC GLOBAL */}
      {activeTab === 'web-discount' && (
        <div className="flex-1 overflow-y-auto pr-1 space-y-6">
          <form onSubmit={handleSaveWebDiscount} className="space-y-6">
            
            {/* Status Card and Toggle */}
            <div className="bg-gray-50/80 p-5 rounded-2xl border border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900 text-sm">Estado de la Promoción Web</span>
                  {getPromoStatusBadge()}
                </div>
                <p className="text-xs text-gray-500 max-w-xl leading-relaxed">
                  Al activarlo, se aplicará automáticamente este descuento a todos los pedidos realizados a través de la tienda web sin necesidad de ingresar un código.
                </p>
              </div>

              {/* Master Toggle Switch */}
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={webDiscountState.activo}
                  onChange={(e) => setWebDiscountState((prev) => ({ ...prev, activo: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-emerald-600"></div>
                <span className="ml-3 text-xs font-bold text-gray-800">
                  {webDiscountState.activo ? 'Activado' : 'Desactivado'}
                </span>
              </label>
            </div>

            {/* Main Config Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-2xl border border-gray-200">
              
              {/* Type and Value */}
              <div>
                <label className="text-xs font-bold text-gray-800 mb-1.5 block">Tipo de Descuento *</label>
                <select
                  value={webDiscountState.tipo}
                  onChange={(e) => setWebDiscountState((prev) => ({ ...prev, tipo: e.target.value }))}
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-zinc-800/20 focus:border-zinc-800 transition-all cursor-pointer text-gray-800 font-semibold"
                >
                  <option value="porcentaje">Porcentual (%) sobre el total del pedido</option>
                  <option value="fijo">Monto Fijo ($) de descuento directo</option>
                </select>
              </div>

              <div>
                <Input
                  label={`Valor del Descuento (${webDiscountState.tipo === 'porcentaje' ? '%' : '$'}) *`}
                  type="number"
                  step="0.01"
                  value={webDiscountState.valor}
                  onChange={(e) => setWebDiscountState((prev) => ({ ...prev, valor: e.target.value }))}
                  placeholder={webDiscountState.tipo === 'porcentaje' ? 'Ej: 10' : 'Ej: 2000'}
                  className="w-full text-sm bg-white font-bold"
                  required
                />
              </div>

              {/* Title / Description */}
              <div className="md:col-span-2">
                <Input
                  label="Título o Mensaje de la Promoción"
                  type="text"
                  value={webDiscountState.titulo}
                  onChange={(e) => setWebDiscountState((prev) => ({ ...prev, titulo: e.target.value }))}
                  placeholder="Ej: Descuento Exclusivo Compra Web"
                  className="w-full text-sm bg-white"
                />
              </div>

              {/* Scheduling Mode: Permanent vs Date Range */}
              <div className="md:col-span-2 border-t border-gray-150 pt-5 space-y-4">
                <label className="text-xs font-bold text-gray-800 block">Modalidad de Vigencia</label>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    onClick={() => setWebDiscountState((prev) => ({ ...prev, con_fechas: false }))}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      !webDiscountState.con_fechas
                        ? 'border-zinc-950 bg-zinc-950/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-gray-900 mb-1">
                      <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${!webDiscountState.con_fechas ? 'border-zinc-950 bg-zinc-950' : 'border-gray-400'}`}>
                        {!webDiscountState.con_fechas && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      Fijo / Permanente
                    </div>
                    <p className="text-xxs text-gray-500 ml-5.5">
                      Queda activo de forma continua hasta que decidas desactivarlo manualmente desde este panel.
                    </p>
                  </div>

                  <div
                    onClick={() => setWebDiscountState((prev) => ({ ...prev, con_fechas: true }))}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      webDiscountState.con_fechas
                        ? 'border-zinc-950 bg-zinc-950/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-gray-900 mb-1">
                      <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${webDiscountState.con_fechas ? 'border-zinc-950 bg-zinc-950' : 'border-gray-400'}`}>
                        {webDiscountState.con_fechas && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      Por Rango de Fechas
                    </div>
                    <p className="text-xxs text-gray-500 ml-5.5">
                      Se activa y desactiva automáticamente entre las fechas y horarios elegidos.
                    </p>
                  </div>
                </div>

                {/* Datepickers when con_fechas is true */}
                {webDiscountState.con_fechas && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200 mt-3 animate-fade-in">
                    <div>
                      <label className="text-xs font-bold text-gray-800 mb-1.5 block flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-500" />
                        Fecha y Hora de Inicio *
                      </label>
                      <input
                        type="datetime-local"
                        value={webDiscountState.fecha_inicio}
                        onChange={(e) => setWebDiscountState((prev) => ({ ...prev, fecha_inicio: e.target.value }))}
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-zinc-800 text-gray-800 font-semibold"
                        required={webDiscountState.con_fechas}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-800 mb-1.5 block flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-500" />
                        Fecha y Hora de Fin *
                      </label>
                      <input
                        type="datetime-local"
                        value={webDiscountState.fecha_fin}
                        onChange={(e) => setWebDiscountState((prev) => ({ ...prev, fecha_fin: e.target.value }))}
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-zinc-800 text-gray-800 font-semibold"
                        required={webDiscountState.con_fechas}
                      />
                    </div>
                  </div>
                )}
              </div>

            </div>

            {/* Save Buttons & Feedback */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <div className="text-xs text-gray-500">
                {webDiscountSavedMessage && (
                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 animate-fade-in">
                    <Check className="w-4 h-4" />
                    ¡Configuración guardada correctamente en Supabase!
                  </span>
                )}
              </div>

              <Button
                type="submit"
                disabled={webDiscountSaving || webDiscountLoading}
                className="gap-2 px-8 py-3 w-full sm:w-auto text-xs"
              >
                <Save className="w-4 h-4" />
                {webDiscountSaving ? 'Guardando...' : 'Guardar Configuración'}
              </Button>
            </div>

          </form>
        </div>
      )}

      {/* TAB 2: COUPONS WITH CODE (PREVIOUS FUNCTIONALITY PRESERVED) */}
      {activeTab === 'coupons' && (
        <div className="flex-1 flex flex-col min-h-0">
          
          {/* Form: Add Coupon */}
          <form onSubmit={handleAddCoupon} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 bg-gray-50/50 p-4 rounded-xl border border-gray-150 items-end">
            <div>
              <Input
                label="Código de Cupón *"
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Ej: KATHERINE15"
                className="w-full text-xs bg-white uppercase font-bold"
                disabled={couponsLoading}
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-800 mb-1.5 block">Tipo de Descuento *</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-zinc-800/20 focus:border-zinc-800 transition-all cursor-pointer text-gray-800 font-semibold"
              >
                <option value="porcentaje">Porcentual (%)</option>
                <option value="fijo">Monto Fijo ($)</option>
              </select>
            </div>

            <div>
              <Input
                label="Valor del Descuento *"
                type="number"
                step="0.01"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder={newType === 'porcentaje' ? 'Ej: 15' : 'Ej: 1500'}
                className="w-full text-xs bg-white"
                disabled={couponsLoading}
                required
              />
            </div>

            <Button
              type="submit"
              className="gap-1.5 text-xs py-3 px-4 rounded-2xl justify-center w-full"
              disabled={couponsLoading || !newCode.trim() || !newValue}
            >
              <Plus className="w-4 h-4" />
              Crear Cupón
            </Button>
          </form>

          {/* Coupons Table List */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {couponsLoading && coupons.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <span className="text-xs text-gray-400 font-bold animate-pulse">Cargando cupones...</span>
              </div>
            ) : coupons.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-gray-200 rounded-xl text-gray-400 text-xs">
                No hay cupones registrados.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[500px]">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-400 font-bold text-xxs uppercase tracking-widest bg-gray-50/80">
                      <th className="p-3.5 pl-4 rounded-l-md">Código</th>
                      <th className="p-3.5">Tipo</th>
                      <th className="p-3.5">Valor</th>
                      <th className="p-3.5">Estado</th>
                      <th className="p-3.5 rounded-r-md text-right pr-4">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedCoupons.map((coupon) => (
                      <tr key={coupon.id} className="hover:bg-gray-50/40 transition-colors">
                        <td className="p-3.5 pl-4 font-bold text-gray-900 tracking-wider">
                          {coupon.codigo}
                        </td>
                        <td className="p-3.5">
                          <Badge variant="neutral">
                            {coupon.tipo === 'porcentaje' ? 'Porcentual' : 'Fijo'}
                          </Badge>
                        </td>
                        <td className="p-3.5 font-bold text-gray-800">
                          {coupon.tipo === 'porcentaje' ? `${coupon.valor}%` : `$${Math.round(parseFloat(coupon.valor))}`}
                        </td>
                        <td className="p-3.5">
                          <Badge variant={coupon.activo ? 'success' : 'danger'}>
                            {coupon.activo ? 'Activo' : 'Inactivo'}
                          </Badge>
                        </td>
                        <td className="p-3.5 text-right pr-4">
                          <button
                            onClick={() => setDeletingId(coupon.id)}
                            className="p-1.5 bg-red-50 text-red-500 hover:bg-red-100 border border-red-100 rounded-md transition-colors cursor-pointer"
                            title="Eliminar Cupón"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-100 pt-4 mt-4 shrink-0">
              <span className="text-xxs text-gray-400 font-bold uppercase tracking-wider">
                Página {currentPage} de {totalPages} ({coupons.length} cupones)
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className={`p-1.5 border rounded-lg transition-colors cursor-pointer ${
                    currentPage === 1
                      ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                      : 'border-gray-200 text-gray-650 hover:bg-gray-50'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className={`p-1.5 border rounded-lg transition-colors cursor-pointer ${
                    currentPage === totalPages
                      ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                      : 'border-gray-200 text-gray-650 hover:bg-gray-50'
                  }`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Delete Confirmation Modal */}
          <ConfirmDialog
            isOpen={!!deletingId}
            onClose={() => setDeletingId(null)}
            onConfirm={() => handleDeleteCoupon(deletingId)}
            title="¿Eliminar Cupón?"
            description="¿Estás seguro de que deseas eliminar este cupón? Los clientes ya no podrán usarlo en la tienda."
            type="danger"
            confirmText="Eliminar"
            cancelText="Cancelar"
          />

        </div>
      )}

    </div>
  );
}
