import React, { useState, useEffect } from 'react';
import { useSaas } from '../../context/SaasContext';
import {
  Factory,
  Boxes,
  FileText,
  ArrowRightLeft,
  SlidersHorizontal,
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ArrowUpRight,
  PackageCheck,
  Building,
  Truck,
  RotateCcw,
  MapPin,
  Settings,
  Layers,
} from 'lucide-react';

interface AdjustingVariantState {
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  currentStock: number;
  currentReserved: number;
  currentReorder: number;
  location: string;
}

export const AlmacenModule: React.FC = () => {
  const {
    products,
    suppliers,
    purchaseOrders,
    transfers,
    adjustments,
    createPurchaseOrder,
    receivePurchaseOrder,
    createStockTransfer,
    createInventoryAdjustment,
    approveInventoryAdjustment,
    updateVariantStock,
    updateVariantDetails,
    hasPermission,
    currentUser,
  } = useSaas();

  const [activeTab, setActiveTab] = useState<'stock' | 'oc' | 'transferencias' | 'ajustes' | 'proveedores'>('stock');

  // Modals
  const [showNewOcModal, setShowNewOcModal] = useState(false);
  const [showNewTransferModal, setShowNewTransferModal] = useState(false);
  const [showNewAdjustmentModal, setShowNewAdjustmentModal] = useState(false);

  // Quick Stock Adjustment Modal State (Admin)
  const [adjustingVariant, setAdjustingVariant] = useState<AdjustingVariantState | null>(null);
  const [modalNewStock, setModalNewStock] = useState<number>(0);
  const [modalReorder, setModalReorder] = useState<number>(0);
  const [modalLocation, setModalLocation] = useState<string>('');
  const [modalReason, setModalReason] = useState<string>('Ajuste directo de Administrador');
  const [modalNotes, setModalNotes] = useState<string>('');

  // New OC form
  const [selectedSupplierId, setSelectedSupplierId] = useState(suppliers[0]?.id || '');
  const [selectedVariantForOc, setSelectedVariantForOc] = useState(
    products[0]?.variants[0]?.id || ''
  );
  const [ocQuantity, setOcQuantity] = useState(30);

  // New Transfer form
  const [transVariantId, setTransVariantId] = useState(products[0]?.variants[0]?.id || '');
  const [originLoc, setOriginLoc] = useState('Almacén Central Mercaderes (Arequipa)');
  const [destLoc, setDestLoc] = useState('Tienda Mall Plaza Cayma (Arequipa)');
  const [transQty, setTransQty] = useState(10);

  // New Adjustment form (Audit workflow)
  const [adjVariantId, setAdjVariantId] = useState(products[0]?.variants[0]?.id || '');
  const [physicalStock, setPhysicalStock] = useState(10);
  const [adjReason, setAdjReason] = useState<'merma' | 'conteo_fisico' | 'danio' | 'devolucion'>('conteo_fisico');

  useEffect(() => {
    if (!selectedSupplierId && suppliers.length > 0) {
      setSelectedSupplierId(suppliers[0].id);
    }
  }, [suppliers, selectedSupplierId]);

  useEffect(() => {
    const firstVarId = products[0]?.variants[0]?.id || '';
    if (firstVarId) {
      if (!selectedVariantForOc) setSelectedVariantForOc(firstVarId);
      if (!transVariantId) setTransVariantId(firstVarId);
      if (!adjVariantId) setAdjVariantId(firstVarId);
    }
  }, [products, selectedVariantForOc, transVariantId, adjVariantId]);

  const canManageAlmacen = hasPermission('gestionar_almacen');
  const canApproveAdjustments = hasPermission('ajustes_inventario');
  const canManageDirectStock = currentUser.role === 'tenant_admin' || currentUser.role === 'tenant_owner' || currentUser.role === 'super_admin';

  if (!canManageAlmacen) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-3">
        <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Acceso Restringido por RBAC</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          El rol actual (<span className="font-semibold text-slate-800">{currentUser.role}</span>) no tiene permisos
          para "Gestionar almacén". Ingresa con un usuario <span className="font-semibold text-indigo-600">Admin</span> o{' '}
          <span className="font-semibold text-indigo-600">Super Admin</span> en la pantalla de acceso.
        </p>
      </div>
    );
  }

  // Flatten all variants from products
  const allVariantsWithProduct = products.flatMap((p) =>
    p.variants.map((v) => ({
      ...v,
      productId: p.id,
      productName: p.name,
      category: p.category,
      availableStock: v.stockActual - v.stockReservado,
    }))
  );

  // Stock summary stats
  const totalPhysicalUnits = allVariantsWithProduct.reduce((sum, v) => sum + v.stockActual, 0);
  const totalReservedUnits = allVariantsWithProduct.reduce((sum, v) => sum + v.stockReservado, 0);
  const lowStockCount = allVariantsWithProduct.filter((v) => v.stockActual <= v.puntoReorden && v.availableStock > 0).length;
  const outOfStockCount = allVariantsWithProduct.filter((v) => v.availableStock <= 0).length;

  const handleOpenAdjustModal = (v: typeof allVariantsWithProduct[0]) => {
    setAdjustingVariant({
      productId: v.productId,
      variantId: v.id,
      productName: v.productName,
      variantName: v.name,
      sku: v.sku,
      currentStock: v.stockActual,
      currentReserved: v.stockReservado,
      currentReorder: v.puntoReorden,
      location: v.location,
    });
    setModalNewStock(v.stockActual);
    setModalReorder(v.puntoReorden);
    setModalLocation(v.location);
    setModalReason('Ajuste directo de Administrador');
    setModalNotes('');
  };

  const handleSaveStockAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingVariant) return;

    const finalReason = modalNotes ? `${modalReason}: ${modalNotes}` : modalReason;
    updateVariantStock(adjustingVariant.productId, adjustingVariant.variantId, modalNewStock, finalReason);

    // If reorder or location was updated, update details
    if (modalReorder !== adjustingVariant.currentReorder || modalLocation !== adjustingVariant.location) {
      updateVariantDetails(adjustingVariant.productId, adjustingVariant.variantId, {
        puntoReorden: Number(modalReorder),
        location: modalLocation,
      });
    }

    setAdjustingVariant(null);
  };

  const handleQuickStep = (v: typeof allVariantsWithProduct[0], delta: number) => {
    const nextStock = Math.max(0, v.stockActual + delta);
    const reasonText = delta > 0 ? `Incremento rápido (+${delta} u.) por Admin` : `Disminución rápida (${delta} u.) por Admin`;
    updateVariantStock(v.productId, v.id, nextStock, reasonText);
  };

  const handleCreateOc = (e: React.FormEvent) => {
    e.preventDefault();
    createPurchaseOrder(selectedSupplierId, [{ variantId: selectedVariantForOc, quantity: Number(ocQuantity) }]);
    setShowNewOcModal(false);
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const v = allVariantsWithProduct.find((item) => item.id === transVariantId);
    createStockTransfer({
      originLocation: originLoc,
      destinationLocation: destLoc,
      variantId: transVariantId,
      productName: v?.productName || 'Producto',
      variantName: v?.name || 'Variante',
      quantity: Number(transQty),
    });
    setShowNewTransferModal(false);
  };

  const handleCreateAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const v = allVariantsWithProduct.find((item) => item.id === adjVariantId);
    if (!v) return;

    createInventoryAdjustment({
      variantId: adjVariantId,
      productName: v.productName,
      variantName: v.name,
      systemStock: v.stockActual,
      physicalStock: Number(physicalStock),
      reason: adjReason,
    });
    setShowNewAdjustmentModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">🏭</span>
            <h1 className="text-xl font-bold text-slate-900">Módulo de Almacén & Inventario</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center space-x-1">
              <MapPin className="w-3 h-3 text-emerald-600" />
              <span>Arequipa, Perú</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Gestión directa de stock para el Administrador, control por ubicación física, recepción de Órdenes de Compra y auditoría en tiempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'stock' && canManageDirectStock && (
            <button
              onClick={() => {
                if (allVariantsWithProduct.length > 0) {
                  handleOpenAdjustModal(allVariantsWithProduct[0]);
                }
              }}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Manejar / Ajustar Stock</span>
            </button>
          )}

          {activeTab === 'oc' && (
            <button
              onClick={() => setShowNewOcModal(true)}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Orden de Compra (OC)</span>
            </button>
          )}

          {activeTab === 'transferencias' && (
            <button
              onClick={() => setShowNewTransferModal(true)}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Transferencia</span>
            </button>
          )}

          {activeTab === 'ajustes' && (
            <button
              onClick={() => setShowNewAdjustmentModal(true)}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Reportar Auditoría Física</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('stock')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'stock'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Control de Stock ({allVariantsWithProduct.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('oc')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'oc'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Órdenes de Compra ({purchaseOrders.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('transferencias')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'transferencias'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          <span>Transferencias ({transfers.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ajustes')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'ajustes'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Auditorías & Discrepancias ({adjustments.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('proveedores')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'proveedores'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Proveedores ({suppliers.length})</span>
        </button>
      </div>

      {/* Tab 1: Stock Matrix with direct Admin management */}
      {activeTab === 'stock' && (
        <div className="space-y-4">
          {/* Warehouse KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Unidades Físicas</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{totalPhysicalUnits} u.</div>
              <div className="text-[10px] text-slate-400 mt-0.5">En inventario general</div>
            </div>
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-indigo-600 uppercase">Stock Reservado</div>
              <div className="text-xl font-bold text-indigo-700 mt-1">{totalReservedUnits} u.</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Pedidos pendientes</div>
            </div>
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-amber-600 uppercase">Bajo Stock</div>
              <div className="text-xl font-bold text-amber-700 mt-1">{lowStockCount} SKU</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Requieren reorden</div>
            </div>
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-rose-600 uppercase">Agotados</div>
              <div className="text-xl font-bold text-rose-700 mt-1">{outOfStockCount} SKU</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Sin stock disponible</div>
            </div>
          </div>

          {/* Admin Direct Stock Management Notice */}
          {canManageDirectStock && (
            <div className="bg-gradient-to-r from-indigo-50 to-sky-50 border border-indigo-100 p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-indigo-950">Manejo de Stock Activo para Administrador</div>
                  <div className="text-indigo-700 text-[11px]">
                    Puedes ajustar el stock físico directamente con los botones <span className="font-bold">[-] [+]</span> o abrir el panel completo con <span className="font-bold">[Ajustar]</span> para cambiar punto de reorden y ubicación física en Arequipa.
                  </div>
                </div>
              </div>
              <div className="shrink-0 flex items-center space-x-2 text-[11px] font-semibold text-slate-600">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Sincronización en tiempo real</span>
              </div>
            </div>
          )}

          {/* Stock Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-3.5">Producto & Variante</th>
                    <th className="p-3.5">SKU / Ubicación</th>
                    <th className="p-3.5 text-center">Físico</th>
                    <th className="p-3.5 text-center">Reservado</th>
                    <th className="p-3.5 text-center">Disponible</th>
                    <th className="p-3.5 text-center">Punto Reorden</th>
                    <th className="p-3.5 text-center">Estado</th>
                    {canManageDirectStock && (
                      <th className="p-3.5 text-center">Manejo de Stock (Admin)</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {allVariantsWithProduct.map((v) => {
                    const isLow = v.stockActual <= v.puntoReorden;
                    const isZero = v.availableStock <= 0;
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900">{v.productName}</div>
                          <div className="text-slate-500 text-[11px]">{v.name}</div>
                        </td>
                        <td className="p-3.5">
                          <div className="font-mono text-slate-700">{v.sku}</div>
                          <div className="text-[10px] text-slate-400 flex items-center space-x-1">
                            <MapPin className="w-2.5 h-2.5 text-slate-400" />
                            <span>{v.location}</span>
                          </div>
                        </td>
                        <td className="p-3.5 text-center font-bold text-slate-900">
                          {v.stockActual} u.
                        </td>
                        <td className="p-3.5 text-center">
                          {v.stockReservado > 0 ? (
                            <span className="text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-md">
                              {v.stockReservado} u.
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`font-extrabold px-2 py-0.5 rounded-md ${
                              isZero
                                ? 'bg-rose-100 text-rose-800'
                                : isLow
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {v.availableStock} u.
                          </span>
                        </td>
                        <td className="p-3.5 text-center text-slate-500 font-mono">
                          {v.puntoReorden} u.
                        </td>
                        <td className="p-3.5 text-center">
                          {isZero ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                              Agotado
                            </span>
                          ) : isLow ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 inline-flex items-center space-x-1">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              <span>Bajo Stock</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Óptimo
                            </span>
                          )}
                        </td>
                        {canManageDirectStock && (
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center space-x-1.5">
                              {/* Quick step decrement */}
                              <button
                                type="button"
                                title="Reducir 1 unidad de stock"
                                onClick={() => handleQuickStep(v, -1)}
                                disabled={v.stockActual <= 0}
                                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 transition"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>

                              {/* Quick step increment */}
                              <button
                                type="button"
                                title="Sumar 1 unidad de stock"
                                onClick={() => handleQuickStep(v, 1)}
                                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 text-slate-700 transition"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>

                              {/* Full modal adjustment */}
                              <button
                                type="button"
                                onClick={() => handleOpenAdjustModal(v)}
                                className="flex items-center space-x-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[11px] font-semibold border border-indigo-200 transition"
                                title="Modificar stock exacto, reorden y ubicación"
                              >
                                <SlidersHorizontal className="w-3 h-3" />
                                <span>Ajustar</span>
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Órdenes de Compra */}
      {activeTab === 'oc' && (
        <div className="space-y-3">
          {purchaseOrders.map((oc) => (
            <div
              key={oc.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-sm text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                    {oc.ocNumber}
                  </span>
                  <span className="font-bold text-slate-900 text-xs">{oc.supplierName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      oc.status === 'recibida'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {oc.status === 'recibida' ? 'Recibida en Almacén' : 'Enviada al Proveedor'}
                  </span>
                </div>

                <div className="mt-2 space-y-1">
                  {oc.items.map((it, i) => (
                    <div key={i} className="text-xs text-slate-600">
                      • {it.quantity} unidades de <strong className="text-slate-800">{it.productName}</strong> ({it.variantName}) @ S/ {it.unitCost} = S/ {it.subtotal}
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Emitida: {new Date(oc.createdAt).toLocaleDateString()}
                  {oc.receivedAt && ` • Recibida: ${new Date(oc.receivedAt).toLocaleDateString()}`}
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                <div className="text-right">
                  <div className="text-sm font-extrabold text-slate-900">S/ {oc.total.toFixed(2)}</div>
                  <div className="text-[10px] text-slate-400">Total Compra (PEN)</div>
                </div>

                {oc.status !== 'recibida' && (
                  <button
                    onClick={() => receivePurchaseOrder(oc.id)}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Recibir Mercadería (+Stock)</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Transferencias */}
      {activeTab === 'transferencias' && (
        <div className="space-y-3">
          {transfers.map((tr) => (
            <div
              key={tr.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between"
            >
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-xs bg-slate-100 px-2 py-0.5 rounded">
                    {tr.code}
                  </span>
                  <span className="font-semibold text-slate-900 text-xs">
                    {tr.quantity} u. de {tr.productName} ({tr.variantName})
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center space-x-2">
                  <span>{tr.originLocation}</span>
                  <span className="text-indigo-600 font-bold">➔</span>
                  <span className="text-slate-800 font-medium">{tr.destinationLocation}</span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                {tr.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Ajustes de Inventario */}
      {activeTab === 'ajustes' && (
        <div className="space-y-3">
          {!canApproveAdjustments && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                Nota RBAC: Solo los roles <strong>Tenant Admin</strong>, <strong>Tenant Owner</strong> y <strong>Super Admin</strong> pueden
                aprobar auditorías físicas de inventario.
              </span>
            </div>
          )}

          {adjustments.map((adj) => (
            <div
              key={adj.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-xs bg-slate-100 px-2 py-0.5 rounded">
                    {adj.code}
                  </span>
                  <span className="font-semibold text-slate-900 text-xs">
                    {adj.productName} ({adj.variantName})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      adj.status === 'aprobado'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {adj.status}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center space-x-3">
                  <span>Sistema: {adj.systemStock} u.</span>
                  <span>Físico auditado: <strong className="text-slate-900">{adj.physicalStock} u.</strong></span>
                  <span
                    className={`font-bold ${
                      adj.difference < 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    Diferencia: {adj.difference > 0 ? `+${adj.difference}` : adj.difference} u.
                  </span>
                  <span>Motivo: <span className="capitalize">{adj.reason}</span></span>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className="text-right">
                  <div
                    className={`text-xs font-extrabold ${
                      adj.valueImpact < 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    Impacto: S/ {adj.valueImpact.toFixed(2)}
                  </div>
                  {adj.approvedBy && (
                    <div className="text-[10px] text-slate-400">Por: {adj.approvedBy}</div>
                  )}
                </div>

                {adj.status === 'pendiente' && canApproveAdjustments && (
                  <button
                    onClick={() => approveInventoryAdjustment(adj.id)}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
                  >
                    Aprobar Ajuste
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Proveedores */}
      {activeTab === 'proveedores' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {suppliers.length === 0 ? (
            <div className="col-span-full bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
              No hay proveedores registrados en Supabase para tu proyecto.
            </div>
          ) : (
            suppliers.map((sup) => (
              <div key={sup.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                <h3 className="font-bold text-slate-900 text-sm">{sup.name}</h3>
                <div className="text-xs text-slate-500 mt-1 space-y-1">
                  <div>Contacto: {sup.contact}</div>
                  <div>Teléfono: {sup.phone}</div>
                  <div>Email: {sup.email}</div>
                  <div className="text-indigo-600 font-semibold pt-1">
                    Tiempo de entrega estimado: {sup.leadTimeDays} días
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL: Direct Stock & Variant Management for Admin */}
      {adjustingVariant && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Manejo de Stock del Almacén</h2>
                <p className="text-xs text-slate-500">Ajuste de inventario en tiempo real para Administrador</p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingVariant(null)}
                className="text-slate-400 hover:text-slate-700 text-lg leading-none p-1"
              >
                ✕
              </button>
            </div>

            {/* Product & Variant Banner */}
            <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Artículo Seleccionado</span>
                  <div className="font-bold text-slate-900 text-sm">{adjustingVariant.productName}</div>
                  <div className="text-xs text-slate-600">{adjustingVariant.variantName}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold">
                    SKU: {adjustingVariant.sku}
                  </span>
                </div>
              </div>

              {/* Status pills */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-center">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-500">Físico Actual</div>
                  <div className="font-extrabold text-slate-900 text-sm">{adjustingVariant.currentStock} u.</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[10px] text-indigo-600">Reservado</div>
                  <div className="font-extrabold text-indigo-600 text-sm">{adjustingVariant.currentReserved} u.</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[10px] text-emerald-600">Nuevo Disponible</div>
                  <div className="font-extrabold text-emerald-700 text-sm">
                    {Math.max(0, modalNewStock - adjustingVariant.currentReserved)} u.
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveStockAdjustment} className="space-y-4 mt-4 text-xs">
              {/* Variant Selector if user wants to switch variant */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cambiar Artículo a Ajustar</label>
                <select
                  value={adjustingVariant.variantId}
                  onChange={(e) => {
                    const found = allVariantsWithProduct.find((v) => v.id === e.target.value);
                    if (found) handleOpenAdjustModal(found);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  {allVariantsWithProduct.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.productName} - {v.name} (Stock: {v.stockActual} u.)
                    </option>
                  ))}
                </select>
              </div>

              {/* Physical Stock Input with Quick Step Chips */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">Nuevo Stock Físico (Unidades en Almacén)</label>
                  <span className="text-[11px] font-bold text-indigo-600">
                    Diferencia: {modalNewStock - adjustingVariant.currentStock > 0 ? `+${modalNewStock - adjustingVariant.currentStock}` : modalNewStock - adjustingVariant.currentStock} u.
                  </span>
                </div>
                <input
                  type="number"
                  min="0"
                  value={modalNewStock}
                  onChange={(e) => setModalNewStock(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white"
                  required
                />

                {/* Quick adjustment buttons */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] text-slate-400 font-semibold mr-1">Rápido:</span>
                  <button
                    type="button"
                    onClick={() => setModalNewStock((prev) => Math.max(0, prev - 10))}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                  >
                    -10
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock((prev) => Math.max(0, prev - 5))}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                  >
                    -5
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock((prev) => Math.max(0, prev - 1))}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock((prev) => prev + 1)}
                    className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock((prev) => prev + 5)}
                    className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock((prev) => prev + 10)}
                    className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock(0)}
                    className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold"
                  >
                    Agotar (0)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalNewStock(adjustingVariant.currentStock)}
                    className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold flex items-center space-x-1"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Restaurar</span>
                  </button>
                </div>
              </div>

              {/* Punto de Reorden & Ubicación Física */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Punto de Reorden (Stock Mínimo)</label>
                  <input
                    type="number"
                    min="1"
                    value={modalReorder}
                    onChange={(e) => setModalReorder(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Alerta automática cuando stock ≤ {modalReorder}</p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ubicación Física en Almacén</label>
                  <input
                    type="text"
                    value={modalLocation}
                    onChange={(e) => setModalLocation(e.target.value)}
                    placeholder="Ej. Estante A-12 (Arequipa)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Ubicación física en Arequipa</p>
                </div>
              </div>

              {/* Reason for stock modification */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Motivo del Manejo / Ajuste</label>
                <select
                  value={modalReason}
                  onChange={(e) => setModalReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Ajuste directo de Administrador">Ajuste directo de Administrador</option>
                  <option value="Ingreso de mercadería local (Arequipa)">Ingreso de mercadería local (Arequipa)</option>
                  <option value="Conteo físico de almacén">Conteo físico de almacén</option>
                  <option value="Merma o rotura en tienda">Merma o rotura en tienda</option>
                  <option value="Devolución de cliente aprobada">Devolución de cliente aprobada</option>
                  <option value="Corrección de inventario por venta manual">Corrección de inventario por venta manual</option>
                </select>
              </div>

              {/* Notes */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Observaciones / Notas (Opcional)</label>
                <input
                  type="text"
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="Ej. Revisión trimestral en tienda Mercaderes"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAdjustingVariant(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs flex items-center space-x-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Guardar Nuevo Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New OC Modal */}
      {showNewOcModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Generar Orden de Compra (OC)</h2>
              <button onClick={() => setShowNewOcModal(false)} className="text-slate-400 hover:text-slate-700">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateOc} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Proveedor</label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.leadTimeDays} días entrega)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Artículo a Reabastecer</label>
                <select
                  value={selectedVariantForOc}
                  onChange={(e) => setSelectedVariantForOc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {allVariantsWithProduct.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.productName} - {v.name} (Stock: {v.stockActual}, Min: {v.puntoReorden})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cantidad de Reposición</label>
                <input
                  type="number"
                  min="5"
                  value={ocQuantity}
                  onChange={(e) => setOcQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOcModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
                >
                  Emitir Orden de Compra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Transfer Modal */}
      {showNewTransferModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Transferencia entre Sucursales (Arequipa)</h2>
              <button onClick={() => setShowNewTransferModal(false)} className="text-slate-400 hover:text-slate-700">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTransfer} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Origen</label>
                <input
                  type="text"
                  value={originLoc}
                  onChange={(e) => setOriginLoc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Destino</label>
                <input
                  type="text"
                  value={destLoc}
                  onChange={(e) => setDestLoc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Variante</label>
                <select
                  value={transVariantId}
                  onChange={(e) => setTransVariantId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {allVariantsWithProduct.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.productName} - {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cantidad a Transferir</label>
                <input
                  type="number"
                  min="1"
                  value={transQty}
                  onChange={(e) => setTransQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTransferModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                >
                  Registrar Movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Adjustment Modal (Audit Workflow) */}
      {showNewAdjustmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Auditoría / Ajuste Físico de Stock</h2>
              <button onClick={() => setShowNewAdjustmentModal(false)} className="text-slate-400 hover:text-slate-700">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAdjustment} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Artículo Auditado</label>
                <select
                  value={adjVariantId}
                  onChange={(e) => setAdjVariantId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  {allVariantsWithProduct.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.productName} - {v.name} (Sistema: {v.stockActual})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Conteo Físico Real</label>
                <input
                  type="number"
                  min="0"
                  value={physicalStock}
                  onChange={(e) => setPhysicalStock(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Motivo de Discrepancia</label>
                <select
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  <option value="conteo_fisico">Conteo Físico Periódico</option>
                  <option value="merma">Merma o Desgaste</option>
                  <option value="danio">Daño en Exhibición o Traslado</option>
                  <option value="devolucion">Devolución de Cliente</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAdjustmentModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                >
                  Enviar para Aprobación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
