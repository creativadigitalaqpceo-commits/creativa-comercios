import React from 'react';
import { SaasProvider, useSaas } from './context/SaasContext';
import { clearSupabaseCredentials } from './services/supabase';
import { Header } from './components/common/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { LoginModule } from './components/auth/LoginModule';
import { CatalogModule } from './components/modules/CatalogModule';
import { CatalogoVentaModule } from './components/modules/CatalogoVentaModule';
import { OrdersModule } from './components/modules/OrdersModule';
import { CrmModule } from './components/modules/CrmModule';
import { AgendaModule } from './components/modules/AgendaModule';
import { AlmacenModule } from './components/modules/AlmacenModule';
import { AnalisisModule } from './components/modules/AnalisisModule';
import { PublicCatalog } from './components/public/PublicCatalog';
import { EventBusInspector } from './components/modules/EventBusInspector';
import { CommercialCycleSimulator } from './components/simulator/CommercialCycleSimulator';
import { SuperAdminObservability } from './components/admin/SuperAdminObservability';
import { ArchitectureBlueprint } from './components/architecture/ArchitectureBlueprint';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado al renderizar la aplicación.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[AppErrorBoundary] Error capturado:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 shadow-2xl space-y-4">
            <h1 className="text-lg font-bold text-white">Error al cargar la interfaz</h1>
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded-xl p-3 font-mono break-words">
              {this.state.errorMessage}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
              >
                Reintentar Carga
              </button>
              <button
                type="button"
                onClick={() => {
                  clearSupabaseCredentials();
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
              >
                Restablecer Conexión Supabase
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const MainContent: React.FC = () => {
  const { viewMode, activeModule, currentUser } = useSaas();
  const isVendedor = currentUser.role === 'employee' || currentUser.roleType === 'vendedor';

  // If in public catalog mode, render the public storefront
  if (viewMode === 'public_catalog') {
    return <PublicCatalog />;
  }

  // If in cycle simulator mode
  if (viewMode === 'cycle_simulator') {
    return (
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        <CommercialCycleSimulator />
      </main>
    );
  }

  // If in event bus inspector mode
  if (viewMode === 'event_bus_inspector') {
    return (
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        <EventBusInspector />
      </main>
    );
  }

  // If in super admin / observability mode
  if (viewMode === 'super_admin') {
    return (
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        <SuperAdminObservability />
      </main>
    );
  }

  // If in architecture blueprint mode
  if (viewMode === 'architecture_blueprint') {
    return (
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        <ArchitectureBlueprint />
      </main>
    );
  }

  // Default: Merchant Dashboard (6 modules)
  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-20 md:pb-6">
      {activeModule === 'catalogo' && (isVendedor ? <CatalogoVentaModule /> : <CatalogModule />)}
      {activeModule === 'catalogo_venta' && <CatalogoVentaModule />}
      {activeModule === 'pedidos' && <OrdersModule />}
      {activeModule === 'crm' && <CrmModule />}
      {activeModule === 'agenda' && <AgendaModule />}
      {activeModule === 'almacen' && <AlmacenModule />}
      {activeModule === 'analisis' && <AnalisisModule />}
    </main>
  );
};

const RootApplication: React.FC = () => {
  const {
    isAuthenticated,
    viewMode,
    setViewMode,
    isSupabaseLoading,
    isSupabaseConnected,
    supabaseError,
    tenants,
  } = useSaas();

  // If viewing the public catalog, allow access without requiring login
  if (viewMode === 'public_catalog') {
    if (isSupabaseLoading && tenants.length === 0) {
      return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col items-center justify-center p-6 text-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-slate-800">Cargando catálogo desde Supabase...</p>
          <p className="text-xs text-slate-500">Conectando con la base de datos en tiempo real</p>
          <ToastContainer />
        </div>
      );
    }

    if (!isSupabaseConnected && tenants.length === 0) {
      return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="max-w-md bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">Catálogo sin conexión a Supabase</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {supabaseError || 'No hay conexión activa con Supabase para mostrar el catálogo de esta tienda.'}
            </p>
            <button
              onClick={() => {
                window.history.replaceState({}, '', window.location.pathname);
                setViewMode('merchant_dashboard');
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
            >
              Ir a Configurar Supabase / Acceso
            </button>
          </div>
          <ToastContainer />
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-indigo-500 selection:text-white">
        <PublicCatalog />
        <ToastContainer />
      </div>
    );
  }

  // If not authenticated, render the Main Access / Login Module
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen font-sans selection:bg-indigo-500 selection:text-white">
        <LoginModule />
        <ToastContainer />
      </div>
    );
  }

  // Authenticated application with Header and active module
  return (
    <div className="min-h-screen bg-slate-100/60 font-sans text-slate-900 selection:bg-indigo-500 selection:text-white">
      <Header />
      <MainContent />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <SaasProvider>
        <RootApplication />
      </SaasProvider>
    </AppErrorBoundary>
  );
}
