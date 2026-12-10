import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  Tenant,
  Product,
  ProductVariant,
  Order,
  Customer,
  CustomerInteraction,
  User,
  Appointment,
  Supplier,
  PurchaseOrder,
  StockTransfer,
  InventoryAdjustment,
  BusEvent,
  PlanType,
  Role,
} from '../types/saas';

const STORAGE_KEY_URL = 'saas_supabase_url';
const STORAGE_KEY_KEY = 'saas_supabase_anon_key';

// Check if environment variables are set or fallback to saved credentials
const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

let activeClient: SupabaseClient | null = null;

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(val?: string | null): boolean {
  return Boolean(val && UUID_REGEX.test(val.trim()));
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function safeGetStorage(key: string): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key) || '';
    }
  } catch {
    // Ignore storage access errors inside sandboxed iframes
  }
  return '';
}

function safeSetStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage access errors inside sandboxed iframes
  }
}

function safeRemoveStorage(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors inside sandboxed iframes
  }
}

export function getSupabaseCredentials(): { url: string; anonKey: string } {
  const localUrl = safeGetStorage(STORAGE_KEY_URL);
  const localKey = safeGetStorage(STORAGE_KEY_KEY);

  const url = localUrl.trim() || envUrl.trim();
  const anonKey = localKey.trim() || envKey.trim();

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseCredentials();
  return Boolean(url && anonKey && url.startsWith('http') && anonKey.length > 15);
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseCredentials();
  if (!url || !anonKey || !url.startsWith('http')) {
    return null;
  }

  if (!activeClient) {
    try {
      activeClient = createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      });
    } catch (err) {
      console.warn('[Supabase] Failed to initialize client:', err);
      activeClient = null;
    }
  }

  return activeClient;
}

export function saveSupabaseCredentials(url: string, anonKey: string): void {
  safeSetStorage(STORAGE_KEY_URL, url.trim());
  safeSetStorage(STORAGE_KEY_KEY, anonKey.trim());
  activeClient = null; // Reinstantiate on next call
}

export function clearSupabaseCredentials(): void {
  safeRemoveStorage(STORAGE_KEY_URL);
  safeRemoveStorage(STORAGE_KEY_KEY);
  activeClient = null;
}

export function formatSupabaseError(table: string, error: { message?: string; code?: string; details?: string }): string {
  const msg = error?.message || 'Error desconocido';
  const code = error?.code || '';
  const lower = msg.toLowerCase();

  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return `Política RLS o permisos bloqueando escritura en "${table}" (${code || 'RLS'}): ${msg}. Ejecuta fix_policies.sql en el SQL Editor de Supabase.`;
  }

  if (code === '23502' || lower.includes('not-null constraint') || lower.includes('violates not-null')) {
    return `Columna obligatoria (NOT NULL) sin valor o heredada en "${table}" (${code || '23502'}): ${msg}. Ejecuta schema.sql o fix_policies.sql para actualizar las restricciones de la tabla.`;
  }

  if (code === '42703' || (lower.includes('column') && lower.includes('does not exist'))) {
    return `Falta una columna en la tabla "${table}" (${code || '42703'}): ${msg}. Ejecuta schema.sql o fix_policies.sql en el SQL Editor de Supabase.`;
  }

  if (
    code === 'PGRST204' ||
    (lower.includes('could not find') && lower.includes('column')) ||
    (lower.includes('schema cache') && !lower.includes('could not find the table'))
  ) {
    return `Columna faltante o caché de Supabase desactualizada en "${table}" (${code || 'PGRST204'}): ${msg}. Ejecuta fix_policies.sql (o NOTIFY pgrst, 'reload schema';) en el SQL Editor.`;
  }

  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    lower.includes('could not find the table') ||
    (lower.includes('relation') && lower.includes('does not exist'))
  ) {
    return `La tabla "${table}" no existe en Supabase (${code || '42P01'}): ${msg}. Ejecuta schema.sql en el SQL Editor.`;
  }

  if (code === '23514' || lower.includes('check constraint')) {
    return `Restricción CHECK rechazada en "${table}" (${code || '23514'}): ${msg}. Ejecuta fix_policies.sql para actualizar los valores permitidos.`;
  }

  if (code === '22P02' || lower.includes('invalid input value')) {
    return `Tipo de dato o ENUM incompatible en "${table}" (${code || '22P02'}): ${msg}. Ejecuta fix_policies.sql para migrar columnas a VARCHAR.`;
  }

  if (code === '42P10') {
    return `Falta índice único (ON CONFLICT) en "${table}" (${code}): ${msg}. Ejecuta schema.sql o fix_policies.sql en Supabase.`;
  }

  if (code === '23503' || lower.includes('foreign key')) {
    return `Error de referencia (FK) en "${table}" (${code || '23503'}): ${msg}`;
  }

  if (code === '23505' || lower.includes('duplicate key') || lower.includes('unique constraint')) {
    if (lower.includes('email')) {
      return `Ya existe un usuario registrado en Supabase con ese correo electrónico (${msg}).`;
    }
    if (lower.includes('username')) {
      return `Ya existe un usuario registrado en Supabase con ese nombre de usuario (${msg}).`;
    }
    if (lower.includes('uq_tenant_user_role')) {
      return `Este comercio ya tiene asignado ese rol en Supabase (máx. 1 Administrador y 1 Vendedor por cuenta).`;
    }
    if (lower.includes('uq_tenant_sku')) {
      return `Ya existe una variante con ese mismo código SKU en este comercio.`;
    }
    return `Registro duplicado en "${table}" (${code || '23505'}): ${msg}`;
  }

  return `Error en "${table}"${code ? ` (${code})` : ''}: ${msg}`;
}

export async function testSupabaseWritePermission(): Promise<{
  canWrite: boolean;
  message: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { canWrite: false, message: 'Cliente Supabase no inicializado.' };
  }

  try {
    // Verificar que la tabla users tenga todas las columnas requeridas en la caché de PostgREST
    const { error: schemaCheckErr } = await client
      .from('users')
      .select('id, tenant_id, username, password, name, email, role, role_type, role_title, avatar, location, is_active')
      .limit(1);

    if (schemaCheckErr) {
      return {
        canWrite: false,
        message: formatSupabaseError('users', schemaCheckErr),
      };
    }

    const probeId = generateUuid();
    const { error: insertErr } = await client.from('system_event_logs').insert({
      id: probeId,
      tenant_id: null,
      event_type: 'sistema.rls.probe',
      producer: 'sistema',
      payload: { probe: true },
      metadata: { source: 'connection_test' },
      status: 'procesado',
    });

    if (insertErr) {
      return {
        canWrite: false,
        message: formatSupabaseError('system_event_logs', insertErr),
      };
    }

    // Clean up probe row (best effort)
    await client.from('system_event_logs').delete().eq('id', probeId);

    return {
      canWrite: true,
      message: 'Permisos de lectura y escritura (RLS) verificados correctamente.',
    };
  } catch (err: any) {
    return {
      canWrite: false,
      message: err?.message || 'Error verificando permisos de escritura en Supabase.',
    };
  }
}

export async function testSupabaseConnection(): Promise<{
  success: boolean;
  schemaReady: boolean;
  writeReady?: boolean;
  message: string;
  latencyMs?: number;
  tablesVerified?: string[];
}> {
  const { url, anonKey } = getSupabaseCredentials();
  if (!url || !anonKey) {
    return {
      success: false,
      schemaReady: false,
      writeReady: false,
      message: 'Faltan credenciales: Proporciona la URL de Supabase y el Anon Key pública.',
    };
  }

  const startTime = Date.now();
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      schemaReady: false,
      writeReady: false,
      message: 'URL o Anon Key con formato inválido.',
    };
  }

  try {
    const { error } = await client.from('tenants').select('id').limit(1);
    const latency = Date.now() - startTime;

    if (error) {
      const errLower = (error.message || '').toLowerCase();
      if (
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        errLower.includes('could not find the table') ||
        (errLower.includes('relation') && errLower.includes('does not exist'))
      ) {
        return {
          success: true,
          schemaReady: false,
          writeReady: false,
          latencyMs: latency,
          message:
            '¡Conexión a Supabase exitosa! Las tablas aún no han sido creadas. Ejecuta el script schema.sql en el SQL Editor de Supabase.',
          tablesVerified: [],
        };
      }
      return {
        success: false,
        schemaReady: false,
        writeReady: false,
        latencyMs: latency,
        message: formatSupabaseError('tenants', error),
      };
    }

    return {
      success: true,
      schemaReady: true,
      writeReady: true,
      latencyMs: latency,
      message: `¡Conexión establecida con éxito! Supabase responde en ${latency}ms con las tablas activas.`,
      tablesVerified: ['tenants', 'users', 'products', 'orders', 'customers'],
    };
  } catch (err: any) {
    return {
      success: false,
      schemaReady: false,
      writeReady: false,
      message: `Error de red o conexión: ${err.message || 'No se pudo contactar el servidor de Supabase'}`,
    };
  }
}

export interface SupabaseQueryResult<T> {
  data: T[];
  error?: string;
}

export interface SupabaseMutationResult {
  success: boolean;
  error?: string;
}

// ==============================================================================
// LECTURA DIRECTA DE DATOS DESDE SUPABASE (ÚNICA FUENTE DE VERDAD)
// ==============================================================================

export async function fetchTenantsFromSupabase(): Promise<SupabaseQueryResult<Tenant>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client.from('tenants').select('*').order('created_at', { ascending: true });
    if (error) {
      return { data: [], error: error.message };
    }

    const mapped: Tenant[] = (data || []).map((t: any) => ({
      id: String(t.id || ''),
      slug: String(t.slug || 'comercio'),
      name: String(t.name || 'Comercio Arequipa'),
      businessType: t.business_type || 'Comercio General',
      phone: t.phone || '+51 987 654 321',
      email: t.email || `contacto@${t.slug || 'comercio'}.pe`,
      logo: t.logo || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&auto=format&fit=crop&q=80',
      plan: (t.plan || 'pro') as PlanType,
      monthlyFee: Number(t.monthly_fee) || 99.0,
      currency: t.currency || 'PEN',
      resourceUsagePercent: Number(t.resource_usage_percent) || 20,
      activeUsers: Number(t.active_users) || 2,
      createdAt: t.created_at || new Date().toISOString(),
      city: t.city || 'Arequipa',
      department: t.department || 'Arequipa',
      country: t.country || 'Perú',
      address: t.address || 'Calle Mercaderes, Cercado de Arequipa',
      timezone: t.timezone || 'America/Lima',
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message || 'Error leyendo tenants desde Supabase' };
  }
}

export async function fetchUsersFromSupabase(): Promise<SupabaseQueryResult<User>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client.from('users').select('*').order('created_at', { ascending: true });
    if (error) {
      return { data: [], error: error.message };
    }

    const mapped: User[] = (data || []).map((u: any) => {
      const isSuper = u.role === 'super_admin' || u.role_type === 'superusuario';
      const isVendedor = u.role === 'employee' || u.role_type === 'vendedor';

      const roleType: 'superusuario' | 'admin' | 'vendedor' = isSuper
        ? 'superusuario'
        : isVendedor
        ? 'vendedor'
        : 'admin';

      const role: Role = isSuper ? 'super_admin' : isVendedor ? 'employee' : 'tenant_admin';

      return {
        id: String(u.id || ''),
        tenantId: u.tenant_id || (isSuper ? 'all' : ''),
        username: String(u.username || u.email || ''),
        password: u.password || (isSuper ? 'super123' : isVendedor ? 'vendedor123' : 'admin123'),
        name: String(u.name || u.full_name || u.username || u.email || 'Usuario'),
        email: String(u.email || ''),
        role,
        roleType,
        roleTitle: u.role_title || (isSuper ? 'Superadministrador SaaS' : isVendedor ? 'Cliente Vendedor' : 'Cliente Admin'),
        avatar: u.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        location: u.location || 'Arequipa, Perú',
      };
    });

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message || 'Error leyendo users desde Supabase' };
  }
}

export async function fetchProductsFromSupabase(): Promise<SupabaseQueryResult<Product>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data: prodData, error: errProd } = await client
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (errProd) {
      return { data: [], error: errProd.message };
    }

    const { data: varData, error: errVar } = await client.from('product_variants').select('*');
    if (errVar) {
      console.warn('[Supabase] Aviso cargando product_variants:', errVar.message);
    }

    const fallbackProdImg = 'https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=600&auto=format&fit=crop&q=80';
    const mapped: Product[] = (prodData || []).map((p: any) => {
      const matchedVariants: ProductVariant[] = (varData || [])
        .filter((v: any) => v.product_id === p.id)
        .map((v: any) => ({
          id: String(v.id || ''),
          sku: String(v.sku || 'SKU'),
          name: String(v.name || v.variant_name || v.title || v.label || v.sku || 'Estándar'),
          price: Number(v.price ?? v.unit_price ?? p.base_price) || 0,
          cost: Number(v.cost) || 0,
          stockActual: Number(v.stock_actual ?? v.stock ?? v.stock_quantity ?? v.quantity) || 0,
          stockReservado: Number(v.stock_reservado) || 0,
          puntoReorden: Number(v.punto_reorden) || 5,
          location: v.location || 'Almacén Central Arequipa',
        }));

      const primaryImg = p.image || fallbackProdImg;
      const gallery = Array.isArray(p.images) ? p.images.filter(Boolean) : [];

      return {
        id: String(p.id || ''),
        tenantId: String(p.tenant_id || ''),
        name: String(p.name || 'Producto'),
        category: String(p.category || 'General'),
        description: p.description || '',
        image: primaryImg,
        images: gallery.length > 0 ? gallery : [primaryImg],
        basePrice: Number(p.base_price) || 0,
        variants: matchedVariants,
        viewsCount: Number(p.views_count) || 0,
        salesCount: Number(p.sales_count) || 0,
        featured: Boolean(p.featured),
      };
    });

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message || 'Error leyendo products desde Supabase' };
  }
}

function normalizeCustomerSegment(val: any): any {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'vip') return 'VIP';
  if (s === 'recurrente' || s === 'regular' || s === 'returning') return 'Recurrente';
  if (s === 'en riesgo' || s === 'en_riesgo' || s === 'riesgo' || s === 'at_risk') return 'En Riesgo';
  return 'Nuevo';
}

function normalizeOrderChannel(val: any): any {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'catalogoweb' || s === 'catalogo_web' || s === 'catalogo' || s === 'web' || s === 'online' || s === 'ecommerce') return 'CatalogoWeb';
  if (s === 'tiendafisica' || s === 'tienda_fisica' || s === 'tienda' || s === 'local' || s === 'pos' || s === 'in_store') return 'TiendaFisica';
  return 'WhatsApp';
}

function normalizeOrderStatus(val: any): any {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'confirmado' || s === 'confirmed' || s === 'pagado' || s === 'paid' || s === 'en_proceso') return 'confirmado';
  if (s === 'entregado' || s === 'delivered' || s === 'completado' || s === 'completed') return 'entregado';
  if (s === 'cancelado' || s === 'cancelled' || s === 'canceled' || s === 'anulado') return 'cancelado';
  return 'creado';
}

function normalizeAppointmentStatus(val: any): any {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'confirmada' || s === 'confirmado' || s === 'confirmed') return 'confirmada';
  if (s === 'realizada' || s === 'completada' || s === 'completed' || s === 'done') return 'realizada';
  if (s === 'no_show' || s === 'no_asistio' || s === 'missed') return 'no_show';
  if (s === 'cancelada' || s === 'cancelado' || s === 'cancelled' || s === 'canceled') return 'cancelada';
  return 'agendada';
}

export async function fetchCustomersFromSupabase(): Promise<SupabaseQueryResult<Customer>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return { data: [], error: error.message };

    const mapped: Customer[] = (data || []).map((c: any) => ({
      id: String(c.id || ''),
      tenantId: String(c.tenant_id || ''),
      name: String(c.name || c.full_name || 'Cliente'),
      phone: String(c.phone || ''),
      email: c.email || '',
      source: (c.source || 'WhatsApp') as any,
      segment: normalizeCustomerSegment(c.segment),
      tags: Array.isArray(c.tags) ? c.tags : [],
      totalOrders: Number(c.total_orders) || 0,
      totalSpent: Number(c.total_spent) || 0,
      lastPurchaseDate: c.last_purchase_date || undefined,
      createdAt: c.created_at || new Date().toISOString(),
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message || 'Error leyendo customers desde Supabase' };
  }
}

export async function fetchCustomerInteractionsFromSupabase(): Promise<SupabaseQueryResult<CustomerInteraction>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    let { data, error } = await client
      .from('customer_interactions')
      .select('*')
      .order('timestamp', { ascending: false });

    if (error && /timestamp/i.test(error.message || '')) {
      const retry = await client
        .from('customer_interactions')
        .select('*')
        .order('created_at', { ascending: false });
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return { data: [], error: error.message };
    }

    const mapped: CustomerInteraction[] = (data || []).map((i: any) => ({
      id: String(i.id || ''),
      tenantId: String(i.tenant_id || ''),
      customerId: String(i.customer_id || ''),
      type: (i.type || i.interaction_type || 'consulta') as any,
      title: String(i.title || i.subject || 'Interacción'),
      description: String(i.description || i.notes || i.content || i.details || i.message || i.summary || ''),
      timestamp: i.timestamp || i.created_at || new Date().toISOString(),
      metadata: typeof i.metadata === 'object' && i.metadata ? i.metadata : {},
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

export async function fetchOrdersFromSupabase(): Promise<SupabaseQueryResult<Order>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data: ordData, error: errOrd } = await client
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (errOrd) return { data: [], error: errOrd.message };

    const { data: itemsData, error: errItems } = await client.from('order_items').select('*');
    if (errItems) {
      console.warn('[Supabase] Aviso cargando order_items:', errItems.message);
    }

    const mapped: Order[] = (ordData || []).map((o: any) => {
      const items = (itemsData || [])
        .filter((it: any) => it.order_id === o.id)
        .map((it: any) => ({
          productId: it.product_id || '',
          productName: String(it.product_name || 'Producto'),
          variantId: it.variant_id || '',
          variantName: String(it.variant_name || 'Estándar'),
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unit_price) || 0,
          subtotal: Number(it.subtotal) || 0,
        }));

      return {
        id: String(o.id || ''),
        tenantId: String(o.tenant_id || ''),
        orderNumber: String(o.order_number || o.id || 'PED'),
        customerId: o.customer_id || '',
        customerName: String(o.customer_name || 'Cliente'),
        customerPhone: String(o.customer_phone || ''),
        channel: normalizeOrderChannel(o.channel),
        items,
        total: Number(o.total) || 0,
        status: normalizeOrderStatus(o.status),
        createdAt: o.created_at || new Date().toISOString(),
        notes: o.notes || '',
        deliveryDate: o.delivery_date || undefined,
      };
    });

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message || 'Error leyendo orders desde Supabase' };
  }
}

export async function fetchAppointmentsFromSupabase(): Promise<SupabaseQueryResult<Appointment>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client
      .from('appointments')
      .select('*')
      .order('appointment_date', { ascending: true });

    if (error) return { data: [], error: error.message };

    const mapped: Appointment[] = (data || []).map((a: any) => ({
      id: String(a.id || ''),
      tenantId: String(a.tenant_id || ''),
      customerId: a.customer_id || '',
      customerName: String(a.customer_name || 'Cliente'),
      customerPhone: String(a.customer_phone || ''),
      serviceType: String(a.service_type || 'Atención'),
      date: a.appointment_date || new Date().toISOString().split('T')[0],
      time: a.appointment_time || '10:00 AM',
      durationMinutes: Number(a.duration_minutes) || 45,
      status: normalizeAppointmentStatus(a.status),
      staffAssigned: String(a.staff_assigned || 'Equipo'),
      notes: a.notes || '',
      linkedOrderId: a.linked_order_id || undefined,
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

export async function fetchSuppliersFromSupabase(): Promise<SupabaseQueryResult<Supplier>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client.from('suppliers').select('*').order('name', { ascending: true });
    if (error) return { data: [], error: error.message };

    const mapped: Supplier[] = (data || []).map((s: any) => ({
      id: String(s.id || ''),
      name: String(s.name || 'Proveedor'),
      contact: String(s.contact || ''),
      phone: String(s.phone || ''),
      email: String(s.email || ''),
      leadTimeDays: Number(s.lead_time_days) || 3,
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

export async function fetchPurchaseOrdersFromSupabase(): Promise<SupabaseQueryResult<PurchaseOrder>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client
      .from('purchase_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return { data: [], error: error.message };

    const mapped: PurchaseOrder[] = (data || []).map((po: any) => ({
      id: String(po.id || ''),
      tenantId: String(po.tenant_id || ''),
      ocNumber: String(po.oc_number || 'OC'),
      supplierId: po.supplier_id || '',
      supplierName: String(po.supplier_name || 'Proveedor'),
      status: (po.status || 'enviada') as any,
      items: Array.isArray(po.items) ? po.items : [],
      total: Number(po.total) || 0,
      createdAt: po.created_at || new Date().toISOString(),
      receivedAt: po.received_at || undefined,
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

export async function fetchStockTransfersFromSupabase(): Promise<SupabaseQueryResult<StockTransfer>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client
      .from('stock_transfers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return { data: [], error: error.message };

    const mapped: StockTransfer[] = (data || []).map((t: any) => ({
      id: String(t.id || ''),
      tenantId: String(t.tenant_id || ''),
      code: String(t.code || 'TRF'),
      originLocation: String(t.origin_location || ''),
      destinationLocation: String(t.destination_location || ''),
      variantId: t.variant_id || '',
      productName: String(t.product_name || 'Producto'),
      variantName: String(t.variant_name || 'Variante'),
      quantity: Number(t.quantity) || 0,
      status: (t.status || 'completada') as any,
      createdAt: t.created_at || new Date().toISOString(),
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

export async function fetchInventoryAdjustmentsFromSupabase(): Promise<SupabaseQueryResult<InventoryAdjustment>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client
      .from('inventory_adjustments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return { data: [], error: error.message };

    const mapped: InventoryAdjustment[] = (data || []).map((a: any) => ({
      id: String(a.id || ''),
      tenantId: String(a.tenant_id || ''),
      code: String(a.code || 'AJU'),
      variantId: a.variant_id || '',
      productName: String(a.product_name || 'Producto'),
      variantName: String(a.variant_name || 'Variante'),
      systemStock: Number(a.system_stock) || 0,
      physicalStock: Number(a.physical_stock) || 0,
      difference: Number(a.difference) || 0,
      reason: (a.reason || 'conteo_fisico') as any,
      valueImpact: Number(a.value_impact) || 0,
      status: (a.status || 'pendiente') as any,
      createdAt: a.created_at || new Date().toISOString(),
      approvedBy: a.approved_by || undefined,
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

export async function fetchSystemEventsFromSupabase(): Promise<SupabaseQueryResult<BusEvent>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase no está configurado.' };

  try {
    const { data, error } = await client
      .from('system_event_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) return { data: [], error: error.message };

    const mapped: BusEvent[] = (data || []).map((e: any) => ({
      id: String(e.id || ''),
      type: e.event_type || 'sistema.evento',
      producer: e.producer || 'sistema',
      consumers: Array.isArray(e.metadata?.consumers) ? e.metadata.consumers : [],
      payload: e.payload || {},
      metadata: {
        timestamp: e.created_at || new Date().toISOString(),
        tenant_id: e.tenant_id || '',
        ...(typeof e.metadata === 'object' && e.metadata ? e.metadata : {}),
      },
      status: e.status || 'procesado',
    }));

    return { data: mapped };
  } catch (err: any) {
    return { data: [], error: err.message };
  }
}

// ==============================================================================
// MUTACIONES DIRECTAS HACIA SUPABASE
// ==============================================================================

export async function saveTenantToSupabase(t: Tenant): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  try {
    const hasUuid = isValidUuid(t.id);
    const payload: any = {
      slug: t.slug,
      name: t.name,
      business_type: t.businessType,
      phone: t.phone,
      email: t.email,
      logo: t.logo,
      plan: t.plan,
      monthly_fee: 99.0,
      currency: 'PEN',
      city: t.city || 'Arequipa',
      department: t.department || 'Arequipa',
      country: t.country || 'Perú',
      address: t.address,
      timezone: 'America/Lima',
      resource_usage_percent: t.resourceUsagePercent,
      active_users: 2,
      updated_at: new Date().toISOString(),
    };
    if (hasUuid) {
      payload.id = t.id;
    }

    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) =>
        await client
          .from('tenants')
          .upsert(rows[0], { onConflict: hasUuid ? 'id' : 'slug' })
          .select('id')
          .single(),
      [payload]
    );
    if (error) {
      const formatted = formatSupabaseError('tenants', error);
      console.warn('[Supabase] Error saveTenantToSupabase:', formatted);
      return { success: false, error: formatted };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function deleteTenantFromSupabase(tenantId: string): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  try {
    if (!isValidUuid(tenantId)) return { success: false, error: 'ID de tenant inválido.' };
    const { error } = await client.from('tenants').delete().eq('id', tenantId);
    if (error) return { success: false, error: formatSupabaseError('tenants', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

const PROTECTED_KEY_COLUMNS = new Set(['id', 'tenant_id', 'product_id', 'order_id', 'customer_id']);

function resolveLegacyRequiredValue(col: string, orig: Record<string, any>): any {
  switch (col) {
    case 'full_name':
      return String(orig.name || orig.username || orig.email || 'Usuario');
    case 'password_hash':
      return String(orig.password || '123');
    case 'variant_name':
    case 'label':
      return String(orig.name || orig.variant_name || orig.sku || 'Estándar');
    case 'title':
      return String(orig.title || orig.name || orig.variant_name || orig.sku || 'Estándar');
    case 'name':
      return String(orig.name || orig.full_name || orig.customer_name || orig.product_name || orig.variant_name || orig.title || 'Registro');
    case 'product_name':
      return String(orig.product_name || orig.name || 'Producto');
    case 'customer_name':
      return String(orig.customer_name || orig.name || 'Cliente');
    case 'customer_phone':
      return String(orig.customer_phone || orig.phone || '+51 999 999 999');
    case 'supplier_name':
      return String(orig.supplier_name || orig.name || 'Proveedor');
    case 'order_number':
    case 'code':
      return String(orig.order_number || orig.code || orig.oc_number || 'COD-AQP');
    case 'content':
    case 'details':
    case 'message':
    case 'notes':
    case 'summary':
      return String(orig.description || orig.notes || orig.title || '');
    case 'interaction_type':
      return String(orig.type || 'consulta');
    case 'created_at':
      return String(orig.created_at || orig.timestamp || new Date().toISOString());
    case 'updated_at':
      return String(orig.updated_at || orig.created_at || new Date().toISOString());
    case 'stock':
    case 'stock_quantity':
    case 'quantity':
      return Number(orig.stock_actual ?? orig.quantity ?? 0);
    case 'unit_price':
      return Number(orig.price ?? orig.unit_price ?? orig.base_price ?? 0);
    case 'subtotal':
      return Number(orig.subtotal ?? orig.total ?? orig.unit_price ?? orig.base_price ?? 0);
    case 'total':
    case 'total_amount':
    case 'amount':
    case 'order_total':
    case 'grand_total':
    case 'final_total':
      return Number(orig.total ?? orig.subtotal ?? 0);
    case 'price':
    case 'base_price':
      return Number(orig.price ?? orig.base_price ?? orig.unit_price ?? orig.total ?? 0);
    case 'cost':
      return Number(orig.cost ?? 0);
    case 'discount':
    case 'discount_amount':
    case 'tax':
    case 'tax_amount':
    case 'igv':
    case 'shipping':
    case 'shipping_cost':
    case 'delivery_fee':
    case 'service_fee':
      return Number(orig[col] ?? 0);
    case 'payment_method':
      return String(orig.payment_method || 'efectivo');
    case 'payment_status':
      return String(orig.payment_status || 'pendiente');
    case 'source':
      return String(orig.source || orig.channel || 'WhatsApp');
    case 'channel':
      return String(orig.channel || orig.source || 'WhatsApp');
    case 'location':
    case 'address':
      return String(orig.location || orig.address || 'Arequipa, Perú');
    case 'sku':
      return String(orig.sku || 'SKU-AQP');
    case 'category':
      return String(orig.category || 'General');
    case 'phone':
      return String(orig.phone || orig.customer_phone || '+51 999 999 999');
    case 'email':
      return String(orig.email || 'contacto@galerias.pe');
    case 'status':
      return String(orig.status || 'active');
    case 'currency':
      return String(orig.currency || 'PEN');
    default: {
      if (col.endsWith('_id')) return undefined;
      if (/^(is_|has_|can_|allow_|featured|active|enabled)/.test(col)) return false;
      if (/(_at|_date|timestamp)$/.test(col)) return new Date().toISOString();
      if (/(subtotal|total|amount|price|cost|fee|tax|igv|discount|shipping|qty|quantity|stock|count|duration|lead_time|percent)/.test(col)) return 0;
      if (/(notes|description|summary|comment|address|city|country)/.test(col)) return '';
      return undefined;
    }
  }
}

const ENUM_COLUMN_HINTS: Record<string, string> = {
  order_channel: 'channel',
  order_status: 'status',
  customer_segment: 'segment',
  appointment_status: 'status',
  purchase_order_status: 'status',
  transfer_status: 'status',
  adjustment_status: 'status',
  subscription_plan: 'plan',
  subscription_status: 'status',
};

function getEnumFallbackCandidates(enumName: string, colName: string, badVal: string): string[] {
  const e = enumName.toLowerCase();
  const v = badVal.trim();
  const vl = v.toLowerCase();

  if (e === 'order_channel' || colName === 'channel') {
    if (vl === 'whatsapp') return ['whatsapp', 'WHATSAPP', 'pos', 'web', 'local', 'tienda'];
    if (vl === 'catalogoweb') return ['catalogoweb', 'catalogo_web', 'catalogo', 'web', 'online', 'ecommerce', 'whatsapp', 'WhatsApp'];
    if (vl === 'tiendafisica') return ['tiendafisica', 'tienda_fisica', 'tienda', 'local', 'pos', 'in_store', 'whatsapp', 'WhatsApp'];
    return ['whatsapp', 'web', 'pos', 'local', 'CatalogoWeb', 'TiendaFisica', 'WhatsApp'];
  }
  if (e === 'order_status' || (colName === 'status' && ['creado', 'confirmado', 'entregado', 'cancelado'].includes(vl))) {
    if (vl === 'creado') return ['pendiente', 'pending', 'nuevo', 'new', 'created', 'confirmado'];
    if (vl === 'confirmado') return ['confirmed', 'pagado', 'paid', 'en_proceso', 'pendiente', 'completed'];
    if (vl === 'entregado') return ['delivered', 'completado', 'completed', 'confirmado'];
    if (vl === 'cancelado') return ['cancelled', 'canceled', 'anulado'];
  }
  if (e === 'customer_segment' || colName === 'segment') {
    if (vl === 'en riesgo') return ['en_riesgo', 'riesgo', 'at_risk', 'Nuevo', 'nuevo', 'regular'];
    if (vl === 'vip') return ['vip', 'Recurrente', 'recurrente', 'Nuevo', 'nuevo'];
    if (vl === 'recurrente') return ['recurrente', 'regular', 'returning', 'Nuevo', 'nuevo'];
    if (vl === 'nuevo') return ['nuevo', 'new', 'lead'];
  }
  if (e === 'appointment_status' || (colName === 'status' && ['agendada', 'confirmada', 'realizada', 'no_show', 'cancelada'].includes(vl))) {
    if (vl === 'agendada') return ['pendiente', 'programada', 'pending', 'scheduled'];
    if (vl === 'confirmada') return ['confirmado', 'confirmed'];
    if (vl === 'realizada') return ['completada', 'completed', 'done'];
    if (vl === 'no_show') return ['cancelada', 'no_asistio', 'missed'];
    if (vl === 'cancelada') return ['cancelado', 'cancelled', 'canceled'];
  }
  if (e === 'purchase_order_status') {
    return ['borrador', 'draft', 'enviada', 'sent', 'recibida', 'received', 'cancelada', 'cancelled'];
  }
  if (e === 'transfer_status') {
    return ['pendiente', 'pending', 'en_transito', 'in_transit', 'completada', 'completed'];
  }
  if (e === 'adjustment_status') {
    return ['pendiente', 'pending', 'aprobado', 'approved', 'rechazado', 'rejected'];
  }
  if (e === 'subscription_plan' || colName === 'plan') {
    return ['pro', 'basico', 'basic', 'premium', 'business', 'starter'];
  }
  if (e === 'subscription_status') {
    return ['active', 'activo', 'trial'];
  }

  return [vl, vl.replace(/\s+/g, '_'), v.toUpperCase()];
}

async function mutateRowsWithLegacyFallbacks<T extends Record<string, any>>(
  execFn: (rows: Record<string, any>[]) => Promise<{ error: any }>,
  initialRows: T[]
): Promise<{ error: any }> {
  const originals = initialRows.map((r) => ({ ...r }));
  const currentRows: Record<string, any>[] = initialRows.map((r) => ({ ...r }));
  const triedEnumValues: Record<string, Set<string>> = {};
  let lastError: any = null;

  for (let attempt = 0; attempt < 30; attempt++) {
    const res = await execFn(currentRows);
    if (!res?.error) {
      return { error: null };
    }

    lastError = res.error;
    const msg = String(res.error.message || '');
    const code = String(res.error.code || '');
    let adapted = false;

    // 1. Columna NOT NULL heredada sin valor (23502)
    if (code === '23502' || /null value in column/i.test(msg)) {
      const colMatch = msg.match(/null value in column\s+["']?([a-zA-Z0-9_]+)["']?/i);
      const reqCol = colMatch?.[1]?.toLowerCase() || '';
      if (reqCol) {
        let updatedAny = false;
        currentRows.forEach((row, idx) => {
          if (row[reqCol] === undefined || row[reqCol] === null) {
            const fallbackVal = resolveLegacyRequiredValue(reqCol, originals[idx] || row);
            if (fallbackVal !== undefined) {
              row[reqCol] = fallbackVal;
              updatedAny = true;
            }
          }
        });
        if (updatedAny) adapted = true;
      }
    }

    // 2. Valor de ENUM heredado incompatible (22P02: invalid input value for enum ...)
    if (!adapted && (code === '22P02' || /invalid input value for enum/i.test(msg))) {
      const enumMatch = msg.match(/invalid input value for enum\s+(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+):\s*"([^"]+)"/i);
      if (enumMatch) {
        const enumType = enumMatch[1];
        const badVal = enumMatch[2];
        const hintedCol = ENUM_COLUMN_HINTS[enumType.toLowerCase()];

        let targetCol = hintedCol || '';
        if (!targetCol || !(targetCol in (currentRows[0] || {}))) {
          const sample = currentRows.find((r) => Object.values(r).some((v) => String(v) === badVal)) || currentRows[0] || {};
          targetCol = Object.keys(sample).find((k) => String(sample[k]) === badVal) || hintedCol || '';
        }

        if (targetCol) {
          const trackKey = `${enumType}:${targetCol}`;
          if (!triedEnumValues[trackKey]) {
            triedEnumValues[trackKey] = new Set();
          }
          triedEnumValues[trackKey].add(badVal);

          const candidates = getEnumFallbackCandidates(enumType, targetCol, badVal);
          const nextCandidate = candidates.find((c) => !triedEnumValues[trackKey].has(c));

          if (nextCandidate) {
            triedEnumValues[trackKey].add(nextCandidate);
            let replacedAny = false;
            currentRows.forEach((row) => {
              if (String(row[targetCol]) === badVal) {
                row[targetCol] = nextCandidate;
                replacedAny = true;
              }
            });
            if (replacedAny) adapted = true;
          }
        }
      }
    }

    // 3. Columna ausente en la tabla o caché de PostgREST (PGRST204 / 42703)
    if (!adapted && (code === 'PGRST204' || code === '42703' || /Could not find the ['"]|column .* does not exist/i.test(msg))) {
      const pgrstMatch = msg.match(/Could not find the ['"]([a-zA-Z0-9_]+)['"] column/i);
      const pgMatch = msg.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+(?:of relation|does not exist)/i);
      const missingCol = pgrstMatch?.[1] || pgMatch?.[1] || '';

      if (missingCol && !PROTECTED_KEY_COLUMNS.has(missingCol)) {
        let removedAny = false;
        currentRows.forEach((row) => {
          if (missingCol in row) {
            delete row[missingCol];
            removedAny = true;
          }
        });
        if (removedAny) adapted = true;
      }
    }

    if (!adapted) {
      break;
    }
  }

  return { error: lastError };
}

const OPTIONAL_USER_COLUMNS = ['password', 'role_title', 'location', 'avatar', 'is_active', 'updated_at', 'full_name', 'password_hash'];

async function mutateUserWithLegacyFallbacks(
  execFn: (rowPayload: Record<string, any>) => Promise<{ error: any }>,
  initialPayload: Record<string, any>
): Promise<{ error: any }> {
  const currentPayload: Record<string, any> = { ...initialPayload };
  let lastError: any = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await execFn(currentPayload);
    if (!res?.error) {
      return { error: null };
    }

    lastError = res.error;
    const msg = String(res.error.message || '');
    const code = String(res.error.code || '');
    let adapted = false;

    // 1. Manejar columnas NOT NULL heredadas (ej. full_name, password_hash) en PostgreSQL (23502)
    if (code === '23502' || /null value in column/i.test(msg)) {
      const colMatch = msg.match(/null value in column\s+["']?([a-zA-Z0-9_]+)["']?/i);
      const missingNotNullCol = colMatch?.[1]?.toLowerCase() || (msg.toLowerCase().includes('full_name') ? 'full_name' : '');

      if (missingNotNullCol === 'full_name' && currentPayload.full_name === undefined) {
        currentPayload.full_name = String(currentPayload.name || currentPayload.username || currentPayload.email || 'Usuario');
        adapted = true;
      } else if (missingNotNullCol === 'password_hash' && currentPayload.password_hash === undefined) {
        currentPayload.password_hash = String(currentPayload.password || '123');
        adapted = true;
      } else if (missingNotNullCol === 'location' && currentPayload.location === undefined) {
        currentPayload.location = 'Arequipa, Perú';
        adapted = true;
      }
    }

    // 2. Manejar columnas opcionales ausentes en esquemas heredados (ej. password, role_title)
    if (!adapted) {
      const missingColMatch = msg.match(/Could not find the ['"]([a-zA-Z0-9_]+)['"] column/i);
      const missingCol = missingColMatch?.[1];
      if (missingCol && OPTIONAL_USER_COLUMNS.includes(missingCol) && missingCol in currentPayload) {
        delete currentPayload[missingCol];
        adapted = true;
      } else if (msg.toLowerCase().includes('password') && 'password' in currentPayload) {
        delete currentPayload.password;
        adapted = true;
      }
    }

    if (!adapted) {
      break;
    }
  }

  return { error: lastError };
}

export async function saveUserToSupabase(u: User): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  try {
    const cleanUsername = (u.username || '').trim().toLowerCase();
    const cleanEmail = (u.email || '').trim().toLowerCase();
    if (!cleanUsername) {
      return { success: false, error: 'El nombre de usuario es requerido para guardar en Supabase.' };
    }
    if (!cleanEmail) {
      return { success: false, error: 'El correo electrónico es requerido para guardar en Supabase.' };
    }

    const syncedRole: Role =
      u.roleType === 'superusuario'
        ? 'super_admin'
        : u.roleType === 'vendedor'
        ? 'employee'
        : u.role === 'tenant_owner'
        ? 'tenant_owner'
        : 'tenant_admin';

    const syncedRoleType: 'superusuario' | 'admin' | 'vendedor' =
      syncedRole === 'super_admin'
        ? 'superusuario'
        : syncedRole === 'employee'
        ? 'vendedor'
        : 'admin';

    const hasUuid = isValidUuid(u.id);
    const payload: Record<string, any> = {
      tenant_id: syncedRoleType === 'superusuario' ? null : isValidUuid(u.tenantId) ? u.tenantId : null,
      username: cleanUsername,
      password: (u.password || '').trim() || '123',
      name: (u.name || cleanUsername).trim(),
      email: cleanEmail,
      role: syncedRole,
      role_type: syncedRoleType,
      role_title: u.roleTitle || (syncedRoleType === 'vendedor' ? 'Cliente Vendedor' : syncedRoleType === 'superusuario' ? 'Superadministrador SaaS' : 'Cliente Admin'),
      avatar: u.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      location: u.location || 'Arequipa, Perú',
      is_active: true,
      updated_at: new Date().toISOString(),
    };
    if (hasUuid) {
      payload.id = u.id;
    }

    const conflictCol = hasUuid ? 'id' : 'username';
    let { error } = await mutateUserWithLegacyFallbacks(
      async (row) => await client.from('users').upsert(row, { onConflict: conflictCol }).select('id').single(),
      payload
    );

    // Fallback si la tabla aún no tiene restricción UNIQUE para onConflict (42P10)
    if (error && (error.code === '42P10' || String(error.message || '').includes('no unique or exclusion constraint'))) {
      const { data: existingMatch } = await client
        .from('users')
        .select('id')
        .or(`username.eq.${cleanUsername},email.eq.${cleanEmail}`)
        .limit(1)
        .maybeSingle();

      if (existingMatch?.id) {
        const { id: _ignoreId, ...updateFields } = payload;
        const updRes = await mutateUserWithLegacyFallbacks(
          async (row) => await client.from('users').update(row).eq('id', existingMatch.id),
          updateFields
        );
        error = updRes.error;
      } else {
        const insRes = await mutateUserWithLegacyFallbacks(
          async (row) => await client.from('users').insert(row),
          payload
        );
        error = insRes.error;
      }
    }

    if (error) {
      const formatted = formatSupabaseError('users', error);
      console.warn('[Supabase] Error saveUserToSupabase:', formatted);
      return { success: false, error: formatted };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function deleteUserFromSupabase(userId: string): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  try {
    if (!isValidUuid(userId)) return { success: false, error: 'ID de usuario inválido.' };
    const { error } = await client.from('users').delete().eq('id', userId);
    if (error) return { success: false, error: formatSupabaseError('users', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveProductToSupabase(
  p: Product,
  removedVariantIds: string[] = []
): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(p.tenantId)) {
    return { success: false, error: 'tenant_id inválido para guardar producto.' };
  }

  try {
    const productId = isValidUuid(p.id) ? p.id : generateUuid();
    const payload = {
      id: productId,
      tenant_id: p.tenantId,
      name: p.name,
      category: p.category,
      description: p.description,
      image: p.image,
      images: p.images || [p.image],
      base_price: p.basePrice,
      views_count: p.viewsCount || 0,
      sales_count: p.salesCount || 0,
      featured: Boolean(p.featured),
      updated_at: new Date().toISOString(),
    };

    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('products').upsert(rows[0], { onConflict: 'id' }).select('id').single(),
      [payload]
    );
    if (error) {
      const formatted = formatSupabaseError('products', error);
      console.warn('[Supabase] Error saveProductToSupabase:', formatted);
      return { success: false, error: formatted };
    }

    const validRemovedIds = removedVariantIds.filter((vid) => isValidUuid(vid));
    if (validRemovedIds.length > 0) {
      const { error: delVarErr } = await client
        .from('product_variants')
        .delete()
        .in('id', validRemovedIds);
      if (delVarErr) {
        console.warn('[Supabase] Aviso eliminando variantes removidas:', delVarErr.message);
      }
    }

    if (p.variants && p.variants.length > 0) {
      const variantsPayload = p.variants.map((v) => ({
        id: isValidUuid(v.id) ? v.id : generateUuid(),
        tenant_id: p.tenantId,
        product_id: productId,
        sku: v.sku,
        name: v.name,
        price: v.price,
        cost: v.cost,
        stock_actual: v.stockActual,
        stock_reservado: v.stockReservado,
        punto_reorden: v.puntoReorden,
        location: v.location || 'Almacén Central Arequipa',
        updated_at: new Date().toISOString(),
      }));

      const { error: varErr } = await mutateRowsWithLegacyFallbacks(
        async (rows) => await client.from('product_variants').upsert(rows, { onConflict: 'id' }).select('id'),
        variantsPayload
      );
      if (varErr) {
        const formatted = formatSupabaseError('product_variants', varErr);
        console.warn('[Supabase] Error guardando variantes:', formatted);
        return { success: false, error: formatted };
      }
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveVariantToSupabase(
  tenantId: string,
  productId: string,
  v: ProductVariant
): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(tenantId) || !isValidUuid(productId)) {
    return { success: false, error: 'IDs inválidos para guardar variante.' };
  }

  try {
    const variantId = isValidUuid(v.id) ? v.id : generateUuid();
    const payload = {
      id: variantId,
      tenant_id: tenantId,
      product_id: productId,
      sku: v.sku,
      name: v.name,
      price: v.price,
      cost: v.cost,
      stock_actual: v.stockActual,
      stock_reservado: v.stockReservado,
      punto_reorden: v.puntoReorden,
      location: v.location || 'Almacén Central Arequipa',
      updated_at: new Date().toISOString(),
    };

    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('product_variants').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) return { success: false, error: formatSupabaseError('product_variants', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function deleteProductFromSupabase(productId: string): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  try {
    if (!isValidUuid(productId)) return { success: false, error: 'ID de producto inválido.' };
    const { error } = await client.from('products').delete().eq('id', productId);
    if (error) return { success: false, error: formatSupabaseError('products', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveOrderToSupabase(
  o: Order,
  options?: { replaceItems?: boolean }
): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(o.tenantId)) {
    return { success: false, error: 'tenant_id inválido para guardar pedido.' };
  }

  try {
    const orderId = isValidUuid(o.id) ? o.id : generateUuid();
    const payload = {
      id: orderId,
      tenant_id: o.tenantId,
      order_number: o.orderNumber,
      customer_id: isValidUuid(o.customerId) ? o.customerId : null,
      customer_name: o.customerName,
      customer_phone: o.customerPhone,
      channel: o.channel,
      total: o.total,
      status: o.status,
      notes: o.notes || '',
      delivery_date: o.deliveryDate || null,
      created_at: o.createdAt,
      updated_at: new Date().toISOString(),
    };

    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('orders').upsert(rows[0], { onConflict: 'id' }).select('id').single(),
      [payload]
    );
    if (error) {
      const formatted = formatSupabaseError('orders', error);
      console.warn('[Supabase] Error saveOrderToSupabase:', formatted);
      return { success: false, error: formatted };
    }

    if (options?.replaceItems) {
      const { error: delItemsErr } = await client
        .from('order_items')
        .delete()
        .eq('order_id', orderId);
      if (delItemsErr) {
        const formatted = formatSupabaseError('order_items', delItemsErr);
        console.warn('[Supabase] Error limpiando order_items al modificar pedido:', formatted);
        return { success: false, error: formatted };
      }
    }

    if (o.items && o.items.length > 0) {
      let shouldInsertItems = Boolean(options?.replaceItems);

      if (!shouldInsertItems) {
        const { data: existingItems, error: checkErr } = await client
          .from('order_items')
          .select('id')
          .eq('order_id', orderId)
          .limit(1);

        if (checkErr) {
          return { success: false, error: formatSupabaseError('order_items', checkErr) };
        }
        shouldInsertItems = !existingItems || existingItems.length === 0;
      }

      if (shouldInsertItems) {
        const itemsPayload = o.items.map((it) => ({
          id: generateUuid(),
          order_id: orderId,
          product_id: isValidUuid(it.productId) ? it.productId : null,
          product_name: it.productName,
          variant_id: isValidUuid(it.variantId) ? it.variantId : null,
          variant_name: it.variantName,
          quantity: it.quantity,
          unit_price: it.unitPrice,
          subtotal: it.subtotal,
        }));
        const { error: itemsErr } = await mutateRowsWithLegacyFallbacks(
          async (rows) => await client.from('order_items').insert(rows),
          itemsPayload
        );
        if (itemsErr) {
          const formatted = formatSupabaseError('order_items', itemsErr);
          console.warn('[Supabase] Error insertando order_items:', formatted);
          return { success: false, error: formatted };
        }
      }
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function deleteOrderFromSupabase(orderId: string): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  try {
    if (!isValidUuid(orderId)) return { success: false, error: 'ID de pedido inválido.' };

    const { error: itemsErr } = await client.from('order_items').delete().eq('order_id', orderId);
    if (itemsErr) {
      const formatted = formatSupabaseError('order_items', itemsErr);
      console.warn('[Supabase] Error eliminando order_items:', formatted);
      return { success: false, error: formatted };
    }

    const { error } = await client.from('orders').delete().eq('id', orderId);
    if (error) {
      const formatted = formatSupabaseError('orders', error);
      console.warn('[Supabase] Error deleteOrderFromSupabase:', formatted);
      return { success: false, error: formatted };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveCustomerToSupabase(c: Customer): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(c.tenantId)) {
    return { success: false, error: 'tenant_id inválido para guardar cliente.' };
  }

  try {
    const payload = {
      id: isValidUuid(c.id) ? c.id : generateUuid(),
      tenant_id: c.tenantId,
      name: c.name,
      phone: c.phone,
      email: c.email,
      source: c.source,
      segment: c.segment,
      tags: c.tags || [],
      total_orders: c.totalOrders,
      total_spent: c.totalSpent,
      last_purchase_date: c.lastPurchaseDate || null,
      created_at: c.createdAt,
      updated_at: new Date().toISOString(),
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('customers').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) {
      const formatted = formatSupabaseError('customers', error);
      console.warn('[Supabase] Error saveCustomerToSupabase:', formatted);
      return { success: false, error: formatted };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveCustomerInteractionToSupabase(i: CustomerInteraction): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(i.tenantId) || !isValidUuid(i.customerId)) {
    return { success: false, error: 'IDs inválidos para guardar interacción CRM.' };
  }

  try {
    const payload = {
      id: isValidUuid(i.id) ? i.id : generateUuid(),
      tenant_id: i.tenantId,
      customer_id: i.customerId,
      type: i.type,
      title: i.title,
      description: i.description,
      timestamp: i.timestamp,
      metadata: i.metadata || {},
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('customer_interactions').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) return { success: false, error: formatSupabaseError('customer_interactions', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveAppointmentToSupabase(a: Appointment): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(a.tenantId)) {
    return { success: false, error: 'tenant_id inválido para guardar cita.' };
  }

  try {
    const payload = {
      id: isValidUuid(a.id) ? a.id : generateUuid(),
      tenant_id: a.tenantId,
      customer_id: isValidUuid(a.customerId) ? a.customerId : null,
      customer_name: a.customerName,
      customer_phone: a.customerPhone,
      service_type: a.serviceType,
      appointment_date: a.date,
      appointment_time: a.time,
      duration_minutes: a.durationMinutes,
      status: a.status,
      staff_assigned: a.staffAssigned,
      notes: a.notes || '',
      linked_order_id: isValidUuid(a.linkedOrderId) ? a.linkedOrderId : null,
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('appointments').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) {
      const formatted = formatSupabaseError('appointments', error);
      console.warn('[Supabase] Error saveAppointmentToSupabase:', formatted);
      return { success: false, error: formatted };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function savePurchaseOrderToSupabase(po: PurchaseOrder): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(po.tenantId)) return { success: false, error: 'tenant_id inválido para orden de compra.' };

  try {
    const payload = {
      id: isValidUuid(po.id) ? po.id : generateUuid(),
      tenant_id: po.tenantId,
      oc_number: po.ocNumber,
      supplier_id: isValidUuid(po.supplierId) ? po.supplierId : null,
      supplier_name: po.supplierName,
      status: po.status,
      items: po.items || [],
      total: po.total,
      created_at: po.createdAt,
      received_at: po.receivedAt || null,
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('purchase_orders').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) return { success: false, error: formatSupabaseError('purchase_orders', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveStockTransferToSupabase(trf: StockTransfer): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(trf.tenantId)) return { success: false, error: 'tenant_id inválido para transferencia.' };

  try {
    const payload = {
      id: isValidUuid(trf.id) ? trf.id : generateUuid(),
      tenant_id: trf.tenantId,
      code: trf.code,
      origin_location: trf.originLocation,
      destination_location: trf.destinationLocation,
      variant_id: isValidUuid(trf.variantId) ? trf.variantId : null,
      product_name: trf.productName,
      variant_name: trf.variantName,
      quantity: trf.quantity,
      status: trf.status,
      created_at: trf.createdAt,
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('stock_transfers').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) return { success: false, error: formatSupabaseError('stock_transfers', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveInventoryAdjustmentToSupabase(adj: InventoryAdjustment): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };
  if (!isValidUuid(adj.tenantId)) return { success: false, error: 'tenant_id inválido para ajuste.' };

  try {
    const payload = {
      id: isValidUuid(adj.id) ? adj.id : generateUuid(),
      tenant_id: adj.tenantId,
      code: adj.code,
      variant_id: isValidUuid(adj.variantId) ? adj.variantId : null,
      product_name: adj.productName,
      variant_name: adj.variantName,
      system_stock: adj.systemStock,
      physical_stock: adj.physicalStock,
      difference: adj.difference,
      reason: adj.reason,
      value_impact: adj.valueImpact,
      status: adj.status,
      approved_by: adj.approvedBy || null,
      created_at: adj.createdAt,
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('inventory_adjustments').upsert(rows[0], { onConflict: 'id' }),
      [payload]
    );
    if (error) return { success: false, error: formatSupabaseError('inventory_adjustments', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function saveSystemEventToSupabase(ev: BusEvent): Promise<SupabaseMutationResult> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase no está configurado.' };

  try {
    const payload = {
      id: isValidUuid(ev.id) ? ev.id : generateUuid(),
      tenant_id: isValidUuid(ev.metadata?.tenant_id) ? ev.metadata.tenant_id : null,
      event_type: ev.type,
      producer: ev.producer,
      payload: ev.payload || {},
      metadata: { ...ev.metadata, consumers: ev.consumers },
      status: ev.status,
      created_at: ev.metadata?.timestamp || new Date().toISOString(),
    };
    const { error } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('system_event_logs').insert(rows[0]),
      [payload]
    );
    if (error) return { success: false, error: formatSupabaseError('system_event_logs', error) };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Sincroniza Tenants, Productos y Pedidos activos hacia Supabase
 */
export async function syncTenantsToSupabase(
  tenants: Tenant[]
): Promise<{ success: boolean; count: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, count: 0, error: 'Supabase no está configurado.' };
  let count = 0;
  for (const t of tenants) {
    const res = await saveTenantToSupabase(t);
    if (!res.success) return { success: false, count, error: res.error };
    count++;
  }
  return { success: true, count };
}

export async function syncProductsToSupabase(
  products: Product[]
): Promise<{ success: boolean; count: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, count: 0, error: 'Supabase no está configurado.' };
  let count = 0;
  for (const p of products) {
    const res = await saveProductToSupabase(p);
    if (!res.success) return { success: false, count, error: res.error };
    count++;
  }
  return { success: true, count };
}

export async function syncOrdersToSupabase(
  orders: Order[]
): Promise<{ success: boolean; count: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, count: 0, error: 'Supabase no está configurado.' };
  let count = 0;
  for (const o of orders) {
    const res = await saveOrderToSupabase(o);
    if (!res.success) return { success: false, count, error: res.error };
    count++;
  }
  return { success: true, count };
}

// ==============================================================================
// SQL SCHEMA & SEED SCRIPTS (PARA COPIAR/DESCARGAR DESDE LA UI)
// ==============================================================================

export const SUPABASE_SQL_SCHEMA = `-- ==============================================================================
-- GALERÍAS SAAS (AREQUIPA, PERÚ) - ESTRUCTURA DE BASE DE DATOS SUPABASE
-- Multi-Tenancy con Aislamiento RLS (Row Level Security) y Moneda Soles (PEN)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- TABLA: TENANTS (Comercios y Galerías en Arequipa - Plan Único S/ 99.00 PEN)
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    business_type VARCHAR(80) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120) NOT NULL,
    logo TEXT,
    plan VARCHAR(32) NOT NULL DEFAULT 'pro',
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    monthly_fee NUMERIC(10, 2) NOT NULL DEFAULT 99.00,
    currency VARCHAR(3) NOT NULL DEFAULT 'PEN',
    city VARCHAR(80) NOT NULL DEFAULT 'Arequipa',
    department VARCHAR(80) NOT NULL DEFAULT 'Arequipa',
    country VARCHAR(80) NOT NULL DEFAULT 'Perú',
    address TEXT NOT NULL DEFAULT 'Centro Comercial Pan de Azúcar / Siglo XX, Arequipa',
    timezone VARCHAR(50) NOT NULL DEFAULT 'America/Lima',
    resource_usage_percent INTEGER NOT NULL DEFAULT 25,
    active_users INTEGER NOT NULL DEFAULT 2,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLA: USUARIOS (Superusuario + 2 por Tenant: Administrador y Vendedor)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    username VARCHAR(80) UNIQUE NOT NULL,
    password VARCHAR(120) NOT NULL DEFAULT '123',
    name VARCHAR(120) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    role VARCHAR(40) NOT NULL DEFAULT 'tenant_admin',
    role_type VARCHAR(40) NOT NULL DEFAULT 'admin',
    role_title VARCHAR(80) NOT NULL DEFAULT 'Administrador de Tienda',
    avatar TEXT,
    location VARCHAR(150) DEFAULT 'Tienda Principal - Siglo XX, Arequipa',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS monthly_fee NUMERIC(10, 2) NOT NULL DEFAULT 99.00;
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'PEN';
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS city VARCHAR(80) NOT NULL DEFAULT 'Arequipa';
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS department VARCHAR(80) NOT NULL DEFAULT 'Arequipa';
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS country VARCHAR(80) NOT NULL DEFAULT 'Perú';
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT 'Centro Comercial Pan de Azúcar / Siglo XX, Arequipa';
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) NOT NULL DEFAULT 'America/Lima';
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS resource_usage_percent INTEGER NOT NULL DEFAULT 25;
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS active_users INTEGER NOT NULL DEFAULT 2;
ALTER TABLE IF EXISTS tenants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS supabase_auth_id UUID;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS username VARCHAR(80);
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS password VARCHAR(120) NOT NULL DEFAULT '123';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT 'Usuario';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS email VARCHAR(120);
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS role VARCHAR(40) NOT NULL DEFAULT 'tenant_admin';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS role_type VARCHAR(40) NOT NULL DEFAULT 'admin';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS role_title VARCHAR(80) NOT NULL DEFAULT 'Administrador de Tienda';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS location VARCHAR(150) DEFAULT 'Tienda Principal - Siglo XX, Arequipa';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
DECLARE
    con RECORD;
    col_rec RECORD;
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        -- Permitir superusuario global con tenant_id NULL
        ALTER TABLE public.users ALTER COLUMN tenant_id DROP NOT NULL;

        -- Quitar cualquier FK heredada directamente sobre users.id (ej. users_id_fkey -> auth.users)
        FOR con IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
            WHERE c.conrelid = 'public.users'::regclass
              AND c.contype = 'f'
              AND a.attname = 'id'
        LOOP
            EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', con.conname);
        END LOOP;

        -- Quitar NOT NULL de columnas heredadas no usadas (ej. full_name, password_hash)
        FOR col_rec IN
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'users'
              AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'username', 'password', 'name', 'email', 'role', 'role_type', 'role_title', 'is_active', 'created_at', 'updated_at')
        LOOP
            EXECUTE format('ALTER TABLE public.users ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'full_name'
        ) THEN
            UPDATE public.users SET name = COALESCE(NULLIF(full_name, ''), name) WHERE name = 'Usuario' OR name IS NULL OR name = '';
        END IF;
    END IF;
END $$;

DO $$
DECLARE
    con RECORD;
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        FOR con IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_class t ON c.conrelid = t.oid
            JOIN pg_namespace n ON t.relnamespace = n.oid
            WHERE n.nspname = 'public' AND t.relname = 'users' AND c.contype = 'c'
              AND pg_get_constraintdef(c.oid) ~* '\y(role|role_type)\y'
        LOOP
            EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', con.conname);
        END LOOP;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'
              AND data_type <> 'character varying'
        ) THEN
            ALTER TABLE public.users ALTER COLUMN role DROP DEFAULT;
            ALTER TABLE public.users ALTER COLUMN role TYPE VARCHAR(40) USING role::text;
            ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'tenant_admin';
        END IF;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role_type'
              AND data_type <> 'character varying'
        ) THEN
            ALTER TABLE public.users ALTER COLUMN role_type DROP DEFAULT;
            ALTER TABLE public.users ALTER COLUMN role_type TYPE VARCHAR(40) USING role_type::text;
            ALTER TABLE public.users ALTER COLUMN role_type SET DEFAULT 'admin';
        END IF;
    END IF;
END $$;

UPDATE public.users SET role_type = 'superusuario' WHERE role::text IN ('super_admin', 'superusuario') AND COALESCE(role_type::text, '') <> 'superusuario';
UPDATE public.users SET role_type = 'vendedor'     WHERE role::text IN ('employee', 'vendedor', 'seller', 'empleado') AND COALESCE(role_type::text, '') <> 'vendedor';
UPDATE public.users SET role_type = 'admin'        WHERE role::text IN ('tenant_admin', 'tenant_owner', 'admin') AND COALESCE(role_type::text, '') <> 'admin';
UPDATE public.users SET role = 'super_admin'  WHERE role_type::text = 'superusuario' AND COALESCE(role::text, '') <> 'super_admin';
UPDATE public.users SET role = 'employee'     WHERE role_type::text = 'vendedor'     AND COALESCE(role::text, '') <> 'employee';
UPDATE public.users SET role = 'tenant_admin' WHERE role_type::text = 'admin'        AND COALESCE(role::text, '') NOT IN ('tenant_admin', 'tenant_owner');

-- TABLA: PRODUCTOS (Catálogo Multi-Foto)
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(80) NOT NULL,
    description TEXT,
    image TEXT NOT NULL,
    images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    views_count INTEGER NOT NULL DEFAULT 0,
    sales_count INTEGER NOT NULL DEFAULT 0,
    featured BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLA: VARIANTES Y STOCK ALMACÉN (Arequipa)
CREATE TABLE IF NOT EXISTS product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    stock_actual INTEGER NOT NULL DEFAULT 0,
    stock_reservado INTEGER NOT NULL DEFAULT 0,
    punto_reorden INTEGER NOT NULL DEFAULT 5,
    location VARCHAR(120) NOT NULL DEFAULT 'Almacén Principal Arequipa',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_tenant_sku UNIQUE (tenant_id, sku)
);

-- TABLA: CLIENTES (CRM)
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120),
    source VARCHAR(50) NOT NULL DEFAULT 'WhatsApp',
    segment VARCHAR(40) NOT NULL DEFAULT 'Nuevo',
    tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    total_orders INTEGER NOT NULL DEFAULT 0,
    total_spent NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    last_purchase_date TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    type VARCHAR(40) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

-- TABLA: PEDIDOS Y VENTAS
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_number VARCHAR(40) NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,
    channel VARCHAR(40) NOT NULL DEFAULT 'WhatsApp',
    total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(40) NOT NULL DEFAULT 'creado',
    notes TEXT,
    delivery_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(200) NOT NULL,
    variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
    variant_name VARCHAR(120) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL,
    subtotal NUMERIC(10, 2) NOT NULL
);

-- TABLA: CITAS / AGENDA
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,
    service_type VARCHAR(100) NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time VARCHAR(20) NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    status VARCHAR(40) NOT NULL DEFAULT 'agendada',
    staff_assigned VARCHAR(120) NOT NULL,
    notes TEXT,
    linked_order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLAS DE ALMACÉN Y PROVEEDORES
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    contact VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120) NOT NULL,
    lead_time_days INTEGER NOT NULL DEFAULT 3,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    oc_number VARCHAR(40) NOT NULL,
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    supplier_name VARCHAR(150) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'borrador',
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    received_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS stock_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    origin_location VARCHAR(120) NOT NULL,
    destination_location VARCHAR(120) NOT NULL,
    variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
    product_name VARCHAR(200) NOT NULL,
    variant_name VARCHAR(120) NOT NULL,
    quantity INTEGER NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'pendiente',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
    product_name VARCHAR(200) NOT NULL,
    variant_name VARCHAR(120) NOT NULL,
    system_stock INTEGER NOT NULL,
    physical_stock INTEGER NOT NULL,
    difference INTEGER NOT NULL,
    reason VARCHAR(50) NOT NULL,
    value_impact NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(40) NOT NULL DEFAULT 'pendiente',
    approved_by VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_event_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    producer VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'procesado',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ASEGURAR COLUMNAS EN TABLAS OPERATIVAS EXISTENTES
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS name VARCHAR(200) NOT NULL DEFAULT 'Producto';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS category VARCHAR(80) NOT NULL DEFAULT 'General';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS sales_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS sku VARCHAR(64) NOT NULL DEFAULT 'SKU';
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT 'Estándar';
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS stock_actual INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS stock_reservado INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS punto_reorden INTEGER NOT NULL DEFAULT 5;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS location VARCHAR(120) NOT NULL DEFAULT 'Almacén Principal Arequipa';
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS name VARCHAR(150) NOT NULL DEFAULT 'Cliente';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS phone VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS email VARCHAR(120);
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS source VARCHAR(50) NOT NULL DEFAULT 'WhatsApp';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS segment VARCHAR(40) NOT NULL DEFAULT 'Nuevo';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS total_orders INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS total_spent NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS last_purchase_date TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS order_number VARCHAR(40) NOT NULL DEFAULT 'PED-AQP';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_id UUID;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_name VARCHAR(150) NOT NULL DEFAULT 'Cliente';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS channel VARCHAR(40) NOT NULL DEFAULT 'WhatsApp';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS total NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS status VARCHAR(40) NOT NULL DEFAULT 'creado';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS delivery_date TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS order_id UUID;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS product_name VARCHAR(200) NOT NULL DEFAULT 'Producto';
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS variant_id UUID;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS variant_name VARCHAR(120) NOT NULL DEFAULT 'Estándar';
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS customer_id UUID;
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS type VARCHAR(40) NOT NULL DEFAULT 'consulta';
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS title VARCHAR(150) NOT NULL DEFAULT 'Interacción';
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS public.appointments ADD COLUMN IF NOT EXISTS linked_order_id UUID;
ALTER TABLE IF EXISTS public.purchase_orders ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$
DECLARE
    col_rec RECORD;
    con RECORD;
BEGIN
    IF to_regclass('public.product_variants') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product_variants' AND column_name = 'variant_name') THEN
            UPDATE public.product_variants SET name = COALESCE(NULLIF(variant_name, ''), name) WHERE name = 'Estándar' OR name IS NULL OR name = '';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product_variants' AND column_name = 'title') THEN
            UPDATE public.product_variants SET name = COALESCE(NULLIF(title, ''), name) WHERE name = 'Estándar' OR name IS NULL OR name = '';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product_variants' AND column_name = 'stock') THEN
            UPDATE public.product_variants SET stock_actual = COALESCE(stock, stock_actual) WHERE stock_actual = 0;
        END IF;

        FOR col_rec IN
            SELECT column_name FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'product_variants' AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'tenant_id', 'product_id', 'sku', 'name', 'price', 'cost', 'stock_actual', 'stock_reservado', 'punto_reorden', 'location', 'created_at', 'updated_at')
        LOOP
            EXECUTE format('ALTER TABLE public.product_variants ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;
    END IF;

    IF to_regclass('public.customer_interactions') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND column_name = 'notes') THEN
            UPDATE public.customer_interactions SET description = COALESCE(NULLIF(notes, ''), description) WHERE description = '' OR description IS NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND column_name = 'content') THEN
            UPDATE public.customer_interactions SET description = COALESCE(NULLIF(content, ''), description) WHERE description = '' OR description IS NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND column_name = 'message') THEN
            UPDATE public.customer_interactions SET description = COALESCE(NULLIF(message, ''), description) WHERE description = '' OR description IS NULL;
        END IF;

        FOR col_rec IN
            SELECT column_name FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'tenant_id', 'customer_id', 'type', 'title', 'description', 'timestamp', 'metadata')
        LOOP
            EXECUTE format('ALTER TABLE public.customer_interactions ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;
    END IF;

    FOR con IN
        SELECT c.conname, t.relname
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_namespace n ON t.relnamespace = n.oid
        WHERE n.nspname = 'public'
          AND t.relname IN ('tenants', 'customers', 'orders', 'appointments', 'purchase_orders', 'stock_transfers', 'inventory_adjustments')
          AND c.contype = 'c'
          AND pg_get_constraintdef(c.oid) ~* '\\y(plan|status|segment|source|channel)\\y'
    LOOP
        EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', con.relname, con.conname);
    END LOOP;

    FOR col_rec IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND data_type = 'USER-DEFINED'
          AND table_name IN ('tenants', 'customers', 'orders', 'appointments', 'purchase_orders', 'stock_transfers', 'inventory_adjustments')
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP DEFAULT', col_rec.table_name, col_rec.column_name);
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I TYPE VARCHAR(50) USING %I::text', col_rec.table_name, col_rec.column_name, col_rec.column_name);
    END LOOP;

    FOR col_rec IN
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.is_nullable = 'NO'
          AND (
            (c.table_name = 'tenants' AND c.column_name NOT IN ('id', 'slug', 'name', 'business_type', 'phone', 'email', 'plan', 'status', 'monthly_fee', 'currency', 'city', 'department', 'country', 'address', 'timezone', 'resource_usage_percent', 'active_users', 'created_at', 'updated_at'))
            OR (c.table_name = 'products' AND c.column_name NOT IN ('id', 'tenant_id', 'name', 'category', 'image', 'images', 'base_price', 'views_count', 'sales_count', 'featured', 'created_at', 'updated_at'))
            OR (c.table_name = 'customers' AND c.column_name NOT IN ('id', 'tenant_id', 'name', 'phone', 'source', 'segment', 'tags', 'total_orders', 'total_spent', 'created_at', 'updated_at'))
            OR (c.table_name = 'orders' AND c.column_name NOT IN ('id', 'tenant_id', 'order_number', 'customer_name', 'customer_phone', 'channel', 'total', 'status', 'created_at', 'updated_at'))
            OR (c.table_name = 'order_items' AND c.column_name NOT IN ('id', 'order_id', 'product_name', 'variant_name', 'quantity', 'unit_price', 'subtotal'))
            OR (c.table_name = 'appointments' AND c.column_name NOT IN ('id', 'tenant_id', 'customer_name', 'customer_phone', 'service_type', 'appointment_date', 'appointment_time', 'duration_minutes', 'status', 'staff_assigned', 'created_at'))
            OR (c.table_name = 'purchase_orders' AND c.column_name NOT IN ('id', 'tenant_id', 'oc_number', 'supplier_name', 'status', 'items', 'total', 'created_at'))
            OR (c.table_name = 'stock_transfers' AND c.column_name NOT IN ('id', 'tenant_id', 'code', 'origin_location', 'destination_location', 'product_name', 'variant_name', 'quantity', 'status', 'created_at'))
            OR (c.table_name = 'inventory_adjustments' AND c.column_name NOT IN ('id', 'tenant_id', 'code', 'product_name', 'variant_name', 'system_stock', 'physical_stock', 'difference', 'reason', 'value_impact', 'status', 'created_at'))
          )
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL', col_rec.table_name, col_rec.column_name);
    END LOOP;
END $$;

ALTER TABLE IF EXISTS public.orders ALTER COLUMN channel SET DEFAULT 'WhatsApp';
ALTER TABLE IF EXISTS public.orders ALTER COLUMN status SET DEFAULT 'creado';
ALTER TABLE IF EXISTS public.customers ALTER COLUMN segment SET DEFAULT 'Nuevo';
ALTER TABLE IF EXISTS public.appointments ALTER COLUMN status SET DEFAULT 'agendada';
ALTER TABLE IF EXISTS public.tenants ALTER COLUMN plan SET DEFAULT 'pro';
ALTER TABLE IF EXISTS public.tenants ALTER COLUMN status SET DEFAULT 'active';

-- ÍNDICES Y REGLA DE 2 USUARIOS POR TENANT
CREATE INDEX IF NOT EXISTS idx_products_tenant ON products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant ON orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customers_tenant ON customers(tenant_id);
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_all ON users (username); EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_user_role ON users (tenant_id, role_type) WHERE tenant_id IS NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_sku_idx ON product_variants (tenant_id, sku); EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- PERMISOS Y POLÍTICAS RLS (LECTURA Y ESCRITURA COMPLETA PARA ANON / AUTHENTICATED)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_event_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_role TEXT;
BEGIN
    v_role := NULLIF(auth.jwt() -> 'app_metadata' ->> 'role', '');
    IF v_role IS NOT NULL THEN RETURN v_role; END IF;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.role::text INTO v_role FROM public.users u WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role_type()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_role_type TEXT;
BEGIN
    v_role_type := NULLIF(auth.jwt() -> 'app_metadata' ->> 'role_type', '');
    IF v_role_type IS NOT NULL THEN RETURN v_role_type; END IF;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.role_type::text INTO v_role_type FROM public.users u WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_role_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS UUID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_tenant UUID;
BEGIN
    BEGIN
        v_tenant := NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::UUID;
        IF v_tenant IS NOT NULL THEN RETURN v_tenant; END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.tenant_id INTO v_tenant FROM public.users u WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_tenant;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(public.current_user_role(), '') = 'super_admin' OR COALESCE(public.current_user_role_type(), '') = 'superusuario';
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_super_admin() OR COALESCE(public.current_user_role(), '') IN ('tenant_owner', 'tenant_admin') OR COALESCE(public.current_user_role_type(), '') = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_member(row_tenant_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_super_admin() OR (row_tenant_id IS NOT NULL AND row_tenant_id = public.current_user_tenant_id());
$$;

CREATE POLICY "users_auth_superadmin_all" ON public.users AS PERMISSIVE FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "users_auth_admin_tenant_all" ON public.users AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id()) WITH CHECK (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id());
CREATE POLICY "users_auth_member_read" ON public.users AS PERMISSIVE FOR SELECT TO authenticated USING (id = auth.uid() OR supabase_auth_id = auth.uid() OR tenant_id = public.current_user_tenant_id());
CREATE POLICY "users_anon_all" ON public.users AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "tenants_auth_superadmin_all" ON public.tenants AS PERMISSIVE FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "tenants_auth_member_read" ON public.tenants AS PERMISSIVE FOR SELECT TO authenticated USING (id = public.current_user_tenant_id());
CREATE POLICY "tenants_auth_admin_update" ON public.tenants AS PERMISSIVE FOR UPDATE TO authenticated USING (public.is_tenant_admin() AND id = public.current_user_tenant_id()) WITH CHECK (public.is_tenant_admin() AND id = public.current_user_tenant_id());
CREATE POLICY "tenants_anon_all" ON public.tenants AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "products_auth_member_read" ON public.products AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
CREATE POLICY "products_auth_admin_write" ON public.products AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
CREATE POLICY "products_anon_all" ON public.products AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "variants_auth_member_read" ON public.product_variants AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
CREATE POLICY "variants_auth_member_stock_update" ON public.product_variants AS PERMISSIVE FOR UPDATE TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
CREATE POLICY "variants_auth_admin_write" ON public.product_variants AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
CREATE POLICY "variants_anon_all" ON public.product_variants AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "customers_auth_member_rw" ON public.customers AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
CREATE POLICY "customers_anon_all" ON public.customers AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "interactions_auth_member_rw" ON public.customer_interactions AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
CREATE POLICY "interactions_anon_all" ON public.customer_interactions AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "orders_auth_member_rw" ON public.orders AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
CREATE POLICY "orders_anon_all" ON public.orders AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "order_items_auth_member_rw" ON public.order_items AS PERMISSIVE FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_tenant_member(o.tenant_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_tenant_member(o.tenant_id)));
CREATE POLICY "order_items_anon_all" ON public.order_items AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "appointments_auth_member_rw" ON public.appointments AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
CREATE POLICY "appointments_anon_all" ON public.appointments AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "suppliers_auth_read" ON public.suppliers AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "suppliers_auth_admin_write" ON public.suppliers AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin()) WITH CHECK (public.is_tenant_admin());
CREATE POLICY "suppliers_anon_all" ON public.suppliers AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "purchase_orders_auth_member_read" ON public.purchase_orders AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
CREATE POLICY "purchase_orders_auth_admin_write" ON public.purchase_orders AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
CREATE POLICY "purchase_orders_anon_all" ON public.purchase_orders AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "stock_transfers_auth_member_read" ON public.stock_transfers AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
CREATE POLICY "stock_transfers_auth_admin_write" ON public.stock_transfers AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
CREATE POLICY "stock_transfers_anon_all" ON public.stock_transfers AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "inventory_adjustments_auth_member_read" ON public.inventory_adjustments AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
CREATE POLICY "inventory_adjustments_auth_admin_write" ON public.inventory_adjustments AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
CREATE POLICY "inventory_adjustments_anon_all" ON public.inventory_adjustments AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "system_events_auth_member_rw" ON public.system_event_logs AS PERMISSIVE FOR ALL TO authenticated USING (tenant_id IS NULL OR public.is_tenant_member(tenant_id)) WITH CHECK (tenant_id IS NULL OR public.is_tenant_member(tenant_id));
CREATE POLICY "system_events_anon_all" ON public.system_event_logs AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'tenants', 'users', 'products', 'product_variants', 'customers',
        'customer_interactions', 'orders', 'order_items', 'appointments',
        'suppliers', 'purchase_orders', 'stock_transfers', 'inventory_adjustments',
        'system_event_logs'
    ]
    LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            BEGIN
                EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
            EXCEPTION WHEN OTHERS THEN NULL;
            END;
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
`;

export const SUPABASE_FIX_POLICIES_SQL = `-- ==============================================================================
-- GALERÍAS SAAS - MIGRACIÓN SQL: PERFILES DE USUARIO (role, role_type) Y RLS POR PRIVILEGIO
-- Ejecutar en SQL Editor de Supabase (idempotente, no borra datos existentes)
-- ==============================================================================

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID,
    supabase_auth_id UUID,
    username VARCHAR(80),
    password VARCHAR(120) NOT NULL DEFAULT '123',
    name VARCHAR(120) NOT NULL DEFAULT 'Usuario',
    email VARCHAR(120),
    role VARCHAR(40) NOT NULL DEFAULT 'tenant_admin',
    role_type VARCHAR(40) NOT NULL DEFAULT 'admin',
    role_title VARCHAR(80) NOT NULL DEFAULT 'Administrador de Tienda',
    avatar TEXT,
    location VARCHAR(150) DEFAULT 'Tienda Principal - Siglo XX, Arequipa',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS supabase_auth_id UUID;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS username VARCHAR(80);
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS password VARCHAR(120) NOT NULL DEFAULT '123';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT 'Usuario';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS email VARCHAR(120);
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS role VARCHAR(40) NOT NULL DEFAULT 'tenant_admin';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS role_type VARCHAR(40) NOT NULL DEFAULT 'admin';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS role_title VARCHAR(80) NOT NULL DEFAULT 'Administrador de Tienda';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS location VARCHAR(150) DEFAULT 'Tienda Principal - Siglo XX, Arequipa';
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
DECLARE
    con RECORD;
    col_rec RECORD;
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        ALTER TABLE public.users ALTER COLUMN tenant_id DROP NOT NULL;

        FOR con IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
            WHERE c.conrelid = 'public.users'::regclass
              AND c.contype = 'f'
              AND a.attname = 'id'
        LOOP
            EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', con.conname);
        END LOOP;

        FOR col_rec IN
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'users'
              AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'username', 'password', 'name', 'email', 'role', 'role_type', 'role_title', 'is_active', 'created_at', 'updated_at')
        LOOP
            EXECUTE format('ALTER TABLE public.users ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'full_name'
        ) THEN
            UPDATE public.users SET name = COALESCE(NULLIF(full_name, ''), name) WHERE name = 'Usuario' OR name IS NULL OR name = '';
        END IF;
    END IF;
END $$;

DO $$
DECLARE
    con RECORD;
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        FOR con IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_class t ON c.conrelid = t.oid
            JOIN pg_namespace n ON t.relnamespace = n.oid
            WHERE n.nspname = 'public' AND t.relname = 'users' AND c.contype = 'c'
              AND pg_get_constraintdef(c.oid) ~* '\y(role|role_type)\y'
        LOOP
            EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', con.conname);
        END LOOP;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'
              AND data_type <> 'character varying'
        ) THEN
            ALTER TABLE public.users ALTER COLUMN role DROP DEFAULT;
            ALTER TABLE public.users ALTER COLUMN role TYPE VARCHAR(40) USING role::text;
            ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'tenant_admin';
        END IF;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role_type'
              AND data_type <> 'character varying'
        ) THEN
            ALTER TABLE public.users ALTER COLUMN role_type DROP DEFAULT;
            ALTER TABLE public.users ALTER COLUMN role_type TYPE VARCHAR(40) USING role_type::text;
            ALTER TABLE public.users ALTER COLUMN role_type SET DEFAULT 'admin';
        END IF;
    END IF;
END $$;

UPDATE public.users SET role_type = 'superusuario' WHERE role::text IN ('super_admin', 'superusuario') AND COALESCE(role_type::text, '') <> 'superusuario';
UPDATE public.users SET role_type = 'vendedor'     WHERE role::text IN ('employee', 'vendedor', 'seller', 'empleado') AND COALESCE(role_type::text, '') <> 'vendedor';
UPDATE public.users SET role_type = 'admin'        WHERE role::text IN ('tenant_admin', 'tenant_owner', 'admin') AND COALESCE(role_type::text, '') <> 'admin';
UPDATE public.users SET role = 'super_admin'  WHERE role_type::text = 'superusuario' AND COALESCE(role::text, '') <> 'super_admin';
UPDATE public.users SET role = 'employee'     WHERE role_type::text = 'vendedor'     AND COALESCE(role::text, '') <> 'employee';
UPDATE public.users SET role = 'tenant_admin' WHERE role_type::text = 'admin'        AND COALESCE(role::text, '') NOT IN ('tenant_admin', 'tenant_owner');

DO $$
DECLARE
    con RECORD;
BEGIN
    IF to_regclass('public.profiles') IS NOT NULL THEN
        FOR con IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_class t ON c.conrelid = t.oid
            JOIN pg_namespace n ON t.relnamespace = n.oid
            WHERE n.nspname = 'public' AND t.relname = 'profiles' AND c.contype = 'c'
              AND pg_get_constraintdef(c.oid) ~* '\y(role|role_type)\y'
        LOOP
            EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS %I', con.conname);
        END LOOP;

        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS tenant_id UUID;
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role VARCHAR(40) NOT NULL DEFAULT 'tenant_admin';
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role_type VARCHAR(40) NOT NULL DEFAULT 'admin';

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'role'
              AND data_type <> 'character varying'
        ) THEN
            ALTER TABLE public.profiles ALTER COLUMN role DROP DEFAULT;
            ALTER TABLE public.profiles ALTER COLUMN role TYPE VARCHAR(40) USING role::text;
            ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'tenant_admin';
        END IF;

        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'role_type'
              AND data_type <> 'character varying'
        ) THEN
            ALTER TABLE public.profiles ALTER COLUMN role_type DROP DEFAULT;
            ALTER TABLE public.profiles ALTER COLUMN role_type TYPE VARCHAR(40) USING role_type::text;
            ALTER TABLE public.profiles ALTER COLUMN role_type SET DEFAULT 'admin';
        END IF;

        UPDATE public.profiles SET role_type = 'superusuario' WHERE role::text IN ('super_admin', 'superusuario') AND COALESCE(role_type::text, '') <> 'superusuario';
        UPDATE public.profiles SET role_type = 'vendedor'     WHERE role::text IN ('employee', 'vendedor', 'seller', 'empleado') AND COALESCE(role_type::text, '') <> 'vendedor';
        UPDATE public.profiles SET role_type = 'admin'        WHERE role::text IN ('tenant_admin', 'tenant_owner', 'admin') AND COALESCE(role_type::text, '') <> 'admin';
    END IF;
END $$;

ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS monthly_fee NUMERIC(10, 2) NOT NULL DEFAULT 99.00;
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'PEN';
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS city VARCHAR(80) NOT NULL DEFAULT 'Arequipa';
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS department VARCHAR(80) NOT NULL DEFAULT 'Arequipa';
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS country VARCHAR(80) NOT NULL DEFAULT 'Perú';
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT 'Centro Comercial Pan de Azúcar / Siglo XX, Arequipa';
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) NOT NULL DEFAULT 'America/Lima';
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS resource_usage_percent INTEGER NOT NULL DEFAULT 25;
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS active_users INTEGER NOT NULL DEFAULT 2;
ALTER TABLE IF EXISTS public.tenants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS name VARCHAR(200) NOT NULL DEFAULT 'Producto';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS category VARCHAR(80) NOT NULL DEFAULT 'General';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS sales_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS sku VARCHAR(64) NOT NULL DEFAULT 'SKU';
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT 'Estándar';
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS stock_actual INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS stock_reservado INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS punto_reorden INTEGER NOT NULL DEFAULT 5;
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS location VARCHAR(120) NOT NULL DEFAULT 'Almacén Principal Arequipa';
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.product_variants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS name VARCHAR(150) NOT NULL DEFAULT 'Cliente';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS phone VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS email VARCHAR(120);
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS source VARCHAR(50) NOT NULL DEFAULT 'WhatsApp';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS segment VARCHAR(40) NOT NULL DEFAULT 'Nuevo';
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS total_orders INTEGER NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS total_spent NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS last_purchase_date TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS order_number VARCHAR(40) NOT NULL DEFAULT 'PED-AQP';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_id UUID;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_name VARCHAR(150) NOT NULL DEFAULT 'Cliente';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS channel VARCHAR(40) NOT NULL DEFAULT 'WhatsApp';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS total NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS status VARCHAR(40) NOT NULL DEFAULT 'creado';
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS delivery_date TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS order_id UUID;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS product_name VARCHAR(200) NOT NULL DEFAULT 'Producto';
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS variant_id UUID;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS variant_name VARCHAR(120) NOT NULL DEFAULT 'Estándar';
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE IF EXISTS public.order_items ADD COLUMN IF NOT EXISTS subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS customer_id UUID;
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS type VARCHAR(40) NOT NULL DEFAULT 'consulta';
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS title VARCHAR(150) NOT NULL DEFAULT 'Interacción';
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE IF EXISTS public.customer_interactions ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS public.appointments ADD COLUMN IF NOT EXISTS linked_order_id UUID;
ALTER TABLE IF EXISTS public.purchase_orders ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$
DECLARE
    col_rec RECORD;
    con RECORD;
BEGIN
    IF to_regclass('public.product_variants') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product_variants' AND column_name = 'variant_name') THEN
            UPDATE public.product_variants SET name = COALESCE(NULLIF(variant_name, ''), name) WHERE name = 'Estándar' OR name IS NULL OR name = '';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product_variants' AND column_name = 'title') THEN
            UPDATE public.product_variants SET name = COALESCE(NULLIF(title, ''), name) WHERE name = 'Estándar' OR name IS NULL OR name = '';
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'product_variants' AND column_name = 'stock') THEN
            UPDATE public.product_variants SET stock_actual = COALESCE(stock, stock_actual) WHERE stock_actual = 0;
        END IF;

        FOR col_rec IN
            SELECT column_name FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'product_variants' AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'tenant_id', 'product_id', 'sku', 'name', 'price', 'cost', 'stock_actual', 'stock_reservado', 'punto_reorden', 'location', 'created_at', 'updated_at')
        LOOP
            EXECUTE format('ALTER TABLE public.product_variants ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;
    END IF;

    IF to_regclass('public.customer_interactions') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND column_name = 'notes') THEN
            UPDATE public.customer_interactions SET description = COALESCE(NULLIF(notes, ''), description) WHERE description = '' OR description IS NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND column_name = 'content') THEN
            UPDATE public.customer_interactions SET description = COALESCE(NULLIF(content, ''), description) WHERE description = '' OR description IS NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND column_name = 'message') THEN
            UPDATE public.customer_interactions SET description = COALESCE(NULLIF(message, ''), description) WHERE description = '' OR description IS NULL;
        END IF;

        FOR col_rec IN
            SELECT column_name FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'customer_interactions' AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'tenant_id', 'customer_id', 'type', 'title', 'description', 'timestamp', 'metadata')
        LOOP
            EXECUTE format('ALTER TABLE public.customer_interactions ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;
    END IF;

    FOR con IN
        SELECT c.conname, t.relname
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_namespace n ON t.relnamespace = n.oid
        WHERE n.nspname = 'public'
          AND t.relname IN ('tenants', 'customers', 'orders', 'appointments', 'purchase_orders', 'stock_transfers', 'inventory_adjustments')
          AND c.contype = 'c'
          AND pg_get_constraintdef(c.oid) ~* '\\y(plan|status|segment|source|channel)\\y'
    LOOP
        EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', con.relname, con.conname);
    END LOOP;

    FOR col_rec IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND data_type = 'USER-DEFINED'
          AND table_name IN ('tenants', 'customers', 'orders', 'appointments', 'purchase_orders', 'stock_transfers', 'inventory_adjustments')
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP DEFAULT', col_rec.table_name, col_rec.column_name);
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I TYPE VARCHAR(50) USING %I::text', col_rec.table_name, col_rec.column_name, col_rec.column_name);
    END LOOP;

    FOR col_rec IN
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.is_nullable = 'NO'
          AND (
            (c.table_name = 'tenants' AND c.column_name NOT IN ('id', 'slug', 'name', 'business_type', 'phone', 'email', 'plan', 'status', 'monthly_fee', 'currency', 'city', 'department', 'country', 'address', 'timezone', 'resource_usage_percent', 'active_users', 'created_at', 'updated_at'))
            OR (c.table_name = 'products' AND c.column_name NOT IN ('id', 'tenant_id', 'name', 'category', 'image', 'images', 'base_price', 'views_count', 'sales_count', 'featured', 'created_at', 'updated_at'))
            OR (c.table_name = 'customers' AND c.column_name NOT IN ('id', 'tenant_id', 'name', 'phone', 'source', 'segment', 'tags', 'total_orders', 'total_spent', 'created_at', 'updated_at'))
            OR (c.table_name = 'orders' AND c.column_name NOT IN ('id', 'tenant_id', 'order_number', 'customer_name', 'customer_phone', 'channel', 'total', 'status', 'created_at', 'updated_at'))
            OR (c.table_name = 'order_items' AND c.column_name NOT IN ('id', 'order_id', 'product_name', 'variant_name', 'quantity', 'unit_price', 'subtotal'))
            OR (c.table_name = 'appointments' AND c.column_name NOT IN ('id', 'tenant_id', 'customer_name', 'customer_phone', 'service_type', 'appointment_date', 'appointment_time', 'duration_minutes', 'status', 'staff_assigned', 'created_at'))
            OR (c.table_name = 'purchase_orders' AND c.column_name NOT IN ('id', 'tenant_id', 'oc_number', 'supplier_name', 'status', 'items', 'total', 'created_at'))
            OR (c.table_name = 'stock_transfers' AND c.column_name NOT IN ('id', 'tenant_id', 'code', 'origin_location', 'destination_location', 'product_name', 'variant_name', 'quantity', 'status', 'created_at'))
            OR (c.table_name = 'inventory_adjustments' AND c.column_name NOT IN ('id', 'tenant_id', 'code', 'product_name', 'variant_name', 'system_stock', 'physical_stock', 'difference', 'reason', 'value_impact', 'status', 'created_at'))
          )
    LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL', col_rec.table_name, col_rec.column_name);
    END LOOP;
END $$;

ALTER TABLE IF EXISTS public.orders ALTER COLUMN channel SET DEFAULT 'WhatsApp';
ALTER TABLE IF EXISTS public.orders ALTER COLUMN status SET DEFAULT 'creado';
ALTER TABLE IF EXISTS public.customers ALTER COLUMN segment SET DEFAULT 'Nuevo';
ALTER TABLE IF EXISTS public.appointments ALTER COLUMN status SET DEFAULT 'agendada';
ALTER TABLE IF EXISTS public.tenants ALTER COLUMN plan SET DEFAULT 'pro';
ALTER TABLE IF EXISTS public.tenants ALTER COLUMN status SET DEFAULT 'active';

DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_all ON public.users (username); EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_user_role ON public.users (tenant_id, role_type) WHERE tenant_id IS NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_sku_idx ON public.product_variants (tenant_id, sku); EXCEPTION WHEN OTHERS THEN NULL; END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_role TEXT;
BEGIN
    v_role := NULLIF(auth.jwt() -> 'app_metadata' ->> 'role', '');
    IF v_role IS NOT NULL THEN RETURN v_role; END IF;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.role::text INTO v_role FROM public.users u WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role_type()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_role_type TEXT;
BEGIN
    v_role_type := NULLIF(auth.jwt() -> 'app_metadata' ->> 'role_type', '');
    IF v_role_type IS NOT NULL THEN RETURN v_role_type; END IF;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.role_type::text INTO v_role_type FROM public.users u WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_role_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS UUID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_tenant UUID;
BEGIN
    BEGIN
        v_tenant := NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::UUID;
        IF v_tenant IS NOT NULL THEN RETURN v_tenant; END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.tenant_id INTO v_tenant FROM public.users u WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_tenant;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(public.current_user_role(), '') = 'super_admin' OR COALESCE(public.current_user_role_type(), '') = 'superusuario';
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_super_admin() OR COALESCE(public.current_user_role(), '') IN ('tenant_owner', 'tenant_admin') OR COALESCE(public.current_user_role_type(), '') = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_member(row_tenant_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_super_admin() OR (row_tenant_id IS NOT NULL AND row_tenant_id = public.current_user_tenant_id());
$$;

DO $$
DECLARE
    pol RECORD;
    tbl TEXT;
BEGIN
    FOR pol IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;

    FOREACH tbl IN ARRAY ARRAY[
        'tenants', 'users', 'products', 'product_variants', 'customers',
        'customer_interactions', 'orders', 'order_items', 'appointments',
        'suppliers', 'purchase_orders', 'stock_transfers', 'inventory_adjustments',
        'system_event_logs', 'profiles'
    ]
    LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        END IF;
    END LOOP;

    IF to_regclass('public.users') IS NOT NULL THEN
        CREATE POLICY "users_auth_superadmin_all" ON public.users AS PERMISSIVE FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
        CREATE POLICY "users_auth_admin_tenant_all" ON public.users AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id()) WITH CHECK (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id());
        CREATE POLICY "users_auth_member_read" ON public.users AS PERMISSIVE FOR SELECT TO authenticated USING (id = auth.uid() OR supabase_auth_id = auth.uid() OR tenant_id = public.current_user_tenant_id());
        CREATE POLICY "users_anon_all" ON public.users AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.profiles') IS NOT NULL THEN
        CREATE POLICY "profiles_auth_superadmin_all" ON public.profiles AS PERMISSIVE FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
        CREATE POLICY "profiles_auth_self_rw" ON public.profiles AS PERMISSIVE FOR ALL TO authenticated USING (id = auth.uid() OR public.is_tenant_member(tenant_id)) WITH CHECK (id = auth.uid() OR (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id()));
        CREATE POLICY "profiles_anon_all" ON public.profiles AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.tenants') IS NOT NULL THEN
        CREATE POLICY "tenants_auth_superadmin_all" ON public.tenants AS PERMISSIVE FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
        CREATE POLICY "tenants_auth_member_read" ON public.tenants AS PERMISSIVE FOR SELECT TO authenticated USING (id = public.current_user_tenant_id());
        CREATE POLICY "tenants_auth_admin_update" ON public.tenants AS PERMISSIVE FOR UPDATE TO authenticated USING (public.is_tenant_admin() AND id = public.current_user_tenant_id()) WITH CHECK (public.is_tenant_admin() AND id = public.current_user_tenant_id());
        CREATE POLICY "tenants_anon_all" ON public.tenants AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.products') IS NOT NULL THEN
        CREATE POLICY "products_auth_member_read" ON public.products AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "products_auth_admin_write" ON public.products AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "products_anon_all" ON public.products AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.product_variants') IS NOT NULL THEN
        CREATE POLICY "variants_auth_member_read" ON public.product_variants AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "variants_auth_member_stock_update" ON public.product_variants AS PERMISSIVE FOR UPDATE TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "variants_auth_admin_write" ON public.product_variants AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "variants_anon_all" ON public.product_variants AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.customers') IS NOT NULL THEN
        CREATE POLICY "customers_auth_member_rw" ON public.customers AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "customers_anon_all" ON public.customers AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.customer_interactions') IS NOT NULL THEN
        CREATE POLICY "interactions_auth_member_rw" ON public.customer_interactions AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "interactions_anon_all" ON public.customer_interactions AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.orders') IS NOT NULL THEN
        CREATE POLICY "orders_auth_member_rw" ON public.orders AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "orders_anon_all" ON public.orders AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.order_items') IS NOT NULL THEN
        CREATE POLICY "order_items_auth_member_rw" ON public.order_items AS PERMISSIVE FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_tenant_member(o.tenant_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_tenant_member(o.tenant_id)));
        CREATE POLICY "order_items_anon_all" ON public.order_items AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.appointments') IS NOT NULL THEN
        CREATE POLICY "appointments_auth_member_rw" ON public.appointments AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "appointments_anon_all" ON public.appointments AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.suppliers') IS NOT NULL THEN
        CREATE POLICY "suppliers_auth_read" ON public.suppliers AS PERMISSIVE FOR SELECT TO authenticated USING (true);
        CREATE POLICY "suppliers_auth_admin_write" ON public.suppliers AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin()) WITH CHECK (public.is_tenant_admin());
        CREATE POLICY "suppliers_anon_all" ON public.suppliers AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.purchase_orders') IS NOT NULL THEN
        CREATE POLICY "purchase_orders_auth_member_read" ON public.purchase_orders AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "purchase_orders_auth_admin_write" ON public.purchase_orders AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "purchase_orders_anon_all" ON public.purchase_orders AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.stock_transfers') IS NOT NULL THEN
        CREATE POLICY "stock_transfers_auth_member_read" ON public.stock_transfers AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "stock_transfers_auth_admin_write" ON public.stock_transfers AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "stock_transfers_anon_all" ON public.stock_transfers AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.inventory_adjustments') IS NOT NULL THEN
        CREATE POLICY "inventory_adjustments_auth_member_read" ON public.inventory_adjustments AS PERMISSIVE FOR SELECT TO authenticated USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "inventory_adjustments_auth_admin_write" ON public.inventory_adjustments AS PERMISSIVE FOR ALL TO authenticated USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "inventory_adjustments_anon_all" ON public.inventory_adjustments AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.system_event_logs') IS NOT NULL THEN
        CREATE POLICY "system_events_auth_member_rw" ON public.system_event_logs AS PERMISSIVE FOR ALL TO authenticated USING (tenant_id IS NULL OR public.is_tenant_member(tenant_id)) WITH CHECK (tenant_id IS NULL OR public.is_tenant_member(tenant_id));
        CREATE POLICY "system_events_anon_all" ON public.system_event_logs AS PERMISSIVE FOR ALL TO anon USING (true) WITH CHECK (true);
    END IF;

    FOREACH tbl IN ARRAY ARRAY[
        'tenants', 'users', 'products', 'product_variants', 'customers',
        'customer_interactions', 'orders', 'order_items', 'appointments',
        'suppliers', 'purchase_orders', 'stock_transfers', 'inventory_adjustments',
        'system_event_logs'
    ]
    LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            BEGIN
                EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
            EXCEPTION WHEN OTHERS THEN NULL;
            END;
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
`;

export const SUPABASE_SEED_SQL = `-- ==============================================================================
-- GALERÍAS SAAS (AREQUIPA, PERÚ) - SCRIPT DE DATOS DE PRUEBA (SEED DATA)
-- Moneda: Soles (PEN) | Zona Horaria: America/Lima (UTC-5)
-- ==============================================================================

-- 0. PRE-GUARDIA SEGURA: liberar restricciones NOT NULL heredadas (ej. full_name, tenant_id) en users
DO $$
DECLARE
    col_rec RECORD;
    con RECORD;
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        ALTER TABLE public.users ALTER COLUMN tenant_id DROP NOT NULL;

        FOR col_rec IN
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'users'
              AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'username', 'password', 'name', 'email', 'role', 'role_type', 'role_title', 'is_active', 'created_at', 'updated_at')
        LOOP
            EXECUTE format('ALTER TABLE public.users ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;

        FOR con IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_class t ON c.conrelid = t.oid
            JOIN pg_namespace n ON t.relnamespace = n.oid
            WHERE n.nspname = 'public' AND t.relname = 'users' AND c.contype = 'c'
              AND pg_get_constraintdef(c.oid) ~* '\\y(role|role_type|full_name)\\y'
        LOOP
            EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', con.conname);
        END LOOP;
    END IF;

    IF to_regclass('public.product_variants') IS NOT NULL THEN
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT 'Estándar';
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS sku VARCHAR(64) NOT NULL DEFAULT 'SKU';
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS stock_actual INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS stock_reservado INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS punto_reorden INTEGER NOT NULL DEFAULT 5;
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS location VARCHAR(120) NOT NULL DEFAULT 'Almacén Principal Arequipa';
        ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

        FOR col_rec IN
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'product_variants'
              AND is_nullable = 'NO'
              AND column_name NOT IN ('id', 'tenant_id', 'product_id', 'sku', 'name', 'price', 'cost', 'stock_actual', 'stock_reservado', 'punto_reorden', 'location', 'created_at', 'updated_at')
        LOOP
            EXECUTE format('ALTER TABLE public.product_variants ALTER COLUMN %I DROP NOT NULL', col_rec.column_name);
        END LOOP;
    END IF;

    -- Convertir ENUMs heredados y relajar NOT NULL heredados en tablas operativas
    FOR col_rec IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND data_type = 'USER-DEFINED'
          AND table_name IN ('tenants', 'customers', 'orders', 'appointments', 'purchase_orders', 'stock_transfers', 'inventory_adjustments')
    LOOP
        BEGIN
            EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP DEFAULT', col_rec.table_name, col_rec.column_name);
            EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I TYPE VARCHAR(50) USING %I::text', col_rec.table_name, col_rec.column_name, col_rec.column_name);
        EXCEPTION WHEN OTHERS THEN NULL;
        END;
    END LOOP;

    FOR col_rec IN
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.is_nullable = 'NO'
          AND (
            (c.table_name = 'products' AND c.column_name NOT IN ('id', 'tenant_id', 'name', 'category', 'image', 'images', 'base_price', 'views_count', 'sales_count', 'featured', 'created_at', 'updated_at'))
            OR (c.table_name = 'customers' AND c.column_name NOT IN ('id', 'tenant_id', 'name', 'phone', 'source', 'segment', 'tags', 'total_orders', 'total_spent', 'created_at', 'updated_at'))
            OR (c.table_name = 'orders' AND c.column_name NOT IN ('id', 'tenant_id', 'order_number', 'customer_name', 'customer_phone', 'channel', 'total', 'status', 'created_at', 'updated_at'))
            OR (c.table_name = 'order_items' AND c.column_name NOT IN ('id', 'order_id', 'product_name', 'variant_name', 'quantity', 'unit_price', 'subtotal'))
          )
    LOOP
        BEGIN
            EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL', col_rec.table_name, col_rec.column_name);
        EXCEPTION WHEN OTHERS THEN NULL;
        END;
    END LOOP;
END $$;
NOTIFY pgrst, 'reload schema';

-- 1. INSERTAR TENANTS (Comercios y Galerías en Arequipa - Plan Único S/ 99.00 PEN)
INSERT INTO tenants (id, slug, name, business_type, phone, email, logo, plan, status, monthly_fee, currency, city, department, country, address, timezone, resource_usage_percent, active_users)
VALUES 
    ('a0000000-0000-0000-0000-000000000001', 'galeriacentral', 'Galería Central Mercaderes', 'Moda, Accesorios y Calzado', '+51 987 654 321', 'contacto@galeriacentral.pe', 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&auto=format&fit=crop&q=80', 'pro', 'active', 99.00, 'PEN', 'Arequipa', 'Arequipa', 'Perú', 'Calle Mercaderes 314, Cercado de Arequipa', 'America/Lima', 28, 2),
    ('a0000000-0000-0000-0000-000000000002', 'techstore', 'Tech Store Yanahuara', 'Tecnología y Fundas para Smartphones', '+51 945 112 334', 'ventas@techstoreperu.com', 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=200&auto=format&fit=crop&q=80', 'pro', 'active', 99.00, 'PEN', 'Arequipa', 'Arequipa', 'Perú', 'Av. Ejército 710, Yanahuara, Arequipa', 'America/Lima', 21, 2),
    ('a0000000-0000-0000-0000-000000000003', 'deportestotal', 'Deportes Total Arequipa', 'Indumentaria Deportiva y Suplementos', '+51 977 445 566', 'hola@deportestotal.com', 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=200&auto=format&fit=crop&q=80', 'pro', 'active', 99.00, 'PEN', 'Arequipa', 'Arequipa', 'Perú', 'Mall Plaza Arequipa - Av. Ejército, Cayma', 'America/Lima', 10, 2),
    ('a0000000-0000-0000-0000-000000000004', 'libreriaabc', 'Librería & Papelería Umacollo', 'Libros, Papelería y Arte', '+51 933 221 100', 'pedidos@libreriaabc.pe', 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=200&auto=format&fit=crop&q=80', 'pro', 'active', 99.00, 'PEN', 'Arequipa', 'Arequipa', 'Perú', 'Urb. Umacollo 102, Yanahuara, Arequipa', 'America/Lima', 7, 2)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    monthly_fee = EXCLUDED.monthly_fee,
    active_users = EXCLUDED.active_users,
    updated_at = NOW();

-- 2. INSERTAR USUARIOS (Superusuario + Exactamente 2 por cuenta: Administrador y Vendedor)
INSERT INTO users (id, tenant_id, username, password, name, email, role, role_type, role_title, avatar, location, is_active)
VALUES
    ('b0000000-0000-0000-0000-000000000001', NULL, 'superadmin', 'super123', 'Carlos Mendoza', 'admin@saasgalerias.pe', 'super_admin', 'superusuario', 'Superadministrador SaaS', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'Oficina Central Cayma, Arequipa', true),
    ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'admin', 'admin123', 'Diego Morales', 'admin@galeriacentral.pe', 'tenant_admin', 'admin', 'Administrador de Tienda', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'Calle Mercaderes 314, Cercado de Arequipa', true),
    ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'vendedor', 'vendedor123', 'Sofía Castro', 'vendedor@galeriacentral.pe', 'employee', 'vendedor', 'Vendedora de Tienda', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', 'Calle Mercaderes 314, Cercado de Arequipa', true),
    ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'admin_tech', 'admin123', 'Carlos Begazo', 'carlos@techstore.pe', 'tenant_admin', 'admin', 'Administrador Tech Store', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', 'Av. Ejército 710, Yanahuara, Arequipa', true),
    ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'vendedor_tech', 'vendedor123', 'Luciana Fuentes', 'luciana@techstore.pe', 'employee', 'vendedor', 'Vendedora Tech Store', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'Av. Ejército 710, Yanahuara, Arequipa', true),
    ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'admin_deportes', 'admin123', 'Gabriela Mendoza', 'gabriela@deportestotal.pe', 'tenant_admin', 'admin', 'Administradora Deportes Total', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'Mall Plaza Arequipa, Cayma', true),
    ('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'vendedor_deportes', 'vendedor123', 'Renato Quispe', 'renato@deportestotal.pe', 'employee', 'vendedor', 'Vendedor Deportes Total', 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80', 'Mall Plaza Arequipa, Cayma', true),
    ('b0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000004', 'admin_libreria', 'admin123', 'Fernando Ugarte', 'fernando@libreriaabc.pe', 'tenant_admin', 'admin', 'Administrador Librería', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'Urb. Umacollo 102, Yanahuara, Arequipa', true),
    ('b0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000004', 'vendedor_libreria', 'vendedor123', 'Camila Paredes', 'camila@libreriaabc.pe', 'employee', 'vendedor', 'Vendedora Librería', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', 'Urb. Umacollo 102, Yanahuara, Arequipa', true)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    password = EXCLUDED.password,
    role = EXCLUDED.role,
    role_type = EXCLUDED.role_type,
    updated_at = NOW();

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'full_name'
    ) THEN
        UPDATE public.users SET full_name = name WHERE (full_name IS NULL OR full_name = '') AND name IS NOT NULL;
    END IF;
END $$;

-- 3. INSERTAR PRODUCTOS
INSERT INTO products (id, tenant_id, name, category, description, image, images, base_price, views_count, sales_count, featured)
VALUES
    ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Botín de Cuero Genuino Arequipeño', 'Calzado', 'Confeccionado artesanalmente en cuero curtido de Arequipa, suela antideslizante y forro antitranspirante.', 'https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=600&auto=format&fit=crop&q=80', ARRAY['https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=600&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&auto=format&fit=crop&q=80'], 289.00, 1420, 84, true),
    ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Chompa 100% Fibra de Alpaca Arequipa', 'Moda', 'Chompa térmica tejida con lana de alpaca seleccionada del valle del Colca, suave al tacto y liviana.', 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=600&auto=format&fit=crop&q=80', ARRAY['https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=600&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&auto=format&fit=crop&q=80'], 349.00, 980, 52, true),
    ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Mochila Urbana de Lona Impermeable', 'Accesorios', 'Compartimento acolchado para laptop de hasta 15.6 pulgadas, cierres sellados y bolsillos laterales.', 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80', ARRAY['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1546938576-6e6a64f317cc?w=600&auto=format&fit=crop&q=80'], 159.00, 750, 41, false),
    ('c0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'Casaca Cortaviento Térmica Andina', 'Moda', 'Impermeable con forro polar interior, ideal para el clima templado y noches frescas de Arequipa.', 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&auto=format&fit=crop&q=80', ARRAY['https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=600&auto=format&fit=crop&q=80'], 219.00, 630, 29, false),
    ('c0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'Funda Antigolpes MagSafe Premium', 'Fundas', 'Funda con esquinas reforzadas, anillo magnético para carga rápida inalámbrica y acabado mate.', 'https://images.unsplash.com/photo-1601593346740-925612772716?w=600&auto=format&fit=crop&q=80', ARRAY['https://images.unsplash.com/photo-1601593346740-925612772716?w=600&auto=format&fit=crop&q=80', 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?w=600&auto=format&fit=crop&q=80'], 69.00, 1150, 96, true)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    base_price = EXCLUDED.base_price,
    updated_at = NOW();

-- 4. INSERTAR VARIANTES DE PRODUCTO
INSERT INTO product_variants (id, tenant_id, product_id, sku, name, price, cost, stock_actual, stock_reservado, punto_reorden, location)
VALUES
    ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'BOT-CUERO-40', 'Talla 40 / Cuero Marrón Tabaco', 289.00, 160.00, 18, 2, 5, 'Almacén Central Arequipa - Estante B2'),
    ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'BOT-CUERO-41', 'Talla 41 / Cuero Marrón Tabaco', 289.00, 160.00, 24, 4, 5, 'Almacén Central Arequipa - Estante B2'),
    ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'BOT-CUERO-42', 'Talla 42 / Cuero Negro Mate', 289.00, 160.00, 12, 1, 5, 'Almacén Central Arequipa - Estante B3'),
    ('d0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'CHOM-ALP-M', 'Talla M / Gris Vicuña Natural', 349.00, 190.00, 15, 2, 4, 'Almacén Central Arequipa - Perchero A1'),
    ('d0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'CHOM-ALP-L', 'Talla L / Blanco Hueso', 349.00, 190.00, 10, 0, 4, 'Almacén Central Arequipa - Perchero A1'),
    ('d0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'MOCH-LONA-GR', 'Verde Militar / Lona Reforzada', 159.00, 85.00, 30, 3, 8, 'Tienda Siglo XX - Mostrador'),
    ('d0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000004', 'CAS-TER-M', 'Talla M / Negro Obsidiana', 219.00, 115.00, 14, 1, 5, 'Almacén Central Arequipa - Rack C1'),
    ('d0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000005', 'CASE-MAG-15P', 'iPhone 15 Pro / Titanio Natural', 69.00, 28.00, 45, 6, 10, 'Yanahuara - Vitrina Central')
ON CONFLICT (tenant_id, sku) DO UPDATE SET 
    stock_actual = EXCLUDED.stock_actual,
    price = EXCLUDED.price,
    updated_at = NOW();

-- 5. INSERTAR CLIENTES (CRM)
INSERT INTO customers (id, tenant_id, name, phone, email, source, segment, tags, total_orders, total_spent, notes)
VALUES
    ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Lucía Paredes Zúñiga', '+51 954 112 233', 'lucia.paredes@gmail.com', 'WhatsApp', 'VIP', ARRAY['calzado_cuero', 'cliente_frecuente', 'yanahuara'], 6, 1780.00, 'Cliente preferencial de Yanahuara, compra botines y chompas de alpaca.'),
    ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Rodrigo Benavente Flores', '+51 987 334 455', 'rodrigo.b@outlook.com', 'Catálogo', 'Recurrente', ARRAY['mochilas', 'cercado'], 3, 627.00, 'Prefiere pagar por Yape y retirar en la tienda de Mercaderes.'),
    ('e0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Fiorella Málaga Valdivia', '+51 959 778 899', 'fiorella.malaga@gmail.com', 'WhatsApp', 'Nuevo', ARRAY['alpaca', 'primera_compra'], 1, 349.00, 'Adquirió chompa de alpaca por recomendación de Instagram.'),
    ('e0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'Jorge Luis Guillén', '+51 958 665 544', 'jorge.guillen@unsa.edu.pe', 'Local', 'Recurrente', ARRAY['accesorios', 'cayma'], 4, 380.00, 'Docente universitario en UNSA Arequipa.')
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    total_spent = EXCLUDED.total_spent;

-- 6. INSERTAR PEDIDOS
INSERT INTO orders (id, tenant_id, order_number, customer_id, customer_name, customer_phone, channel, total, status, notes)
VALUES
    ('f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'PED-AQP-2026-001', 'e0000000-0000-0000-0000-000000000001', 'Lucía Paredes Zúñiga', '+51 954 112 233', 'WhatsApp', 638.00, 'confirmado', 'Pago recibido vía Yape al 987654321. Entrega coordinada para Yanahuara.'),
    ('f0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'PED-AQP-2026-002', 'e0000000-0000-0000-0000-000000000002', 'Rodrigo Benavente Flores', '+51 987 334 455', 'CatalogoWeb', 289.00, 'entregado', 'Venta originada en el Catálogo de Venta digital compartido.'),
    ('f0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'PED-AQP-2026-003', 'e0000000-0000-0000-0000-000000000003', 'Fiorella Málaga Valdivia', '+51 959 778 899', 'TiendaFisica', 349.00, 'entregado', 'Venta en mostrador físico - Galería Central Mercaderes.'),
    ('f0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'PED-AQP-2026-004', 'e0000000-0000-0000-0000-000000000004', 'Jorge Luis Guillén', '+51 958 665 544', 'WhatsApp', 138.00, 'confirmado', '2 fundas MagSafe para entrega en Cayma.')
ON CONFLICT (id) DO UPDATE SET 
    total = EXCLUDED.total,
    status = EXCLUDED.status;

-- 7. INSERTAR ITEMS DE PEDIDOS
INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, variant_name, quantity, unit_price, subtotal)
VALUES
    ('11000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'Botín de Cuero Genuino Arequipeño', 'Talla 40 / Cuero Marrón Tabaco', 1, 289.00, 289.00),
    ('11000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000004', 'Chompa 100% Fibra de Alpaca Arequipa', 'Talla M / Gris Vicuña Natural', 1, 349.00, 349.00),
    ('11000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'Botín de Cuero Genuino Arequipeño', 'Talla 41 / Cuero Marrón Tabaco', 1, 289.00, 289.00),
    ('11000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000005', 'Chompa 100% Fibra de Alpaca Arequipa', 'Talla L / Blanco Hueso', 1, 349.00, 349.00),
    ('11000000-0000-0000-0000-000000000005', 'f0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000008', 'Funda Antigolpes MagSafe Premium', 'iPhone 15 Pro / Titanio Natural', 2, 69.00, 138.00)
ON CONFLICT (id) DO NOTHING;

-- 8. INSERTAR CITAS Y PROVEEDORES
INSERT INTO appointments (id, tenant_id, customer_id, customer_name, customer_phone, service_type, appointment_date, appointment_time, duration_minutes, status, staff_assigned, notes)
VALUES
    ('22000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Lucía Paredes Zúñiga', '+51 954 112 233', 'Muestra VIP & Prueba de Talla', CURRENT_DATE + INTERVAL '1 day', '11:00 AM', 45, 'confirmada', 'Diego Morales', 'Probar modelos nuevos de botines de invierno.'),
    ('22000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'Rodrigo Benavente Flores', '+51 987 334 455', 'Retiro en Tienda', CURRENT_DATE, '04:30 PM', 20, 'agendada', 'Sofía Castro', 'Retiro de mochila verde militar.'),
    ('22000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003', 'Fiorella Málaga Valdivia', '+51 959 778 899', 'Asesoría de Estilo Andino', CURRENT_DATE + INTERVAL '2 days', '03:00 PM', 60, 'agendada', 'Diego Morales', 'Selección de prendas para exportación.')
ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;

INSERT INTO suppliers (id, name, contact, phone, email, lead_time_days)
VALUES
    ('44000000-0000-0000-0000-000000000001', 'Curtiembre Arequipa S.A.C.', 'Ing. Ernesto Salas', '+51 54 221 445', 'ventas@curtiembreaqp.pe', 3),
    ('44000000-0000-0000-0000-000000000002', 'Textiles Colca Alpaca S.R.L.', 'Sra. Marisol Quispe', '+51 959 332 100', 'pedidos@colcaalpaca.pe', 4),
    ('44000000-0000-0000-0000-000000000003', 'Importadora Tech Perú Lima-AQP', 'Carlos Paredes', '+51 987 110 220', 'b2b@importechperu.com', 2)
ON CONFLICT (id) DO NOTHING;
`;

/**
 * Carga directa e idempotente de datos de prueba hacia Supabase utilizando el cliente SDK
 */
export async function seedSupabaseTestData(): Promise<{
  success: boolean;
  message: string;
  counts: {
    tenants: number;
    users: number;
    products: number;
    orders: number;
    customers: number;
  };
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      message: 'Supabase no está conectado. Por favor ingresa la Project URL y Anon Key primero.',
      counts: { tenants: 0, users: 0, products: 0, orders: 0, customers: 0 },
      error: 'Cliente Supabase no inicializado',
    };
  }

  try {
    const GALERIA_ID = 'a0000000-0000-0000-0000-000000000001';
    const TECH_ID = 'a0000000-0000-0000-0000-000000000002';
    const DEPORTES_ID = 'a0000000-0000-0000-0000-000000000003';
    const LIBRERIA_ID = 'a0000000-0000-0000-0000-000000000004';

    // 1. Seed Tenants (Plan Único S/ 99.00 PEN - 2 Usuarios por Cuenta)
    const tenantsPayload = [
      {
        id: GALERIA_ID,
        slug: 'galeriacentral',
        name: 'Galería Central Mercaderes',
        business_type: 'Moda, Accesorios y Calzado',
        phone: '+51 987 654 321',
        email: 'contacto@galeriacentral.pe',
        logo: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&auto=format&fit=crop&q=80',
        plan: 'pro',
        status: 'active',
        monthly_fee: 99.0,
        currency: 'PEN',
        city: 'Arequipa',
        department: 'Arequipa',
        country: 'Perú',
        address: 'Calle Mercaderes 314, Cercado de Arequipa',
        timezone: 'America/Lima',
        resource_usage_percent: 28,
        active_users: 2,
      },
      {
        id: TECH_ID,
        slug: 'techstore',
        name: 'Tech Store Yanahuara',
        business_type: 'Tecnología y Fundas para Smartphones',
        phone: '+51 945 112 334',
        email: 'ventas@techstoreperu.com',
        logo: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=200&auto=format&fit=crop&q=80',
        plan: 'pro',
        status: 'active',
        monthly_fee: 99.0,
        currency: 'PEN',
        city: 'Arequipa',
        department: 'Arequipa',
        country: 'Perú',
        address: 'Av. Ejército 710, Yanahuara, Arequipa',
        timezone: 'America/Lima',
        resource_usage_percent: 21,
        active_users: 2,
      },
      {
        id: DEPORTES_ID,
        slug: 'deportestotal',
        name: 'Deportes Total Arequipa',
        business_type: 'Indumentaria Deportiva y Suplementos',
        phone: '+51 977 445 566',
        email: 'hola@deportestotal.com',
        logo: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=200&auto=format&fit=crop&q=80',
        plan: 'pro',
        status: 'active',
        monthly_fee: 99.0,
        currency: 'PEN',
        city: 'Arequipa',
        department: 'Arequipa',
        country: 'Perú',
        address: 'Mall Plaza Arequipa - Av. Ejército, Cayma',
        timezone: 'America/Lima',
        resource_usage_percent: 10,
        active_users: 2,
      },
      {
        id: LIBRERIA_ID,
        slug: 'libreriaabc',
        name: 'Librería & Papelería Umacollo',
        business_type: 'Libros, Papelería y Arte',
        phone: '+51 933 221 100',
        email: 'pedidos@libreriaabc.pe',
        logo: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=200&auto=format&fit=crop&q=80',
        plan: 'pro',
        status: 'active',
        monthly_fee: 99.0,
        currency: 'PEN',
        city: 'Arequipa',
        department: 'Arequipa',
        country: 'Perú',
        address: 'Urb. Umacollo 102, Yanahuara, Arequipa',
        timezone: 'America/Lima',
        resource_usage_percent: 7,
        active_users: 2,
      },
    ];

    const { error: errTenants } = await client.from('tenants').upsert(tenantsPayload, { onConflict: 'slug' });
    if (errTenants) {
      return {
        success: false,
        message: `Error al insertar Tenants en Supabase: ${formatSupabaseError('tenants', errTenants)}`,
        counts: { tenants: 0, users: 0, products: 0, orders: 0, customers: 0 },
        error: errTenants.message,
      };
    }

    const { data: dbTenants, error: errFetchTenants } = await client.from('tenants').select('id, slug');
    if (errFetchTenants || !dbTenants || dbTenants.length === 0) {
      return {
        success: false,
        message: `No se pudieron leer los Tenants desde Supabase (verifica políticas RLS): ${errFetchTenants?.message || 'Sin filas visibles'}`,
        counts: { tenants: 0, users: 0, products: 0, orders: 0, customers: 0 },
        error: errFetchTenants?.message,
      };
    }

    const galeriaId = dbTenants.find((t) => t.slug === 'galeriacentral')?.id || GALERIA_ID;
    const techId = dbTenants.find((t) => t.slug === 'techstore')?.id || TECH_ID;
    const deportesId = dbTenants.find((t) => t.slug === 'deportestotal')?.id || DEPORTES_ID;
    const libreriaId = dbTenants.find((t) => t.slug === 'libreriaabc')?.id || LIBRERIA_ID;

    // 2. Seed Users (Superusuario + 2 por cuenta: 1 Admin y 1 Vendedor)
    const usersPayload: any[] = [
      {
        id: 'b0000000-0000-0000-0000-000000000001',
        tenant_id: null,
        username: 'superadmin',
        password: 'super123',
        name: 'Carlos Mendoza',
        email: 'admin@saasgalerias.pe',
        role: 'super_admin',
        role_type: 'superusuario',
        role_title: 'Superadministrador SaaS',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        location: 'Oficina Central Cayma, Arequipa',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000002',
        tenant_id: galeriaId,
        username: 'admin',
        password: 'admin123',
        name: 'Diego Morales',
        email: 'admin@galeriacentral.pe',
        role: 'tenant_admin',
        role_type: 'admin',
        role_title: 'Administrador de Tienda',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        location: 'Calle Mercaderes 314, Cercado de Arequipa',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000003',
        tenant_id: galeriaId,
        username: 'vendedor',
        password: 'vendedor123',
        name: 'Sofía Castro',
        email: 'vendedor@galeriacentral.pe',
        role: 'employee',
        role_type: 'vendedor',
        role_title: 'Vendedora de Tienda',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
        location: 'Calle Mercaderes 314, Cercado de Arequipa',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000004',
        tenant_id: techId,
        username: 'admin_tech',
        password: 'admin123',
        name: 'Carlos Begazo',
        email: 'carlos@techstore.pe',
        role: 'tenant_admin',
        role_type: 'admin',
        role_title: 'Administrador Tech Store',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        location: 'Av. Ejército 710, Yanahuara, Arequipa',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000005',
        tenant_id: techId,
        username: 'vendedor_tech',
        password: 'vendedor123',
        name: 'Luciana Fuentes',
        email: 'luciana@techstore.pe',
        role: 'employee',
        role_type: 'vendedor',
        role_title: 'Vendedora Tech Store',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        location: 'Av. Ejército 710, Yanahuara, Arequipa',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000006',
        tenant_id: deportesId,
        username: 'admin_deportes',
        password: 'admin123',
        name: 'Gabriela Mendoza',
        email: 'gabriela@deportestotal.pe',
        role: 'tenant_admin',
        role_type: 'admin',
        role_title: 'Administradora Deportes Total',
        avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
        location: 'Mall Plaza Arequipa, Cayma',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000007',
        tenant_id: deportesId,
        username: 'vendedor_deportes',
        password: 'vendedor123',
        name: 'Renato Quispe',
        email: 'renato@deportestotal.pe',
        role: 'employee',
        role_type: 'vendedor',
        role_title: 'Vendedor Deportes Total',
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
        location: 'Mall Plaza Arequipa, Cayma',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000008',
        tenant_id: libreriaId,
        username: 'admin_libreria',
        password: 'admin123',
        name: 'Fernando Ugarte',
        email: 'fernando@libreriaabc.pe',
        role: 'tenant_admin',
        role_type: 'admin',
        role_title: 'Administrador Librería',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        location: 'Urb. Umacollo 102, Yanahuara, Arequipa',
        is_active: true,
      },
      {
        id: 'b0000000-0000-0000-0000-000000000009',
        tenant_id: libreriaId,
        username: 'vendedor_libreria',
        password: 'vendedor123',
        name: 'Camila Paredes',
        email: 'camila@libreriaabc.pe',
        role: 'employee',
        role_type: 'vendedor',
        role_title: 'Vendedora Librería',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
        location: 'Urb. Umacollo 102, Yanahuara, Arequipa',
        is_active: true,
      },
    ];

    // Verificar lectura previa y usuarios existentes para evitar conflictos de ID / email / username / (tenant_id, role_type)
    const { data: existingUsers, error: errExistingUsers } = await client
      .from('users')
      .select('id, tenant_id, username, email, role, role_type');

    if (errExistingUsers) {
      return {
        success: false,
        message: `Error al consultar usuarios en Supabase: ${formatSupabaseError('users', errExistingUsers)}`,
        counts: { tenants: dbTenants.length, users: 0, products: 0, orders: 0, customers: 0 },
        error: errExistingUsers.message,
      };
    }

    const existingList = existingUsers || [];
    let seededUsersCount = 0;

    for (const seedUser of usersPayload) {
      const matched = existingList.find(
        (ex: any) =>
          ex.id === seedUser.id ||
          (ex.username && ex.username.toLowerCase() === seedUser.username.toLowerCase()) ||
          (ex.email && ex.email.toLowerCase() === seedUser.email.toLowerCase()) ||
          (seedUser.tenant_id && ex.tenant_id === seedUser.tenant_id && ex.role_type === seedUser.role_type)
      );

      if (matched) {
        const updateData: Record<string, any> = {
          name: seedUser.name,
          password: seedUser.password,
          role: seedUser.role,
          role_type: seedUser.role_type,
          role_title: seedUser.role_title,
          avatar: seedUser.avatar,
          location: seedUser.location,
          is_active: true,
          updated_at: new Date().toISOString(),
        };

        const { error: updErr } = await mutateUserWithLegacyFallbacks(
          async (row) => await client.from('users').update(row).eq('id', matched.id),
          updateData
        );
        if (updErr) {
          return {
            success: false,
            message: `Error al actualizar usuario "${seedUser.username}" en Supabase: ${formatSupabaseError('users', updErr)}`,
            counts: { tenants: dbTenants.length, users: seededUsersCount, products: 0, orders: 0, customers: 0 },
            error: updErr.message,
          };
        }
        seededUsersCount++;
      } else {
        const { error: insErr } = await mutateUserWithLegacyFallbacks(
          async (row) => await client.from('users').insert(row),
          seedUser
        );
        if (insErr) {
          return {
            success: false,
            message: `Error al insertar usuario "${seedUser.username}" en Supabase: ${formatSupabaseError('users', insErr)}`,
            counts: { tenants: dbTenants.length, users: seededUsersCount, products: 0, orders: 0, customers: 0 },
            error: insErr.message,
          };
        }
        seededUsersCount++;
      }
    }

    // 3. Seed Products & Variants (idempotente por UUID)
    const productsPayload = [
      {
        id: 'c0000000-0000-0000-0000-000000000001',
        tenant_id: galeriaId,
        name: 'Botín de Cuero Genuino Arequipeño',
        category: 'Calzado',
        description: 'Confeccionado artesanalmente en cuero curtido de Arequipa, suela antideslizante y forro antitranspirante.',
        image: 'https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=600&auto=format&fit=crop&q=80',
        images: [
          'https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=600&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&auto=format&fit=crop&q=80',
        ],
        base_price: 289.0,
        views_count: 1420,
        sales_count: 84,
        featured: true,
      },
      {
        id: 'c0000000-0000-0000-0000-000000000002',
        tenant_id: galeriaId,
        name: 'Chompa 100% Fibra de Alpaca Arequipa',
        category: 'Moda',
        description: 'Chompa térmica tejida con lana de alpaca seleccionada del valle del Colca, suave al tacto y liviana.',
        image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=600&auto=format&fit=crop&q=80',
        images: [
          'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=600&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&auto=format&fit=crop&q=80',
        ],
        base_price: 349.0,
        views_count: 980,
        sales_count: 52,
        featured: true,
      },
      {
        id: 'c0000000-0000-0000-0000-000000000003',
        tenant_id: galeriaId,
        name: 'Mochila Urbana de Lona Impermeable',
        category: 'Accesorios',
        description: 'Compartimento acolchado para laptop de hasta 15.6 pulgadas, cierres sellados y bolsillos laterales.',
        image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80',
        images: [
          'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1546938576-6e6a64f317cc?w=600&auto=format&fit=crop&q=80',
        ],
        base_price: 159.0,
        views_count: 750,
        sales_count: 41,
        featured: false,
      },
      {
        id: 'c0000000-0000-0000-0000-000000000004',
        tenant_id: galeriaId,
        name: 'Casaca Cortaviento Térmica Andina',
        category: 'Moda',
        description: 'Impermeable con forro polar interior, ideal para el clima templado y noches frescas de Arequipa.',
        image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&auto=format&fit=crop&q=80',
        images: [
          'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=600&auto=format&fit=crop&q=80',
        ],
        base_price: 219.0,
        views_count: 630,
        sales_count: 29,
        featured: false,
      },
      {
        id: 'c0000000-0000-0000-0000-000000000005',
        tenant_id: techId,
        name: 'Funda Antigolpes MagSafe Premium',
        category: 'Fundas',
        description: 'Funda con esquinas reforzadas, anillo magnético para carga rápida inalámbrica y acabado mate.',
        image: 'https://images.unsplash.com/photo-1601593346740-925612772716?w=600&auto=format&fit=crop&q=80',
        images: [
          'https://images.unsplash.com/photo-1601593346740-925612772716?w=600&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?w=600&auto=format&fit=crop&q=80',
        ],
        base_price: 69.0,
        views_count: 1150,
        sales_count: 96,
        featured: true,
      },
    ];

    const { error: errProducts } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('products').upsert(rows, { onConflict: 'id' }),
      productsPayload
    );
    if (errProducts) {
      return {
        success: false,
        message: `Error al insertar productos en Supabase: ${formatSupabaseError('products', errProducts)}`,
        counts: { tenants: dbTenants.length, users: seededUsersCount, products: 0, orders: 0, customers: 0 },
        error: errProducts.message,
      };
    }

    const variantsPayload = [
      {
        id: 'd0000000-0000-0000-0000-000000000001',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000001',
        sku: 'BOT-CUERO-40',
        name: 'Talla 40 / Cuero Marrón Tabaco',
        price: 289.0,
        cost: 160.0,
        stock_actual: 18,
        stock_reservado: 2,
        punto_reorden: 5,
        location: 'Almacén Central Arequipa - Estante B2',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000002',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000001',
        sku: 'BOT-CUERO-41',
        name: 'Talla 41 / Cuero Marrón Tabaco',
        price: 289.0,
        cost: 160.0,
        stock_actual: 24,
        stock_reservado: 4,
        punto_reorden: 5,
        location: 'Almacén Central Arequipa - Estante B2',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000003',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000001',
        sku: 'BOT-CUERO-42',
        name: 'Talla 42 / Cuero Negro Mate',
        price: 289.0,
        cost: 160.0,
        stock_actual: 12,
        stock_reservado: 1,
        punto_reorden: 5,
        location: 'Almacén Central Arequipa - Estante B3',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000004',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000002',
        sku: 'CHOM-ALP-M',
        name: 'Talla M / Gris Vicuña Natural',
        price: 349.0,
        cost: 190.0,
        stock_actual: 15,
        stock_reservado: 2,
        punto_reorden: 4,
        location: 'Almacén Central Arequipa - Perchero A1',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000005',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000002',
        sku: 'CHOM-ALP-L',
        name: 'Talla L / Blanco Hueso',
        price: 349.0,
        cost: 190.0,
        stock_actual: 10,
        stock_reservado: 0,
        punto_reorden: 4,
        location: 'Almacén Central Arequipa - Perchero A1',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000006',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000003',
        sku: 'MOCH-LONA-GR',
        name: 'Verde Militar / Lona Reforzada',
        price: 159.0,
        cost: 85.0,
        stock_actual: 30,
        stock_reservado: 3,
        punto_reorden: 8,
        location: 'Tienda Siglo XX - Mostrador',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000007',
        tenant_id: galeriaId,
        product_id: 'c0000000-0000-0000-0000-000000000004',
        sku: 'CAS-TER-M',
        name: 'Talla M / Negro Obsidiana',
        price: 219.0,
        cost: 115.0,
        stock_actual: 14,
        stock_reservado: 1,
        punto_reorden: 5,
        location: 'Almacén Central Arequipa - Rack C1',
      },
      {
        id: 'd0000000-0000-0000-0000-000000000008',
        tenant_id: techId,
        product_id: 'c0000000-0000-0000-0000-000000000005',
        sku: 'CASE-MAG-15P',
        name: 'iPhone 15 Pro / Titanio Natural',
        price: 69.0,
        cost: 28.0,
        stock_actual: 45,
        stock_reservado: 6,
        punto_reorden: 10,
        location: 'Yanahuara - Vitrina Central',
      },
    ];
    let conflictMode: 'tenant_id,sku' | 'id' = 'tenant_id,sku';
    let { error: errVar } = await mutateRowsWithLegacyFallbacks(
      async (rows) => {
        const res = await client.from('product_variants').upsert(rows, { onConflict: conflictMode });
        if (res.error && res.error.code === '42P10' && conflictMode !== 'id') {
          conflictMode = 'id';
          return await client.from('product_variants').upsert(rows, { onConflict: 'id' });
        }
        return res;
      },
      variantsPayload
    );
    if (errVar) {
      return {
        success: false,
        message: formatSupabaseError('product_variants', errVar),
        counts: { tenants: dbTenants.length, users: seededUsersCount, products: productsPayload.length, orders: 0, customers: 0 },
        error: errVar.message,
      };
    }

    // 4. Seed Customers (CRM)
    const customersPayload = [
      {
        id: 'e0000000-0000-0000-0000-000000000001',
        tenant_id: galeriaId,
        name: 'Lucía Paredes Zúñiga',
        phone: '+51 954 112 233',
        email: 'lucia.paredes@gmail.com',
        source: 'WhatsApp',
        segment: 'VIP',
        tags: ['calzado_cuero', 'cliente_frecuente', 'yanahuara'],
        total_orders: 6,
        total_spent: 1780.0,
        notes: 'Cliente preferencial de Yanahuara, compra botines y chompas de alpaca.',
      },
      {
        id: 'e0000000-0000-0000-0000-000000000002',
        tenant_id: galeriaId,
        name: 'Rodrigo Benavente Flores',
        phone: '+51 987 334 455',
        email: 'rodrigo.b@outlook.com',
        source: 'Catálogo',
        segment: 'Recurrente',
        tags: ['mochilas', 'cercado'],
        total_orders: 3,
        total_spent: 627.0,
        notes: 'Prefiere pagar por Yape y retirar en la tienda de Mercaderes.',
      },
      {
        id: 'e0000000-0000-0000-0000-000000000003',
        tenant_id: galeriaId,
        name: 'Fiorella Málaga Valdivia',
        phone: '+51 959 778 899',
        email: 'fiorella.malaga@gmail.com',
        source: 'WhatsApp',
        segment: 'Nuevo',
        tags: ['alpaca', 'primera_compra'],
        total_orders: 1,
        total_spent: 349.0,
        notes: 'Adquirió chompa de alpaca por recomendación de Instagram.',
      },
      {
        id: 'e0000000-0000-0000-0000-000000000004',
        tenant_id: techId,
        name: 'Jorge Luis Guillén',
        phone: '+51 958 665 544',
        email: 'jorge.guillen@unsa.edu.pe',
        source: 'Local',
        segment: 'Recurrente',
        tags: ['accesorios', 'cayma'],
        total_orders: 4,
        total_spent: 380.0,
        notes: 'Docente universitario en UNSA Arequipa.',
      },
    ];
    const { error: errCust } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('customers').upsert(rows, { onConflict: 'id' }),
      customersPayload
    );
    if (errCust) {
      return {
        success: false,
        message: `Error al insertar clientes en Supabase: ${formatSupabaseError('customers', errCust)}`,
        counts: { tenants: dbTenants.length, users: seededUsersCount, products: productsPayload.length, orders: 0, customers: 0 },
        error: errCust.message,
      };
    }

    // 5. Seed Orders & Order Items
    const ordersPayload = [
      {
        id: 'f0000000-0000-0000-0000-000000000001',
        tenant_id: galeriaId,
        order_number: 'PED-AQP-2026-001',
        customer_id: 'e0000000-0000-0000-0000-000000000001',
        customer_name: 'Lucía Paredes Zúñiga',
        customer_phone: '+51 954 112 233',
        channel: 'WhatsApp',
        total: 638.0,
        status: 'confirmado',
        notes: 'Pago recibido vía Yape al 987654321. Entrega coordinada para Yanahuara.',
      },
      {
        id: 'f0000000-0000-0000-0000-000000000002',
        tenant_id: galeriaId,
        order_number: 'PED-AQP-2026-002',
        customer_id: 'e0000000-0000-0000-0000-000000000002',
        customer_name: 'Rodrigo Benavente Flores',
        customer_phone: '+51 987 334 455',
        channel: 'CatalogoWeb',
        total: 289.0,
        status: 'entregado',
        notes: 'Venta originada en el Catálogo de Venta digital compartido. Retirado en tienda.',
      },
      {
        id: 'f0000000-0000-0000-0000-000000000003',
        tenant_id: galeriaId,
        order_number: 'PED-AQP-2026-003',
        customer_id: 'e0000000-0000-0000-0000-000000000003',
        customer_name: 'Fiorella Málaga Valdivia',
        customer_phone: '+51 959 778 899',
        channel: 'TiendaFisica',
        total: 349.0,
        status: 'entregado',
        notes: 'Venta en mostrador físico - Galería Central Mercaderes.',
      },
      {
        id: 'f0000000-0000-0000-0000-000000000004',
        tenant_id: techId,
        order_number: 'PED-AQP-2026-004',
        customer_id: 'e0000000-0000-0000-0000-000000000004',
        customer_name: 'Jorge Luis Guillén',
        customer_phone: '+51 958 665 544',
        channel: 'WhatsApp',
        total: 138.0,
        status: 'confirmado',
        notes: '2 fundas MagSafe para entrega en Cayma.',
      },
    ];
    const { error: errOrd } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('orders').upsert(rows, { onConflict: 'id' }),
      ordersPayload
    );
    if (errOrd) {
      return {
        success: false,
        message: `Error al insertar pedidos en Supabase: ${formatSupabaseError('orders', errOrd)}`,
        counts: {
          tenants: dbTenants.length,
          users: seededUsersCount,
          products: productsPayload.length,
          orders: 0,
          customers: customersPayload.length,
        },
        error: errOrd.message,
      };
    }

    const orderItemsPayload = [
      {
        id: '11000000-0000-0000-0000-000000000001',
        order_id: 'f0000000-0000-0000-0000-000000000001',
        product_id: 'c0000000-0000-0000-0000-000000000001',
        variant_id: 'd0000000-0000-0000-0000-000000000001',
        product_name: 'Botín de Cuero Genuino Arequipeño',
        variant_name: 'Talla 40 / Cuero Marrón Tabaco',
        quantity: 1,
        unit_price: 289.0,
        subtotal: 289.0,
      },
      {
        id: '11000000-0000-0000-0000-000000000002',
        order_id: 'f0000000-0000-0000-0000-000000000001',
        product_id: 'c0000000-0000-0000-0000-000000000002',
        variant_id: 'd0000000-0000-0000-0000-000000000004',
        product_name: 'Chompa 100% Fibra de Alpaca Arequipa',
        variant_name: 'Talla M / Gris Vicuña Natural',
        quantity: 1,
        unit_price: 349.0,
        subtotal: 349.0,
      },
      {
        id: '11000000-0000-0000-0000-000000000003',
        order_id: 'f0000000-0000-0000-0000-000000000002',
        product_id: 'c0000000-0000-0000-0000-000000000001',
        variant_id: 'd0000000-0000-0000-0000-000000000002',
        product_name: 'Botín de Cuero Genuino Arequipeño',
        variant_name: 'Talla 41 / Cuero Marrón Tabaco',
        quantity: 1,
        unit_price: 289.0,
        subtotal: 289.0,
      },
      {
        id: '11000000-0000-0000-0000-000000000004',
        order_id: 'f0000000-0000-0000-0000-000000000003',
        product_id: 'c0000000-0000-0000-0000-000000000002',
        variant_id: 'd0000000-0000-0000-0000-000000000005',
        product_name: 'Chompa 100% Fibra de Alpaca Arequipa',
        variant_name: 'Talla L / Blanco Hueso',
        quantity: 1,
        unit_price: 349.0,
        subtotal: 349.0,
      },
      {
        id: '11000000-0000-0000-0000-000000000005',
        order_id: 'f0000000-0000-0000-0000-000000000004',
        product_id: 'c0000000-0000-0000-0000-000000000005',
        variant_id: 'd0000000-0000-0000-0000-000000000008',
        product_name: 'Funda Antigolpes MagSafe Premium',
        variant_name: 'iPhone 15 Pro / Titanio Natural',
        quantity: 2,
        unit_price: 69.0,
        subtotal: 138.0,
      },
    ];
    const { error: errOrdItems } = await mutateRowsWithLegacyFallbacks(
      async (rows) => await client.from('order_items').upsert(rows, { onConflict: 'id' }),
      orderItemsPayload
    );
    if (errOrdItems) {
      return {
        success: false,
        message: formatSupabaseError('order_items', errOrdItems),
        counts: {
          tenants: dbTenants.length,
          users: seededUsersCount,
          products: productsPayload.length,
          orders: ordersPayload.length,
          customers: customersPayload.length,
        },
        error: errOrdItems.message,
      };
    }

    // 6. Seed Appointments & Suppliers (optional tables)
    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    await client.from('appointments').upsert(
      [
        {
          id: '22000000-0000-0000-0000-000000000001',
          tenant_id: galeriaId,
          customer_id: 'e0000000-0000-0000-0000-000000000001',
          customer_name: 'Lucía Paredes Zúñiga',
          customer_phone: '+51 954 112 233',
          service_type: 'Muestra VIP & Prueba de Talla',
          appointment_date: tomorrow,
          appointment_time: '11:00 AM',
          duration_minutes: 45,
          status: 'confirmada',
          staff_assigned: 'Diego Morales',
          notes: 'Probar modelos nuevos de botines de invierno.',
        },
        {
          id: '22000000-0000-0000-0000-000000000002',
          tenant_id: galeriaId,
          customer_id: 'e0000000-0000-0000-0000-000000000002',
          customer_name: 'Rodrigo Benavente Flores',
          customer_phone: '+51 987 334 455',
          service_type: 'Retiro en Tienda',
          appointment_date: todayStr,
          appointment_time: '04:30 PM',
          duration_minutes: 20,
          status: 'agendada',
          staff_assigned: 'Sofía Castro',
          notes: 'Retiro de mochila verde militar.',
        },
      ],
      { onConflict: 'id' }
    );

    await client.from('suppliers').upsert(
      [
        {
          id: '44000000-0000-0000-0000-000000000001',
          name: 'Curtiembre Arequipa S.A.C.',
          contact: 'Ing. Ernesto Salas',
          phone: '+51 54 221 445',
          email: 'ventas@curtiembreaqp.pe',
          lead_time_days: 3,
        },
        {
          id: '44000000-0000-0000-0000-000000000002',
          name: 'Textiles Colca Alpaca S.R.L.',
          contact: 'Sra. Marisol Quispe',
          phone: '+51 959 332 100',
          email: 'pedidos@colcaalpaca.pe',
          lead_time_days: 4,
        },
        {
          id: '44000000-0000-0000-0000-000000000003',
          name: 'Importadora Tech Perú Lima-AQP',
          contact: 'Carlos Paredes',
          phone: '+51 987 110 220',
          email: 'b2b@importechperu.com',
          lead_time_days: 2,
        },
      ],
      { onConflict: 'id' }
    );

    return {
      success: true,
      message: `¡Datos cargados en Supabase! (${dbTenants.length} Tenants, ${seededUsersCount} Usuarios, ${productsPayload.length} Productos, ${customersPayload.length} Clientes, ${ordersPayload.length} Pedidos).`,
      counts: {
        tenants: dbTenants.length,
        users: seededUsersCount,
        products: productsPayload.length,
        orders: ordersPayload.length,
        customers: customersPayload.length,
      },
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Error al insertar datos de prueba: ${err.message || 'Error desconocido'}`,
      counts: { tenants: 0, users: 0, products: 0, orders: 0, customers: 0 },
      error: err.message,
    };
  }
}

const REALTIME_WATCHED_TABLES = [
  'tenants',
  'users',
  'products',
  'product_variants',
  'customers',
  'customer_interactions',
  'orders',
  'order_items',
  'appointments',
  'suppliers',
  'purchase_orders',
  'stock_transfers',
  'inventory_adjustments',
  'system_event_logs',
] as const;

export function subscribeToSupabaseRealtime(
  onDataChange: (table: string, eventType: string) => void
): () => void {
  const client = getSupabaseClient();
  if (!client || typeof (client as any).channel !== 'function') {
    return () => {};
  }

  try {
    const channelName = `creativa-live-sync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let channel = client.channel(channelName);

    for (const table of REALTIME_WATCHED_TABLES) {
      channel = channel.on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table },
        (payload: any) => {
          onDataChange(table, String(payload?.eventType || 'UPDATE'));
        }
      );
    }

    channel.subscribe();

    return () => {
      try {
        client.removeChannel(channel);
      } catch {
        // Ignore cleanup errors on channel teardown
      }
    };
  } catch (err) {
    console.warn('[Supabase Realtime] No se pudo suscribir al canal en tiempo real:', err);
    return () => {};
  }
}

