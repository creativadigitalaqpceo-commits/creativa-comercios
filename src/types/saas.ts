export type Role = 'super_admin' | 'tenant_owner' | 'tenant_admin' | 'employee';

export type PlanType = 'basico' | 'pro' | 'premium' | 'business';

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  businessType: string;
  phone: string;
  email: string;
  logo: string;
  plan: PlanType;
  monthlyFee: number;
  currency: string;
  resourceUsagePercent: number;
  activeUsers: number;
  createdAt: string;
  // Ubicación Geográfica Arequipa, Perú & Zona Horaria Lima
  city: string;
  department: string;
  country: string;
  address: string;
  timezone: string;
}

export interface User {
  id: string;
  tenantId: string;
  username: string;
  password?: string;
  name: string;
  email: string;
  role: Role;
  roleType: 'superusuario' | 'admin' | 'vendedor';
  roleTitle: string;
  avatar: string;
  location?: string;
}

// 1. CATÁLOGO
export interface ProductVariant {
  id: string;
  sku: string;
  name: string; // e.g. "Negra / Mate", "Roja / Brillante"
  price: number;
  cost: number;
  stockActual: number;
  stockReservado: number;
  puntoReorden: number;
  location: string;
}

export interface Product {
  id: string;
  tenantId: string;
  name: string;
  category: string;
  description: string;
  image: string; // primary photo
  images: string[]; // 2 photos per product: [Foto Principal, Foto Secundaria / Detalle]
  basePrice: number;
  variants: ProductVariant[];
  viewsCount: number;
  salesCount: number;
  featured?: boolean;
}

export const OFFICIAL_WHATSAPP_NUMBER = '983844572';
export const OFFICIAL_WHATSAPP_INTL = '51983844572';
export const OFFICIAL_WHATSAPP_DISPLAY = '+51 983 844 572';

export function buildWhatsAppUrl(message?: string, rawPhone?: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  let target = OFFICIAL_WHATSAPP_INTL;
  if (digits.length >= 9) {
    target = digits.startsWith('51') && digits.length >= 11 ? digits : `51${digits.slice(-9)}`;
  }
  return message ? `https://wa.me/${target}?text=${encodeURIComponent(message)}` : `https://wa.me/${target}`;
}

// 2. PEDIDOS
export type OrderStatus = 'creado' | 'confirmado' | 'entregado' | 'cancelado';

export interface OrderItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Order {
  id: string;
  tenantId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  channel: 'WhatsApp' | 'CatalogoWeb' | 'TiendaFisica';
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  notes?: string;
  deliveryDate?: string;
}

// 3. CRM
export type CustomerSegment = 'Nuevo' | 'Recurrente' | 'VIP' | 'En Riesgo';

export interface CustomerInteraction {
  id: string;
  customerId: string;
  tenantId: string;
  type: 'consulta' | 'venta' | 'cita' | 'reclamo' | 'whatsapp';
  title: string;
  description: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  email: string;
  source: 'WhatsApp' | 'Catálogo' | 'Local' | 'Instagram';
  segment: CustomerSegment;
  tags: string[];
  totalOrders: number;
  totalSpent: number;
  lastPurchaseDate?: string;
  createdAt: string;
}

// 4. AGENDA
export type AppointmentStatus = 'agendada' | 'confirmada' | 'realizada' | 'no_show' | 'cancelada';

export interface Appointment {
  id: string;
  tenantId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceType: string; // e.g. "Asesoría de Estilo", "Retiro en Tienda", "Muestra VIP"
  date: string;
  time: string;
  durationMinutes: number;
  status: AppointmentStatus;
  staffAssigned: string;
  notes?: string;
  linkedOrderId?: string;
}

// 5. ALMACÉN
export interface WarehouseLocation {
  id: string;
  name: string;
  code: string;
  type: 'tienda' | 'deposito' | 'transito';
}

export interface PurchaseOrderItem {
  variantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
}

export interface PurchaseOrder {
  id: string;
  tenantId: string;
  ocNumber: string;
  supplierId: string;
  supplierName: string;
  status: 'borrador' | 'enviada' | 'recibida' | 'cancelada';
  items: PurchaseOrderItem[];
  total: number;
  createdAt: string;
  receivedAt?: string;
}

export interface StockTransfer {
  id: string;
  tenantId: string;
  code: string;
  originLocation: string;
  destinationLocation: string;
  variantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  status: 'pendiente' | 'en_transito' | 'completada';
  createdAt: string;
}

export interface InventoryAdjustment {
  id: string;
  tenantId: string;
  code: string;
  variantId: string;
  productName: string;
  variantName: string;
  systemStock: number;
  physicalStock: number;
  difference: number;
  reason: 'merma' | 'conteo_fisico' | 'danio' | 'devolucion';
  valueImpact: number;
  status: 'pendiente' | 'aprobado' | 'rechazado';
  createdAt: string;
  approvedBy?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  leadTimeDays: number;
}

// 6. ANÁLISIS
export interface DailyMetric {
  date: string;
  revenue: number;
  ordersCount: number;
  averageTicket: number;
  newCustomers: number;
  appointmentsCount: number;
}

export interface SystemAlert {
  id: string;
  tenantId: string;
  type: 'stock_bajo' | 'meta_cumplida' | 'no_show_alto' | 'alta_demanda' | 'discrepancia_inventario';
  severity: 'baja' | 'media' | 'alta' | 'critica';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

// EVENT BUS (Redis Streams architecture)
export type EventType =
  // Catálogo
  | 'catalogo.producto.creado'
  | 'catalogo.producto.actualizado'
  | 'catalogo.producto.eliminado'
  | 'catalogo.producto.visto'
  | 'catalogo.producto.agregado_carrito'
  | 'catalogo.stock.agotado'
  // Pedidos
  | 'pedido.creado'
  | 'pedido.stock.reservado'
  | 'pedido.confirmado'
  | 'pedido.actualizado'
  | 'pedido.entregado'
  | 'pedido.cancelado'
  | 'pedido.eliminado'
  // CRM
  | 'crm.cliente.creado'
  | 'crm.cliente.actualizado'
  | 'crm.cliente.segmento_cambiado'
  // Agenda
  | 'agenda.cita.creada'
  | 'agenda.cita.confirmada'
  | 'agenda.cita.cancelada'
  | 'agenda.cita.realizada'
  | 'agenda.cita.no_show'
  // Almacén
  | 'almacen.orden_compra.creada'
  | 'almacen.orden_compra.recibida'
  | 'almacen.stock.bajo'
  | 'almacen.stock.cero'
  | 'almacen.transferencia.creada'
  | 'almacen.ajuste.aprobado'
  | 'almacen.stock.actualizado'
  // Análisis
  | 'analisis.meta.cumplida'
  | 'analisis.alerta.generada'
  // Sistema / Multi-Tenancy & Usuarios (Super Admin)
  | 'sistema.tenant.creado'
  | 'sistema.tenant.actualizado'
  | 'sistema.tenant.eliminado'
  | 'sistema.suscripcion.actualizada'
  | 'sistema.usuario.creado'
  | 'sistema.usuario.actualizado'
  | 'sistema.usuario.eliminado';

export interface BusEvent {
  id: string;
  type: EventType;
  producer: 'catalogo' | 'pedidos' | 'crm' | 'agenda' | 'almacen' | 'analisis' | 'sistema';
  consumers: string[];
  payload: Record<string, any>;
  metadata: {
    timestamp: string;
    tenant_id: string;
    user_id?: string;
    ip?: string;
    streamId?: string;
  };
  status: 'procesado' | 'en_cola' | 'dlq';
}
