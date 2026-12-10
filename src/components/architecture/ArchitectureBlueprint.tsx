import React, { useState } from 'react';
import {
  Layers,
  Server,
  Database,
  Radio,
  Lock,
  MessageCircle,
  ExternalLink,
  Code2,
  FileCode,
  Shield,
  Zap,
  Globe,
} from 'lucide-react';

export const ArchitectureBlueprint: React.FC = () => {
  const [selectedNode, setSelectedNode] = useState<string>('event-bus');

  const nodeDetails: Record<
    string,
    { title: string; subtitle: string; description: string; codeSnippet: string }
  > = {
    presentation: {
      title: '1. Capa de Presentación (Frontend)',
      subtitle: 'Next.js 14 App Router + SSR + PWA Offline',
      description:
        'Compuesta por 3 aplicaciones cliente principales: Dashboard del Comerciante para gestión integral de los 6 módulos, Catálogo Público con renderizado del lado del servidor (SSR) para SEO y checkout rápido por WhatsApp, y el Dashboard del Super Admin para monitoreo de la infraestructura y facturación de tenants.',
      codeSnippet: `// Monorepo App Router Structure
galerias-saas/
├── apps/
│   ├── web/            # Dashboard del comerciante (Next.js 14)
│   ├── public-catalog/ # Catálogo público SSR (app/[tenant-slug]/)
│   ├── admin/          # Super Admin Dashboard
│   └── pwa-mobile/     # Conteo físico de inventario offline`,
    },
    gateway: {
      title: '2. Capa de API Gateway & Middleware Multi-Tenant',
      subtitle: 'Validación JWT, Rate Limiting y Contexto RLS',
      description:
        'Cada petición HTTP/WebSocket pasa por el middleware multi-tenant que valida el token JWT, extrae el tenant_id y establece la variable de sesión en PostgreSQL (SET app.current_tenant_id = ...) garantizando aislamiento estricto de datos por Row-Level Security.',
      codeSnippet: `// middleware/tenant-context.ts
export async function withTenantContext(req: NextRequest, handler: Function) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  const { tenant_id, user_id, role } = await verifyJWT(token);

  const client = await db.pool.connect();
  try {
    await client.query(\`SET app.current_tenant_id = '\${tenant_id}'\`);
    await client.query(\`SET app.current_user_id = '\${user_id}'\`);
    await client.query(\`SET app.current_role = '\${role}'\`);
    return await handler(tenant_id, user_id);
  } finally {
    await client.query('RESET app.current_tenant_id');
    client.release();
  }
}`,
    },
    'event-bus': {
      title: '3. Event Bus: "El Sistema Nervioso" (Redis Streams)',
      subtitle: 'Pub/Sub desacoplado con Consumer Groups y Dead Letter Queue',
      description:
        'Conecta los 6 módulos de forma asíncrona. Un módulo emite un evento tipado con metadata y los módulos suscritos lo consumen de manera independiente con confirmación por xack. Si un procesador falla, el mensaje se redirige a events:dlq para reintento.',
      codeSnippet: `// lib/event-bus.ts
export async function emitEvent(eventType: string, payload: any) {
  const event = {
    id: crypto.randomUUID(),
    type: eventType,
    payload,
    metadata: { timestamp: new Date().toISOString(), tenant_id: payload.tenant_id }
  };

  // 1. Stream asíncrono para workers
  await redis.xadd('events:stream', '*', 'type', eventType, 'data', JSON.stringify(event));

  // 2. Canal Pub/Sub para WebSockets en tiempo real
  await redis.publish('events:realtime', JSON.stringify(event));
  return event.id;
}`,
    },
    database: {
      title: '4. Capa de Datos: Shared Database + Shared Schema + RLS',
      subtitle: 'PostgreSQL 16 Multi-Tenant Nativo',
      description:
        'Estrategia de escalabilidad económica con costo marginal cero por nuevo tenant. Todas las tablas contienen tenant_id como clave foránea y las políticas de RLS aseguran que cada consulta solo acceda a los registros del comerciante autenticado.',
      codeSnippet: `-- Row-Level Security (PostgreSQL 16)
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON productos USING (
  tenant_id = current_setting('app.current_tenant_id')::uuid
);

-- Super Admin bypass policy
CREATE POLICY super_admin_access ON productos USING (
  current_setting('app.current_role') = 'super_admin'
);`,
    },
    integrations: {
      title: '5. Capa de Integraciones Externas',
      subtitle: 'WhatsApp Business, Resend, MercadoPago, Twilio, AFIP',
      description:
        'Conexión con servicios de terceros para la automatización omnicanal: WhatsApp Business API para alertas de confirmación y pedidos, Resend para emails transaccionales, MercadoPago para cobro de suscripciones a comerciantes y Twilio para SMS críticos.',
      codeSnippet: `// External Service Dispatchers
- WhatsApp Business API: Confirmaciones de pedido y recordatorios de citas
- Resend: Reportes diarios y resúmenes ejecutivos
- MercadoPago / Stripe: Suscripciones de S/ 59, S/ 119, S/ 189 y S/ 299 / mes (PEN)
- Cloudinary: Optimización de imágenes en CDN global`,
    },
  };

  const current = nodeDetails[selectedNode] || nodeDetails['event-bus'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-xl space-y-2">
        <div className="flex items-center space-x-2">
          <Layers className="w-5 h-5 text-indigo-400" />
          <h1 className="text-xl font-bold">Arquitectura Completa del Sistema por Capas</h1>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono">
            PDF Páginas 1-4, 12-16
          </span>
        </div>
        <p className="text-xs text-slate-300">
          Haz clic en cualquiera de las capas arquitectónicas para inspeccionar el modelo de seguridad,
          las reglas de aislamiento Multi-Tenant y el código fuente documentado en la especificación.
        </p>
      </div>

      {/* Interactive Layers Diagram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Visual Stack (6 cols) */}
        <div className="lg:col-span-6 space-y-3">
          {/* Layer 1: Presentación */}
          <div
            onClick={() => setSelectedNode('presentation')}
            className={`p-4 rounded-2xl border cursor-pointer transition ${
              selectedNode === 'presentation'
                ? 'border-indigo-500 bg-indigo-50/80 shadow-md ring-2 ring-indigo-500'
                : 'border-slate-200 bg-white hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-indigo-700">
                1. Capa de Presentación
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Next.js 14 / SSR / PWA</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2 text-center text-xs">
              <div className="p-2 bg-white rounded-lg border border-slate-200 font-semibold text-slate-800">
                App Web Comerciante
              </div>
              <div className="p-2 bg-white rounded-lg border border-slate-200 font-semibold text-slate-800">
                Catálogo Público Clientes
              </div>
              <div className="p-2 bg-white rounded-lg border border-slate-200 font-semibold text-slate-800">
                Super Admin Dashboard
              </div>
            </div>
          </div>

          <div className="text-center text-slate-400 font-mono text-xs">↓ HTTPS / REST / WebSocket</div>

          {/* Layer 2: API Gateway */}
          <div
            onClick={() => setSelectedNode('gateway')}
            className={`p-4 rounded-2xl border cursor-pointer transition ${
              selectedNode === 'gateway'
                ? 'border-indigo-500 bg-indigo-50/80 shadow-md ring-2 ring-indigo-500'
                : 'border-slate-200 bg-white hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-purple-700">
                2. Capa de API Gateway & Middleware
              </span>
              <span className="text-[10px] text-slate-400 font-mono">JWT + RLS Context</span>
            </div>
            <div className="mt-2 p-2.5 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
              <span>• Autenticación JWT + Refresh</span>
              <span>• RLS Context per Tenant</span>
              <span>• Rate Limiting (100 req/15m)</span>
            </div>
          </div>

          <div className="text-center text-slate-400 font-mono text-xs">↓ Servicios Desacoplados</div>

          {/* Layer 3: Servicios de Negocio & Event Bus */}
          <div
            onClick={() => setSelectedNode('event-bus')}
            className={`p-4 rounded-2xl border cursor-pointer transition ${
              selectedNode === 'event-bus'
                ? 'border-indigo-500 bg-indigo-50/80 shadow-md ring-2 ring-indigo-500'
                : 'border-slate-200 bg-white hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-amber-700">
                3. Capa de Servicios de Negocio + Event Bus
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Redis Streams</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2 text-center text-xs">
              <div className="p-1.5 bg-blue-50 text-blue-900 rounded font-semibold">Catálogo</div>
              <div className="p-1.5 bg-amber-50 text-amber-900 rounded font-semibold">Pedidos</div>
              <div className="p-1.5 bg-purple-50 text-purple-900 rounded font-semibold">CRM</div>
              <div className="p-1.5 bg-sky-50 text-sky-900 rounded font-semibold">Agenda</div>
              <div className="p-1.5 bg-orange-50 text-orange-900 rounded font-semibold">Almacén</div>
              <div className="p-1.5 bg-emerald-50 text-emerald-900 rounded font-semibold">Análisis</div>
            </div>
            <div className="mt-2 p-2 bg-slate-900 text-cyan-300 font-mono text-[11px] rounded-lg text-center">
              📡 EVENT BUS CENTRAL (Redis Streams Pub/Sub)
            </div>
          </div>

          <div className="text-center text-slate-400 font-mono text-xs">↓ Persistencia & Integraciones</div>

          {/* Layer 4: Datos & Integraciones */}
          <div className="grid grid-cols-2 gap-3">
            <div
              onClick={() => setSelectedNode('database')}
              className={`p-4 rounded-2xl border cursor-pointer transition ${
                selectedNode === 'database'
                  ? 'border-indigo-500 bg-indigo-50/80 shadow-md ring-2 ring-indigo-500'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <div className="font-bold text-xs uppercase tracking-wider text-emerald-700">
                4. Capa de Datos
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                PostgreSQL 16 + Redis 7 + Cloudinary
              </div>
            </div>

            <div
              onClick={() => setSelectedNode('integrations')}
              className={`p-4 rounded-2xl border cursor-pointer transition ${
                selectedNode === 'integrations'
                  ? 'border-indigo-500 bg-indigo-50/80 shadow-md ring-2 ring-indigo-500'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <div className="font-bold text-xs uppercase tracking-wider text-pink-700">
                5. Integraciones
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                WhatsApp API, Resend, MercadoPago
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Code & Documentation Deep Dive (6 cols) */}
        <div className="lg:col-span-6 bg-slate-900 text-slate-100 p-6 rounded-2xl border border-slate-800 shadow-md flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center space-x-2 text-indigo-400">
              <Code2 className="w-5 h-5" />
              <h3 className="font-bold text-base text-white">{current.title}</h3>
            </div>
            <div className="text-xs font-semibold text-cyan-300 font-mono">{current.subtitle}</div>
            <p className="text-xs text-slate-300 leading-relaxed">{current.description}</p>
          </div>

          <div className="space-y-1.5 pt-2">
            <span className="text-[11px] font-mono text-slate-400 block uppercase">
              Extracto de Código (Especificación de Arquitectura):
            </span>
            <pre className="p-3 bg-slate-950 rounded-xl text-emerald-400 font-mono text-xs overflow-x-auto border border-slate-800 max-h-80">
              {current.codeSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
