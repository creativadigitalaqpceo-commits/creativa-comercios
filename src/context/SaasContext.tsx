import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  Tenant,
  PlanType,
  User,
  Role,
  Product,
  ProductVariant,
  Order,
  Customer,
  CustomerInteraction,
  Appointment,
  Supplier,
  WarehouseLocation,
  PurchaseOrder,
  StockTransfer,
  InventoryAdjustment,
  DailyMetric,
  SystemAlert,
  BusEvent,
  EventType,
  OFFICIAL_WHATSAPP_DISPLAY,
} from '../types/saas';
import { eventBus } from '../services/eventBus';
import {
  isSupabaseConfigured,
  isValidUuid,
  generateUuid,
  testSupabaseConnection,
  testSupabaseWritePermission,
  SupabaseMutationResult,
  fetchTenantsFromSupabase,
  fetchUsersFromSupabase,
  fetchProductsFromSupabase,
  fetchCustomersFromSupabase,
  fetchCustomerInteractionsFromSupabase,
  fetchOrdersFromSupabase,
  fetchAppointmentsFromSupabase,
  fetchSuppliersFromSupabase,
  fetchPurchaseOrdersFromSupabase,
  fetchStockTransfersFromSupabase,
  fetchInventoryAdjustmentsFromSupabase,
  fetchSystemEventsFromSupabase,
  saveTenantToSupabase,
  deleteTenantFromSupabase,
  saveUserToSupabase,
  deleteUserFromSupabase,
  saveProductToSupabase,
  saveVariantToSupabase,
  deleteProductFromSupabase,
  saveOrderToSupabase,
  deleteOrderFromSupabase,
  saveCustomerToSupabase,
  saveCustomerInteractionToSupabase,
  saveAppointmentToSupabase,
  savePurchaseOrderToSupabase,
  saveStockTransferToSupabase,
  saveInventoryAdjustmentToSupabase,
  saveSystemEventToSupabase,
  seedSupabaseTestData,
  subscribeToSupabaseRealtime,
} from '../services/supabase';

export type AppViewMode =
  | 'merchant_dashboard'
  | 'public_catalog'
  | 'super_admin'
  | 'cycle_simulator'
  | 'event_bus_inspector'
  | 'architecture_blueprint';

export type ActiveModule = 'catalogo' | 'catalogo_venta' | 'pedidos' | 'crm' | 'agenda' | 'almacen' | 'analisis';

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'purple';
  title: string;
  message: string;
  timestamp: string;
}

const EMPTY_TENANT: Tenant = {
  id: '',
  slug: 'sin-conexion',
  name: 'Esperando conexión Supabase',
  businessType: 'Multi-Tenant SaaS',
  phone: OFFICIAL_WHATSAPP_DISPLAY,
  email: 'soporte@saasgalerias.pe',
  logo: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&auto=format&fit=crop&q=80',
  plan: 'pro',
  monthlyFee: 99,
  currency: 'PEN',
  resourceUsagePercent: 0,
  activeUsers: 0,
  createdAt: new Date().toISOString(),
  city: 'Arequipa',
  department: 'Arequipa',
  country: 'Perú',
  address: 'Arequipa, Perú',
  timezone: 'America/Lima',
};

const GUEST_USER: User = {
  id: '',
  tenantId: '',
  username: 'invitado',
  name: 'Sin sesión',
  email: '',
  role: 'tenant_admin',
  roleType: 'admin',
  roleTitle: 'Invitado',
  avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  location: 'Arequipa, Perú',
};

const DEFAULT_WAREHOUSE_LOCATIONS: WarehouseLocation[] = [
  { id: 'loc-central', name: 'Almacén Central Mercaderes (Arequipa)', code: 'AQP-CEN', type: 'deposito' },
  { id: 'loc-siglo', name: 'Tienda Siglo XX - Mostrador (Arequipa)', code: 'AQP-S20', type: 'tienda' },
  { id: 'loc-cayma', name: 'Tienda Mall Plaza Cayma (Arequipa)', code: 'AQP-CAY', type: 'tienda' },
  { id: 'loc-yanahuara', name: 'Almacén Yanahuara (Arequipa)', code: 'AQP-YAN', type: 'deposito' },
];

function buildDailyMetricsFromData(
  orders: Order[],
  customers: Customer[],
  appointments: Appointment[]
): DailyMetric[] {
  const days: DailyMetric[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const dateKey = d.toISOString().split('T')[0];

    const dayOrders = orders.filter(
      (o) => (o.createdAt || '').startsWith(dateKey) && o.status !== 'cancelado'
    );
    const revenue = dayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const ordersCount = dayOrders.length;
    const newCustomers = customers.filter((c) => (c.createdAt || '').startsWith(dateKey)).length;
    const appointmentsCount = appointments.filter((a) => a.date === dateKey).length;

    days.push({
      date: dateKey,
      revenue,
      ordersCount,
      averageTicket: ordersCount > 0 ? revenue / ordersCount : 0,
      newCustomers,
      appointmentsCount,
    });
  }
  return days;
}

function buildAlertsFromProducts(products: Product[]): SystemAlert[] {
  const alerts: SystemAlert[] = [];
  for (const prod of products) {
    for (const v of prod.variants) {
      if (v.stockActual <= v.puntoReorden) {
        alerts.push({
          id: `alert-stock-${v.id}`,
          tenantId: prod.tenantId,
          type: 'stock_bajo',
          severity: v.stockActual === 0 ? 'critica' : 'alta',
          title: `Stock Bajo: ${prod.name} (${v.name})`,
          message: `Quedan ${v.stockActual} unidades en ${v.location} (Punto de reorden: ${v.puntoReorden}).`,
          timestamp: new Date().toISOString(),
          read: false,
        });
      }
    }
  }
  return alerts;
}

interface SaasContextType {
  // Navigation & Personas
  viewMode: AppViewMode;
  setViewMode: (mode: AppViewMode) => void;
  activeModule: ActiveModule;
  setActiveModule: (module: ActiveModule) => void;

  // Multi-Tenancy & Auth
  tenants: Tenant[];
  activeTenant: Tenant;
  setActiveTenantId: (tenantId: string) => void;
  createTenant: (tenantData: {
    name: string;
    slug?: string;
    businessType: string;
    phone: string;
    email: string;
    logo?: string;
    plan: PlanType;
    monthlyFee?: number;
    address?: string;
    initialAdmin?: { name: string; username: string; email: string; password?: string };
    initialVendedor?: { name: string; username: string; email: string; password?: string };
  }) => Promise<Tenant>;
  updateTenant: (tenantId: string, updates: Partial<Tenant>) => Promise<void>;
  deleteTenant: (tenantId: string) => { success: boolean; message?: string };
  currentUser: User;
  setCurrentUserRole: (role: Role) => void;
  availableUsers: User[];
  createUser: (userData: {
    name: string;
    username: string;
    email: string;
    password: string;
    tenantId: string;
    roleType: 'admin' | 'vendedor';
    location?: string;
    avatar?: string;
  }) => Promise<User>;
  updateUser: (userId: string, updates: Partial<User>) => Promise<void>;
  deleteUser: (userId: string) => { success: boolean; message?: string };
  hasPermission: (action: string) => boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => { success: boolean; message?: string };
  logout: () => void;

  // Data by Module (100% from Supabase)
  products: Product[];
  orders: Order[];
  customers: Customer[];
  interactions: CustomerInteraction[];
  appointments: Appointment[];
  suppliers: Supplier[];
  locations: WarehouseLocation[];
  purchaseOrders: PurchaseOrder[];
  transfers: StockTransfer[];
  adjustments: InventoryAdjustment[];
  dailyMetrics: DailyMetric[];
  alerts: SystemAlert[];

  // Event Bus state
  events: BusEvent[];
  emitSystemEvent: (type: EventType, payload: Record<string, any>) => Promise<BusEvent>;

  // Actions per Module
  addProduct: (product: Omit<Product, 'id' | 'tenantId' | 'viewsCount' | 'salesCount'>) => Promise<void>;
  updateProduct: (productId: string, updates: Partial<Product>) => Promise<void>;
  deleteProduct: (productId: string) => { success: boolean; message?: string };
  incrementProductViews: (productId: string, customerId?: string) => void;

  createOrder: (orderData: {
    customerName: string;
    customerPhone: string;
    channel: 'WhatsApp' | 'CatalogoWeb' | 'TiendaFisica';
    items: { productId: string; variantId: string; quantity: number }[];
    notes?: string;
    orderNumber?: string;
  }) => Order;
  updateOrderStatus: (orderId: string, status: Order['status']) => void;
  updateOrder: (
    orderId: string,
    updates: {
      customerName: string;
      customerPhone: string;
      channel: Order['channel'];
      status: Order['status'];
      items: { productId: string; variantId: string; quantity: number; unitPrice?: number }[];
      notes?: string;
      deliveryDate?: string;
    }
  ) => void;
  deleteOrder: (orderId: string) => void;

  addCustomer: (customerData: Omit<Customer, 'id' | 'tenantId' | 'totalOrders' | 'totalSpent' | 'createdAt'>) => Customer;
  addInteraction: (customerId: string, interaction: Omit<CustomerInteraction, 'id' | 'tenantId' | 'customerId' | 'timestamp'>) => void;

  createAppointment: (aptData: Omit<Appointment, 'id' | 'tenantId'>) => Appointment;
  updateAppointmentStatus: (aptId: string, status: Appointment['status']) => void;

  createPurchaseOrder: (supplierId: string, items: { variantId: string; quantity: number }[]) => void;
  receivePurchaseOrder: (ocId: string) => void;
  createStockTransfer: (transfer: Omit<StockTransfer, 'id' | 'tenantId' | 'code' | 'status' | 'createdAt'>) => void;
  createInventoryAdjustment: (adj: Omit<InventoryAdjustment, 'id' | 'tenantId' | 'code' | 'status' | 'createdAt' | 'difference' | 'valueImpact'>) => void;
  approveInventoryAdjustment: (adjId: string) => void;
  updateVariantStock: (productId: string, variantId: string, newStock: number, reason?: string) => void;
  updateVariantDetails: (productId: string, variantId: string, updates: Partial<ProductVariant>) => void;

  // Notifications & Alerts
  toasts: ToastMessage[];
  addToast: (
    typeOrObj: ToastMessage['type'] | { type: ToastMessage['type']; title: string; message: string },
    title?: string,
    message?: string
  ) => void;
  dismissToast: (id: string) => void;
  unreadAlertsCount: number;
  markAlertAsRead: (alertId: string) => void;

  // Re-sync / Re-seed Supabase
  resetToInitialData: () => void;

  // Supabase Source of Truth (PostgreSQL)
  isSupabaseConnected: boolean;
  isSupabaseLoading: boolean;
  supabaseError: string | null;
  supabaseSource: 'supabase' | 'disconnected';
  reloadFromSupabase: (silent?: boolean) => Promise<boolean>;
}

const SaasContext = createContext<SaasContextType | null>(null);

export const SaasProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation
  const [viewMode, setViewMode] = useState<AppViewMode>('merchant_dashboard');
  const [activeModule, setActiveModule] = useState<ActiveModule>('catalogo');

  // Multi-tenancy (Starts strictly empty — populated solely from Supabase)
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>('');
  const activeTenantIdRef = useRef<string>('');
  useEffect(() => {
    activeTenantIdRef.current = activeTenantId;
  }, [activeTenantId]);

  const activeTenant = tenants.find((t) => t.id === activeTenantId) || tenants[0] || EMPTY_TENANT;

  // RBAC Users & Accounts (Starts strictly empty — populated solely from Supabase)
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(GUEST_USER);

  // Module state (Starts strictly empty — populated solely from Supabase)
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [allInteractions, setAllInteractions] = useState<CustomerInteraction[]>([]);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [locations] = useState<WarehouseLocation[]>(DEFAULT_WAREHOUSE_LOCATIONS);
  const [allPurchaseOrders, setAllPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [allTransfers, setAllTransfers] = useState<StockTransfer[]>([]);
  const [allAdjustments, setAllAdjustments] = useState<InventoryAdjustment[]>([]);
  const [dailyMetrics, setDailyMetrics] = useState<DailyMetric[]>([]);
  const [allAlerts, setAllAlerts] = useState<SystemAlert[]>([]);

  // Event bus and UI toasts
  const [events, setEvents] = useState<BusEvent[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Push notifications / toast helper
  const addToast = useCallback(
    (
      typeOrObj: ToastMessage['type'] | { type: ToastMessage['type']; title: string; message: string },
      titleArg?: string,
      messageArg?: string
    ) => {
      let type: ToastMessage['type'];
      let title: string;
      let message: string;

      if (typeof typeOrObj === 'object') {
        type = typeOrObj.type;
        title = typeOrObj.title;
        message = typeOrObj.message;
      } else {
        type = typeOrObj;
        title = titleArg || '';
        message = messageArg || '';
      }

      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const newToast: ToastMessage = {
        id,
        type,
        title,
        message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };
      setToasts((prev) => [newToast, ...prev.slice(0, 4)]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // -------------------------------------------------------------
  // SUPABASE DIRECT DATA SOURCE (100% Source of Truth)
  // -------------------------------------------------------------
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [isSupabaseLoading, setIsSupabaseLoading] = useState<boolean>(false);
  const [supabaseError, setSupabaseError] = useState<string | null>(null);
  const [supabaseSource, setSupabaseSource] = useState<'supabase' | 'disconnected'>('disconnected');

  const clearStateToEmpty = useCallback(() => {
    setTenants([]);
    setActiveTenantId('');
    setAvailableUsers([]);
    setAllProducts([]);
    setAllOrders([]);
    setAllCustomers([]);
    setAllInteractions([]);
    setAllAppointments([]);
    setSuppliers([]);
    setAllPurchaseOrders([]);
    setAllTransfers([]);
    setAllAdjustments([]);
    setDailyMetrics([]);
    setAllAlerts([]);
    setEvents([]);
  }, []);

  const pendingWritesCountRef = useRef<number>(0);
  const lastMutationAtRef = useRef<number>(0);
  const isBackgroundSyncingRef = useRef<boolean>(false);
  const queuedSyncRef = useRef<boolean>(false);
  const tabIdRef = useRef<string>(generateUuid());
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const currentUserRef = useRef<User>(GUEST_USER);
  const isAuthenticatedRef = useRef<boolean>(false);

  const emitCrossTabSync = useCallback((label: string) => {
    lastMutationAtRef.current = Date.now();
    try {
      broadcastChannelRef.current?.postMessage({
        type: 'sync',
        sourceId: tabIdRef.current,
        label,
        ts: Date.now(),
      });
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const persistWrite = useCallback(
    async (op: Promise<SupabaseMutationResult>, contextLabel: string): Promise<boolean> => {
      pendingWritesCountRef.current += 1;
      lastMutationAtRef.current = Date.now();
      try {
        const res = await op;
        if (!res.success) {
          const errMsg = res.error || `No se pudo escribir en Supabase (${contextLabel}).`;
          console.error(`[Supabase Write Error - ${contextLabel}]:`, errMsg);
          setSupabaseError(errMsg);
          addToast('warning', `Error escribiendo en Supabase (${contextLabel})`, errMsg);
          return false;
        }
        emitCrossTabSync(contextLabel);
        return true;
      } catch (err: any) {
        const errMsg = err?.message || `Error inesperado al guardar ${contextLabel} en Supabase.`;
        console.error(`[Supabase Write Exception - ${contextLabel}]:`, errMsg);
        setSupabaseError(errMsg);
        addToast('warning', `Error escribiendo en Supabase (${contextLabel})`, errMsg);
        return false;
      } finally {
        pendingWritesCountRef.current = Math.max(0, pendingWritesCountRef.current - 1);
        lastMutationAtRef.current = Date.now();
      }
    },
    [addToast, emitCrossTabSync]
  );

  const reloadFromSupabase = useCallback(
    async (silent = false): Promise<boolean> => {
      if (!isSupabaseConfigured()) {
        setIsSupabaseConnected(false);
        setSupabaseSource('disconnected');
        setSupabaseError('Configura tu Project URL y Anon Key para conectar con Supabase.');
        clearStateToEmpty();
        return false;
      }

      setIsSupabaseLoading(true);
      setSupabaseError(null);

      try {
        // 1. Verify connection and schema readiness first
        const connCheck = await testSupabaseConnection();
        if (!connCheck.success) {
          setIsSupabaseConnected(false);
          setSupabaseSource('disconnected');
          setSupabaseError(connCheck.message);
          clearStateToEmpty();
          if (!silent) {
            addToast('warning', 'Error de Conexión Supabase', connCheck.message);
          }
          return false;
        }

        if (!connCheck.schemaReady) {
          setIsSupabaseConnected(false);
          setSupabaseSource('disconnected');
          setSupabaseError(connCheck.message);
          clearStateToEmpty();
          if (!silent) {
            addToast('warning', 'Tablas Pendientes en Supabase', connCheck.message);
          }
          return false;
        }

        // 2. Fetch tenants; if empty, auto-seed once and verify
        let tenantsRes = await fetchTenantsFromSupabase();
        if (tenantsRes.error) {
          throw new Error(`Error leyendo tabla tenants: ${tenantsRes.error}`);
        }

        if (tenantsRes.data.length === 0) {
          const seedRes = await seedSupabaseTestData();
          if (!seedRes.success) {
            throw new Error(seedRes.message);
          }
          tenantsRes = await fetchTenantsFromSupabase();
          if (tenantsRes.error || tenantsRes.data.length === 0) {
            throw new Error(tenantsRes.error || 'No se encontraron comercios en Supabase después de inicializar.');
          }
        }

        // 3. Fetch all remaining tables directly from Supabase in parallel
        const [
          usersRes,
          productsRes,
          customersRes,
          interactionsRes,
          ordersRes,
          appointmentsRes,
          suppliersRes,
          poRes,
          transfersRes,
          adjustmentsRes,
          eventsRes,
        ] = await Promise.all([
          fetchUsersFromSupabase(),
          fetchProductsFromSupabase(),
          fetchCustomersFromSupabase(),
          fetchCustomerInteractionsFromSupabase(),
          fetchOrdersFromSupabase(),
          fetchAppointmentsFromSupabase(),
          fetchSuppliersFromSupabase(),
          fetchPurchaseOrdersFromSupabase(),
          fetchStockTransfersFromSupabase(),
          fetchInventoryAdjustmentsFromSupabase(),
          fetchSystemEventsFromSupabase(),
        ]);

        if (usersRes.error) {
          throw new Error(`Error leyendo tabla users: ${usersRes.error}`);
        }
        if (productsRes.error) {
          throw new Error(`Error leyendo tabla products: ${productsRes.error}`);
        }
        if (customersRes.error) {
          throw new Error(`Error leyendo tabla customers: ${customersRes.error}`);
        }
        if (ordersRes.error) {
          throw new Error(`Error leyendo tabla orders: ${ordersRes.error}`);
        }
        if (appointmentsRes.error) {
          throw new Error(`Error leyendo tabla appointments: ${appointmentsRes.error}`);
        }

        // 4. Commit 100% Supabase data into active state
        setTenants(tenantsRes.data);
        const currentSelectedTenant = activeTenantIdRef.current;
        if (!tenantsRes.data.some((t) => t.id === currentSelectedTenant) && currentSelectedTenant !== 'all') {
          setActiveTenantId(tenantsRes.data[0]?.id || '');
        }

        setAvailableUsers(usersRes.data);
        setAllProducts(productsRes.data);
        setAllCustomers(customersRes.data);
        setAllInteractions(interactionsRes.data);
        setAllOrders(ordersRes.data);
        setAllAppointments(appointmentsRes.data);
        setSuppliers(suppliersRes.data);
        setAllPurchaseOrders(poRes.data);
        setAllTransfers(transfersRes.data);
        setAllAdjustments(adjustmentsRes.data);
        if (eventsRes.data.length > 0) {
          setEvents(eventsRes.data);
        }

        setDailyMetrics(buildDailyMetricsFromData(ordersRes.data, customersRes.data, appointmentsRes.data));
        setAllAlerts(buildAlertsFromProducts(productsRes.data));

        // 5. Verify write / RLS permissions on Supabase
        const writeCheck = await testSupabaseWritePermission();

        setIsSupabaseConnected(true);
        setSupabaseSource('supabase');

        if (!writeCheck.canWrite) {
          setSupabaseError(writeCheck.message);
          if (!silent) {
            addToast('warning', 'Políticas RLS Bloqueando Escritura', writeCheck.message);
          }
        } else {
          setSupabaseError(null);
          if (!silent) {
            addToast(
              'success',
              'Supabase Conectado (Lectura + Escritura OK)',
              `Cargados ${tenantsRes.data.length} comercios, ${usersRes.data.length} usuarios y ${productsRes.data.length} productos desde Supabase.`
            );
          }
        }
        return true;
      } catch (err: any) {
        const msg = err?.message || 'Error desconocido al conectar con Supabase.';
        console.warn('[Supabase] Error en reloadFromSupabase:', msg);
        setIsSupabaseConnected(false);
        setSupabaseSource('disconnected');
        setSupabaseError(msg);
        clearStateToEmpty();
        if (!silent) {
          addToast('warning', 'Error Conectando Supabase', msg);
        }
        return false;
      } finally {
        setIsSupabaseLoading(false);
      }
    },
    [addToast, clearStateToEmpty]
  );

  const commitIfChanged = <T,>(
    setter: React.Dispatch<React.SetStateAction<T>>,
    nextValue: T
  ) => {
    setter((prev) => {
      try {
        if (JSON.stringify(prev) === JSON.stringify(nextValue)) {
          return prev;
        }
      } catch {
        // Fallback to updating state if serialization fails
      }
      return nextValue;
    });
  };

  const syncLiveChangesFromSupabase = useCallback(async (reason = 'realtime'): Promise<boolean> => {
    if (!isSupabaseConfigured()) return false;

    const elapsedSinceMutation = Date.now() - lastMutationAtRef.current;
    if (pendingWritesCountRef.current > 0 || elapsedSinceMutation < 1100) {
      queuedSyncRef.current = true;
      return false;
    }

    if (isBackgroundSyncingRef.current) {
      queuedSyncRef.current = true;
      return false;
    }

    isBackgroundSyncingRef.current = true;
    try {
      const [
        tenantsRes,
        usersRes,
        productsRes,
        customersRes,
        interactionsRes,
        ordersRes,
        appointmentsRes,
        suppliersRes,
        poRes,
        transfersRes,
        adjustmentsRes,
        eventsRes,
      ] = await Promise.all([
        fetchTenantsFromSupabase(),
        fetchUsersFromSupabase(),
        fetchProductsFromSupabase(),
        fetchCustomersFromSupabase(),
        fetchCustomerInteractionsFromSupabase(),
        fetchOrdersFromSupabase(),
        fetchAppointmentsFromSupabase(),
        fetchSuppliersFromSupabase(),
        fetchPurchaseOrdersFromSupabase(),
        fetchStockTransfersFromSupabase(),
        fetchInventoryAdjustmentsFromSupabase(),
        fetchSystemEventsFromSupabase(),
      ]);

      if (pendingWritesCountRef.current > 0 || Date.now() - lastMutationAtRef.current < 1100) {
        queuedSyncRef.current = true;
        return false;
      }

      if (!tenantsRes.error && tenantsRes.data.length > 0) {
        commitIfChanged(setTenants, tenantsRes.data);
        const curTenant = activeTenantIdRef.current;
        if (curTenant !== 'all' && !tenantsRes.data.some((t) => t.id === curTenant)) {
          setActiveTenantId(tenantsRes.data[0]?.id || '');
        }
      }
      if (!usersRes.error) {
        commitIfChanged(setAvailableUsers, usersRes.data);
        if (isAuthenticatedRef.current) {
          const updatedSelf = usersRes.data.find((u) => u.id === currentUserRef.current.id);
          if (updatedSelf) {
            commitIfChanged(setCurrentUser, updatedSelf);
          }
        }
      }
      if (!productsRes.error) commitIfChanged(setAllProducts, productsRes.data);
      if (!customersRes.error) commitIfChanged(setAllCustomers, customersRes.data);
      if (!interactionsRes.error) commitIfChanged(setAllInteractions, interactionsRes.data);
      if (!ordersRes.error) commitIfChanged(setAllOrders, ordersRes.data);
      if (!appointmentsRes.error) commitIfChanged(setAllAppointments, appointmentsRes.data);
      if (!suppliersRes.error) commitIfChanged(setSuppliers, suppliersRes.data);
      if (!poRes.error) commitIfChanged(setAllPurchaseOrders, poRes.data);
      if (!transfersRes.error) commitIfChanged(setAllTransfers, transfersRes.data);
      if (!adjustmentsRes.error) commitIfChanged(setAllAdjustments, adjustmentsRes.data);
      if (!eventsRes.error && eventsRes.data.length > 0) commitIfChanged(setEvents, eventsRes.data);

      return true;
    } catch (err) {
      console.warn(`[Supabase LiveSync (${reason})] Error:`, err);
      return false;
    } finally {
      isBackgroundSyncingRef.current = false;
      if (queuedSyncRef.current) {
        queuedSyncRef.current = false;
        const waitMs = Math.max(250, 1200 - (Date.now() - lastMutationAtRef.current));
        setTimeout(() => {
          void syncLiveChangesFromSupabase('queued');
        }, waitMs);
      }
    }
  }, []);

  // Carga automática inicial desde Supabase al montar si está configurado
  useEffect(() => {
    if (isSupabaseConfigured()) {
      reloadFromSupabase(true);
    }
  }, [reloadFromSupabase]);

  // Recalcular métricas y alertas inmediatamente ante cualquier cambio local o remoto
  useEffect(() => {
    if (!isSupabaseConnected) return;
    setDailyMetrics(buildDailyMetricsFromData(allOrders, allCustomers, allAppointments));
  }, [isSupabaseConnected, allOrders, allCustomers, allAppointments]);

  useEffect(() => {
    if (!isSupabaseConnected) return;
    setAllAlerts((prev) => {
      const readIds = new Set(prev.filter((a) => a.read).map((a) => a.id));
      return buildAlertsFromProducts(allProducts).map((al) =>
        readIds.has(al.id) ? { ...al, read: true } : al
      );
    });
  }, [isSupabaseConnected, allProducts]);

  // Sincronización automática desde Supabase cada 5 segundos + Realtime + BroadcastChannel + Focus
  useEffect(() => {
    if (!isSupabaseConnected) return;

    const SUPABASE_POLL_INTERVAL_MS = 5000;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleSync = (reason: string, delayMs = 180) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void syncLiveChangesFromSupabase(reason);
      }, delayMs);
    };

    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('creativa_comercios_live_sync');
        broadcastChannelRef.current = bc;
        bc.onmessage = (ev) => {
          if (ev?.data?.sourceId && ev.data.sourceId === tabIdRef.current) return;
          scheduleSync(`broadcast:${ev?.data?.label || 'update'}`, 60);
        };
      } catch {
        bc = null;
      }
    }

    const unsubscribeRealtime = subscribeToSupabaseRealtime((table, eventType) => {
      scheduleSync(`realtime:${table}:${eventType}`, 180);
    });

    const handleFocus = () => {
      scheduleSync('window-focus', 50);
    };
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        scheduleSync('tab-visible', 50);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    const pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        void syncLiveChangesFromSupabase('poll-5s');
      }
    }, SUPABASE_POLL_INTERVAL_MS);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(pollTimer);
      unsubscribeRealtime();
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (bc) {
        try {
          bc.close();
        } catch {
          // Ignore close errors
        }
      }
      if (broadcastChannelRef.current === bc) {
        broadcastChannelRef.current = null;
      }
    };
  }, [isSupabaseConnected, syncLiveChangesFromSupabase]);

  // Detect unique catalog link parameters in URL (?tienda=slug or ?catalogo=slug)
  useEffect(() => {
    if (typeof window !== 'undefined' && tenants.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const storeSlug = params.get('tienda') || params.get('catalogo') || params.get('store');
      if (storeSlug) {
        const found = tenants.find((t) => t.slug === storeSlug || t.id === storeSlug);
        if (found) {
          setActiveTenantId(found.id);
        }
        setViewMode('public_catalog');
      }
    }
  }, [tenants]);

  // RBAC Permission Engine
  const hasPermission = useCallback(
    (action: string): boolean => {
      const role = currentUser.role;
      if (role === 'super_admin') return true;

      switch (action) {
        case 'ver_todos_tenants':
        case 'gestionar_planes_pagos':
          return false;
        case 'gestionar_usuarios_tenant':
        case 'gestionar_catalogo':
        case 'ver_analisis':
        case 'gestionar_almacen':
        case 'crear_oc_transferencias':
        case 'ajustes_inventario':
        case 'ver_logs_auditoria':
          return role === 'tenant_owner' || role === 'tenant_admin';
        case 'gestionar_pedidos':
        case 'gestionar_agenda':
        case 'ver_crm_completo':
          return true;
        default:
          return true;
      }
    },
    [currentUser.role]
  );

  // Switch role helper (strictly from Supabase users)
  const setCurrentUserRole = (role: Role) => {
    const matchedUser = availableUsers.find((u) => u.role === role);
    if (!matchedUser) {
      addToast('warning', 'Rol no disponible', 'No existe un usuario con ese rol en Supabase.');
      return;
    }
    setCurrentUser(matchedUser);

    if (role === 'super_admin') {
      setViewMode('super_admin');
    } else if (viewMode === 'super_admin') {
      setViewMode('merchant_dashboard');
    }
  };

  // Authentication strictly against Supabase users
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  useEffect(() => {
    currentUserRef.current = currentUser;
    isAuthenticatedRef.current = isAuthenticated;
  }, [currentUser, isAuthenticated]);

  const login = (identifier: string, password: string): { success: boolean; message?: string } => {
    if (!isSupabaseConnected || availableUsers.length === 0) {
      return {
        success: false,
        message: 'La aplicación requiere conexión activa con Supabase. Conecta tus credenciales de Supabase primero.',
      };
    }

    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = password.trim();

    const matchedUser = availableUsers.find(
      (u) =>
        ((u.email || '').toLowerCase() === cleanId || (u.username || '').toLowerCase() === cleanId) &&
        (u.password ?? '') === cleanPass
    );

    if (!matchedUser) {
      return {
        success: false,
        message: 'Credenciales inválidas en Supabase. Verifica tu usuario/correo y contraseña.',
      };
    }

    setCurrentUser(matchedUser);
    setIsAuthenticated(true);

    if (matchedUser.role === 'super_admin') {
      setViewMode('super_admin');
    } else {
      if (matchedUser.tenantId && matchedUser.tenantId !== 'all') {
        setActiveTenantId(matchedUser.tenantId);
      }
      setViewMode('merchant_dashboard');
      if (matchedUser.role === 'employee' || matchedUser.roleType === 'vendedor') {
        setActiveModule('catalogo_venta');
      } else {
        setActiveModule('catalogo');
      }
    }

    addToast(
      'success',
      `Bienvenido, ${matchedUser.name}`,
      `Sesión validada desde Supabase (${matchedUser.roleTitle || matchedUser.role})`
    );

    return { success: true };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setCurrentUser(GUEST_USER);
    addToast('info', 'Sesión cerrada', 'Has salido del sistema Creativa Comercios.');
  };

  // -------------------------------------------------------------
  // SUPER ADMIN: TENANT & SAAS SUBSCRIPTION LIFECYCLE MANAGEMENT
  // -------------------------------------------------------------
  const createTenant = async (tenantData: {
    name: string;
    slug?: string;
    businessType: string;
    phone: string;
    email: string;
    logo?: string;
    plan: PlanType;
    monthlyFee?: number;
    address?: string;
    initialAdmin?: { name: string; username: string; email: string; password?: string };
    initialVendedor?: { name: string; username: string; email: string; password?: string };
  }): Promise<Tenant> => {
    const rawSlug = tenantData.slug || tenantData.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanSlug = rawSlug.trim().toLowerCase() || `comercio-${Date.now().toString(36)}`;
    const tenantId = generateUuid();
    const fee = 99.0;

    const newTenant: Tenant = {
      id: tenantId,
      slug: cleanSlug,
      name: tenantData.name.trim(),
      businessType: tenantData.businessType.trim() || 'Comercio General',
      phone: tenantData.phone.trim() || OFFICIAL_WHATSAPP_DISPLAY,
      email: tenantData.email.trim() || `contacto@${cleanSlug}.pe`,
      logo:
        tenantData.logo?.trim() ||
        'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&auto=format&fit=crop&q=80',
      plan: tenantData.plan,
      monthlyFee: fee,
      currency: 'PEN',
      resourceUsagePercent: Math.floor(Math.random() * 12) + 5,
      activeUsers: 2,
      createdAt: new Date().toISOString(),
      city: 'Arequipa',
      department: 'Arequipa',
      country: 'Perú',
      address: tenantData.address?.trim() || 'Arequipa, Perú',
      timezone: 'America/Lima',
    };

    const adminUsername = (tenantData.initialAdmin?.username || `admin_${cleanSlug}`).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const adminPassword = tenantData.initialAdmin?.password?.trim() || 'admin123';
    const adminEmail = (tenantData.initialAdmin?.email || `admin@${cleanSlug}.pe`).trim().toLowerCase();

    const vendUsername = (tenantData.initialVendedor?.username || `vendedor_${cleanSlug}`).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const vendPassword = tenantData.initialVendedor?.password?.trim() || 'vendedor123';
    const vendEmail = (tenantData.initialVendedor?.email || `vendedor@${cleanSlug}.pe`).trim().toLowerCase();

    if (adminUsername === vendUsername || adminEmail === vendEmail) {
      throw new Error('El usuario y correo del Administrador y del Vendedor deben ser diferentes.');
    }

    const duplicateUser = availableUsers.find(
      (u) =>
        (u.username || '').toLowerCase() === adminUsername ||
        (u.username || '').toLowerCase() === vendUsername ||
        (u.email || '').toLowerCase() === adminEmail ||
        (u.email || '').toLowerCase() === vendEmail
    );
    if (duplicateUser) {
      throw new Error(
        `Ya existe un usuario registrado con ese usuario o correo (${duplicateUser.username} / ${duplicateUser.email}).`
      );
    }

    const newAdminUser: User = {
      id: generateUuid(),
      tenantId: tenantId,
      username: adminUsername,
      password: adminPassword,
      name: tenantData.initialAdmin?.name.trim() || `Administrador ${newTenant.name}`,
      email: adminEmail,
      role: 'tenant_admin',
      roleType: 'admin',
      roleTitle: 'Administrador de Tienda',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      location: `${newTenant.address}, Arequipa`,
    };

    const newVendedorUser: User = {
      id: generateUuid(),
      tenantId: tenantId,
      username: vendUsername,
      password: vendPassword,
      name: tenantData.initialVendedor?.name.trim() || `Vendedor ${newTenant.name}`,
      email: vendEmail,
      role: 'employee',
      roleType: 'vendedor',
      roleTitle: 'Vendedor de Tienda',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
      location: `${newTenant.address}, Arequipa`,
    };

    // Persistir Tenant y sus 2 Usuarios obligatorios secuencialmente en Supabase (por FK tenant_id)
    const tenantRes = await saveTenantToSupabase(newTenant);
    if (!tenantRes.success) {
      const errMsg = tenantRes.error || 'No se pudo guardar el comercio en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error guardando comercio en Supabase', errMsg);
      throw new Error(errMsg);
    }

    const adminRes = await saveUserToSupabase(newAdminUser);
    if (!adminRes.success) {
      const errMsg = adminRes.error || 'Comercio creado, pero falló guardar el Administrador en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error guardando Administrador en Supabase', errMsg);
      setTenants((prev) => [...prev, newTenant]);
      throw new Error(errMsg);
    }

    const vendRes = await saveUserToSupabase(newVendedorUser);
    if (!vendRes.success) {
      const errMsg = vendRes.error || 'Comercio y Admin creados, pero falló guardar el Vendedor en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error guardando Vendedor en Supabase', errMsg);
      setTenants((prev) => [...prev, newTenant]);
      setAvailableUsers((prev) => [...prev, newAdminUser]);
      throw new Error(errMsg);
    }

    setTenants((prev) => [...prev, newTenant]);
    setAvailableUsers((prev) => [...prev, newAdminUser, newVendedorUser]);
    setSupabaseError(null);
    emitCrossTabSync('Crear Comercio');

    emitSystemEvent('sistema.tenant.creado', {
      tenant_id: tenantId,
      nombre: newTenant.name,
      plan: newTenant.plan,
      cuota_mensual: newTenant.monthlyFee,
      ciudad: 'Arequipa',
    });

    addToast(
      'success',
      'Tenant Guardado en Supabase',
      `Comercio "${newTenant.name}" creado con tarifa única S/ 99.00/mes y sus 2 usuarios.`
    );

    return newTenant;
  };

  const updateTenant = async (tenantId: string, updates: Partial<Tenant>): Promise<void> => {
    const existing = tenants.find((t) => t.id === tenantId);
    if (!existing) return;

    const updatedPlan = updates.plan || existing.plan;
    const updatedTenant: Tenant = {
      ...existing,
      ...updates,
      plan: updatedPlan,
      monthlyFee: 99,
    };

    const res = await saveTenantToSupabase(updatedTenant);
    if (!res.success) {
      const errMsg = res.error || 'No se pudo actualizar el comercio en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error actualizando comercio en Supabase', errMsg);
      throw new Error(errMsg);
    }

    setTenants((prev) => prev.map((t) => (t.id === tenantId ? updatedTenant : t)));
    setSupabaseError(null);
    emitCrossTabSync('Actualizar Comercio');

    emitSystemEvent('sistema.tenant.actualizado', {
      tenant_id: tenantId,
      updates,
    });

    addToast('success', 'Tenant Actualizado', 'Cambios guardados correctamente en Supabase.');
  };

  const deleteTenant = (tenantId: string): { success: boolean; message?: string } => {
    if (tenants.length <= 1) {
      addToast('warning', 'Operación Denegada', 'Debe existir al menos un comercio activo en el sistema.');
      return { success: false, message: 'Debe existir al menos un comercio activo en el sistema.' };
    }

    const tenantToDelete = tenants.find((t) => t.id === tenantId);
    if (!tenantToDelete) {
      return { success: false, message: 'Tenant no encontrado.' };
    }

    if (activeTenantId === tenantId) {
      const remaining = tenants.filter((t) => t.id !== tenantId);
      if (remaining.length > 0) {
        setActiveTenantId(remaining[0].id);
      }
    }

    setTenants((prev) => prev.filter((t) => t.id !== tenantId));
    setAvailableUsers((prev) => prev.filter((u) => u.tenantId !== tenantId || u.role === 'super_admin'));

    persistWrite(deleteTenantFromSupabase(tenantId), 'Eliminar Comercio');

    emitSystemEvent('sistema.tenant.eliminado', {
      tenant_id: tenantId,
      nombre: tenantToDelete.name,
    });

    addToast('info', 'Tenant Eliminado de Supabase', `El comercio "${tenantToDelete.name}" fue eliminado.`);
    return { success: true };
  };

  // -------------------------------------------------------------
  // SUPER ADMIN: CLIENT USERS (ADMIN & VENDEDOR) LIFECYCLE
  // -------------------------------------------------------------
  const createUser = async (userData: {
    name: string;
    username: string;
    email: string;
    password: string;
    tenantId: string;
    roleType: 'admin' | 'vendedor';
    location?: string;
    avatar?: string;
  }): Promise<User> => {
    const cleanUsername = userData.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const cleanEmail = userData.email.trim().toLowerCase();
    const cleanPassword = (userData.password || '').trim();
    const targetTenant = tenants.find((t) => t.id === userData.tenantId) || activeTenant;

    if (!cleanUsername || cleanUsername.length < 3) {
      throw new Error('El usuario de acceso debe tener al menos 3 caracteres.');
    }
    if (!cleanPassword || cleanPassword.length < 4) {
      throw new Error('Debes asignar una contraseña de al menos 4 caracteres para el nuevo usuario.');
    }
    if (!cleanEmail) {
      throw new Error('El correo electrónico del usuario es obligatorio.');
    }

    if (availableUsers.some((u) => (u.username || '').toLowerCase() === cleanUsername)) {
      throw new Error(`El usuario "${cleanUsername}" ya está en uso.`);
    }
    if (availableUsers.some((u) => (u.email || '').toLowerCase() === cleanEmail)) {
      throw new Error(`El correo "${cleanEmail}" ya está registrado en otro usuario.`);
    }

    const existingTenantUsers = availableUsers.filter((u) => u.tenantId === userData.tenantId);
    if (existingTenantUsers.length >= 2) {
      const msg = `Cada cuenta (Tenant) solo puede tener exactamente 2 usuarios: 1 Administrador y 1 Vendedor.`;
      addToast('warning', 'Límite de Usuarios Alcanzado', msg);
      throw new Error(msg);
    }

    const hasDuplicateRole = existingTenantUsers.some((u) => u.roleType === userData.roleType);
    if (hasDuplicateRole) {
      const roleLabel = userData.roleType === 'admin' ? 'Administrador' : 'Vendedor';
      const msg = `El comercio "${targetTenant.name}" ya tiene asignado un usuario con rol ${roleLabel}.`;
      addToast('warning', 'Rol ya Ocupado', msg);
      throw new Error(msg);
    }

    const isVendedor = userData.roleType === 'vendedor';
    const role: Role = isVendedor ? 'employee' : 'tenant_admin';
    const roleTitle = isVendedor ? 'Cliente Vendedor' : 'Cliente Admin';

    const newUser: User = {
      id: generateUuid(),
      tenantId: userData.tenantId,
      name: userData.name.trim(),
      username: cleanUsername,
      password: cleanPassword,
      email: cleanEmail,
      role,
      roleType: userData.roleType,
      roleTitle,
      avatar:
        userData.avatar ||
        (isVendedor
          ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
          : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'),
      location: userData.location?.trim() || `${targetTenant.address || 'Cercado'}, Arequipa`,
    };

    const writeRes = await saveUserToSupabase(newUser);
    if (!writeRes.success) {
      const errMsg = writeRes.error || 'No se pudo guardar el usuario en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error guardando usuario en Supabase', errMsg);
      throw new Error(errMsg);
    }

    setAvailableUsers((prev) => [...prev, newUser]);
    setSupabaseError(null);
    emitCrossTabSync('Crear Usuario');

    emitSystemEvent('sistema.usuario.creado', {
      usuario_id: newUser.id,
      nombre: newUser.name,
      usuario: newUser.username,
      rol: newUser.roleType,
      tenant_id: newUser.tenantId,
      comercio: targetTenant.name,
    });

    addToast(
      'success',
      'Usuario y Credenciales Guardados',
      `Usuario "${newUser.username}" creado en Supabase para "${targetTenant.name}".`
    );

    return newUser;
  };

  const updateUser = async (userId: string, updates: Partial<User>): Promise<void> => {
    const existing = availableUsers.find((u) => u.id === userId);
    if (!existing) return;

    const targetTenantId = updates.tenantId || existing.tenantId;
    const targetRoleType = updates.roleType || existing.roleType;
    const cleanUsername = (updates.username ?? existing.username).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const cleanEmail = (updates.email ?? existing.email).trim().toLowerCase();
    const cleanPassword = (updates.password ?? existing.password ?? '').trim();

    if (!cleanUsername || cleanUsername.length < 3) {
      throw new Error('El usuario de acceso debe tener al menos 3 caracteres.');
    }
    if (!cleanPassword || cleanPassword.length < 4) {
      throw new Error('La contraseña debe tener al menos 4 caracteres.');
    }

    if (availableUsers.some((u) => u.id !== userId && (u.username || '').toLowerCase() === cleanUsername)) {
      throw new Error(`El usuario "${cleanUsername}" ya pertenece a otra cuenta.`);
    }
    if (availableUsers.some((u) => u.id !== userId && (u.email || '').toLowerCase() === cleanEmail)) {
      throw new Error(`El correo "${cleanEmail}" ya pertenece a otro usuario.`);
    }

    if (targetRoleType !== 'superusuario' && targetTenantId && targetTenantId !== 'all') {
      const otherTenantUsers = availableUsers.filter((u) => u.tenantId === targetTenantId && u.id !== userId);
      if (otherTenantUsers.length >= 2) {
        const msg = 'El comercio de destino ya tiene el límite de 2 usuarios (Administrador y Vendedor).';
        addToast('warning', 'Límite Superado', msg);
        throw new Error(msg);
      }
      if (otherTenantUsers.some((u) => u.roleType === targetRoleType)) {
        const roleLabel = targetRoleType === 'admin' ? 'Administrador' : 'Vendedor';
        const msg = `El comercio ya tiene un usuario ${roleLabel}.`;
        addToast('warning', 'Rol Duplicado', msg);
        throw new Error(msg);
      }
    }

    let updatedRole = updates.role || existing.role;
    const updatedRoleType = updates.roleType || existing.roleType;
    let updatedRoleTitle = updates.roleTitle || existing.roleTitle;

    if (updates.roleType) {
      if (updates.roleType === 'vendedor') {
        updatedRole = 'employee';
        updatedRoleTitle = 'Cliente Vendedor';
      } else if (updates.roleType === 'admin') {
        updatedRole = 'tenant_admin';
        updatedRoleTitle = 'Cliente Admin';
      } else if (updates.roleType === 'superusuario') {
        updatedRole = 'super_admin';
        updatedRoleTitle = 'Superusuario de Plataforma';
      }
    }

    const updatedUser: User = {
      ...existing,
      ...updates,
      username: cleanUsername,
      email: cleanEmail,
      password: cleanPassword,
      role: updatedRole,
      roleType: updatedRoleType,
      roleTitle: updatedRoleTitle,
    };

    const writeRes = await saveUserToSupabase(updatedUser);
    if (!writeRes.success) {
      const errMsg = writeRes.error || 'No se pudo actualizar el usuario en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error actualizando usuario en Supabase', errMsg);
      throw new Error(errMsg);
    }

    setAvailableUsers((prev) => prev.map((u) => (u.id === userId ? updatedUser : u)));
    if (currentUser.id === userId) {
      setCurrentUser(updatedUser);
    }
    setSupabaseError(null);
    emitCrossTabSync('Actualizar Usuario');

    emitSystemEvent('sistema.usuario.actualizado', { usuario_id: userId, updates: { username: cleanUsername, roleType: updatedRoleType } });
    addToast('success', 'Usuario Actualizado', 'Se guardaron los cambios y credenciales en Supabase.');
  };

  const deleteUser = (userId: string): { success: boolean; message?: string } => {
    const userToDelete = availableUsers.find((u) => u.id === userId);
    if (!userToDelete) {
      return { success: false, message: 'Usuario no encontrado.' };
    }

    if (userToDelete.role === 'super_admin' || userToDelete.roleType === 'superusuario') {
      addToast('warning', 'Operación Denegada', 'No es posible eliminar la cuenta principal de Superusuario.');
      return { success: false, message: 'No es posible eliminar la cuenta principal de Superusuario.' };
    }

    if (currentUser.id === userId) {
      addToast('warning', 'Operación Denegada', 'No puedes eliminar el usuario activo en sesión.');
      return { success: false, message: 'No puedes eliminar el usuario activo en sesión.' };
    }

    setAvailableUsers((prev) => prev.filter((u) => u.id !== userId));
    persistWrite(deleteUserFromSupabase(userId), 'Eliminar Usuario');

    emitSystemEvent('sistema.usuario.eliminado', {
      usuario_id: userId,
      nombre: userToDelete.name,
      tenant_id: userToDelete.tenantId,
    });

    addToast('info', 'Usuario Eliminado', `El usuario "${userToDelete.name}" ha sido removido de Supabase.`);
    return { success: true };
  };

  // -------------------------------------------------------------
  // CENTRAL EVENT BUS EMITTER & CROSS-MODULE AUTOMATIONS
  // -------------------------------------------------------------
  const emitSystemEvent = useCallback(
    async (type: EventType, payload: Record<string, any>) => {
      const tenantId = payload.tenant_id || activeTenantIdRef.current;
      const emitted = await eventBus.emitEvent(type, { ...payload, tenant_id: tenantId }, {
        tenant_id: tenantId,
        user_id: currentUser.id,
      });

      const persistedEvent: BusEvent = { ...emitted, id: generateUuid() };
      setEvents((prev) => [persistedEvent, ...prev.slice(0, 99)]);
      if (isSupabaseConnected) {
        persistWrite(saveSystemEventToSupabase(persistedEvent), `Evento ${type}`);
      }

      // AUTOMATION 1: PEDIDO CREADO -> Reservar stock en almacén + persistir variantes
      if (type === 'pedido.creado') {
        const { pedido_id, items, cliente_nombre, total } = payload;
        setAllProducts((prev) =>
          prev.map((prod) => ({
            ...prod,
            variants: prod.variants.map((v) => {
              const matched = items?.find((it: any) => it.variantId === v.id);
              if (matched) {
                const updatedV = {
                  ...v,
                  stockReservado: v.stockReservado + matched.quantity,
                };
                persistWrite(saveVariantToSupabase(prod.tenantId, prod.id, updatedV), 'Reservar Stock');
                return updatedV;
              }
              return v;
            }),
          }))
        );

        addToast(
          'purple',
          `🛒 Pedido ${pedido_id} Creado`,
          `${cliente_nombre || 'Cliente'} generó pedido por S/ ${Number(total || 0).toFixed(2)}.`
        );
      }

      // AUTOMATION 2: PEDIDO ENTREGADO -> Descontar stock + Recalcular LTV en CRM + Supabase
      if (type === 'pedido.entregado') {
        const { pedido_id, cliente_id, total, items } = payload;

        setAllProducts((prev) =>
          prev.map((prod) => {
            let touched = false;
            const updatedVariants = prod.variants.map((v) => {
              const matched = items?.find((it: any) => it.variantId === v.id);
              if (matched) {
                touched = true;
                const newStock = Math.max(0, v.stockActual - matched.quantity);
                const newReserved = Math.max(0, v.stockReservado - matched.quantity);
                const updatedV = {
                  ...v,
                  stockActual: newStock,
                  stockReservado: newReserved,
                };
                persistWrite(saveVariantToSupabase(prod.tenantId, prod.id, updatedV), 'Descontar Stock');
                return updatedV;
              }
              return v;
            });

            if (touched) {
              const updatedProd = {
                ...prod,
                variants: updatedVariants,
                salesCount: prod.salesCount + 1,
              };
              persistWrite(saveProductToSupabase(updatedProd), 'Actualizar Ventas Producto');
              return updatedProd;
            }
            return prod;
          })
        );

        setAllCustomers((prev) =>
          prev.map((cust) => {
            if (cust.id === cliente_id) {
              const newTotalSpent = cust.totalSpent + (Number(total) || 0);
              const newTotalOrders = cust.totalOrders + 1;
              let newSegment = cust.segment;

              if ((newTotalSpent >= 600 || newTotalOrders >= 4) && cust.segment !== 'VIP') {
                newSegment = 'VIP';
              }

              const updatedCust: Customer = {
                ...cust,
                totalSpent: newTotalSpent,
                totalOrders: newTotalOrders,
                segment: newSegment,
                lastPurchaseDate: new Date().toISOString(),
              };
              persistWrite(saveCustomerToSupabase(updatedCust), 'Actualizar LTV Cliente');
              return updatedCust;
            }
            return cust;
          })
        );

        if (cliente_id) {
          const newInt: CustomerInteraction = {
            id: generateUuid(),
            customerId: cliente_id,
            tenantId,
            type: 'venta',
            title: `Pedido ${pedido_id} Entregado`,
            description: `Venta completada en Supabase. Total: S/ ${Number(total).toFixed(2)}.`,
            timestamp: new Date().toISOString(),
            metadata: { pedido_id, total },
          };
          setAllInteractions((prev) => [newInt, ...prev]);
          persistWrite(saveCustomerInteractionToSupabase(newInt), 'Interacción Venta');
        }

        setDailyMetrics((prev) => {
          const today = prev[prev.length - 1];
          if (!today) return prev;
          const updatedToday = {
            ...today,
            revenue: today.revenue + (Number(total) || 0),
            ordersCount: today.ordersCount + 1,
            averageTicket: (today.revenue + Number(total)) / (today.ordersCount + 1),
          };
          return [...prev.slice(0, prev.length - 1), updatedToday];
        });

        addToast(
          'success',
          `✅ Pedido ${pedido_id} Entregado`,
          `Stock descontado y LTV del cliente actualizado en Supabase.`
        );
      }

      // AUTOMATION 3: CATALOGO PRODUCTO VISTO
      if (type === 'catalogo.producto.visto') {
        setAllProducts((prev) =>
          prev.map((p) => {
            if (p.id === payload.producto_id) {
              const updatedP = { ...p, viewsCount: p.viewsCount + 1 };
              saveProductToSupabase(updatedP);
              return updatedP;
            }
            return p;
          })
        );
      }

      return emitted;
    },
    [currentUser.id, addToast, isSupabaseConnected, persistWrite]
  );

  // Filter current data by activeTenant
  const isSuperAdminGlobal = currentUser.role === 'super_admin' && activeTenantId === 'all';

  const products = isSuperAdminGlobal
    ? allProducts
    : allProducts.filter((p) => p.tenantId === activeTenantId);

  const orders = isSuperAdminGlobal
    ? allOrders
    : allOrders.filter((o) => o.tenantId === activeTenantId);

  const customers = isSuperAdminGlobal
    ? allCustomers
    : allCustomers.filter((c) => c.tenantId === activeTenantId);

  const interactions = isSuperAdminGlobal
    ? allInteractions
    : allInteractions.filter((i) => i.tenantId === activeTenantId);

  const appointments = isSuperAdminGlobal
    ? allAppointments
    : allAppointments.filter((a) => a.tenantId === activeTenantId);

  const purchaseOrders = isSuperAdminGlobal
    ? allPurchaseOrders
    : allPurchaseOrders.filter((po) => po.tenantId === activeTenantId);

  const transfers = isSuperAdminGlobal
    ? allTransfers
    : allTransfers.filter((t) => t.tenantId === activeTenantId);

  const adjustments = isSuperAdminGlobal
    ? allAdjustments
    : allAdjustments.filter((a) => a.tenantId === activeTenantId);

  const alerts = isSuperAdminGlobal
    ? allAlerts
    : allAlerts.filter((al) => al.tenantId === activeTenantId);

  // -------------------------------------------------------------
  // MODULE SPECIFIC ACTIONS (100% Persisted to Supabase)
  // -------------------------------------------------------------

  // Catálogo
  const addProduct = async (productData: Omit<Product, 'id' | 'tenantId' | 'viewsCount' | 'salesCount'>): Promise<void> => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const images =
      productData.images && productData.images.length > 0
        ? productData.images
        : [productData.image, productData.image];

    const normalizedVariants = (productData.variants || []).map((v) => ({
      ...v,
      id: isValidUuid(v.id) ? v.id : generateUuid(),
    }));

    const newProduct: Product = {
      ...productData,
      image: images[0] || productData.image,
      images,
      variants: normalizedVariants,
      id: generateUuid(),
      tenantId: targetTenantId,
      viewsCount: 1,
      salesCount: 0,
    };

    const res = await saveProductToSupabase(newProduct);
    if (!res.success) {
      const errMsg = res.error || 'No se pudo guardar el producto en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error guardando producto en Supabase', errMsg);
      throw new Error(errMsg);
    }

    setAllProducts((prev) => [newProduct, ...prev]);
    setSupabaseError(null);
    emitCrossTabSync('Crear Producto');

    emitSystemEvent('catalogo.producto.creado', {
      producto_id: newProduct.id,
      nombre: newProduct.name,
      categoria_id: newProduct.category,
      variantes_count: newProduct.variants.length,
    });

    addToast('success', 'Producto Guardado en Supabase', `Se publicó "${newProduct.name}" en el catálogo.`);
  };

  const updateProduct = async (productId: string, updates: Partial<Product>): Promise<void> => {
    const existing = allProducts.find((p) => p.id === productId);
    if (!existing) return;

    const updatedImages =
      updates.images && updates.images.length > 0
        ? updates.images
        : updates.image
        ? [updates.image, updates.image]
        : existing.images;

    const normalizedVariants = (updates.variants || existing.variants).map((v) => ({
      ...v,
      id: isValidUuid(v.id) ? v.id : generateUuid(),
    }));

    const keptIds = new Set(normalizedVariants.map((v) => v.id));
    const removedVariantIds = existing.variants
      .filter((v) => !keptIds.has(v.id))
      .map((v) => v.id);

    const updatedProduct: Product = {
      ...existing,
      ...updates,
      image: updatedImages[0] || existing.image,
      images: updatedImages,
      variants: normalizedVariants,
    };

    const res = await saveProductToSupabase(updatedProduct, removedVariantIds);
    if (!res.success) {
      const errMsg = res.error || 'No se pudo actualizar el producto en Supabase.';
      setSupabaseError(errMsg);
      addToast('warning', 'Error actualizando producto en Supabase', errMsg);
      throw new Error(errMsg);
    }

    setAllProducts((prev) => prev.map((p) => (p.id === productId ? updatedProduct : p)));
    setSupabaseError(null);
    emitCrossTabSync('Actualizar Producto');

    emitSystemEvent('catalogo.producto.actualizado', {
      producto_id: productId,
      updates: { name: updatedProduct.name, basePrice: updatedProduct.basePrice },
    });

    addToast('success', 'Producto Actualizado', 'Cambios e imágenes sincronizados con Supabase.');
  };

  const deleteProduct = (productId: string): { success: boolean; message?: string } => {
    const prodToDelete = allProducts.find((p) => p.id === productId);
    if (!prodToDelete) {
      return { success: false, message: 'Producto no encontrado.' };
    }

    setAllProducts((prev) => prev.filter((p) => p.id !== productId));
    persistWrite(deleteProductFromSupabase(productId), 'Eliminar Producto');

    emitSystemEvent('catalogo.producto.eliminado', {
      producto_id: productId,
      nombre: prodToDelete.name,
      categoria: prodToDelete.category,
    });

    addToast('info', 'Producto Eliminado', `El producto "${prodToDelete.name}" fue eliminado de Supabase.`);
    return { success: true };
  };

  const incrementProductViews = (productId: string, customerId?: string) => {
    emitSystemEvent('catalogo.producto.visto', {
      producto_id: productId,
      cliente_id: customerId || 'invitado',
      sesion_id: `ses-${Math.random().toString(36).substring(2, 8)}`,
    });
  };

  // Pedidos
  const createOrder = (orderData: {
    customerName: string;
    customerPhone: string;
    channel: 'WhatsApp' | 'CatalogoWeb' | 'TiendaFisica';
    items: { productId: string; variantId: string; quantity: number }[];
    notes?: string;
    orderNumber?: string;
  }): Order => {
    const targetTenantId = activeTenant.id || activeTenantId;

    let customer = allCustomers.find(
      (c) =>
        c.tenantId === targetTenantId &&
        (c.phone === orderData.customerPhone || c.name.toLowerCase() === orderData.customerName.toLowerCase())
    );

    let newlyCreatedCustomer: Customer | null = null;
    if (!customer) {
      const newCust: Customer = {
        id: generateUuid(),
        tenantId: targetTenantId,
        name: orderData.customerName,
        phone: orderData.customerPhone,
        email: `${orderData.customerName.toLowerCase().replace(/\s+/g, '.')}@email.com`,
        source: orderData.channel === 'WhatsApp' ? 'WhatsApp' : 'Catálogo',
        segment: 'Nuevo',
        tags: ['Primer Pedido', orderData.channel],
        totalOrders: 0,
        totalSpent: 0,
        createdAt: new Date().toISOString(),
      };
      setAllCustomers((prev) => [newCust, ...prev]);
      customer = newCust;
      newlyCreatedCustomer = newCust;

      emitSystemEvent('crm.cliente.creado', {
        cliente_id: newCust.id,
        nombre: newCust.name,
        telefono: newCust.phone,
        fuente: newCust.source,
      });
    }

    let calculatedTotal = 0;
    const lineItems = orderData.items.map((item) => {
      const product = allProducts.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);
      const price = variant ? variant.price : 25;
      const sub = price * item.quantity;
      calculatedTotal += sub;
      return {
        productId: item.productId,
        productName: product?.name || 'Producto General',
        variantId: item.variantId,
        variantName: variant?.name || 'Variante Estándar',
        quantity: item.quantity,
        unitPrice: price,
        subtotal: sub,
      };
    });

    const tenantOrderSeq = String(allOrders.filter((o) => o.tenantId === targetTenantId).length + 1).padStart(3, '0');
    const orderUniqueSuffix = Date.now().toString(36).slice(-3).toUpperCase();
    const newOrderNumber =
      orderData.orderNumber?.trim() || `PED-AQP-${new Date().getFullYear()}-${tenantOrderSeq}-${orderUniqueSuffix}`;
    const newOrder: Order = {
      id: generateUuid(),
      tenantId: targetTenantId,
      orderNumber: newOrderNumber,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      channel: orderData.channel,
      items: lineItems,
      total: calculatedTotal,
      status: 'creado',
      createdAt: new Date().toISOString(),
      notes: orderData.notes,
    };

    setAllOrders((prev) => [newOrder, ...prev]);

    // Persist customer first (if newly created) to satisfy orders.customer_id FK constraint
    pendingWritesCountRef.current += 1;
    lastMutationAtRef.current = Date.now();
    (async () => {
      try {
        if (newlyCreatedCustomer) {
          await persistWrite(saveCustomerToSupabase(newlyCreatedCustomer), 'Guardar Cliente de Pedido');
        }
        await persistWrite(saveOrderToSupabase(newOrder), 'Guardar Pedido');
      } finally {
        pendingWritesCountRef.current = Math.max(0, pendingWritesCountRef.current - 1);
        lastMutationAtRef.current = Date.now();
      }
    })();

    emitSystemEvent('pedido.creado', {
      tenant_id: targetTenantId,
      pedido_id: newOrder.orderNumber,
      cliente_id: customer.id,
      cliente_nombre: customer.name,
      cliente_telefono: customer.phone,
      items: lineItems,
      total: calculatedTotal,
      canal: orderData.channel,
    });

    return newOrder;
  };

  const reconcileReservedStock = (
    prevItems: Order['items'],
    prevReserved: boolean,
    nextItems: { variantId: string; quantity: number }[],
    nextReserved: boolean,
    contextLabel = 'Conciliar Stock Reservado'
  ) => {
    const deltaMap = new Map<string, number>();
    if (prevReserved) {
      for (const it of prevItems) {
        if (!it.variantId) continue;
        deltaMap.set(it.variantId, (deltaMap.get(it.variantId) || 0) - Number(it.quantity || 0));
      }
    }
    if (nextReserved) {
      for (const it of nextItems) {
        if (!it.variantId) continue;
        deltaMap.set(it.variantId, (deltaMap.get(it.variantId) || 0) + Number(it.quantity || 0));
      }
    }

    let hasNonZeroDelta = false;
    deltaMap.forEach((d) => {
      if (d !== 0) hasNonZeroDelta = true;
    });
    if (!hasNonZeroDelta) return;

    setAllProducts((prev) =>
      prev.map((p) => ({
        ...p,
        variants: p.variants.map((v) => {
          const delta = deltaMap.get(v.id) || 0;
          if (delta === 0) return v;
          const updatedV = {
            ...v,
            stockReservado: Math.max(0, v.stockReservado + delta),
          };
          persistWrite(saveVariantToSupabase(p.tenantId, p.id, updatedV), contextLabel);
          return updatedV;
        }),
      }))
    );
  };

  const updateOrderStatus = (orderId: string, status: Order['status']) => {
    const order = allOrders.find((o) => o.id === orderId);
    if (!order || order.status === status) return;

    const wasReserved = order.status === 'creado' || order.status === 'confirmado';
    const updatedOrder: Order = { ...order, status };
    setAllOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
    persistWrite(saveOrderToSupabase(updatedOrder), 'Actualizar Estado de Pedido');

    if (status === 'confirmado') {
      if (!wasReserved) {
        reconcileReservedStock(order.items, false, order.items, true, 'Reservar Stock al Reactivar');
      }
      emitSystemEvent('pedido.confirmado', {
        tenant_id: order.tenantId,
        pedido_id: order.orderNumber,
        cliente_id: order.customerId,
        cliente_nombre: order.customerName,
        total: order.total,
      });
      addToast('info', 'Pedido Confirmado', `Estado actualizado en Supabase para ${order.customerName}.`);
    } else if (status === 'entregado') {
      emitSystemEvent('pedido.entregado', {
        tenant_id: order.tenantId,
        pedido_id: order.orderNumber,
        cliente_id: order.customerId,
        cliente_nombre: order.customerName,
        total: order.total,
        items: order.items,
      });
    } else if (status === 'cancelado') {
      if (wasReserved) {
        reconcileReservedStock(order.items, true, [], false, 'Liberar Stock Reservado');
      }
      emitSystemEvent('pedido.cancelado', {
        tenant_id: order.tenantId,
        pedido_id: order.orderNumber,
        motivo: 'Cancelado por el comerciante',
      });
      addToast('warning', 'Pedido Cancelado', `Stock reservado para ${order.orderNumber} liberado en Supabase.`);
    } else if (status === 'creado' && !wasReserved) {
      reconcileReservedStock(order.items, false, order.items, true, 'Reservar Stock al Reabrir');
      addToast('info', 'Pedido Reabierto', `${order.orderNumber} volvió a estado Creado.`);
    }
  };

  const updateOrder = (
    orderId: string,
    updates: {
      customerName: string;
      customerPhone: string;
      channel: Order['channel'];
      status: Order['status'];
      items: { productId: string; variantId: string; quantity: number; unitPrice?: number }[];
      notes?: string;
      deliveryDate?: string;
    }
  ) => {
    const existing = allOrders.find((o) => o.id === orderId);
    if (!existing) return;

    const isAlreadyDelivered = existing.status === 'entregado';
    const nextStatus = isAlreadyDelivered ? 'entregado' : updates.status;

    const lineItems: Order['items'] = isAlreadyDelivered
      ? existing.items
      : updates.items.map((item) => {
          const product = allProducts.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId);
          const prevItem = existing.items.find(
            (it) => it.variantId === item.variantId && it.productId === item.productId
          );
          const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
          const price =
            item.unitPrice !== undefined && Number.isFinite(Number(item.unitPrice))
              ? Number(item.unitPrice)
              : variant?.price ?? prevItem?.unitPrice ?? 0;
          return {
            productId: item.productId,
            productName: product?.name || prevItem?.productName || 'Producto General',
            variantId: item.variantId,
            variantName: variant?.name || prevItem?.variantName || 'Variante Estándar',
            quantity: qty,
            unitPrice: price,
            subtotal: price * qty,
          };
        });

    const calculatedTotal = lineItems.reduce((sum, it) => sum + it.subtotal, 0);

    const updatedOrder: Order = {
      ...existing,
      customerName: updates.customerName.trim() || existing.customerName,
      customerPhone: updates.customerPhone.trim(),
      channel: updates.channel,
      status: nextStatus,
      items: lineItems,
      total: calculatedTotal,
      notes: updates.notes?.trim() || undefined,
      deliveryDate: updates.deliveryDate || undefined,
    };

    setAllOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
    persistWrite(saveOrderToSupabase(updatedOrder, { replaceItems: !isAlreadyDelivered }), 'Modificar Pedido');

    const wasReserved = existing.status === 'creado' || existing.status === 'confirmado';
    const willBeReserved = nextStatus === 'creado' || nextStatus === 'confirmado';
    const transitioningToDelivered = !isAlreadyDelivered && nextStatus === 'entregado';

    if (transitioningToDelivered) {
      // Align reserved stock to the edited items before pedido.entregado deducts actual + reserved
      reconcileReservedStock(existing.items, wasReserved, lineItems, true, 'Ajustar Reserva Pre-Entrega');
      emitSystemEvent('pedido.entregado', {
        tenant_id: updatedOrder.tenantId,
        pedido_id: updatedOrder.orderNumber,
        cliente_id: updatedOrder.customerId,
        cliente_nombre: updatedOrder.customerName,
        total: updatedOrder.total,
        items: updatedOrder.items,
      });
    } else if (!isAlreadyDelivered) {
      reconcileReservedStock(existing.items, wasReserved, lineItems, willBeReserved, 'Conciliar Stock Modificado');
      if (existing.status !== nextStatus) {
        if (nextStatus === 'confirmado') {
          emitSystemEvent('pedido.confirmado', {
            tenant_id: updatedOrder.tenantId,
            pedido_id: updatedOrder.orderNumber,
            cliente_id: updatedOrder.customerId,
            cliente_nombre: updatedOrder.customerName,
            total: updatedOrder.total,
          });
        } else if (nextStatus === 'cancelado') {
          emitSystemEvent('pedido.cancelado', {
            tenant_id: updatedOrder.tenantId,
            pedido_id: updatedOrder.orderNumber,
            motivo: 'Cancelado al modificar pedido',
          });
        }
      }
    }

    emitSystemEvent('pedido.actualizado', {
      tenant_id: updatedOrder.tenantId,
      pedido_id: updatedOrder.orderNumber,
      estado: updatedOrder.status,
      total: updatedOrder.total,
      items_count: updatedOrder.items.length,
    });

    addToast(
      'success',
      'Pedido Modificado',
      `Se actualizaron los datos de ${updatedOrder.orderNumber} en Supabase.`
    );
  };

  const deleteOrder = (orderId: string) => {
    const order = allOrders.find((o) => o.id === orderId);
    if (!order) return;

    const wasReserved = order.status === 'creado' || order.status === 'confirmado';
    if (wasReserved) {
      reconcileReservedStock(order.items, true, [], false, 'Liberar Stock al Eliminar Pedido');
    }

    setAllOrders((prev) => prev.filter((o) => o.id !== orderId));
    persistWrite(deleteOrderFromSupabase(orderId), 'Eliminar Pedido');

    emitSystemEvent('pedido.eliminado', {
      tenant_id: order.tenantId,
      pedido_id: order.orderNumber,
      cliente_nombre: order.customerName,
      total: order.total,
    });

    addToast(
      'info',
      'Pedido Eliminado',
      `El pedido ${order.orderNumber} fue eliminado permanentemente de Supabase.`
    );
  };

  // CRM
  const addCustomer = (
    customerData: Omit<Customer, 'id' | 'tenantId' | 'totalOrders' | 'totalSpent' | 'createdAt'>
  ): Customer => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const newCust: Customer = {
      ...customerData,
      id: generateUuid(),
      tenantId: targetTenantId,
      totalOrders: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString(),
    };
    setAllCustomers((prev) => [newCust, ...prev]);
    persistWrite(saveCustomerToSupabase(newCust), 'Guardar Cliente');

    emitSystemEvent('crm.cliente.creado', {
      cliente_id: newCust.id,
      nombre: newCust.name,
      telefono: newCust.phone,
      fuente: newCust.source,
    });
    addToast('success', 'Cliente Guardado en Supabase', `${newCust.name} añadido al CRM.`);
    return newCust;
  };

  const addInteraction = (
    customerId: string,
    interaction: Omit<CustomerInteraction, 'id' | 'tenantId' | 'customerId' | 'timestamp'>
  ) => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const newInteraction: CustomerInteraction = {
      ...interaction,
      id: generateUuid(),
      tenantId: targetTenantId,
      customerId,
      timestamp: new Date().toISOString(),
    };
    setAllInteractions((prev) => [newInteraction, ...prev]);
    persistWrite(saveCustomerInteractionToSupabase(newInteraction), 'Guardar Interacción CRM');

    emitSystemEvent('crm.cliente.actualizado', {
      cliente_id: customerId,
      cambios: { nueva_interaccion: newInteraction.title },
    });
  };

  // Agenda
  const createAppointment = (aptData: Omit<Appointment, 'id' | 'tenantId'>): Appointment => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const newApt: Appointment = {
      ...aptData,
      id: generateUuid(),
      tenantId: targetTenantId,
    };
    setAllAppointments((prev) => [newApt, ...prev]);
    persistWrite(saveAppointmentToSupabase(newApt), 'Guardar Cita');

    emitSystemEvent('agenda.cita.creada', {
      cita_id: newApt.id,
      cliente_id: newApt.customerId,
      cliente_nombre: newApt.customerName,
      fecha: newApt.date,
      hora: newApt.time,
      tipo: newApt.serviceType,
    });

    addToast(
      'purple',
      '📅 Cita Agendada en Supabase',
      `${newApt.customerName} - ${newApt.serviceType} (${newApt.date} ${newApt.time})`
    );
    return newApt;
  };

  const updateAppointmentStatus = (aptId: string, status: Appointment['status']) => {
    const apt = allAppointments.find((a) => a.id === aptId);
    if (!apt) return;

    const updatedApt: Appointment = { ...apt, status };
    setAllAppointments((prev) => prev.map((a) => (a.id === aptId ? updatedApt : a)));
    persistWrite(saveAppointmentToSupabase(updatedApt), 'Actualizar Cita');

    if (status === 'confirmada') {
      emitSystemEvent('agenda.cita.confirmada', { cita_id: apt.id, cliente_id: apt.customerId });
      addToast('info', 'Cita Confirmada', `Turno confirmado en Supabase para ${apt.customerName}.`);
    } else if (status === 'realizada') {
      emitSystemEvent('agenda.cita.realizada', { cita_id: apt.id, cliente_id: apt.customerId, monto: 80.0 });
      addToast('success', 'Cita Concretada', `Servicio prestado con éxito.`);
    } else if (status === 'no_show') {
      emitSystemEvent('agenda.cita.no_show', { cita_id: apt.id, cliente_id: apt.customerId });
      addToast('warning', 'Ausencia Registrada (No-Show)', `El cliente no se presentó al turno.`);
    } else if (status === 'cancelada') {
      emitSystemEvent('agenda.cita.cancelada', { cita_id: apt.id, motivo: 'Cancelación de turno' });
    }
  };

  // Almacén
  const createPurchaseOrder = (supplierId: string, items: { variantId: string; quantity: number }[]) => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const supplier = suppliers.find((s) => s.id === supplierId) ||
      suppliers[0] || {
        id: '',
        name: 'Proveedor General Arequipa',
        contact: 'Ventas',
        phone: '+51 954 000 000',
        email: 'compras@arequipa.pe',
        leadTimeDays: 3,
      };
    let total = 0;

    const poItems = items.map((it) => {
      let vName = 'Variante';
      let pName = 'Producto';
      let cost = 12.0;

      for (const p of allProducts) {
        const found = p.variants.find((v) => v.id === it.variantId);
        if (found) {
          pName = p.name;
          vName = found.name;
          cost = found.cost;
          break;
        }
      }

      const subtotal = cost * it.quantity;
      total += subtotal;
      return {
        variantId: it.variantId,
        productName: pName,
        variantName: vName,
        quantity: it.quantity,
        unitCost: cost,
        subtotal,
      };
    });

    const newPO: PurchaseOrder = {
      id: generateUuid(),
      tenantId: targetTenantId,
      ocNumber: `OC-2026-${String(allPurchaseOrders.length + 1).padStart(4, '0')}`,
      supplierId: supplier.id,
      supplierName: supplier.name,
      status: 'enviada',
      items: poItems,
      total,
      createdAt: new Date().toISOString(),
    };

    setAllPurchaseOrders((prev) => [newPO, ...prev]);
    persistWrite(savePurchaseOrderToSupabase(newPO), 'Guardar Orden de Compra');

    emitSystemEvent('almacen.orden_compra.creada', {
      oc_id: newPO.ocNumber,
      proveedor_id: supplier.id,
      proveedor_nombre: supplier.name,
      total,
      items_count: poItems.length,
    });

    addToast('success', 'Orden de Compra Emitida', `Se guardó ${newPO.ocNumber} en Supabase.`);
  };

  const receivePurchaseOrder = (ocId: string) => {
    const po = allPurchaseOrders.find((p) => p.id === ocId);
    if (!po || po.status === 'recibida') return;

    setAllProducts((prev) =>
      prev.map((prod) => ({
        ...prod,
        variants: prod.variants.map((v) => {
          const matched = po.items.find((item) => item.variantId === v.id);
          if (matched) {
            const updatedV = {
              ...v,
              stockActual: v.stockActual + matched.quantity,
            };
            persistWrite(saveVariantToSupabase(prod.tenantId, prod.id, updatedV), 'Recibir Stock OC');
            return updatedV;
          }
          return v;
        }),
      }))
    );

    const updatedPO: PurchaseOrder = {
      ...po,
      status: 'recibida',
      receivedAt: new Date().toISOString(),
    };
    setAllPurchaseOrders((prev) => prev.map((p) => (p.id === ocId ? updatedPO : p)));
    persistWrite(savePurchaseOrderToSupabase(updatedPO), 'Actualizar Orden de Compra');

    emitSystemEvent('almacen.orden_compra.recibida', {
      oc_id: po.ocNumber,
      proveedor_id: po.supplierId,
      items_recibidos: po.items.reduce((acc, curr) => acc + curr.quantity, 0),
    });

    addToast('success', 'Mercadería Recibida', `Stock incrementado en Supabase desde ${po.ocNumber}.`);
  };

  const createStockTransfer = (
    transfer: Omit<StockTransfer, 'id' | 'tenantId' | 'code' | 'status' | 'createdAt'>
  ) => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const newTrf: StockTransfer = {
      ...transfer,
      id: generateUuid(),
      tenantId: targetTenantId,
      code: `TRF-${String(allTransfers.length + 1).padStart(5, '0')}`,
      status: 'completada',
      createdAt: new Date().toISOString(),
    };
    setAllTransfers((prev) => [newTrf, ...prev]);
    persistWrite(saveStockTransferToSupabase(newTrf), 'Guardar Transferencia');

    emitSystemEvent('almacen.transferencia.creada', {
      transferencia_id: newTrf.code,
      origen: newTrf.originLocation,
      destino: newTrf.destinationLocation,
      cantidad: newTrf.quantity,
    });

    addToast('info', 'Transferencia Registrada en Supabase', `Movimiento a ${newTrf.destinationLocation}.`);
  };

  const createInventoryAdjustment = (
    adj: Omit<InventoryAdjustment, 'id' | 'tenantId' | 'code' | 'status' | 'createdAt' | 'difference' | 'valueImpact'>
  ) => {
    const targetTenantId = activeTenant.id || activeTenantId;
    const diff = adj.physicalStock - adj.systemStock;
    let cost = 15;
    for (const p of allProducts) {
      const v = p.variants.find((vr) => vr.id === adj.variantId);
      if (v) {
        cost = v.cost;
        break;
      }
    }

    const newAdj: InventoryAdjustment = {
      ...adj,
      id: generateUuid(),
      tenantId: targetTenantId,
      code: `AJU-2026-${String(allAdjustments.length + 1).padStart(4, '0')}`,
      difference: diff,
      valueImpact: diff * cost,
      status: 'pendiente',
      createdAt: new Date().toISOString(),
    };

    setAllAdjustments((prev) => [newAdj, ...prev]);
    persistWrite(saveInventoryAdjustmentToSupabase(newAdj), 'Guardar Ajuste Inventario');
    addToast('warning', 'Ajuste Solicitado en Supabase', `Requiere aprobación de Administrador (${newAdj.code}).`);
  };

  const approveInventoryAdjustment = (adjId: string) => {
    const adj = allAdjustments.find((a) => a.id === adjId);
    if (!adj) return;

    setAllProducts((prev) =>
      prev.map((p) => ({
        ...p,
        variants: p.variants.map((v) => {
          if (v.id === adj.variantId) {
            const updatedV = {
              ...v,
              stockActual: adj.physicalStock,
            };
            persistWrite(saveVariantToSupabase(p.tenantId, p.id, updatedV), 'Aprobar Stock Variante');
            return updatedV;
          }
          return v;
        }),
      }))
    );

    const updatedAdj: InventoryAdjustment = {
      ...adj,
      status: 'aprobado',
      approvedBy: currentUser.name,
    };
    setAllAdjustments((prev) => prev.map((a) => (a.id === adjId ? updatedAdj : a)));
    persistWrite(saveInventoryAdjustmentToSupabase(updatedAdj), 'Aprobar Ajuste Inventario');

    emitSystemEvent('almacen.ajuste.aprobado', {
      ajuste_id: adj.code,
      variante_id: adj.variantId,
      diferencias: adj.difference,
      valor: adj.valueImpact,
    });

    addToast('success', 'Ajuste Aprobado en Supabase', `Stock fijado en ${adj.physicalStock} unidades.`);
  };

  const updateVariantStock = (productId: string, variantId: string, newStock: number, reason?: string) => {
    let affectedVariantName = '';
    let oldStock = 0;

    setAllProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId || !productId) {
          const hasVariant = p.variants.some((v) => v.id === variantId);
          if (hasVariant) {
            return {
              ...p,
              variants: p.variants.map((v) => {
                if (v.id === variantId) {
                  affectedVariantName = `${p.name} - ${v.name}`;
                  oldStock = v.stockActual;
                  const validStock = Math.max(0, newStock);
                  const updatedV = {
                    ...v,
                    stockActual: validStock,
                  };
                  persistWrite(saveVariantToSupabase(p.tenantId, p.id, updatedV), 'Actualizar Stock');
                  return updatedV;
                }
                return v;
              }),
            };
          }
        }
        return p;
      })
    );

    const diff = newStock - oldStock;
    emitSystemEvent('almacen.stock.actualizado', {
      producto_id: productId,
      variante_id: variantId,
      stock_anterior: oldStock,
      nuevo_stock: newStock,
      diferencia: diff,
      motivo: reason || 'Ajuste directo de inventario por Administrador',
    });

    addToast(
      'success',
      'Stock Actualizado en Supabase',
      `${affectedVariantName || 'Variante'}: Stock físico fijado en ${newStock} unidades.`
    );
  };

  const updateVariantDetails = (productId: string, variantId: string, updates: Partial<ProductVariant>) => {
    setAllProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId || !productId) {
          const hasVariant = p.variants.some((v) => v.id === variantId);
          if (hasVariant) {
            return {
              ...p,
              variants: p.variants.map((v) => {
                if (v.id === variantId) {
                  const updatedV = { ...v, ...updates };
                  persistWrite(saveVariantToSupabase(p.tenantId, p.id, updatedV), 'Actualizar Variante');
                  return updatedV;
                }
                return v;
              }),
            };
          }
        }
        return p;
      })
    );

    addToast('success', 'Variante Actualizada en Supabase', 'Parámetros guardados correctamente.');
  };

  const markAlertAsRead = (alertId: string) => {
    setAllAlerts((prev) => prev.map((al) => (al.id === alertId ? { ...al, read: true } : al)));
  };

  const resetToInitialData = () => {
    reloadFromSupabase(true);
  };

  const unreadAlertsCount = alerts.filter((a) => !a.read).length;

  return (
    <SaasContext.Provider
      value={{
        viewMode,
        setViewMode,
        activeModule,
        setActiveModule,
        tenants,
        activeTenant,
        setActiveTenantId,
        createTenant,
        updateTenant,
        deleteTenant,
        currentUser,
        setCurrentUserRole,
        availableUsers,
        createUser,
        updateUser,
        deleteUser,
        hasPermission,
        isAuthenticated,
        login,
        logout,
        products,
        orders,
        customers,
        interactions,
        appointments,
        suppliers,
        locations,
        purchaseOrders,
        transfers,
        adjustments,
        dailyMetrics,
        alerts,
        events,
        emitSystemEvent,
        addProduct,
        updateProduct,
        deleteProduct,
        incrementProductViews,
        createOrder,
        updateOrderStatus,
        updateOrder,
        deleteOrder,
        addCustomer,
        addInteraction,
        createAppointment,
        updateAppointmentStatus,
        createPurchaseOrder,
        receivePurchaseOrder,
        createStockTransfer,
        createInventoryAdjustment,
        approveInventoryAdjustment,
        updateVariantStock,
        updateVariantDetails,
        toasts,
        addToast,
        dismissToast,
        unreadAlertsCount,
        markAlertAsRead,
        resetToInitialData,

        // Supabase Live Data Source
        isSupabaseConnected,
        isSupabaseLoading,
        supabaseError,
        supabaseSource,
        reloadFromSupabase,
      }}
    >
      {children}
    </SaasContext.Provider>
  );
};

export const useSaas = () => {
  const context = useContext(SaasContext);
  if (!context) {
    throw new Error('useSaas must be used within a SaasProvider');
  }
  return context;
};
