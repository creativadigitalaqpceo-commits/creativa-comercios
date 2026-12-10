import React, { useState, useEffect } from 'react';
import { useSaas } from '../../context/SaasContext';
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  Package,
  Layers,
  Sparkles,
  Smartphone,
  Truck,
  TrendingUp,
  AlertTriangle,
  Zap,
} from 'lucide-react';

interface StepDefinition {
  stepNumber: number;
  producerModule: 'Catálogo' | 'Análisis' | 'Pedidos' | 'Almacén' | 'CRM' | 'Notificaciones';
  title: string;
  actionSummary: string;
  eventType?: string;
  details: string[];
  moduleColor: string;
}

const CYCLE_STEPS: StepDefinition[] = [
  {
    stepNumber: 1,
    producerModule: 'Catálogo',
    title: '1. Juan entra a galeriaX.tuapp.com y ve el producto',
    actionSummary: 'Carga producto desde DB (aislado por tenant_id vía RLS) y emite catalogo.producto.visto.',
    eventType: 'catalogo.producto.visto',
    details: [
      'Carga ficha: Funda Magnética Armor Pro (S/ 49.00)',
      'Aislamiento multi-tenant por RLS context en Postgres',
      'Payload: { producto_id: "prod-funda-123", cliente_id: "cust-juan-perez" }',
    ],
    moduleColor: 'border-blue-500 bg-blue-50 text-blue-900',
  },
  {
    stepNumber: 2,
    producerModule: 'Análisis',
    title: '2. Análisis (escucha) → Registra vista en métricas',
    actionSummary: 'Consumer group analisis-consumer incrementa el contador de vistas y recalculó tasa de interés.',
    eventType: 'catalogo.producto.visto (Procesado)',
    details: [
      'metricas_producto.veces_visto += 1',
      'Actualización en cache distribuido Redis (TTL 5 min)',
      'Se actualiza embudo de conversión en tiempo real',
    ],
    moduleColor: 'border-emerald-500 bg-emerald-50 text-emerald-900',
  },
  {
    stepNumber: 3,
    producerModule: 'Pedidos',
    title: '3. Juan envía WhatsApp: "Quiero la funda negra"',
    actionSummary: 'El sistema genera el pedido #1456 y emite pedido.creado en el Event Bus.',
    eventType: 'pedido.creado',
    details: [
      'Pedido #1456 creado con total: S/ 49.00',
      'Artículos: 1x Funda Armor Pro (Negro Mate)',
      'Canal de origen: WhatsApp Business API',
    ],
    moduleColor: 'border-amber-500 bg-amber-50 text-amber-900',
  },
  {
    stepNumber: 4,
    producerModule: 'Almacén',
    title: '4. Almacén (escucha) → Reserva preventiva de stock',
    actionSummary: 'Verifica disponibilidad física y aparta la unidad reservada para evitar sobreventas.',
    eventType: 'pedido.stock.reservado',
    details: [
      'Verifica disponibilidad: stockActual > 0',
      'cantidad_reservada += 1',
      'Emite evento pedido.stock.reservado a Pedidos',
    ],
    moduleColor: 'border-orange-500 bg-orange-50 text-orange-900',
  },
  {
    stepNumber: 5,
    producerModule: 'CRM',
    title: '5. CRM (escucha) → Actualiza ficha de Juan Pérez',
    actionSummary: 'Registra la interacción de pedido y actualiza la actividad del cliente.',
    eventType: 'crm.cliente.actualizado',
    details: [
      'Si Juan no existía en el tenant, crea automáticamente su perfil',
      'Registra interacción: "Pedido #1456 en proceso"',
      'Actualiza última fecha de contacto omnicanal',
    ],
    moduleColor: 'border-purple-500 bg-purple-50 text-purple-900',
  },
  {
    stepNumber: 6,
    producerModule: 'Notificaciones',
    title: '6. Notificaciones (escucha) → Envía confirmación por WhatsApp',
    actionSummary: 'Dispara mensaje al cliente y genera alerta en el dashboard del comerciante.',
    eventType: 'notificaciones.whatsapp.enviado',
    details: [
      'Envía a Juan: "¡Pedido confirmado! Tu Funda Armor Pro te la estamos preparando 📦"',
      'Notifica en tiempo real al navegador del comerciante vía WebSocket',
    ],
    moduleColor: 'border-pink-500 bg-pink-50 text-pink-900',
  },
  {
    stepNumber: 7,
    producerModule: 'Pedidos',
    title: '7. Comerciante marca pedido como "Entregado"',
    actionSummary: 'Al despachar o entregar el producto, se confirma el cierre de la orden.',
    eventType: 'pedido.entregado',
    details: [
      'Estado del pedido pasa de confirmado a entregado',
      'Emite pedido.entregado con payload completo para todos los módulos',
    ],
    moduleColor: 'border-indigo-500 bg-indigo-50 text-indigo-900',
  },
  {
    stepNumber: 8,
    producerModule: 'Almacén',
    title: '8. Almacén (escucha) → Descuenta inventario definitivo',
    actionSummary: 'Reduce stock físico, libera reserva y detecta si se perforó el punto de reorden.',
    eventType: 'almacen.stock.bajo',
    details: [
      'cantidad_actual -= 1 (14 -> 13)',
      'cantidad_reservada -= 1 (1 -> 0)',
      'Registra auditoría tipo: salida_venta',
      'Si stock <= punto_reorden emite alerta: almacen.stock.bajo',
    ],
    moduleColor: 'border-orange-500 bg-orange-50 text-orange-900',
  },
  {
    stepNumber: 9,
    producerModule: 'CRM',
    title: '9. CRM (escucha) → Recalcula LTV y asciende a VIP',
    actionSummary: 'El gasto acumulado supera el umbral (S/ 600) y Juan se promociona automáticamente a VIP.',
    eventType: 'crm.cliente.segmento_cambiado',
    details: [
      'LTV actualizado: S/ 348.00 + S/ 49.00 = S/ 397.00',
      'total_pedidos += 1 (4 compras)',
      'Condición VIP cumplida: Asciende de Recurrente a VIP',
      'Emite crm.cliente.segmento_cambiado',
    ],
    moduleColor: 'border-purple-500 bg-purple-50 text-purple-900',
  },
  {
    stepNumber: 10,
    producerModule: 'Análisis',
    title: '10. Análisis (escucha) → Actualiza Dashboards e Ingresos',
    actionSummary: 'Total de ventas del día se incrementa y se evalúa el progreso hacia la meta comercial.',
    eventType: 'analisis.meta.cumplida',
    details: [
      'metricas_diarias.total_ventas += S/ 49.00',
      'metricas_producto.veces_vendido += 1',
      'Recalcula ticket promedio dinámico',
    ],
    moduleColor: 'border-emerald-500 bg-emerald-50 text-emerald-900',
  },
  {
    stepNumber: 11,
    producerModule: 'Notificaciones',
    title: '11. Notificaciones (escucha) → Post-venta WhatsApp',
    actionSummary: 'Envía mensaje de fidelización agradeciendo la compra e invitando a dejar una reseña.',
    eventType: 'notificaciones.whatsapp.fidelizacion',
    details: [
      'Envía a Juan: "¡Gracias por tu compra Juan! ¿Cómo quedó la funda en tu iPhone?"',
      'Registrado en log de interacciones de CRM',
    ],
    moduleColor: 'border-pink-500 bg-pink-50 text-pink-900',
  },
  {
    stepNumber: 12,
    producerModule: 'Almacén',
    title: '12. Almacén → Sugerencia de Orden de Compra (OC)',
    actionSummary: 'El ciclo cierra con el aprovisionamiento preventivo sugiriendo OC al proveedor.',
    eventType: 'almacen.orden_compra.creada',
    details: [
      'Alerta de reposición automática al proveedor Tech Accessories SAC',
      'Evita rotura de stock para próximas ventas',
      'Ciclo comercial cerrado exitosamente',
    ],
    moduleColor: 'border-amber-500 bg-amber-50 text-amber-900',
  },
];

export const CommercialCycleSimulator: React.FC = () => {
  const {
    emitSystemEvent,
    incrementProductViews,
    createOrder,
    updateOrderStatus,
    products,
    orders,
    customers,
  } = useSaas();

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSimulationId, setActiveSimulationId] = useState<string | null>(null);

  // Auto-play timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentStepIndex((prev) => {
          if (prev >= CYCLE_STEPS.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          const next = prev + 1;
          executeStepAction(next);
          return next;
        });
      }, 3500);
    }
    return () => clearInterval(timer);
  }, [isPlaying]);

  const executeStepAction = (stepIdx: number) => {
    const step = CYCLE_STEPS[stepIdx];
    if (!step) return;

    // Trigger real system events based on step
    switch (stepIdx) {
      case 0: // Step 1: Producto visto
        incrementProductViews('prod-funda-123', 'cust-juan-perez');
        break;
      case 1: // Step 2: Análisis registra vista
        // Handled reactively by step 1
        break;
      case 2: // Step 3: Pedido creado
        createOrder({
          customerName: 'Juan Pérez',
          customerPhone: '+51 989 332 110',
          channel: 'WhatsApp',
          items: [
            {
              productId: 'prod-funda-123',
              variantId: 'var-funda-negra',
              quantity: 1,
            },
          ],
          notes: 'Simulación del Ciclo Comercial Completo (Paso 3)',
        });
        break;
      case 3: // Step 4: Almacén stock reservado
        // Automatically emitted by context upon pedido.creado
        break;
      case 6: // Step 7: Marcar entregado
        const existingOrder = orders[0];
        if (existingOrder && existingOrder.status !== 'entregado') {
          updateOrderStatus(existingOrder.id, 'entregado');
        }
        break;
      case 9: // Step 10: Meta cumplida
        emitSystemEvent('analisis.meta.cumplida', {
          meta_id: 'meta-diaria-juan',
          valor_alcanzado: 2478.0,
        });
        break;
      case 11: // Step 12: Sugerir OC
        emitSystemEvent('almacen.stock.bajo', {
          variante_id: 'var-funda-negra',
          nombre_variante: 'Funda Armor Pro (Negro Mate)',
          stock_actual: 5,
          punto_reorden: 10,
        });
        break;
    }
  };

  const handleNext = () => {
    if (currentStepIndex < CYCLE_STEPS.length - 1) {
      const next = currentStepIndex + 1;
      setCurrentStepIndex(next);
      executeStepAction(next);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  const currentStep = CYCLE_STEPS[currentStepIndex];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-xl border border-purple-800">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">⚡</span>
            <h1 className="text-xl font-bold">Simulador Interactivo: Ciclo Comercial Completo</h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-900 font-mono font-bold">
              PDF Páginas 11-12
            </span>
          </div>
          <p className="text-xs text-purple-200 mt-1">
            "Escenario Real: Juan ve una funda en el catálogo y la pide por WhatsApp." Demuestra la orquestación en tiempo real de los 6 módulos.
          </p>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              if (!isPlaying) executeStepAction(currentStepIndex);
              setIsPlaying(!isPlaying);
            }}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-md transition ${
              isPlaying
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-900'
                : 'bg-emerald-500 hover:bg-emerald-600 text-slate-900'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Auto-Play (3.5s)</span>
              </>
            )}
          </button>

          <button
            onClick={handleNext}
            disabled={currentStepIndex >= CYCLE_STEPS.length - 1}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white disabled:opacity-40 transition"
            title="Siguiente Paso"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            onClick={handleReset}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
            title="Reiniciar Simulación"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar of 12 Steps */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs mb-3 gap-1">
          <span className="font-semibold text-slate-700">
            Paso {currentStepIndex + 1} de {CYCLE_STEPS.length}:{' '}
            <strong className="text-indigo-600 font-bold">{currentStep.producerModule}</strong>
          </span>
          <span className="font-mono text-slate-500 font-bold">
            {Math.round(((currentStepIndex + 1) / CYCLE_STEPS.length) * 100)}% Completado
          </span>
        </div>

        {/* Responsive Step Bar with Accessible Touch Targets */}
        <div className="grid grid-cols-12 gap-1 sm:gap-1.5">
          {CYCLE_STEPS.map((step, idx) => {
            const isPast = idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            return (
              <button
                key={idx}
                onClick={() => {
                  setCurrentStepIndex(idx);
                  executeStepAction(idx);
                }}
                className="py-2 flex items-center justify-center cursor-pointer group"
                title={`Paso ${idx + 1}: ${step.title}`}
                aria-label={`Ir al paso ${idx + 1}`}
              >
                <div
                  className={`w-full h-2.5 sm:h-3 rounded-full transition-all ${
                    isCurrent
                      ? 'bg-indigo-600 ring-2 ring-indigo-400 ring-offset-1 scale-110 shadow-xs'
                      : isPast
                      ? 'bg-emerald-500 group-hover:bg-emerald-600'
                      : 'bg-slate-200 group-hover:bg-slate-300'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Visualizer: Active Step Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Active Step Details (7 cols) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-bold uppercase border ${currentStep.moduleColor}`}
            >
              Módulo Productor: {currentStep.producerModule}
            </span>
            {currentStep.eventType && (
              <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100 flex items-center space-x-1">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>{currentStep.eventType}</span>
              </span>
            )}
          </div>

          <div>
            <h2 className="text-lg font-black text-slate-900 leading-snug">{currentStep.title}</h2>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">{currentStep.actionSummary}</p>
          </div>

          {/* Details list */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-2 text-xs">
            <div className="font-semibold text-slate-800 text-[11px] uppercase tracking-wider">
              Acciones Técnicas Ejecutadas:
            </div>
            {currentStep.details.map((detail, i) => (
              <div key={i} className="flex items-start space-x-2 text-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span className="font-mono text-[11px]">{detail}</span>
              </div>
            ))}
          </div>

          {/* Step Navigation Buttons */}
          <div className="pt-2 flex items-center justify-between">
            <button
              onClick={handlePrev}
              disabled={currentStepIndex === 0}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold disabled:opacity-40 transition"
            >
              ← Anterior
            </button>

            <button
              onClick={handleNext}
              disabled={currentStepIndex >= CYCLE_STEPS.length - 1}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs flex items-center space-x-1.5 transition disabled:opacity-40"
            >
              <span>Avanzar Siguiente Paso</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Column: 6 Modules Interconnection Diagram (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-md space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-300">
              Topología de Módulos (Event Bus)
            </h3>
            <span className="text-[10px] text-cyan-400 font-mono">Pub/Sub Streams</span>
          </div>

          <div className="space-y-2.5 text-xs">
            {[
              { name: 'Catálogo', icon: '📦', key: 'Catálogo' },
              { name: 'Pedidos', icon: '🛒', key: 'Pedidos' },
              { name: 'CRM', icon: '👥', key: 'CRM' },
              { name: 'Agenda', icon: '📅', key: 'Agenda' },
              { name: 'Almacén', icon: '🏭', key: 'Almacén' },
              { name: 'Análisis', icon: '📊', key: 'Análisis' },
            ].map((mod) => {
              const isActive = currentStep.producerModule === mod.key;
              return (
                <div
                  key={mod.key}
                  className={`p-3 rounded-xl border transition flex items-center justify-between ${
                    isActive
                      ? 'border-indigo-400 bg-indigo-950/80 ring-2 ring-indigo-500 shadow-lg'
                      : 'border-slate-800 bg-slate-950/50 opacity-60'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <span className="text-base">{mod.icon}</span>
                    <span className="font-bold">{mod.name}</span>
                  </div>

                  {isActive ? (
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30 animate-pulse">
                      EMITIENDO
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500">Escuchando bus</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-400 leading-snug">
            💡 Al ejecutar cada paso, los cambios se replican en vivo en los 6 módulos del dashboard. Puedes regresar al{' '}
            <strong className="text-white">Dashboard Comerciante</strong> en cualquier momento para ver los datos actualizados.
          </div>
        </div>
      </div>
    </div>
  );
};
