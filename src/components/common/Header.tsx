import React, { useState, useEffect } from 'react';
import { useSaas, AppViewMode, ActiveModule } from '../../context/SaasContext';
import { Role } from '../../types/saas';
import {
  Store,
  Activity,
  PlayCircle,
  Network,
  Bell,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShoppingBag,
  ChevronDown,
  Building2,
  Shield,
  Menu,
  X,
  LogOut,
  MapPin,
  Clock,
  User as UserIcon,
  ShieldCheck,
  Users,
  Database,
  RefreshCw,
  ExternalLink,
  Key,
  Copy,
  Check,
} from 'lucide-react';
import {
  getSupabaseCredentials,
  saveSupabaseCredentials,
  SUPABASE_FIX_POLICIES_SQL,
} from '../../services/supabase';

export const Header: React.FC = () => {
  const {
    viewMode,
    setViewMode,
    activeModule,
    setActiveModule,
    tenants,
    activeTenant,
    setActiveTenantId,
    currentUser,
    alerts,
    unreadAlertsCount,
    markAlertAsRead,
    resetToInitialData,
    logout,
    isSupabaseConnected,
    isSupabaseLoading,
    supabaseError,
    reloadFromSupabase,
    addToast,
  } = useSaas();

  const [showAlertsDropdown, setShowAlertsDropdown] = useState(false);
  const [showTenantDropdown, setShowTenantDropdown] = useState(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState(false);
  const [sbUrlInput, setSbUrlInput] = useState('');
  const [sbKeyInput, setSbKeyInput] = useState('');
  const [isSyncingSb, setIsSyncingSb] = useState(false);
  const [copiedFixSql, setCopiedFixSql] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Lima Time (America/Lima UTC-5)
  const [limaTime, setLimaTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = now.toLocaleTimeString('es-PE', {
        timeZone: 'America/Lima',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      setLimaTime(formatted);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Filter perspectives & modules according to logged user role
  const isSuperAdmin = currentUser.role === 'super_admin';
  const isVendedor = currentUser.role === 'employee' || currentUser.roleType === 'vendedor';

  const allModulesList: { id: ActiveModule; label: string; icon: string }[] = [
    { id: 'catalogo', label: 'Catálogo', icon: '📦' },
    { id: 'catalogo_venta', label: 'Catálogo de Venta', icon: '🛍️' },
    { id: 'pedidos', label: 'Pedidos', icon: '🛒' },
    { id: 'crm', label: 'CRM', icon: '👥' },
    { id: 'agenda', label: 'Agenda', icon: '📅' },
    { id: 'almacen', label: 'Almacén', icon: '🏭' },
    { id: 'analisis', label: 'Análisis', icon: '📊' },
  ];

  // En la sesión "Cliente Vendedor", eliminar la pestaña "Catálogo"
  const modulesList = isVendedor
    ? allModulesList.filter((m) => m.id !== 'catalogo')
    : allModulesList;

  const planBadges: Record<string, { label: string; bg: string; text: string }> = {
    basico: { label: 'Suscripción S/ 99/m', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300', text: 'Plan Único Todo Incluido' },
    pro: { label: 'Suscripción S/ 99/m', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300', text: 'Plan Único Todo Incluido' },
    premium: { label: 'Suscripción S/ 99/m', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300', text: 'Plan Único Todo Incluido' },
    business: { label: 'Suscripción S/ 99/m', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300', text: 'Plan Único Todo Incluido' },
  };

  const currentPlan = planBadges[activeTenant.plan] || planBadges.pro;


  const perspectives: { id: AppViewMode; label: string; icon: React.ReactNode; isSimulator?: boolean }[] = [
    { id: 'merchant_dashboard', label: 'Dashboard Comerciante', icon: <Store className="w-3.5 h-3.5" /> },
    { id: 'public_catalog', label: 'Catálogo Público', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'cycle_simulator', label: 'Ciclo Comercial (12 Pasos)', icon: <PlayCircle className="w-3.5 h-3.5" />, isSimulator: true },
    { id: 'event_bus_inspector', label: 'Event Bus & Streams', icon: <Network className="w-3.5 h-3.5" /> },
    ...(!isVendedor
      ? [{ id: 'super_admin' as AppViewMode, label: 'Super Admin & Infra', icon: <Activity className="w-3.5 h-3.5" /> }]
      : []),
  ];

  const handleSelectPerspective = (mode: AppViewMode) => {
    setViewMode(mode);
    setMobileMenuOpen(false);
  };

  const handleSelectModule = (mod: ActiveModule) => {
    setActiveModule(mod);
    if (viewMode !== 'merchant_dashboard') {
      setViewMode('merchant_dashboard');
    }
    setMobileMenuOpen(false);
  };

  const getRolePresentation = (role: Role) => {
    switch (role) {
      case 'super_admin':
        return {
          title: 'Superusuario',
          subtitle: 'Administrador Global',
          badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
          icon: <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />,
        };
      case 'tenant_owner':
      case 'tenant_admin':
        return {
          title: 'Cliente Admin',
          subtitle: 'Admin de Tienda (Arequipa)',
          badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
          icon: <Building2 className="w-3.5 h-3.5 text-indigo-400" />,
        };
      case 'employee':
        return {
          title: 'Cliente Vendedor',
          subtitle: 'Ventas & Atención',
          badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          icon: <Users className="w-3.5 h-3.5 text-emerald-400" />,
        };
    }
  };

  const roleInfo = getRolePresentation(currentUser.role);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      {/* 1. Top System Bar (Location Arequipa, Lima Timezone, Operational status, User chip, Logout) */}
      <div className="bg-slate-900 text-slate-300 text-xs px-3 sm:px-4 py-1.5 flex items-center justify-between border-b border-slate-800 gap-2">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 whitespace-nowrap shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse"></span>
            OPERATIVO
          </span>

          {/* Location Badge: Arequipa, Perú */}
          <span className="hidden md:inline-flex items-center space-x-1 text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700 text-[11px]">
            <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
            <span>Arequipa, PE</span>
          </span>

          {/* Timezone: Lima (UTC-5) */}
          <span className="hidden lg:inline-flex items-center space-x-1 text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700 text-[11px] font-mono">
            <Clock className="w-3 h-3 text-cyan-400 shrink-0" />
            <span>Lima {limaTime}</span>
          </span>

          <span className="hidden sm:inline text-slate-400 truncate">
            Tenant: <code className="text-amber-300 font-mono font-semibold">{activeTenant.id}</code>
          </span>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {/* Tenant Switcher (Desktop / Tablet) - ONLY FOR SUPER ADMIN */}
          {isSuperAdmin ? (
            <div className="relative hidden sm:block">
              <button
                onClick={() => {
                  setShowTenantDropdown(!showTenantDropdown);
                }}
                className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded-lg border border-slate-700 text-xs transition cursor-pointer"
                aria-label="Cambiar comercio"
                title="Super Admin: Cambiar de comercio"
              >
                <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                <span className="max-w-[120px] md:max-w-[150px] truncate font-medium">{activeTenant.name}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {showTenantDropdown && (
                <div className="absolute right-0 mt-1 w-72 bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 py-1.5 z-50">
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 flex items-center justify-between">
                    <span>Comercios (Arequipa)</span>
                    <span className="text-[10px] text-indigo-600 font-mono">RLS Context</span>
                  </div>
                  {tenants.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setActiveTenantId(t.id);
                        setShowTenantDropdown(false);
                      }}
                      className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 transition text-xs ${
                        t.id === activeTenant.id ? 'bg-indigo-50/70 text-indigo-900 font-semibold' : ''
                      }`}
                    >
                      <div>
                        <div className="text-slate-900 font-medium">{t.name}</div>
                        <div className="text-[11px] text-slate-500">{t.address || t.businessType}</div>
                      </div>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                        {t.plan}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Clean static badge for client Admin & Vendedor (NO DROPDOWN) */
            <div className="hidden sm:flex items-center space-x-1.5 bg-slate-800 text-slate-200 px-2.5 py-1 rounded-lg border border-slate-700 text-xs">
              <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="max-w-[140px] md:max-w-[180px] truncate font-medium">{activeTenant.name}</span>
            </div>
          )}

          {/* Authenticated User Badge (No dropdown; access is managed via Login) */}
          <div
            className="flex items-center space-x-2 bg-slate-800/90 text-white px-2.5 py-1 rounded-lg border border-slate-700 text-xs shadow-xs"
            title={`${currentUser.name} • ${roleInfo.title} • ${currentUser.location || 'Arequipa, Perú'}`}
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-4 h-4 rounded-full object-cover border border-slate-600 shrink-0"
            />
            <span className="font-semibold text-xs hidden xs:inline max-w-[100px] md:max-w-[130px] truncate">
              {(currentUser?.name || 'Usuario').split(' ')[0]}
            </span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${roleInfo.badgeClass}`}>
              {roleInfo.title}
            </span>
          </div>

          {/* Supabase Live Data Status Pill */}
          <button
            onClick={() => {
              const creds = getSupabaseCredentials();
              setSbUrlInput(creds.url);
              setSbKeyInput(creds.anonKey);
              setShowSupabaseModal(true);
            }}
            title={
              isSupabaseConnected
                ? '🟢 Supabase Conectado: Usando únicamente datos de PostgreSQL Supabase en tiempo real'
                : '🟡 Supabase: Configurar credenciales para cargar únicamente datos de Supabase'
            }
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
              isSupabaseConnected
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                : 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30'
            }`}
          >
            <Database className="w-3 h-3 text-emerald-400" />
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isSupabaseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            ></span>
            <span className="hidden sm:inline">
              {isSupabaseConnected ? 'Supabase En Vivo' : 'Supabase Conectar'}
            </span>
          </button>

          {/* Quick Access to Supabase DB for Super Admin */}
          {isSuperAdmin && (
            <button
              onClick={() => {
                setViewMode('super_admin');
              }}
              title="Base de datos Supabase & Multi-Tenancy"
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 hover:text-white text-[11px] font-medium transition cursor-pointer"
            >
              <span className="hidden sm:inline">Infra & SQL</span>
            </button>
          )}

          {/* Logout Button */}
          <button
            onClick={logout}
            title="Cerrar sesión e ir a la pantalla de acceso"
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 hover:text-white text-[11px] font-medium transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden md:inline">Cerrar Sesión</span>
          </button>


          {/* Reseed / Reload Supabase Data */}
          <button
            onClick={resetToInitialData}
            title="Recargar / Resembrar datos en Supabase"
            className="flex items-center space-x-1 px-2 py-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 text-[11px] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Main Navigation Header */}
      <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 md:gap-4">
        {/* Brand & Active Tenant Label */}
        <div className="flex items-center space-x-2.5 min-w-0">
          <button
            onClick={() => handleSelectPerspective('merchant_dashboard')}
            className="flex items-center justify-center shrink-0 cursor-pointer"
            title="Ir a Dashboard"
          >
            {isSuperAdmin ? (
              <img
                src="/assets/aistudio/Logo_youtube_e487ef9f.png"
                alt="Creativa Comercios"
                className="h-9 w-auto rounded-xl object-contain shadow-xs border border-slate-200"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center text-white shadow-xs font-black text-lg">
                {(activeTenant?.name || 'C').charAt(0)}
              </div>
            )}
          </button>
          <div className="min-w-0">
            <div className="flex items-center space-x-2 flex-wrap">
              <span className="font-bold text-slate-900 text-sm sm:text-base leading-tight tracking-tight truncate max-w-[130px] xs:max-w-[200px] sm:max-w-none">
                {isSuperAdmin ? 'Creativa Comercios' : activeTenant.name}
              </span>
              {isSuperAdmin ? (
                <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold border bg-purple-50 text-purple-700 border-purple-200 hidden xs:inline-block">
                  Super Admin Global
                </span>
              ) : (
                <span
                  className={`text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-bold border hidden sm:inline-block ${currentPlan.bg}`}
                  title={currentPlan.text}
                >
                  Plan {currentPlan.label}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 hidden sm:flex items-center space-x-2">
              <span className="truncate">{activeTenant.address || 'Cercado de Arequipa'}</span>
              <span>•</span>
              <span className="text-emerald-600 font-medium">Zona Horaria: Lima</span>
            </div>
          </div>
        </div>

        {/* Desktop & Large Tablet: Perspective Tabs - ONLY SHOWN FOR SUPER ADMIN */}
        {isSuperAdmin && (
          <nav aria-label="Perspectivas del SaaS" className="hidden lg:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-medium space-x-1 shrink-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">
              Creativa Comercios:
            </span>
            {perspectives.map((p) => {
              const isActive = viewMode === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setViewMode(p.id)}
                  className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${
                    isActive
                      ? p.isSimulator
                        ? 'bg-purple-600 text-white shadow-xs font-semibold'
                        : 'bg-white text-indigo-700 shadow-xs font-semibold'
                      : p.isSimulator
                      ? 'text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100/70'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                >
                  {p.icon}
                  <span>{p.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Right Section: Mobile Menu Trigger + Alerts Bell */}
        <div className="flex items-center space-x-2 shrink-0">
          {/* Active Mode indicator for Mobile - ONLY FOR SUPER ADMIN */}
          {isSuperAdmin && (
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold"
            >
              <span className="max-w-[110px] truncate">
                {perspectives.find((p) => p.id === viewMode)?.label || 'Menú'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}

          {/* Notifications Bell */}
          <div className="relative">
            <button
              onClick={() => setShowAlertsDropdown(!showAlertsDropdown)}
              className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Notificaciones"
            >
              <Bell className="w-4 h-4" />
              {unreadAlertsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center animate-bounce">
                  {unreadAlertsCount}
                </span>
              )}
            </button>

            {/* Notifications Popover */}
            {showAlertsDropdown && (
              <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50">
                <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                  <span className="font-semibold text-xs text-slate-800">
                    Alertas & Notificaciones ({alerts.length})
                  </span>
                  <span className="text-[11px] text-slate-400">WhatsApp / Lima Time</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {alerts.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">No hay alertas registradas</div>
                  ) : (
                    alerts.map((al) => (
                      <div
                        key={al.id}
                        onClick={() => markAlertAsRead(al.id)}
                        className={`p-3 text-xs hover:bg-slate-50 cursor-pointer transition ${
                          !al.read ? 'bg-amber-50/50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <span className="font-medium text-slate-900 flex items-center space-x-1.5">
                            {al.severity === 'alta' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            )}
                            <span className="truncate">{al.title}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0 ml-2 font-mono">
                            {new Date(al.timestamp).toLocaleTimeString('es-PE', {
                              timeZone: 'America/Lima',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-1 text-[11px] leading-relaxed">{al.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
            aria-label="Abrir navegación móvil"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3. Sub-Navbar: Modules Bar (Active in Merchant Dashboard) */}
      {viewMode === 'merchant_dashboard' && (
        <div className="bg-slate-50 border-t border-slate-200 px-2 sm:px-4 py-1.5 flex items-center space-x-1 overflow-x-auto scrollbar-none touch-pan-x scroll-smooth">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 sm:mr-2 shrink-0 hidden md:inline">
            Módulos:
          </span>
          {modulesList.map((m) => {
            const isActive = activeModule === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setActiveModule(m.id)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs transition font-medium whitespace-nowrap cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <span>{m.icon}</span>
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 4. Mobile Drawer / Modal Sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-sm h-full flex flex-col shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center space-x-2.5">
                {isSuperAdmin ? (
                  <img
                    src="/assets/aistudio/Logo_youtube_e487ef9f.png"
                    alt="Creativa Comercios"
                    className="h-8 w-auto rounded-lg object-contain border border-slate-700"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-pink-500 flex items-center justify-center font-black text-white text-sm">
                    {(activeTenant?.name || 'C').charAt(0)}
                  </div>
                )}
                <div>
                  <div className="font-bold text-sm">
                    {isSuperAdmin ? 'Creativa Comercios' : activeTenant.name}
                  </div>
                  <div className="text-[10px] text-slate-300">Arequipa, Perú • Zona Lima</div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-6 flex-1">
              {/* User Session Info Card */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full object-cover border border-indigo-200"
                  />
                  <div>
                    <div className="font-bold text-xs text-slate-900">{currentUser.name}</div>
                    <div className="text-[10px] text-slate-500">{roleInfo.title}</div>
                    <div className="text-[9px] text-indigo-600 font-semibold">📍 Arequipa, PE</div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="px-2.5 py-1.5 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-100 transition flex items-center space-x-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>

              {/* Tenant Switcher Section - ONLY FOR SUPER ADMIN */}
              {isSuperAdmin ? (
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Comercios Registrados (Arequipa)
                  </label>
                  <div className="space-y-1.5">
                    {tenants.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setActiveTenantId(t.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition text-xs flex items-center justify-between ${
                          t.id === activeTenant.id
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 font-semibold'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div>
                          <div className="font-bold">{t.name}</div>
                          <div className="text-[11px] text-slate-500">{t.address || t.businessType}</div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 uppercase">
                          {t.plan}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Comercio Asignado</div>
                  <div className="font-bold text-slate-900 text-xs mt-0.5">{activeTenant.name}</div>
                  <div className="text-[11px] text-slate-500">{activeTenant.address || 'Cercado de Arequipa, Perú'}</div>
                </div>
              )}

              {/* Authenticated User Profile */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-8 h-8 rounded-full object-cover border border-slate-300 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-slate-900 truncate">{currentUser.name}</div>
                    <div className="text-[10px] text-slate-500 font-mono truncate">{currentUser.email}</div>
                    <span className={`inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded border ${roleInfo.badgeClass}`}>
                      {roleInfo.title}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold border border-rose-200 transition shrink-0 flex items-center space-x-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>

              {/* Perspectives List - ONLY FOR SUPER ADMIN */}
              {isSuperAdmin && (
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Vistas Creativa Comercios
                  </label>
                  <div className="space-y-1">
                    {perspectives.map((p) => {
                      const isActive = viewMode === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => handleSelectPerspective(p.id)}
                          className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition ${
                            isActive
                              ? 'bg-indigo-600 text-white font-bold shadow-xs'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {p.icon}
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 6 Modules Quick Access */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Módulos de Comercio
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {modulesList.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => handleSelectModule(m.id)}
                      className={`flex items-center space-x-2 p-2 rounded-xl text-xs font-medium border text-left transition ${
                        viewMode === 'merchant_dashboard' && activeModule === m.id
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-900 font-bold'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-base">{m.icon}</span>
                      <span className="truncate">{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
              <span>Arequipa • <strong className="text-slate-900">PEN (S/)</strong></span>
              <button
                onClick={() => {
                  resetToInitialData();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center space-x-1 text-indigo-600 font-semibold hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sincronizar Supabase</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Mobile Bottom Navigation Dock (Thumb-friendly quick bar on phones) */}
      {viewMode === 'merchant_dashboard' && (
        <nav aria-label="Navegación móvil inferior" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1 py-1 flex items-center justify-around shadow-lg safe-bottom">
          {modulesList.slice(0, 5).map((m) => {
            const isActive = activeModule === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setActiveModule(m.id)}
                className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition min-w-[48px] ${
                  isActive
                    ? 'text-indigo-600 font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span className="text-base leading-none">{m.icon}</span>
                <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-[54px]">
                  {m.label.split(' ')[0]}
                </span>
                {isActive && <span className="w-1 h-1 rounded-full bg-indigo-600 mt-0.5"></span>}
              </button>
            );
          })}
          {modulesList.length > 5 && (
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center py-1 px-1 rounded-xl transition text-slate-500 hover:text-slate-900 min-w-[48px]"
            >
              <Menu className="w-4 h-4 text-slate-600" />
              <span className="text-[10px] tracking-tight mt-0.5">Más</span>
            </button>
          )}
        </nav>
      )}

      {/* 6. Supabase Connection & Live Data Modal */}
      {showSupabaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden text-slate-800">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 to-emerald-950 p-5 text-white flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white flex items-center space-x-2">
                    <span>Base de Datos Supabase</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isSupabaseConnected
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      {isSupabaseConnected ? '🟢 EN VIVO' : '🔴 SIN CONEXIÓN'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {isSupabaseConnected
                      ? 'La aplicación está consumiendo y mutando datos directamente desde Supabase.'
                      : 'Configura tus credenciales para conectar las tablas de Supabase en vivo.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSupabaseModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Status Banner */}
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start space-x-3 ${
                  isSupabaseConnected && !supabaseError
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isSupabaseConnected && !supabaseError ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <div className="flex-1">
                  <p className="font-semibold text-xs">
                    {isSupabaseConnected && !supabaseError
                      ? 'Operando 100% con datos de Supabase'
                      : supabaseError
                      ? 'Aviso de permisos / escritura en Supabase'
                      : 'Conexión pendiente o error en Supabase'}
                  </p>
                  <p className="text-[11px] mt-0.5 opacity-90">
                    {supabaseError
                      ? supabaseError
                      : isSupabaseConnected
                      ? 'Los comercios, usuarios (Admin y Vendedor), productos, pedidos y citas se sincronizan en tiempo real con PostgreSQL.'
                      : 'Ingresa tu Project URL y Anon Key a continuación o agrégalos en variables de entorno VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'}
                  </p>
                  {supabaseError && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(SUPABASE_FIX_POLICIES_SQL);
                        setCopiedFixSql(true);
                        addToast(
                          'purple',
                          'fix_policies.sql Copiado',
                          'Pégalo y ejecútalo en el SQL Editor de Supabase para habilitar escritura.'
                        );
                        setTimeout(() => setCopiedFixSql(false), 2500);
                      }}
                      className="mt-2 inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition cursor-pointer"
                    >
                      {copiedFixSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedFixSql ? '¡fix_policies.sql Copiado!' : 'Copiar fix_policies.sql'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Sync Live Button */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Sincronización en Tiempo Real</h4>
                    <p className="text-[11px] text-slate-500">
                      Recarga todas las tablas de Supabase a la interfaz inmediatamente.
                    </p>
                  </div>
                  <button
                    disabled={isSyncingSb || isSupabaseLoading}
                    onClick={async () => {
                      setIsSyncingSb(true);
                      const ok = await reloadFromSupabase();
                      setIsSyncingSb(false);
                      if (ok) {
                        setShowSupabaseModal(false);
                      }
                    }}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold text-xs shadow-xs transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSb || isSupabaseLoading ? 'animate-spin' : ''}`} />
                    <span>{isSyncingSb || isSupabaseLoading ? 'Cargando...' : 'Recargar Datos'}</span>
                  </button>
                </div>
              </div>

              {/* Credentials Form */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                    <Key className="w-3.5 h-3.5 text-slate-500" />
                    <span>Credenciales de Supabase</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">Persistencia Local</span>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 block mb-1">
                    Supabase Project URL
                  </label>
                  <input
                    type="url"
                    value={sbUrlInput}
                    onChange={(e) => setSbUrlInput(e.target.value)}
                    placeholder="https://xyzproject.supabase.co"
                    className="w-full text-xs font-mono px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 block mb-1">
                    Supabase Anon Public API Key
                  </label>
                  <input
                    type="password"
                    value={sbKeyInput}
                    onChange={(e) => setSbKeyInput(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="w-full text-xs font-mono px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                  />
                </div>

                <div className="pt-1 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={async () => {
                      saveSupabaseCredentials(sbUrlInput, sbKeyInput);
                      addToast('info', 'Conectando Supabase', 'Validando credenciales y cargando tablas...');
                      await reloadFromSupabase(false);
                    }}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                  >
                    Guardar y Conectar Supabase
                  </button>
                </div>
              </div>

              {/* Super Admin Quick Link & RLS Fix */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(SUPABASE_FIX_POLICIES_SQL);
                    setCopiedFixSql(true);
                    addToast(
                      'purple',
                      'fix_policies.sql Copiado',
                      'Pégalo y ejecútalo en el SQL Editor de Supabase para habilitar escritura.'
                    );
                    setTimeout(() => setCopiedFixSql(false), 2500);
                  }}
                  className="text-amber-700 font-semibold hover:underline flex items-center space-x-1 cursor-pointer"
                >
                  {copiedFixSql ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedFixSql ? '¡fix_policies.sql Copiado!' : 'Copiar SQL Políticas RLS'}</span>
                </button>
                <button
                  onClick={() => {
                    setViewMode('super_admin');
                    setShowSupabaseModal(false);
                  }}
                  className="text-emerald-700 font-semibold hover:underline flex items-center space-x-1 cursor-pointer"
                >
                  <span>Ver Script SQL en Super Admin</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setShowSupabaseModal(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
