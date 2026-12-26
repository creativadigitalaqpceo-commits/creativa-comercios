import React, { useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import { Customer, CustomerSegment } from '../../types/saas';
import { saveCustomerToSupabase } from '../../services/supabase';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Award,
  Calendar,
  Clock,
  Sparkles,
  MessageSquare,
  DollarSign,
  TrendingUp,
  Tag,
  ChevronRight,
  ShieldAlert,
  ArrowLeft,
} from 'lucide-react';

export const CrmModule: React.FC = () => {
  const { customers, interactions, addCustomer, addInteraction, addToast, hasPermission, currentUser } = useSaas();

  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<string>('todos');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(customers[0]?.id || null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [showAddInteractionModal, setShowAddInteractionModal] = useState(false);

  // New customer form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSource, setNewSource] = useState<'WhatsApp' | 'Catálogo' | 'Local' | 'Instagram'>('WhatsApp');
  const [newTags, setNewTags] = useState('Interesado en Moda');

  // New interaction form
  const [interactionType, setInteractionType] = useState<'consulta' | 'venta' | 'cita' | 'reclamo' | 'whatsapp'>('whatsapp');
  const [interactionTitle, setInteractionTitle] = useState('');
  const [interactionDesc, setInteractionDesc] = useState('');

  const canViewFullCrm = hasPermission('ver_crm_completo');

  if (!canViewFullCrm) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-3">
        <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Acceso Restringido por RBAC</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          El rol actual (<span className="font-semibold text-slate-800">{currentUser.role}</span>) no tiene permisos
          para "Ver CRM completo" según la matriz de seguridad del sistema. Cambia a <span className="font-semibold text-indigo-600">Tenant Owner</span> o <span className="font-semibold text-indigo-600">Tenant Admin</span> en la barra superior.
        </p>
      </div>
    );
  }

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      c.email.toLowerCase().includes(search.toLowerCase());
    const matchesSeg = segmentFilter === 'todos' || c.segment === segmentFilter;
    return matchesSearch && matchesSeg;
  });

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || filteredCustomers[0];
  const customerInteractions = selectedCustomer
    ? interactions.filter((i) => i.customerId === selectedCustomer.id)
    : [];

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    addCustomer({
      name: newName,
      phone: newPhone || '+51 900 000 000',
      email: newEmail || `${newName.toLowerCase().replace(/\s+/g, '.')}@cliente.pe`,
      source: newSource,
      segment: 'Nuevo',
      tags: newTags.split(',').map((t) => t.trim()),
    });

    setShowAddCustomerModal(false);
    setNewName('');
    setNewPhone('');
    setNewEmail('');
  };

  const handleAddInteraction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !interactionTitle.trim()) return;

    addInteraction(selectedCustomer.id, {
      type: interactionType,
      title: interactionTitle,
      description: interactionDesc,
    });

    setShowAddInteractionModal(false);
    setInteractionTitle('');
    setInteractionDesc('');
  };

  const getSegmentBadge = (segment: CustomerSegment) => {
    switch (segment) {
      case 'VIP':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center space-x-1">
            <Award className="w-3 h-3 text-amber-600" />
            <span>VIP (S/ 600+ LTV)</span>
          </span>
        );
      case 'Recurrente':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
            Recurrente
          </span>
        );
      case 'Nuevo':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            Nuevo
          </span>
        );
      case 'En Riesgo':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
            En Riesgo (&gt;45d)
          </span>
        );
    }
  };

  // Kanban pipeline columns based on customer segments
  const pipelineColumns: CustomerSegment[] = ['Nuevo', 'Recurrente', 'VIP', 'En Riesgo'];

  // Count customers per segment for column headers
  const countsBySegment: Record<string, number> = pipelineColumns.reduce(
    (acc, seg) => ({ ...acc, [seg]: customers.filter((c) => c.segment === seg).length }),
    {} as Record<string, number>,
  );

  // Change the segment of a customer when dropping onto another column
  const handleDropSegment = async (draggedId: string, targetSegment: CustomerSegment) => {
    const draggedCustomer = customers.find((c) => c.id === draggedId);
    if (!draggedCustomer || draggedCustomer.segment === targetSegment) return;

    const updatedCustomer: Customer = { ...draggedCustomer, segment: targetSegment };
    const res = await saveCustomerToSupabase(updatedCustomer);
    if (!res.success) {
      addToast('warning', 'No se pudo actualizar segmento', res.error || 'Inténtalo de nuevo.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">👥</span>
            <h1 className="text-xl font-bold text-slate-900">Módulo CRM & Fichas de Cliente</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
              LTV Dinámico + Segmentación Automática
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Historial omnicanal unificado: pedidos entregados, mensajes de WhatsApp, citas presenciales y cambios de segmento vía Event Bus.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowAddCustomerModal(true)}
            className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Cliente</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Customer List on Left, Timeline on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Kanban Pipeline (4 cols) */}
        <div className={`${mobileView === 'detail' ? 'hidden lg:block' : 'block'} lg:col-span-4 space-y-4`}>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por nombre, teléfono o email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* Kanban Pipeline Columns */}
            <div className="grid grid-cols-4 gap-3 space-y-4">
              {pipelineColumns.map((seg) => {
                const colCustomers = customers.filter((c) => c.segment === seg);
                const colConfig: Record<string, { icon: string; color: string }> = {
                  Nuevo: { icon: '🎯', color: 'border-emerald-200 bg-emerald-50' },
                  Recurrente: { icon: '🔄', color: 'border-indigo-200 bg-indigo-50' },
                  VIP: { icon: '💎', color: 'border-amber-200 bg-amber-50' },
                  'En Riesgo': { icon: '🚨', color: 'border-rose-200 bg-rose-50' },
                };
                const cfg = colConfig[seg] || colConfig['Nuevo'];
                return (
                  <div
                    key={seg}
                    className={`rounded-xl border p-2 space-y-2 ${cfg.color}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData('text/plain');
                      if (draggedId) handleDropSegment(draggedId, seg);
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {cfg.icon} {seg}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 bg-slate-200 px-2 py-0.5 rounded-full">
                        {colCustomers.length}
                      </span>
                    </div>
                    <div className="space-y-1 min-h-[200px]">
                      {colCustomers.map((cust) => (
                        <div
                          key={cust.id}
                          className={`p-2 rounded-lg border cursor-pointer transition flex items-center justify-between ${
                            selectedCustomer?.id === cust.id
                              ? 'border-indigo-500 bg-indigo-50/50 shadow-xs'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                          onClick={() => {
                            setSelectedCustomerId(cust.id);
                            setMobileView('detail');
                          }}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', cust.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-xs text-slate-900 truncate block">
                              {cust.name}
                            </span>
                            <div className="text-[10px] text-slate-400 flex items-center space-x-1 font-mono mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{cust.phone}</span>
                            </div>
                          </div>
                          <div className="text-[10px] font-bold text-slate-700 tabular-nums">
                            S/ {cust.totalSpent.toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Customer Details & Interaction Timeline (8 cols) */}
        <div className={`${mobileView === 'list' ? 'hidden lg:block' : 'block'} lg:col-span-8`}>
          {selectedCustomer ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-5">
              {/* Mobile Back to List Button */}
              <button
                onClick={() => setMobileView('list')}
                className="lg:hidden flex items-center space-x-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 pb-2 border-b border-slate-100 w-full"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>← Volver a lista de clientes</span>
              </button>

              {/* Customer Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-lg font-bold text-slate-900">{selectedCustomer.name}</h2>
                    {getSegmentBadge(selectedCustomer.segment)}
                  </div>
                  <div className="flex items-center space-x-3 text-xs text-slate-500 mt-1">
                    <span className="flex items-center space-x-1">
                      <Phone className="w-3 h-3 text-emerald-500" />
                      <span>{selectedCustomer.phone}</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center space-x-1">
                      <Mail className="w-3 h-3 text-sky-500" />
                      <span>{selectedCustomer.email}</span>
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setShowAddInteractionModal(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Registrar Interacción</span>
                </button>
              </div>

              {/* LTV & Metrics Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500">LTV (Total Gastado)</div>
                  <div className="text-base font-extrabold text-indigo-600 mt-0.5">
                    S/ {selectedCustomer.totalSpent.toFixed(2)}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500">Total Pedidos</div>
                  <div className="text-base font-extrabold text-slate-900 mt-0.5">
                    {selectedCustomer.totalOrders}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500">Canal de Captación</div>
                  <div className="text-xs font-bold text-slate-800 mt-1 flex items-center space-x-1">
                    <MessageSquare className="w-3 h-3 text-emerald-600" />
                    <span>{selectedCustomer.source}</span>
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">
                  Etiquetas de Interés:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCustomer.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Timeline */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                    Línea de Tiempo de Interacciones ({customerInteractions.length})
                  </h3>
                  <span className="text-[10px] text-slate-400">Escucha eventos de Pedidos y Agenda</span>
                </div>

                <div className="space-y-3 relative before:absolute before:inset-0 before:left-3 before:w-0.5 before:bg-slate-200">
                  {customerInteractions.length === 0 ? (
                    <div className="text-xs text-slate-400 py-4 text-center">
                      No hay interacciones registradas aún.
                    </div>
                  ) : (
                    customerInteractions.map((inter) => (
                      <div key={inter.id} className="relative pl-7 text-xs">
                        <div className="absolute left-1.5 top-1 w-3 h-3 rounded-full bg-indigo-600 ring-4 ring-white" />
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">{inter.title}</span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(inter.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1 text-[11px] leading-relaxed">
                            {inter.description}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
              Selecciona un cliente para visualizar su ficha 360°.
            </div>
          )}
        </div>
      </div>

      {/* Add Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Nuevo Cliente CRM</h2>
              <button
                onClick={() => setShowAddCustomerModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Daniel Benavides"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Teléfono (WhatsApp)</label>
                <input
                  type="text"
                  placeholder="+51 988 776 554"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  placeholder="cliente@correo.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Canal de Origen</label>
                <select
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Catálogo">Catálogo Público</option>
                  <option value="Local">Local / Showroom</option>
                  <option value="Instagram">Instagram / Redes</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Etiquetas (separadas por coma)</label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
                >
                  Guardar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Interaction Modal */}
      {showAddInteractionModal && selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                Registrar Interacción con {selectedCustomer.name}
              </h2>
              <button
                onClick={() => setShowAddInteractionModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddInteraction} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo de Interacción</label>
                <select
                  value={interactionType}
                  onChange={(e) => setInteractionType(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  <option value="whatsapp">Consulta por WhatsApp</option>
                  <option value="cita">Cita / Asesoría Presencial</option>
                  <option value="venta">Venta Mostrador</option>
                  <option value="consulta">Pregunta General</option>
                  <option value="reclamo">Seguimiento / Reclamo</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Título Resumen</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Acordó visita al showroom para probar modelos"
                  value={interactionTitle}
                  onChange={(e) => setInteractionTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notas Detalladas</label>
                <textarea
                  rows={3}
                  value={interactionDesc}
                  onChange={(e) => setInteractionDesc(e.target.value)}
                  placeholder="Detalles de la conversación..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddInteractionModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold shadow-xs"
                >
                  Registrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
