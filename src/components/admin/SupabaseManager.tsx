import React, { useState, useEffect } from 'react';
import {
  Database,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Copy,
  Check,
  Download,
  Key,
  ExternalLink,
  Shield,
  ShieldAlert,
  Layers,
  ArrowRight,
  Server,
  Zap,
  Sparkles,
} from 'lucide-react';
import {
  getSupabaseCredentials,
  saveSupabaseCredentials,
  clearSupabaseCredentials,
  testSupabaseConnection,
  testSupabaseWritePermission,
  syncTenantsToSupabase,
  syncProductsToSupabase,
  syncOrdersToSupabase,
  seedSupabaseTestData,
  SUPABASE_SQL_SCHEMA,
  SUPABASE_SEED_SQL,
  SUPABASE_FIX_POLICIES_SQL,
} from '../../services/supabase';
import { useSaas } from '../../context/SaasContext';

export const SupabaseManager: React.FC = () => {
  const {
    tenants,
    products,
    orders,
    addToast,
    reloadFromSupabase,
    isSupabaseLoading,
    isSupabaseConnected,
    supabaseError,
  } = useSaas();

  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [isConnected, setIsConnected] = useState(isSupabaseConnected);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    schemaReady?: boolean;
    writeReady?: boolean;
    message: string;
    latencyMs?: number;
    tablesVerified?: string[];
  } | null>(null);
  const [seedResult, setSeedResult] = useState<{
    success: boolean;
    message: string;
    counts?: { tenants: number; users: number; products: number; orders: number; customers: number };
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedFix, setCopiedFix] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [activeTab, setActiveTab] = useState<'conexion' | 'esquema' | 'seed' | 'guia'>('conexion');
  const [selectedTable, setSelectedTable] = useState<string>('products');


  useEffect(() => {
    const creds = getSupabaseCredentials();
    setUrl(creds.url);
    setAnonKey(creds.anonKey);
    if (creds.url && creds.anonKey) {
      handleTestConnection(creds.url, creds.anonKey, true);
    }
  }, []);

  const handleSave = () => {
    if (!url.trim() || !anonKey.trim()) {
      addToast({
        type: 'warning',
        title: 'Campos requeridos',
        message: 'Ingresa la URL del proyecto y la Anon Key de Supabase.',
      });
      return;
    }

    saveSupabaseCredentials(url, anonKey);
    addToast({
      type: 'success',
      title: 'Credenciales guardadas',
      message: 'Las credenciales de Supabase se han registrado en el navegador.',
    });
    handleTestConnection(url, anonKey);
  };

  const handleDisconnect = async () => {
    clearSupabaseCredentials();
    setUrl('');
    setAnonKey('');
    setIsConnected(false);
    setTestResult(null);
    await reloadFromSupabase(true);
    addToast({
      type: 'info',
      title: 'Supabase desconectado',
      message: 'Se han limpiado las credenciales. Conecta un proyecto Supabase para cargar datos.',
    });
  };

  const handleTestConnection = async (testUrl?: string, testKey?: string, silent = false) => {
    setIsTesting(true);
    setTestResult(null);

    if (testUrl && testKey) {
      saveSupabaseCredentials(testUrl, testKey);
    }

    const res = await testSupabaseConnection();
    let finalRes = res;

    if (res.success && res.schemaReady) {
      const writeRes = await testSupabaseWritePermission();
      finalRes = {
        ...res,
        writeReady: writeRes.canWrite,
        message: writeRes.canWrite
          ? `${res.message} ${writeRes.message}`
          : `${writeRes.message}`,
      };
    }

    setIsTesting(false);
    setTestResult(finalRes);
    const fullyOperational = Boolean(finalRes.success && finalRes.schemaReady && finalRes.writeReady !== false);
    setIsConnected(fullyOperational);

    if (finalRes.success && finalRes.schemaReady && !silent) {
      await reloadFromSupabase(true);
    }

    if (!silent) {
      if (fullyOperational) {
        addToast({
          type: 'success',
          title: 'Conexión y escritura verificadas',
          message: finalRes.message,
        });
      } else {
        addToast({
          type: 'warning',
          title:
            finalRes.success && finalRes.schemaReady && finalRes.writeReady === false
              ? 'Políticas RLS bloqueando escritura'
              : finalRes.success
              ? 'Esquema SQL pendiente'
              : 'Fallo de conexión',
          message: finalRes.message,
        });
      }
    }
  };

  const handleSyncData = async () => {
    if (!isConnected) {
      addToast({
        type: 'warning',
        title: 'No conectado',
        message: 'Prueba y valida la conexión con Supabase antes de sincronizar.',
      });
      return;
    }

    setIsSyncing(true);
    try {
      const resTenants = await syncTenantsToSupabase(tenants);
      const resProducts = await syncProductsToSupabase(products);
      const resOrders = await syncOrdersToSupabase(orders);

      if (resTenants.success || resProducts.success || resOrders.success) {
        addToast({
          type: 'success',
          title: 'Sincronización completada',
          message: `Sincronizados en Supabase: ${resTenants.count} Tenants, ${resProducts.count} Productos, ${resOrders.count} Pedidos.`,
        });
      } else {
        addToast({
          type: 'warning',
          title: 'Aviso de sincronización',
          message: resProducts.error || resTenants.error || 'Asegúrate de haber creado las tablas en Supabase con el script SQL.',
        });
      }
    } catch (err: any) {
      addToast({
        type: 'warning',
        title: 'Error al sincronizar',
        message: err.message || 'Ocurrió un error al contactar Supabase.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCopySchema = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopied(true);
    addToast({
      type: 'purple',
      title: 'SQL Copiado',
      message: 'Script DDL completo copiado al portapapeles listo para el SQL Editor de Supabase.',
    });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadSchema = () => {
    const blob = new Blob([SUPABASE_SQL_SCHEMA], { type: 'text/sql' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'supabase_galerias_arequipa_schema.sql';
    link.click();
    addToast({
      type: 'success',
      title: 'Descarga iniciada',
      message: 'Archivo supabase_galerias_arequipa_schema.sql descargado.',
    });
  };

  const handleCopyFixPolicies = () => {
    navigator.clipboard.writeText(SUPABASE_FIX_POLICIES_SQL);
    setCopiedFix(true);
    addToast({
      type: 'purple',
      title: 'SQL de Políticas RLS Copiado',
      message: 'Pégalo y ejecútalo (RUN) en el SQL Editor de Supabase para habilitar lectura y escritura.',
    });
    setTimeout(() => setCopiedFix(false), 2500);
  };

  const handleDownloadFixPolicies = () => {
    const blob = new Blob([SUPABASE_FIX_POLICIES_SQL], { type: 'text/sql' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'fix_policies.sql';
    link.click();
    addToast({
      type: 'success',
      title: 'Descarga iniciada',
      message: 'Archivo fix_policies.sql descargado.',
    });
  };

  const handleSeedData = async () => {
    if (!isConnected) {
      addToast({
        type: 'warning',
        title: 'Supabase no conectado',
        message: 'Conéctate a Supabase con tu Project URL y Anon Key antes de sembrar datos.',
      });
      return;
    }

    setIsSeeding(true);
    setSeedResult(null);

    try {
      const res = await seedSupabaseTestData();
      setSeedResult(res);

      if (res.success) {
        addToast({
          type: 'success',
          title: 'Datos de prueba sembrados',
          message: res.message,
        });
        // Recargar datos directamente desde Supabase en toda la app
        await reloadFromSupabase(false);
      } else {
        addToast({
          type: 'warning',
          title: 'Aviso al sembrar datos',
          message: res.message,
        });
      }
    } catch (err: any) {
      addToast({
        type: 'warning',
        title: 'Error de siembra',
        message: err.message || 'Error al comunicarse con Supabase.',
      });
    } finally {
      setIsSeeding(false);
    }
  };

  const handleCopySeed = () => {
    navigator.clipboard.writeText(SUPABASE_SEED_SQL);
    setCopiedSeed(true);
    addToast({
      type: 'purple',
      title: 'Script Seed Copiado',
      message: 'SQL de datos de prueba copiado al portapapeles listo para el SQL Editor de Supabase.',
    });
    setTimeout(() => setCopiedSeed(false), 2500);
  };

  const handleDownloadSeed = () => {
    const blob = new Blob([SUPABASE_SEED_SQL], { type: 'text/sql' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'supabase_seed_arequipa.sql';
    link.click();
    addToast({
      type: 'success',
      title: 'Descarga iniciada',
      message: 'Archivo supabase_seed_arequipa.sql descargado.',
    });
  };


  const tableDefinitions: Record<string, { desc: string; columns: { name: string; type: string; notes: string }[] }> = {
    tenants: {
      desc: 'Comercios, galerías y tiendas independientes suscritas en Arequipa.',
      columns: [
        { name: 'id', type: 'UUID PK', notes: 'Identificador único autogenerado' },
        { name: 'slug', type: 'VARCHAR(64) UNIQUE', notes: 'Subdominio o identificador web (ej. calzados-arequipa)' },
        { name: 'name', type: 'VARCHAR(150)', notes: 'Razón social o nombre comercial' },
        { name: 'business_type', type: 'VARCHAR(80)', notes: 'Rubro: Calzado, Moda, etc.' },
        { name: 'plan', type: 'VARCHAR(32)', notes: 'Básico, Pro (S/ 149), Premium, Business' },
        { name: 'city', type: 'VARCHAR(80)', notes: 'Arequipa, Perú' },
        { name: 'timezone', type: 'VARCHAR(50)', notes: 'America/Lima' },
      ],
    },
    products: {
      desc: 'Catálogo de productos con fotos múltiples, precios en Soles y métricas.',
      columns: [
        { name: 'id', type: 'UUID PK', notes: 'Identificador único' },
        { name: 'tenant_id', type: 'UUID FK', notes: 'Inquilino dueño del producto (Aislamiento RLS)' },
        { name: 'name', type: 'VARCHAR(200)', notes: 'Nombre del producto' },
        { name: 'category', type: 'VARCHAR(80)', notes: 'Categoría (ej. Calzado Urbano)' },
        { name: 'image', type: 'TEXT', notes: 'URL Foto principal' },
        { name: 'images', type: 'TEXT[]', notes: 'Array con fotos (Foto principal + Secundaria)' },
        { name: 'base_price', type: 'NUMERIC(10,2)', notes: 'Precio de venta en Soles (PEN)' },
        { name: 'views_count', type: 'INTEGER', notes: 'Vistas en el Catálogo de Venta' },
        { name: 'sales_count', type: 'INTEGER', notes: 'Total de unidades vendidas' },
      ],
    },
    product_variants: {
      desc: 'Variantes con control de Stock Físico en los almacenes de Arequipa.',
      columns: [
        { name: 'id', type: 'UUID PK', notes: 'Identificador único de la variante' },
        { name: 'tenant_id', type: 'UUID FK', notes: 'Tenant correspondiente' },
        { name: 'product_id', type: 'UUID FK', notes: 'Referencia al producto matriz' },
        { name: 'sku', type: 'VARCHAR(64)', notes: 'Código SKU único por comercio' },
        { name: 'name', type: 'VARCHAR(120)', notes: 'Talla, Color o Especificación' },
        { name: 'stock_actual', type: 'INTEGER', notes: 'Unidades disponibles en almacén' },
        { name: 'stock_reservado', type: 'INTEGER', notes: 'Apartado por pedidos pendientes' },
        { name: 'location', type: 'VARCHAR(120)', notes: 'Ubicación física en Arequipa' },
      ],
    },
    orders: {
      desc: 'Registro de ventas y pedidos omnicanal (WhatsApp, Catálogo Web y POS).',
      columns: [
        { name: 'id', type: 'UUID PK', notes: 'Identificador único' },
        { name: 'tenant_id', type: 'UUID FK', notes: 'Tenant de la venta' },
        { name: 'order_number', type: 'VARCHAR(40)', notes: 'Número correlativo (ej. PED-2026-081)' },
        { name: 'customer_name', type: 'VARCHAR(150)', notes: 'Nombre del cliente final' },
        { name: 'customer_phone', type: 'VARCHAR(30)', notes: 'Teléfono WhatsApp (+51 954...)' },
        { name: 'channel', type: 'VARCHAR(40)', notes: 'WhatsApp | CatalogoWeb | TiendaFisica' },
        { name: 'total', type: 'NUMERIC(10,2)', notes: 'Importe total en Soles (S/)' },
        { name: 'status', type: 'VARCHAR(40)', notes: 'creado | confirmado | entregado | cancelado' },
      ],
    },
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 md:p-6 shadow-2xl text-slate-100">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white">Conexión e Integración con Supabase</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                PostgreSQL Relacional
              </span>
            </div>
            <p className="text-sm text-slate-400">
              Arquitectura multi-tenant para Creativa Comercios en Arequipa con aislamiento RLS
            </p>
          </div>
        </div>

        {/* Status indicator */}
        <div className="flex items-center gap-2">
          {isConnected ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-600/50 text-emerald-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Supabase Lectura y Escritura OK {testResult?.latencyMs ? `(${testResult.latencyMs}ms)` : ''}
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              {testResult?.success && testResult?.schemaReady && testResult?.writeReady === false
                ? 'Falta corregir políticas RLS'
                : testResult?.success && !testResult?.schemaReady
                ? 'Falta ejecutar schema.sql'
                : 'Sin conexión a Supabase'}
            </div>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 mt-4 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('conexion')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'conexion'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Key className="w-4 h-4" />
          Configuración y Conexión
        </button>
        <button
          onClick={() => setActiveTab('esquema')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'esquema'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          Estructura de Tablas y SQL
        </button>
        <button
          onClick={() => setActiveTab('seed')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'seed'
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4 text-purple-300" />
          Datos de Prueba (Seed SQL)
        </button>
        <button
          onClick={() => setActiveTab('guia')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'guia'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Server className="w-4 h-4" />
          Guía Rápida de Setup
        </button>

      </div>

      {/* Tab 1: Conexión */}
      {activeTab === 'conexion' && (
        <div className="space-y-6 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Supabase Project URL
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xyzabcdefghijklm.supabase.co"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Disponible en tu panel de Supabase: Settings → API → Project URL
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Supabase Public Anon Key
              </label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Clave pública segura para clientes con RLS activo: Settings → API → anon public
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-all shadow-md"
            >
              <CheckCircle2 className="w-4 h-4" />
              Guardar Credenciales
            </button>

            <button
              onClick={() => handleTestConnection(url, anonKey)}
              disabled={isTesting || !url.trim()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isTesting ? 'animate-spin' : ''}`} />
              {isTesting ? 'Verificando...' : 'Probar Conexión'}
            </button>

            {isConnected && (
              <>
                <button
                  onClick={async () => {
                    await reloadFromSupabase(false);
                  }}
                  disabled={isSupabaseLoading}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold transition-all shadow-md disabled:opacity-50"
                  title="Cargar y usar exclusivamente datos desde las tablas de Supabase"
                >
                  <RefreshCw className={`w-4 h-4 ${isSupabaseLoading ? 'animate-spin' : ''}`} />
                  {isSupabaseLoading ? 'Cargando de Supabase...' : 'Usar Solo Datos de Supabase'}
                </button>

                <button
                  onClick={handleSyncData}
                  disabled={isSyncing}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-all shadow-md disabled:opacity-50"
                >
                  <Zap className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Sincronizando...' : 'Subir a Supabase'}
                </button>
              </>
            )}

            {(url || anonKey) && (
              <button
                onClick={handleDisconnect}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800 text-rose-300 text-sm font-semibold transition-all ml-auto"
              >
                <XCircle className="w-4 h-4" />
                Desconectar
              </button>
            )}
          </div>

          {/* Test connection report */}
          {testResult && (
            <div
              className={`p-4 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                testResult.success && testResult.schemaReady && testResult.writeReady !== false
                  ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-800/80 text-rose-200'
              }`}
            >
              <div className="flex items-start gap-3 flex-1">
                {testResult.success && testResult.schemaReady && testResult.writeReady !== false ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-semibold">
                    {testResult.success && testResult.schemaReady && testResult.writeReady !== false
                      ? 'Conexión y Permisos RLS Verificados'
                      : testResult.success && testResult.schemaReady && testResult.writeReady === false
                      ? 'Escritura Bloqueada por Políticas RLS / Permisos'
                      : testResult.success
                      ? 'Tablas SQL pendientes'
                      : 'Aviso de Conexión'}
                  </p>
                  <p className="text-xs mt-0.5 opacity-90">{testResult.message}</p>
                  {testResult.latencyMs && (
                    <p className="text-[11px] font-mono mt-1 text-slate-400">
                      Tiempo de respuesta: {testResult.latencyMs} ms
                    </p>
                  )}
                </div>
              </div>

              {testResult.writeReady === false && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={handleCopyFixPolicies}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all cursor-pointer"
                  >
                    {copiedFix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedFix ? '¡SQL RLS Copiado!' : 'Copiar fix_policies.sql'}
                  </button>
                  <button
                    onClick={handleDownloadFixPolicies}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Descargar
                  </button>
                </div>
              )}
            </div>
          )}

          {supabaseError && testResult?.writeReady !== false && (
            <div className="p-4 rounded-xl border bg-amber-950/40 border-amber-800/80 text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-100">Aviso de escritura / sincronización en Supabase</p>
                  <p className="mt-0.5 opacity-90">{supabaseError}</p>
                </div>
              </div>
              <button
                onClick={handleCopyFixPolicies}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shrink-0 cursor-pointer"
              >
                {copiedFix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedFix ? '¡SQL RLS Copiado!' : 'Copiar fix_policies.sql'}
              </button>
            </div>
          )}

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 bg-slate-950 border border-slate-800/80 rounded-xl">
              <span className="text-xs text-slate-400">Tenants Registrados</span>
              <p className="text-xl font-bold text-white mt-1">{tenants.length}</p>
              <span className="text-[11px] text-emerald-400">Comercios en Arequipa</span>
            </div>
            <div className="p-3.5 bg-slate-950 border border-slate-800/80 rounded-xl">
              <span className="text-xs text-slate-400">Productos en Catálogo</span>
              <p className="text-xl font-bold text-white mt-1">{products.length}</p>
              <span className="text-[11px] text-blue-400">Con fotos y stock asignado</span>
            </div>
            <div className="p-3.5 bg-slate-950 border border-slate-800/80 rounded-xl">
              <span className="text-xs text-slate-400">Pedidos Procesados</span>
              <p className="text-xl font-bold text-white mt-1">{orders.length}</p>
              <span className="text-[11px] text-amber-400">POS, WhatsApp y Catálogo</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Esquema de Tablas y SQL */}
      {activeTab === 'esquema' && (
        <div className="space-y-6 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-white text-base">Estructura Relacional Multi-Tenant</h3>
              <p className="text-xs text-slate-400">
                Selecciona una tabla para explorar sus columnas o exporta el script DDL completo
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyFixPolicies}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-300 transition-all cursor-pointer"
                title="Script rápido para corregir políticas RLS y permisos GRANT sin borrar datos"
              >
                {copiedFix ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                {copiedFix ? '¡Políticas Copiadas!' : 'Copiar fix_policies.sql'}
              </button>
              <button
                onClick={handleCopySchema}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '¡Copiado!' : 'Copiar SQL'}
              </button>
              <button
                onClick={handleDownloadSchema}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-all shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar schema.sql
              </button>
            </div>
          </div>

          {/* Table Selector Pills */}
          <div className="flex flex-wrap gap-2">
            {Object.keys(tableDefinitions).map((tbl) => (
              <button
                key={tbl}
                onClick={() => setSelectedTable(tbl)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all ${
                  selectedTable === tbl
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {tbl}
              </button>
            ))}
          </div>

          {/* Selected Table Detail */}
          {tableDefinitions[selectedTable] && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-emerald-400">{selectedTable}</span>
                <span className="text-xs text-slate-400">{tableDefinitions[selectedTable].desc}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-300 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2">Columna</th>
                      <th className="px-3 py-2">Tipo de Dato</th>
                      <th className="px-3 py-2">Descripción / Propósito</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {tableDefinitions[selectedTable].columns.map((col, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/50">
                        <td className="px-3 py-2 text-white font-medium">{col.name}</td>
                        <td className="px-3 py-2 text-emerald-300">{col.type}</td>
                        <td className="px-3 py-2 text-slate-400 font-sans">{col.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SQL Preview Box */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Vista previa del script SQL DDL (PostgreSQL + RLS):</span>
              <span className="font-mono text-slate-500">/supabase/schema.sql</span>
            </div>
            <pre className="p-4 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-emerald-300 max-h-64 overflow-y-auto leading-relaxed scrollbar-thin">
              {SUPABASE_SQL_SCHEMA}
            </pre>
          </div>
        </div>
      )}

      {/* Tab 3: Guía Rápida */}
      {activeTab === 'guia' && (
        <div className="space-y-4 pt-5">
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              Pasos para conectar tu proyecto de Supabase en 2 minutos:
            </h4>

            <ol className="space-y-3 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <div>
                  <p className="font-medium text-white">Crea tu proyecto en Supabase</p>
                  <p className="text-slate-400">
                    Ingresa a{' '}
                    <a
                      href="https://supabase.com/dashboard"
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 underline inline-flex items-center gap-0.5"
                    >
                      supabase.com/dashboard <ExternalLink className="w-3 h-3" />
                    </a>{' '}
                    y crea un nuevo proyecto en la región más cercana (ej. São Paulo o US East).
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <div>
                  <p className="font-medium text-white">Ejecuta el script SQL en el SQL Editor</p>
                  <p className="text-slate-400">
                    Copia el script de la pestaña <strong>Estructura de Tablas y SQL</strong>, ve al menú{' '}
                    <strong>SQL Editor</strong> en Supabase, pega el contenido y pulsa <strong>RUN</strong>.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <div>
                  <p className="font-medium text-white">Copia tu Project URL y Anon Key</p>
                  <p className="text-slate-400">
                    En Supabase ve a <strong>Project Settings → API</strong>. Copia tu <code>Project URL</code> y tu clave{' '}
                    <code>anon public</code> y pégalas en la pestaña <strong>Configuración y Conexión</strong>.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  4
                </span>
                <div>
                  <p className="font-medium text-white">Presiona "Probar Conexión" y "Sincronizar Datos"</p>
                  <p className="text-slate-400">
                    La plataforma verificará el enlace en tiempo real y sincronizará los comercios de Arequipa, sus
                    productos y órdenes en tu base de datos de Supabase.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* Tab 4: Datos de Prueba (Seed) */}
      {activeTab === 'seed' && (
        <div className="space-y-6 pt-5">
          {/* Seed Banner */}
          <div className="p-5 bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 border border-purple-800/40 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">Carga de Datos de Prueba (Seed Dataset)</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Arequipa, Perú
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                  Poblar las tablas de Supabase con datos coherentes de comercios arequipeños, catálogo con fotos dobles, stock en almacenes, clientes CRM, pedidos y citas.
                </p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopySeed}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all cursor-pointer"
              >
                {copiedSeed ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSeed ? '¡Copiado!' : 'Copiar seed.sql'}
              </button>
              <button
                onClick={handleDownloadSeed}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar seed.sql
              </button>
              <button
                onClick={handleSeedData}
                disabled={isSeeding}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white transition-all shadow-lg shadow-purple-900/40 disabled:opacity-50 cursor-pointer"
              >
                <Zap className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
                {isSeeding ? 'Sembrando datos...' : 'Cargar a Supabase Ahora'}
              </button>
            </div>
          </div>

          {/* Seed Result Alert */}
          {seedResult && (
            <div
              className={`p-4 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                seedResult.success
                  ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-200'
                  : 'bg-amber-950/40 border-amber-800/80 text-amber-200'
              }`}
            >
              <div className="flex items-start gap-3 flex-1">
                {seedResult.success ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-semibold">
                    {seedResult.success ? '¡Siembra de datos completada!' : 'Aviso al sembrar datos'}
                  </p>
                  <p className="text-xs mt-0.5 opacity-90">{seedResult.message}</p>
                  {seedResult.counts && (
                    <div className="flex flex-wrap gap-3 mt-2 text-xs font-mono">
                      <span className="px-2 py-0.5 bg-slate-900/80 rounded border border-slate-700">
                        Tenants: {seedResult.counts.tenants}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-900/80 rounded border border-slate-700">
                        Usuarios: {seedResult.counts.users}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-900/80 rounded border border-slate-700">
                        Productos: {seedResult.counts.products}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-900/80 rounded border border-slate-700">
                        Clientes: {seedResult.counts.customers}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-900/80 rounded border border-slate-700">
                        Pedidos: {seedResult.counts.orders}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {!seedResult.success && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={handleCopyFixPolicies}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all cursor-pointer"
                  >
                    {copiedFix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedFix ? '¡fix_policies Copiado!' : 'Copiar fix_policies.sql'}
                  </button>
                  <button
                    onClick={handleCopySchema}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? '¡schema.sql Copiado!' : 'Copiar schema.sql'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Summary Grid of Seed Dataset */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <span className="text-[11px] text-slate-400 block">Comercios</span>
              <span className="text-lg font-bold text-purple-400">4 Tenants</span>
              <span className="text-[10px] text-slate-500 block">Arequipa</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <span className="text-[11px] text-slate-400 block">Usuarios RBAC</span>
              <span className="text-lg font-bold text-indigo-400">5 Usuarios</span>
              <span className="text-[10px] text-slate-500 block">Admin & Vendedor</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <span className="text-[11px] text-slate-400 block">Catálogo</span>
              <span className="text-lg font-bold text-emerald-400">5 Productos</span>
              <span className="text-[10px] text-slate-500 block">Multi-Foto</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <span className="text-[11px] text-slate-400 block">Stock Almacén</span>
              <span className="text-lg font-bold text-amber-400">7 Variantes</span>
              <span className="text-[10px] text-slate-500 block">Tallas y Colores</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <span className="text-[11px] text-slate-400 block">Clientes CRM</span>
              <span className="text-lg font-bold text-blue-400">4 Clientes</span>
              <span className="text-[10px] text-slate-500 block">VIP & WhatsApp</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <span className="text-[11px] text-slate-400 block">Ventas</span>
              <span className="text-lg font-bold text-pink-400">4 Pedidos</span>
              <span className="text-[10px] text-slate-500 block">POS & Catálogo</span>
            </div>
          </div>

          {/* Seed SQL Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-slate-300">Vista previa del script de datos (seed.sql):</span>
              <span className="font-mono text-slate-500">/supabase/seed.sql</span>
            </div>
            <pre className="p-4 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-purple-300 max-h-72 overflow-y-auto leading-relaxed scrollbar-thin">
              {SUPABASE_SEED_SQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );

};
