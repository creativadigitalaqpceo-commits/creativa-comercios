import React, { useState, useEffect } from 'react';
import { useSaas } from '../../context/SaasContext';
import {
  Order,
  OrderStatus,
  OFFICIAL_WHATSAPP_DISPLAY,
  OFFICIAL_WHATSAPP_INTL,
  OFFICIAL_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
} from '../../types/saas';
import {
  Plus,
  CheckCircle,
  Truck,
  XCircle,
  Clock,
  MessageSquare,
  Filter,
  Pencil,
  Trash2,
  MessageCircle,
  X,
  Calendar,
} from 'lucide-react';

interface EditableOrderItem {
  productId: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
}

export const OrdersModule: React.FC = () => {
  const {
    orders,
    products,
    activeTenant,
    createOrder,
    updateOrderStatus,
    updateOrder,
    deleteOrder,
    hasPermission,
  } = useSaas();

  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [showNewOrderModal, setShowNewOrderModal] = useState(false);

  // Inline confirmation states (no window.confirm in iframe)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // New order form
  const [customerName, setCustomerName] = useState('Mariana Gómez');
  const [customerPhone, setCustomerPhone] = useState('+51 966 234 890');
  const [channel, setChannel] = useState<'WhatsApp' | 'CatalogoWeb' | 'TiendaFisica'>('WhatsApp');
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || '');
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    products[0]?.variants[0]?.id || ''
  );
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('Envío express a Miraflores');

  // Edit order modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editChannel, setEditChannel] = useState<'WhatsApp' | 'CatalogoWeb' | 'TiendaFisica'>('WhatsApp');
  const [editStatus, setEditStatus] = useState<OrderStatus>('creado');
  const [editDeliveryDate, setEditDeliveryDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editItems, setEditItems] = useState<EditableOrderItem[]>([]);

  useEffect(() => {
    if (products.length === 0) return;
    const currentProd = products.find((p) => p.id === selectedProductId);
    if (!currentProd) {
      setSelectedProductId(products[0].id);
      setSelectedVariantId(products[0].variants[0]?.id || '');
    } else if (!currentProd.variants.some((v) => v.id === selectedVariantId)) {
      setSelectedVariantId(currentProd.variants[0]?.id || '');
    }
  }, [products, selectedProductId, selectedVariantId]);

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === 'todos') return true;
    return o.status === statusFilter;
  });

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const prod = products.find((p) => p.id === productId);
    if (prod && prod.variants.length > 0) {
      setSelectedVariantId(prod.variants[0].id);
    }
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    createOrder({
      customerName,
      customerPhone,
      channel,
      items: [{ productId: selectedProductId, variantId: selectedVariantId, quantity: Number(quantity) }],
      notes,
    });
    setShowNewOrderModal(false);
  };

  const openEditModal = (order: Order) => {
    setConfirmCancelId(null);
    setConfirmDeleteId(null);
    setEditingOrder(order);
    setEditCustomerName(order.customerName);
    setEditCustomerPhone(order.customerPhone);
    setEditChannel(order.channel);
    setEditStatus(order.status);
    setEditDeliveryDate(order.deliveryDate ? String(order.deliveryDate).slice(0, 10) : '');
    setEditNotes(order.notes || '');
    setEditItems(
      order.items.length > 0
        ? order.items.map((it) => ({
            productId: it.productId,
            variantId: it.variantId,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          }))
        : products[0] && products[0].variants[0]
        ? [
            {
              productId: products[0].id,
              variantId: products[0].variants[0].id,
              quantity: 1,
              unitPrice: products[0].variants[0].price,
            },
          ]
        : []
    );
  };

  const handleEditItemProductChange = (idx: number, newProductId: string) => {
    const prod = products.find((p) => p.id === newProductId);
    const firstVariant = prod?.variants[0];
    setEditItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              productId: newProductId,
              variantId: firstVariant?.id || '',
              unitPrice: firstVariant?.price ?? it.unitPrice,
            }
          : it
      )
    );
  };

  const handleEditItemVariantChange = (idx: number, newVariantId: string) => {
    const item = editItems[idx];
    const prod = products.find((p) => p.id === item?.productId);
    const variant = prod?.variants.find((v) => v.id === newVariantId);
    setEditItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              variantId: newVariantId,
              unitPrice: variant?.price ?? it.unitPrice,
            }
          : it
      )
    );
  };

  const handleEditItemField = (idx: number, field: 'quantity' | 'unitPrice', value: number) => {
    setEditItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              [field]: field === 'quantity' ? Math.max(1, Math.round(value || 1)) : Math.max(0, value || 0),
            }
          : it
      )
    );
  };

  const handleAddEditItem = () => {
    const firstProd = products[0];
    const firstVar = firstProd?.variants[0];
    if (!firstProd || !firstVar) return;
    setEditItems((prev) => [
      ...prev,
      {
        productId: firstProd.id,
        variantId: firstVar.id,
        quantity: 1,
        unitPrice: firstVar.price,
      },
    ]);
  };

  const handleRemoveEditItem = (idx: number) => {
    if (editItems.length <= 1) return;
    setEditItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveEditedOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    updateOrder(editingOrder.id, {
      customerName: editCustomerName,
      customerPhone: editCustomerPhone,
      channel: editChannel,
      status: editStatus,
      deliveryDate: editDeliveryDate || undefined,
      notes: editNotes,
      items: editItems,
    });
    setEditingOrder(null);
  };

  const editModalTotal = editItems.reduce((sum, it) => sum + Number(it.quantity || 1) * Number(it.unitPrice || 0), 0);

  const statusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'creado':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>Creado (Pendiente)</span>
          </span>
        );
      case 'confirmado':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200 flex items-center space-x-1">
            <CheckCircle className="w-3 h-3" />
            <span>Confirmado / Preparando</span>
          </span>
        );
      case 'entregado':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center space-x-1">
            <Truck className="w-3 h-3" />
            <span>Entregado / Completado</span>
          </span>
        );
      case 'cancelado':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200 flex items-center space-x-1">
            <XCircle className="w-3 h-3" />
            <span>Cancelado</span>
          </span>
        );
    }
  };

  const canManageOrders = hasPermission('gestionar_pedidos');

  return (
    <div className="space-y-6">
      {/* Module Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl">🛒</span>
            <h1 className="text-xl font-bold text-slate-900">Módulo de Pedidos & Checkout</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Escritura Crítica + Event Bus
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Modifica, confirma, cancela o elimina pedidos sincronizados con Almacén, CRM y WhatsApp en tiempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={buildWhatsAppUrl(
              `Hola ${activeTenant.name}, consulta de pedidos desde Creativa Comercios.`,
              OFFICIAL_WHATSAPP_INTL
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-2 rounded-xl text-xs font-semibold transition"
            title={`WhatsApp Oficial: ${OFFICIAL_WHATSAPP_DISPLAY}`}
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>WhatsApp: {OFFICIAL_WHATSAPP_NUMBER}</span>
          </a>

          {canManageOrders && (
            <button
              onClick={() => setShowNewOrderModal(true)}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Pedido / WhatsApp</span>
            </button>
          )}
        </div>
      </div>

      {/* Pipeline Status Filter Bar */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1">
        <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        {['todos', 'creado', 'confirmado', 'entregado', 'cancelado'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize whitespace-nowrap transition cursor-pointer ${
              statusFilter === st
                ? 'bg-slate-900 text-white font-semibold shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st === 'todos' ? `Todos (${orders.length})` : `${st} (${orders.filter((o) => o.status === st).length})`}
          </button>
        ))}
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filteredOrders.length === 0 ? (
          <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 text-slate-400 text-xs">
            No hay pedidos en este estado.
          </div>
        ) : (
          filteredOrders.map((order) => {
            const orderWhatsappSummary = `Hola ${order.customerName}, te escribimos de ${activeTenant.name} sobre tu pedido ${order.orderNumber} (Estado: ${order.status.toUpperCase()}, Total: S/ ${order.total.toFixed(2)}).`;
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs hover:border-indigo-200 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
                  <div className="flex items-center space-x-3">
                    <span className="font-mono font-bold text-sm text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                      {order.orderNumber}
                    </span>
                    <div>
                      <div className="font-semibold text-slate-900 text-xs flex flex-wrap items-center gap-1.5">
                        <span>{order.customerName}</span>
                        <span className="text-[10px] text-slate-400">({order.customerPhone || OFFICIAL_WHATSAPP_DISPLAY})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center text-emerald-600 font-medium">
                          <MessageSquare className="w-3 h-3 mr-1" />
                          {order.channel}
                        </span>
                        <span>•</span>
                        <span>{new Date(order.createdAt).toLocaleString()}</span>
                        {order.deliveryDate && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center text-indigo-600 font-medium">
                              <Calendar className="w-3 h-3 mr-1" />
                              Entrega: {String(order.deliveryDate).slice(0, 10)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <span className="text-base font-extrabold text-slate-900">S/ {order.total.toFixed(2)}</span>
                      <div className="text-[10px] text-slate-400">Total con impuestos</div>
                    </div>
                    <div>{statusBadge(order.status)}</div>
                  </div>
                </div>

                {/* Items Breakdown */}
                <div className="py-3 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Detalle de Artículos:
                  </div>
                  {order.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl text-xs"
                    >
                      <div>
                        <span className="font-medium text-slate-900">{item.productName}</span>
                        <span className="text-slate-500 text-[11px] ml-2 font-mono">({item.variantName})</span>
                      </div>
                      <div className="text-right font-medium text-slate-700">
                        {item.quantity} x S/ {item.unitPrice.toFixed(2)} ={' '}
                        <span className="font-bold text-slate-900">S/ {item.subtotal.toFixed(2)}</span>
                      </div>
                    </div>
                  ))}
                  {order.notes && (
                    <div className="text-xs text-slate-500 italic bg-amber-50/60 p-2 rounded-lg border border-amber-100">
                      Nota: {order.notes}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-[11px] text-slate-400">
                    {order.status === 'creado' && 'Almacén tiene stock reservado. Pendiente confirmar pago.'}
                    {order.status === 'confirmado' && 'Stock reservado. Listo para despacho o entrega al cliente.'}
                    {order.status === 'entregado' && 'Stock deducido definitivamente. LTV actualizado en CRM.'}
                    {order.status === 'cancelado' && 'Stock reservado liberado automáticamente.'}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Direct WhatsApp notification */}
                    <a
                      href={buildWhatsAppUrl(orderWhatsappSummary, order.customerPhone || OFFICIAL_WHATSAPP_INTL)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold flex items-center space-x-1 transition"
                      title="Abrir WhatsApp con resumen del pedido"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>

                    {canManageOrders && (
                      <>
                        {/* Confirmar / Entregar */}
                        {order.status === 'creado' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'confirmado')}
                            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold shadow-xs flex items-center space-x-1 transition cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Confirmar Pedido</span>
                          </button>
                        )}

                        {order.status === 'confirmado' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'entregado')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs flex items-center space-x-1 transition cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Marcar como Entregado</span>
                          </button>
                        )}

                        {/* Modificar Pedido */}
                        <button
                          onClick={() => openEditModal(order)}
                          className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold flex items-center space-x-1 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Modificar</span>
                        </button>

                        {/* Cancelar Pedido (disponible en creado y confirmado) */}
                        {(order.status === 'creado' || order.status === 'confirmado') && (
                          confirmCancelId === order.id ? (
                            <div className="flex items-center space-x-1 bg-amber-50 border border-amber-200 px-2 py-1 rounded-xl">
                              <span className="text-[11px] font-semibold text-amber-800 mr-1">¿Cancelar?</span>
                              <button
                                onClick={() => {
                                  updateOrderStatus(order.id, 'cancelado');
                                  setConfirmCancelId(null);
                                }}
                                className="px-2 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                              >
                                Sí, cancelar
                              </button>
                              <button
                                onClick={() => setConfirmCancelId(null)}
                                className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setConfirmDeleteId(null);
                                setConfirmCancelId(order.id);
                              }}
                              className="px-3 py-1.5 rounded-xl border border-amber-200 text-amber-700 hover:bg-amber-50 font-semibold flex items-center space-x-1 transition cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancelar</span>
                            </button>
                          )
                        )}

                        {/* Eliminar Pedido */}
                        {confirmDeleteId === order.id ? (
                          <div className="flex items-center space-x-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-xl">
                            <span className="text-[11px] font-semibold text-rose-800 mr-1">¿Eliminar?</span>
                            <button
                              onClick={() => {
                                deleteOrder(order.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Sí, eliminar
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setConfirmCancelId(null);
                              setConfirmDeleteId(order.id);
                            }}
                            className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold flex items-center space-x-1 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Order Modal */}
      {showNewOrderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Registrar Nuevo Pedido (WhatsApp / Tienda)</h2>
              <button
                onClick={() => setShowNewOrderModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nombre del Cliente</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Teléfono (WhatsApp)</label>
                  <input
                    type="text"
                    required
                    placeholder={OFFICIAL_WHATSAPP_NUMBER}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Canal de Entrada</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['WhatsApp', 'CatalogoWeb', 'TiendaFisica'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        channel === ch
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Seleccionar Producto</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} - S/ {p.basePrice.toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Variante</label>
                  <select
                    value={selectedVariantId}
                    onChange={(e) => setSelectedVariantId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    {products
                      .find((p) => p.id === selectedProductId)
                      ?.variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} (S/ {v.price}) - Disp: {v.stockActual - v.stockReservado}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cantidad</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notas de Despacho</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-900 text-[11px] flex items-center justify-between gap-2">
                <span>
                  Línea oficial de pedidos WhatsApp: <strong>{OFFICIAL_WHATSAPP_DISPLAY}</strong>
                </span>
                <a
                  href={buildWhatsAppUrl(
                    `Nuevo pedido de ${customerName} (${customerPhone})`,
                    OFFICIAL_WHATSAPP_INTL
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-emerald-700 underline shrink-0"
                >
                  Abrir WhatsApp
                </a>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrderModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs cursor-pointer"
                >
                  Crear Pedido
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Modificar Pedido <span className="font-mono text-indigo-600">{editingOrder.orderNumber}</span>
                </h2>
                <p className="text-[11px] text-slate-500">
                  Los cambios se guardan en Supabase y concilian automáticamente el stock reservado.
                </p>
              </div>
              <button
                onClick={() => setEditingOrder(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedOrder} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nombre del Cliente</label>
                  <input
                    type="text"
                    required
                    value={editCustomerName}
                    onChange={(e) => setEditCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Teléfono (WhatsApp)</label>
                  <input
                    type="text"
                    required
                    value={editCustomerPhone}
                    onChange={(e) => setEditCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Canal</label>
                  <select
                    value={editChannel}
                    onChange={(e) => setEditChannel(e.target.value as Order['channel'])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="CatalogoWeb">CatalogoWeb</option>
                    <option value="TiendaFisica">TiendaFisica</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Estado del Pedido</label>
                  <select
                    value={editStatus}
                    disabled={editingOrder.status === 'entregado'}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="creado">Creado (Pendiente)</option>
                    <option value="confirmado">Confirmado / Preparando</option>
                    <option value="entregado">Entregado / Completado</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha de Entrega</label>
                  <input
                    type="date"
                    value={editDeliveryDate}
                    onChange={(e) => setEditDeliveryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {/* Editable Line Items */}
              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50/70">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Artículos del Pedido</span>
                  {editingOrder.status !== 'entregado' && products.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddEditItem}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center space-x-1 text-[11px] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Agregar Artículo</span>
                    </button>
                  )}
                </div>

                {editingOrder.status === 'entregado' ? (
                  <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                    Este pedido ya fue entregado y su stock definitivo fue descontado; puedes actualizar cliente, canal, fecha de entrega o notas.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {editItems.map((item, idx) => {
                      const matchedProd = products.find((p) => p.id === item.productId);
                      const variantsList = matchedProd?.variants || [];
                      const itemSub = Number(item.quantity || 1) * Number(item.unitPrice || 0);
                      return (
                        <div
                          key={idx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-white p-2.5 rounded-xl border border-slate-200"
                        >
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Producto</label>
                            <select
                              value={item.productId}
                              onChange={(e) => handleEditItemProductChange(idx, e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            >
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Variante</label>
                            <select
                              value={item.variantId}
                              onChange={(e) => handleEditItemVariantChange(idx, e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            >
                              {variantsList.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name} (Disp: {v.stockActual - v.stockReservado})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Cant.</label>
                            <input
                              type="number"
                              min="1"
                              max="999"
                              value={item.quantity}
                              onChange={(e) => handleEditItemField(idx, 'quantity', Number(e.target.value))}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">P. Unit (S/)</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) => handleEditItemField(idx, 'unitPrice', Number(e.target.value))}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>

                          <div className="sm:col-span-1 flex items-center justify-between sm:justify-end gap-2">
                            <span className="sm:hidden text-[11px] font-bold text-slate-700">
                              S/ {itemSub.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              disabled={editItems.length <= 1}
                              onClick={() => handleRemoveEditItem(idx)}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                              title="Quitar artículo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                  <span className="text-slate-500 font-medium">Total Recalculado:</span>
                  <span className="text-base font-black text-slate-900">
                    S/ {(editingOrder.status === 'entregado' ? editingOrder.total : editModalTotal).toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notas de Despacho</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  placeholder="Dirección, horario o detalle de entrega..."
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
