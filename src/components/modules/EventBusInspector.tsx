import React, { useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import { EVENT_CATALOG_DEFINITIONS } from '../../data/initialData';
import { EventType, BusEvent } from '../../types/saas';
import { eventBus } from '../../services/eventBus';
import {
  Network,
  Activity,
  Send,
  Radio,
  Layers,
  CheckCircle2,
  AlertOctagon,
  Copy,
  Filter,
  RefreshCw,
  Terminal,
  Zap,
} from 'lucide-react';

export const EventBusInspector: React.FC = () => {
  const { events, emitSystemEvent, activeTenant } = useSaas();

  const [filterType, setFilterType] = useState<string>('all');
  const [filterProducer, setFilterProducer] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<BusEvent | null>(events[0] || null);

  // Manual event emitter state
  const [manualEventType, setManualEventType] = useState<EventType>('catalogo.producto.visto');
  const [customPayloadJson, setCustomPayloadJson] = useState<string>(
    JSON.stringify(EVENT_CATALOG_DEFINITIONS['catalogo.producto.visto'].samplePayload, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  // DLQ view toggle
  const [showDLQ, setShowDLQ] = useState(false);
  const dlqItems = eventBus.getDLQ();

  const handleSelectEventType = (type: EventType) => {
    setManualEventType(type);
    const def = EVENT_CATALOG_DEFINITIONS[type];
    if (def) {
      setCustomPayloadJson(JSON.stringify(def.samplePayload, null, 2));
      setJsonError(null);
    }
  };

  const handleEmitManualEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(customPayloadJson);
      setJsonError(null);
      await emitSystemEvent(manualEventType, parsed);
    } catch (err: any) {
      setJsonError('Error de sintaxis JSON: ' + err.message);
    }
  };

  const filteredEvents = events.filter((ev) => {
    const matchesType = filterType === 'all' || ev.type === filterType;
    const matchesProducer = filterProducer === 'all' || ev.producer === filterProducer;
    return matchesType && matchesProducer;
  });

  const busStats = eventBus.getStats();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-900 text-white p-5 rounded-2xl shadow-lg border border-slate-800">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">📡</span>
            <h1 className="text-xl font-bold">Event Bus Central (Redis Streams)</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono">
              events:stream
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Arquitectura desacoplada basada en eventos según Especificación PDF (Páginas 5-10).
          </p>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
            <span className="text-slate-400">Throughput:</span>{' '}
            <strong className="text-emerald-400 font-mono">342 events/s</strong>
          </div>
          <div className="bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
            <span className="text-slate-400">DLQ Size:</span>{' '}
            <strong className="text-amber-400 font-mono">{dlqItems.length}</strong>
          </div>
        </div>
      </div>

      {/* Architecture Concept Callout from PDF */}
      <div className="bg-indigo-950/40 border border-indigo-800/60 p-4 rounded-2xl text-xs text-indigo-200 flex items-start space-x-3">
        <Terminal className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold text-white">
            "El Sistema Nervioso": Comunicación Asíncrona entre los 6 Módulos
          </div>
          <p className="text-indigo-300 text-[11px] leading-relaxed">
            Cada módulo emite eventos tipados con metadata (<code className="font-mono text-cyan-300">tenant_id</code>, <code className="font-mono text-cyan-300">user_id</code>, <code className="font-mono text-cyan-300">streamId</code>).
            Los grupos de consumidores (<code className="font-mono text-cyan-300">crm-consumer</code>, <code className="font-mono text-cyan-300">almacen-consumer</code>, <code className="font-mono text-cyan-300">analisis-consumer</code>)
            procesan las cargas en segundo plano, confirman con <code className="font-mono text-cyan-300">xack</code> y envían fallos a la Dead Letter Queue (<code className="font-mono text-cyan-300">events:dlq</code>).
          </p>
        </div>
      </div>

      {/* Main Grid: Stream on Left, Payload & Manual Emitter on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Events Stream (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <Radio className="w-4 h-4 text-emerald-500 animate-pulse" />
              <h2 className="text-sm font-bold text-slate-900">
                Flujo de Eventos en Tiempo Real ({filteredEvents.length})
              </h2>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowDLQ(!showDLQ)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  showDLQ ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                DLQ ({dlqItems.length})
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 text-xs">
            <span className="text-slate-400 font-semibold shrink-0">Productor:</span>
            {['all', 'catalogo', 'pedidos', 'crm', 'agenda', 'almacen', 'analisis'].map((prod) => (
              <button
                key={prod}
                onClick={() => setFilterProducer(prod)}
                className={`px-2.5 py-1 rounded-lg capitalize whitespace-nowrap transition ${
                  filterProducer === prod
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {prod === 'all' ? 'Todos' : prod}
              </button>
            ))}
          </div>

          {/* Stream List */}
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {filteredEvents.map((ev) => {
              const isSelected = selectedEvent?.id === ev.id;
              let badgeColor = 'bg-slate-100 text-slate-700';
              if (ev.producer === 'catalogo') badgeColor = 'bg-blue-100 text-blue-800 border-blue-200';
              if (ev.producer === 'pedidos') badgeColor = 'bg-amber-100 text-amber-800 border-amber-200';
              if (ev.producer === 'crm') badgeColor = 'bg-purple-100 text-purple-800 border-purple-200';
              if (ev.producer === 'agenda') badgeColor = 'bg-sky-100 text-sky-800 border-sky-200';
              if (ev.producer === 'almacen') badgeColor = 'bg-orange-100 text-orange-800 border-orange-200';
              if (ev.producer === 'analisis') badgeColor = 'bg-emerald-100 text-emerald-800 border-emerald-200';

              return (
                <div
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/50 shadow-xs ring-1 ring-indigo-500'
                      : 'border-slate-100 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${badgeColor}`}>
                        {ev.producer}
                      </span>
                      <span className="font-mono font-bold text-slate-900 truncate">{ev.type}</span>
                    </div>

                    <div className="text-[11px] text-slate-500 flex items-center space-x-2">
                      <span className="font-mono text-slate-400">StreamID: {ev.metadata.streamId}</span>
                      <span>•</span>
                      <span>Consumidores: {ev.consumers.join(', ')}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      ACK
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(ev.metadata.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Payload Inspector & Manual Event Dispatcher (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Selected Event Payload */}
          <div className="bg-slate-900 text-slate-100 p-5 rounded-2xl border border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold font-mono text-cyan-400 flex items-center space-x-1.5">
                <Terminal className="w-3.5 h-3.5" />
                <span>Payload Inspector (JSON)</span>
              </span>
              {selectedEvent && (
                <span className="text-[10px] text-slate-400 font-mono">ID: {selectedEvent.id}</span>
              )}
            </div>

            {selectedEvent ? (
              <pre className="text-[11px] font-mono bg-slate-950 p-3 rounded-xl overflow-x-auto text-emerald-400 border border-slate-800 max-h-56">
                {JSON.stringify(selectedEvent, null, 2)}
              </pre>
            ) : (
              <div className="text-xs text-slate-500 text-center py-6">
                Selecciona un evento de la lista para inspeccionar su estructura y metadata.
              </div>
            )}
          </div>

          {/* Manual Event Emitter Form */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
            <div className="flex items-center space-x-2 pb-2 border-b border-slate-100">
              <Zap className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-slate-900">Emisor Manual de Eventos (Testing)</h3>
            </div>

            <form onSubmit={handleEmitManualEvent} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo de Evento (Catálogo)</label>
                <select
                  value={manualEventType}
                  onChange={(e) => handleSelectEventType(e.target.value as EventType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                >
                  {Object.keys(EVENT_CATALOG_DEFINITIONS).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  {EVENT_CATALOG_DEFINITIONS[manualEventType]?.description}
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payload JSON:</label>
                <textarea
                  rows={4}
                  value={customPayloadJson}
                  onChange={(e) => setCustomPayloadJson(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs bg-slate-50"
                />
                {jsonError && <p className="text-[10px] text-rose-600 mt-0.5">{jsonError}</p>}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs flex items-center justify-center space-x-1.5 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publicar en Redis Stream (xadd)</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
