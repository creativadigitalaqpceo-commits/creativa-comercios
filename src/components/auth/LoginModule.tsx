import React, { useState, useEffect } from 'react';
import { useSaas } from '../../context/SaasContext';
import {
  getSupabaseCredentials,
  saveSupabaseCredentials,
  SUPABASE_SQL_SCHEMA,
  SUPABASE_FIX_POLICIES_SQL,
  seedSupabaseTestData,
} from '../../services/supabase';
import {
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Users,
  MapPin,
  Clock,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Database,
  RefreshCw,
  CheckCircle2,
  Copy,
  Check,
  Key,
  Zap,
} from 'lucide-react';

export const LoginModule: React.FC = () => {
  const {
    login,
    isSupabaseConnected,
    isSupabaseLoading,
    supabaseError,
    reloadFromSupabase,
    tenants,
    availableUsers,
    addToast,
  } = useSaas();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Supabase Setup Panel State
  const [showSupabasePanel, setShowSupabasePanel] = useState(false);
  const [sbUrl, setSbUrl] = useState('');
  const [sbAnonKey, setSbAnonKey] = useState('');
  const [isConnectingSb, setIsConnectingSb] = useState(false);
  const [isSeedingSb, setIsSeedingSb] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedFixSql, setCopiedFixSql] = useState(false);

  // Live Lima Time (America/Lima UTC-5)
  const [limaTime, setLimaTime] = useState('');

  useEffect(() => {
    const creds = getSupabaseCredentials();
    setSbUrl(creds.url);
    setSbAnonKey(creds.anonKey);
  }, []);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = now.toLocaleTimeString('es-PE', {
        timeZone: 'America/Lima',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      setLimaTime(formatted);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isSupabaseConnected) {
      setShowSupabasePanel(true);
      setErrorMessage(
        supabaseError ||
          'Debes conectar tu proyecto de Supabase antes de iniciar sesión. Configura tu Project URL y Anon Key.'
      );
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      const res = login(identifier, password);
      setIsLoading(false);
      if (!res.success) {
        setErrorMessage(res.message || 'Error al iniciar sesión.');
      }
    }, 250);
  };

  const handleConnectSupabase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrl.trim() || !sbAnonKey.trim()) {
      addToast('warning', 'Campos incompletos', 'Ingresa la Project URL y Anon Public Key de Supabase.');
      return;
    }

    setIsConnectingSb(true);
    saveSupabaseCredentials(sbUrl.trim(), sbAnonKey.trim());
    const ok = await reloadFromSupabase(true);
    setIsConnectingSb(false);
    if (ok) {
      setErrorMessage(null);
      setShowSupabasePanel(false);
    }
  };

  const handleSeedFromLogin = async () => {
    setIsSeedingSb(true);
    const res = await seedSupabaseTestData();
    if (res.success) {
      addToast('success', 'Datos cargados en Supabase', res.message);
      await reloadFromSupabase(true);
    } else {
      addToast('warning', 'Aviso al cargar datos', res.message);
    }
    setIsSeedingSb(false);
  };

  const handleCopySchemaSql = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSql(true);
    addToast('purple', 'schema.sql Copiado', 'Pégalo y ejecútalo en el SQL Editor de tu proyecto Supabase.');
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleCopyFixPoliciesSql = () => {
    navigator.clipboard.writeText(SUPABASE_FIX_POLICIES_SQL);
    setCopiedFixSql(true);
    addToast('purple', 'fix_policies.sql Copiado', 'Pégalo y ejecútalo (RUN) en el SQL Editor de Supabase para corregir RLS.');
    setTimeout(() => setCopiedFixSql(false), 2500);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-slate-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Top Bar with Location & Lima Time */}
      <header className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-800 text-xs">
        <div className="flex items-center space-x-3">
          <img
            src="/assets/aistudio/Logo_youtube_e487ef9f.png"
            alt="Logo Creativa Comercios"
            className="h-10 sm:h-11 w-auto rounded-xl object-contain shadow-md border border-slate-700/70"
          />
          <div>
            <span className="font-extrabold text-white text-base tracking-tight">Creativa Comercios</span>
            <span className="text-slate-400 text-[11px] block">Plataforma Comercial Multi-Tenant</span>
          </div>
        </div>

        {/* Geographic & Timezone */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-slate-300">
          <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700 font-medium text-[11px]">
            <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>Arequipa, Perú</span>
          </div>

          <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700 font-mono text-[11px]">
            <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Zona Lima: {limaTime || 'Cargando...'} (PET / UTC-5)</span>
          </div>
        </div>
      </header>

      {/* Main Login Content Card */}
      <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Side: System Explanation & Plan Info (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Módulo de Acceso Principal (RBAC)</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Control de Accesos por Rol de Usuario
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              El sistema opera 100% conectado a <strong>Supabase PostgreSQL</strong>: el <strong>Superusuario</strong> gestiona la infraestructura completa, mientras que cada comercio dispone de 2 perfiles: <strong>Administrador</strong> y <strong>Vendedor</strong>.
            </p>
          </div>

          {/* Plan & Architecture Overview */}
          <div className="space-y-3 pt-1">
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 shadow-md space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-700">
                <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  Suscripción Creativa Comercios
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  S/ 99.00 PEN / mes
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Un solo plan integral con acceso completo a todos los módulos: Catálogo de Venta digital con enlace único, control de stock en almacén, CRM comercial, WhatsApp, agenda y métricas.
              </p>
            </div>

            {/* 2 Users per Account Rule Card */}
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 shadow-md space-y-2">
              <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-indigo-400" />
                Estructura de Cuentas (2 Usuarios por Tenant)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300 pt-1">
                <div className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-700/50">
                  <span className="font-bold text-indigo-300 block">1. Administrador</span>
                  <span className="text-[11px] text-slate-400">Control total del comercio, catálogo, stock de almacén y ventas.</span>
                </div>
                <div className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-700/50">
                  <span className="font-bold text-emerald-300 block">2. Vendedor</span>
                  <span className="text-[11px] text-slate-400">Atención al cliente, pedidos, CRM y agenda de citas.</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Login Form (5 cols) */}
        <div className="lg:col-span-5 bg-white text-slate-900 p-6 sm:p-7 rounded-3xl shadow-2xl border border-slate-200">
          <div className="mb-4 pb-4 border-b border-slate-100 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Ingreso al Sistema</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Validación de credenciales
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Username / Email field */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Usuario o Correo Electrónico
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  placeholder="superadmin, admin o vendedor"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-medium text-slate-900"
                />
              </div>
            </div>

            {/* Password field */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-slate-700">Contraseña</label>
                <span className="text-[11px] text-slate-400 font-mono">Validación de credenciales</span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-9 py-2.5 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-mono text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember me */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Recordar sesión en este equipo</span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-60"
            >
              {isLoading ? (
                <span>Validando credenciales...</span>
              ) : (
                <>
                  <span>Ingresar al Sistema</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* Footer / Server Region Info */}
      <footer className="max-w-6xl w-full mx-auto pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div>
          <span>Creativa Comercios • Plataforma Comercial Arequipa</span>
          <span className="mx-2">•</span>
          <span>Moneda Oficial: <strong className="text-white">PEN (S/)</strong></span>
        </div>

        <div className="flex items-center space-x-2 text-[11px]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Plataforma Comercial Multi-Tenant en Línea</span>
        </div>
      </footer>
    </div>
  );
};

