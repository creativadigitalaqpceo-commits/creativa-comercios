import React, { useState, useEffect } from 'react';
import { useSaas } from '../../context/SaasContext';
import { Appointment, AppointmentStatus } from '../../types/saas';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  User,
  Phone,
  CheckCircle,
  XCircle,
  AlertOctagon,
  ChevronRight,
  Sparkles,
  MapPin,
  CalendarCheck2,
} from 'lucide-react';

export const AgendaModule: React.FC = () => {
  const { appointments, customers, createAppointment, updateAppointmentStatus, hasPermission } = useSaas();

  const [dateFilter, setDateFilter] = useState('');
  const [showNewAptModal, setShowNewAptModal] = useState(false);

  // New appointment form
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || '');
  const [serviceType, setServiceType] = useState('Asesoría de Estilo & Vestuario');
  const [aptDate, setAptDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [aptTime, setAptTime] = useState('16:00');
  const [staff, setStaff] = useState('Valeria Rossi');
  const [notes, setNotes] = useState('Prueba de prendas y combinación con accesorios.');

  useEffect(() => {
    if (customers.length > 0 && !customers.some((c) => c.id === selectedCustomerId)) {
      setSelectedCustomerId(customers[0].id);
    }
  }, [customers, selectedCustomerId]);

  const filteredAppointments = appointments.filter((a) => {
    if (!dateFilter) return true;
    return a.date === dateFilter;
  });

  const handleCreateAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    const customer = customers.find((c) => c.id === selectedCustomerId);
    if (!customer) return;

    createAppointment({
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      serviceType,
      date: aptDate,
      time: aptTime,
      durationMinutes: 30,
      status: 'agendada',
      staffAssigned: staff,
      notes,
    });

    setShowNewAptModal(false);
  };

  const getStatusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case 'agendada':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
            Agendada
          </span>
        );
      case 'confirmada':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            Confirmada
          </span>
        );
      case 'realizada':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Realizada
          </span>
        );
      case 'no_show':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            No Asistió (No-Show)
          </span>
        );
      case 'cancelada':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            Cancelada
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">📅</span>
            <h1 className="text-xl font-bold text-slate-900">Módulo Agenda & Citas</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
              Cálculo Intensivo + Cache Diario
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Turnos presenciales en showroom, retiro en tienda y asesorías. Emite eventos a CRM y Notificaciones automáticas.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {hasPermission('gestionar_agenda') && (
            <button
              onClick={() => setShowNewAptModal(true)}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Agendar Turno</span>
            </button>
          )}
        </div>
      </div>

      {/* Date Bar & View Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200">
        <div className="flex items-center space-x-2">
          <CalendarIcon className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold text-slate-800">Fecha del Calendario:</span>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            onClick={() => setDateFilter('')}
            className="text-xs text-indigo-600 hover:underline font-medium ml-1"
          >
            Ver Todas
          </button>
        </div>

        <div className="text-xs text-slate-500">
          Mostrando <strong className="text-slate-900">{filteredAppointments.length} citas</strong> para esta vista
        </div>
      </div>

      {/* Appointments Timeline / Cards */}
      <div className="space-y-3">
        {filteredAppointments.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
            No hay citas registradas para la fecha seleccionada.
          </div>
        ) : (
          filteredAppointments.map((apt) => (
            <div
              key={apt.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs hover:border-indigo-200 transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex flex-col items-center justify-center text-indigo-700 shrink-0">
                    <Clock className="w-4 h-4" />
                    <span className="text-[11px] font-bold font-mono mt-0.5">{apt.time}</span>
                  </div>

                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-bold text-sm text-slate-900">{apt.serviceType}</h3>
                      {getStatusBadge(apt.status)}
                    </div>
                    <div className="flex items-center space-x-2 text-xs text-slate-500 mt-1">
                      <span className="font-medium text-slate-800 flex items-center space-x-1">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>{apt.customerName}</span>
                      </span>
                      <span>•</span>
                      <span className="font-mono flex items-center space-x-1">
                        <Phone className="w-3 h-3 text-emerald-500" />
                        <span>{apt.customerPhone}</span>
                      </span>
                      <span>•</span>
                      <span>Fecha: {apt.date} ({apt.durationMinutes} min)</span>
                    </div>
                  </div>
                </div>

                <div className="text-right text-xs">
                  <div className="font-semibold text-slate-700">Atendido por:</div>
                  <div className="text-indigo-600 font-bold">{apt.staffAssigned}</div>
                </div>
              </div>

              {apt.notes && (
                <div className="py-2.5 text-xs text-slate-600 bg-slate-50/70 px-3 rounded-xl mt-2">
                  <span className="font-semibold text-slate-700">Notas: </span>
                  {apt.notes}
                </div>
              )}

              {/* Action Buttons for Agenda Lifecycle */}
              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-[11px] text-slate-400">
                  {apt.status === 'agendada' && 'Emite recordatorio 24h antes por WhatsApp.'}
                  {apt.status === 'confirmada' && 'Cliente confirmó su asistencia por mensaje.'}
                  {apt.status === 'realizada' && 'Registrado en CRM: Cita concretada con éxito.'}
                  {apt.status === 'no_show' && 'Registrado en CRM: Cliente ausente.'}
                </div>

                <div className="flex items-center space-x-2">
                  {apt.status === 'agendada' && (
                    <button
                      onClick={() => updateAppointmentStatus(apt.id, 'confirmada')}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold transition"
                    >
                      Confirmar Asistencia
                    </button>
                  )}

                  {(apt.status === 'agendada' || apt.status === 'confirmada') && (
                    <>
                      <button
                        onClick={() => updateAppointmentStatus(apt.id, 'realizada')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs flex items-center space-x-1 transition"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Marcar Realizada</span>
                      </button>

                      <button
                        onClick={() => updateAppointmentStatus(apt.id, 'no_show')}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 font-medium transition"
                      >
                        No Asistió (No-Show)
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* New Appointment Modal */}
      {showNewAptModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Agendar Turno o Cita Comercial</h2>
              <button
                onClick={() => setShowNewAptModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAppointment} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cliente</label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo de Servicio</label>
                <select
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  <option value="Asesoría de Estilo & Vestuario">Asesoría de Estilo & Vestuario</option>
                  <option value="Retiro en Tienda & Ajuste Express">Retiro en Tienda & Ajuste Express</option>
                  <option value="Prueba VIP de Nueva Colección">Prueba VIP de Nueva Colección</option>
                  <option value="Medición de Tallas & Sastrería">Medición de Tallas & Sastrería</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha</label>
                  <input
                    type="date"
                    required
                    value={aptDate}
                    onChange={(e) => setAptDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hora</label>
                  <input
                    type="time"
                    required
                    value={aptTime}
                    onChange={(e) => setAptTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Personal Asignado</label>
                <input
                  type="text"
                  value={staff}
                  onChange={(e) => setStaff(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notas / Preferencias</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAptModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
                >
                  Confirmar y Emitir Evento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
