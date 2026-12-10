import React, { useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import {
  Product,
  ProductVariant,
  OFFICIAL_WHATSAPP_DISPLAY,
  OFFICIAL_WHATSAPP_INTL,
  OFFICIAL_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
} from '../../types/saas';
import {
  ShoppingBag,
  ShoppingCart,
  MessageCircle,
  Eye,
  Check,
  ChevronRight,
  Calendar,
  Sparkles,
  Phone,
  Search,
  X,
  Plus,
  Minus,
  Image as ImageIcon,
  MapPin,
} from 'lucide-react';

interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

export const PublicCatalog: React.FC = () => {
  const {
    products,
    activeTenant,
    createOrder,
    createAppointment,
    incrementProductViews,
    emitSystemEvent,
    setViewMode,
  } = useSaas();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [storeActivePhotoByProduct, setStoreActivePhotoByProduct] = useState<Record<string, number>>({});
  const [selectedProductPhotoIndex, setSelectedProductPhotoIndex] = useState<number>(0);

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCartDrawer, setShowCartDrawer] = useState(false);

  // Customer checkout inputs
  const [customerName, setCustomerName] = useState('Juan Pérez');
  const [customerPhone, setCustomerPhone] = useState('+51 989 332 110');
  const [checkoutSuccessMessage, setCheckoutSuccessMessage] = useState<string | null>(null);
  const [checkoutWhatsappUrl, setCheckoutWhatsappUrl] = useState<string | null>(null);
  const [checkoutFormError, setCheckoutFormError] = useState<string | null>(null);
  const [draftOrderNumber, setDraftOrderNumber] = useState<string>(() => {
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `PED-AQP-${new Date().getFullYear()}-${suffix}`;
  });

  // Appointment modal in storefront
  const [showBookAptModal, setShowBookAptModal] = useState(false);
  const [aptService, setAptService] = useState('Asesoría de Estilo & Vestuario');
  const [aptDate, setAptDate] = useState('2026-11-08');
  const [aptTime, setAptTime] = useState('16:00');

  const categories = ['all', ...Array.from(new Set(products.map((p) => p.category)))];

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const handleOpenProduct = (product: Product) => {
    setSelectedProduct(product);
    setSelectedVariant(product.variants[0] || null);
    setSelectedProductPhotoIndex(0);
    incrementProductViews(product.id, 'cust-juan-perez');
  };

  const handleAddToCart = (product: Product, variant: ProductVariant, quantity: number = 1) => {
    emitSystemEvent('catalogo.producto.agregado_carrito', {
      producto_id: product.id,
      variante_id: variant.id,
      nombre: product.name,
      cantidad: quantity,
    });

    setCart((prev) => {
      const existing = prev.find((item) => item.variant.id === variant.id);
      if (existing) {
        return prev.map((item) =>
          item.variant.id === variant.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, variant, quantity }];
    });
    setShowCartDrawer(true);
  };

  const handleUpdateCartQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.variant.id === variantId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const cartTotal = cart.reduce((acc, item) => acc + item.variant.price * item.quantity, 0);

  const buildOrderWhatsappMessage = (orderNum: string) => {
    const itemsSummary = cart
      .map(
        (it) =>
          `• ${it.quantity}x ${it.product.name} (${it.variant.name}) - S/ ${(it.variant.price * it.quantity).toFixed(2)}`
      )
      .join('\n');

    return `¡Hola ${activeTenant.name}!\nQuiero confirmar mi pedido ${orderNum}:\n${itemsSummary}\n*Total: S/ ${cartTotal.toFixed(2)}*\nCliente: ${customerName.trim() || 'Por confirmar'}\nTeléfono: ${customerPhone.trim() || 'Por confirmar'}`;
  };

  const draftWhatsappUrl = buildWhatsAppUrl(
    buildOrderWhatsappMessage(draftOrderNumber),
    OFFICIAL_WHATSAPP_INTL
  );

  const handleWhatsAppCheckout = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (cart.length === 0 || !customerName.trim() || !customerPhone.trim()) {
      e.preventDefault();
      setCheckoutFormError('Por favor ingresa tu nombre completo y teléfono WhatsApp para enviar el pedido.');
      return;
    }

    setCheckoutFormError(null);
    const whatsappMessage = buildOrderWhatsappMessage(draftOrderNumber);
    const whatsappUrl = buildWhatsAppUrl(whatsappMessage, OFFICIAL_WHATSAPP_INTL);

    // 1. Create order in system (which emits pedido.creado and reserves stock in Almacén)
    const newOrder = createOrder({
      orderNumber: draftOrderNumber,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      channel: 'WhatsApp',
      items: cart.map((it) => ({
        productId: it.product.id,
        variantId: it.variant.id,
        quantity: it.quantity,
      })),
      notes: 'Pedido realizado desde Catálogo Público con Checkout WhatsApp',
    });

    // 2. Clear cart, prepare next order number, and show confirmation banner
    setCart([]);
    setShowCartDrawer(false);
    setDraftOrderNumber(`PED-AQP-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`);
    setCheckoutWhatsappUrl(whatsappUrl);
    setCheckoutSuccessMessage(
      `¡Pedido ${newOrder.orderNumber} generado con éxito! Stock reservado automáticamente en Almacén y mensaje preparado en WhatsApp.`
    );
  };

  const handleBookStorefrontApt = (e: React.FormEvent) => {
    e.preventDefault();
    createAppointment({
      customerId: 'cust-juan-perez',
      customerName,
      customerPhone,
      serviceType: aptService,
      date: aptDate,
      time: aptTime,
      durationMinutes: 30,
      status: 'agendada',
      staffAssigned: 'Personal de Atención',
      notes: 'Reserva solicitada directamente desde la tienda web.',
    });
    setShowBookAptModal(false);
    setCheckoutSuccessMessage(`¡Turno agendado para el ${aptDate} a las ${aptTime}!`);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Storefront Simulated Domain Banner */}
      <div className="bg-slate-900 text-slate-300 text-[11px] px-4 py-1.5 flex flex-wrap items-center justify-between border-b border-slate-800 gap-2">
        <div className="flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span className="font-mono text-cyan-300">https://{activeTenant.slug}.tuapp.pe</span>
          <span className="text-slate-500">•</span>
          <span className="flex items-center space-x-1 text-slate-300">
            <MapPin className="w-3 h-3 text-rose-400" />
            <span>Arequipa, Perú</span>
          </span>
          <span className="text-slate-500">•</span>
          <span>Catálogo Oficial</span>
        </div>

        <button
          onClick={() => setViewMode('merchant_dashboard')}
          className="text-xs text-indigo-400 hover:text-white font-semibold transition"
        >
          ← Regresar al Sistema / Acceso
        </button>
      </div>

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white py-12 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 text-indigo-200 border border-white/20 uppercase tracking-wider">
                {activeTenant.businessType}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center space-x-1">
                <MapPin className="w-3 h-3 text-rose-400" />
                <span>Arequipa, Perú</span>
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{activeTenant.name}</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Catálogo oficial en tiempo real para Arequipa y sur del Perú. Selecciona tus productos y genera tu pedido directo
              por WhatsApp o agenda tu asesoría presencial en showroom.
            </p>

            <div className="text-xs text-indigo-200 flex items-center space-x-1.5 pt-1">
              <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{activeTenant.address || 'Calle Mercaderes 314, Cercado de Arequipa'}</span>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setShowBookAptModal(true)}
                className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white text-slate-900 font-bold text-xs hover:bg-slate-100 transition shadow-sm"
              >
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>Agendar Asesoría en Showroom (Arequipa)</span>
              </button>

              <a
                href={buildWhatsAppUrl(`¡Hola ${activeTenant.name}! Quiero consultar sobre sus productos.`, OFFICIAL_WHATSAPP_INTL)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-300 hover:text-emerald-200 flex items-center space-x-1.5 font-mono bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-500/30 transition"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>WhatsApp: {OFFICIAL_WHATSAPP_DISPLAY}</span>
              </a>
            </div>
          </div>

          <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 text-xs space-y-2 md:w-72">
            <div className="font-bold text-white flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Compra Garantizada</span>
            </div>
            <p className="text-slate-300 text-[11px] leading-snug">
              Los pedidos reservan stock al instante en nuestro almacén para evitar sobreventas.
            </p>
          </div>
        </div>
      </div>

      {/* Notification Banner if order created */}
      {checkoutSuccessMessage && (
        <div className="max-w-6xl mx-auto mt-4 px-4">
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-xs text-xs">
            <div className="flex items-center space-x-2">
              <Check className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="font-semibold">{checkoutSuccessMessage}</span>
            </div>
            <div className="flex items-center space-x-2">
              {checkoutWhatsappUrl && (
                <a
                  href={checkoutWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center space-x-1.5 shadow-xs transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Enviar a WhatsApp ({OFFICIAL_WHATSAPP_NUMBER})</span>
                </a>
              )}
              <button
                onClick={() => {
                  setCheckoutSuccessMessage(null);
                  setCheckoutWhatsappUrl(null);
                }}
                className="text-emerald-700 hover:text-emerald-900 text-sm font-bold px-1.5 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="max-w-6xl mx-auto px-4 mt-8 space-y-6">
        {/* Search & Categories Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar productos..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
            />
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs capitalize whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white font-semibold shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat === 'all' ? 'Todos los Productos' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const defaultVar = product.variants[0];
            const availableStock = defaultVar ? defaultVar.stockActual - defaultVar.stockReservado : 0;
            const isOutOfStock = availableStock <= 0;

            const productImages =
              product.images && product.images.length >= 2
                ? product.images
                : [product.image, product.image];
            const activeImgIdx = storeActivePhotoByProduct[product.id] || 0;
            const cardImg = productImages[activeImgIdx] || product.image;

            return (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg transition flex flex-col justify-between"
              >
                <div>
                  <div
                    onClick={() => handleOpenProduct(product)}
                    className="relative h-52 bg-slate-100 cursor-pointer overflow-hidden group select-none"
                  >
                    <img
                      src={cardImg}
                      alt={`${product.name} - Foto ${activeImgIdx + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute top-3 left-3 flex items-center space-x-1.5 z-10">
                      <span className="bg-white/90 backdrop-blur-xs text-slate-800 text-[10px] font-bold px-2 py-0.5 rounded-md">
                        {product.category}
                      </span>
                      <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center space-x-1">
                        <ImageIcon className="w-3 h-3 text-cyan-400" />
                        <span>2 Fotos</span>
                      </span>
                    </div>

                    {/* 2-Photo Switcher Pill on Storefront Card */}
                    <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center bg-slate-900/80 backdrop-blur-md rounded-full p-0.5 shadow-md z-10 space-x-1 border border-white/20">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setStoreActivePhotoByProduct((prev) => ({ ...prev, [product.id]: 0 }));
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-full transition cursor-pointer ${
                          activeImgIdx === 0
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-300 hover:text-white'
                        }`}
                        title="Ver Foto 1"
                      >
                        Foto 1
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setStoreActivePhotoByProduct((prev) => ({ ...prev, [product.id]: 1 }));
                        }}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-full transition cursor-pointer ${
                          activeImgIdx === 1
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-300 hover:text-white'
                        }`}
                        title="Ver Foto 2"
                      >
                        Foto 2
                      </button>
                    </div>

                    {isOutOfStock ? (
                      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center text-white font-bold text-xs uppercase tracking-wider z-20">
                        Agotado Temporalmente
                      </div>
                    ) : (
                      <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur-xs text-white text-[11px] font-medium px-2 py-0.5 rounded-md">
                        {availableStock} en stock
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between">
                      <h3
                        onClick={() => handleOpenProduct(product)}
                        className="font-bold text-sm text-slate-900 hover:text-indigo-600 cursor-pointer"
                      >
                        {product.name}
                      </h3>
                      <span className="font-extrabold text-indigo-600 text-base">
                        S/ {product.basePrice.toFixed(2)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-2">{product.description}</p>

                    <div className="pt-2">
                      <span className="text-[11px] font-semibold text-slate-400">Variantes disponibles:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {product.variants.map((v) => (
                          <span
                            key={v.id}
                            className="px-2 py-0.5 text-[10px] rounded bg-slate-100 text-slate-700 font-mono"
                          >
                            {v.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="p-4 pt-0 flex items-center space-x-2">
                  <button
                    onClick={() => handleOpenProduct(product)}
                    className="flex-1 py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition flex items-center justify-center space-x-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver Detalles</span>
                  </button>

                  <button
                    disabled={isOutOfStock}
                    onClick={() => handleAddToCart(product, defaultVar, 1)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1 transition ${
                      isOutOfStock
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>+ Carrito</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Cart Button */}
      {cart.length > 0 && (
        <button
          onClick={() => setShowCartDrawer(true)}
          className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 z-40 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3.5 rounded-2xl sm:rounded-full shadow-2xl flex items-center justify-center space-x-3 transition transform hover:scale-102 cursor-pointer font-bold text-xs min-h-[48px]"
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            <span className="absolute -top-2 -right-2 bg-amber-400 text-slate-900 text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
              {cart.reduce((a, c) => a + c.quantity, 0)}
            </span>
          </div>
          <span className="font-bold text-xs">Ver Carrito ({cart.reduce((a, c) => a + c.quantity, 0)} productos • S/ {cartTotal.toFixed(2)})</span>
        </button>
      )}

      {/* Cart Drawer */}
      {showCartDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <ShoppingBag className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">Tu Carrito de Compra</h2>
                </div>
                <button
                  onClick={() => setShowCartDrawer(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">Tu carrito está vacío.</div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between gap-3 text-xs"
                    >
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-900 truncate">{item.product.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{item.variant.name}</div>
                        <div className="text-xs font-bold text-indigo-600 mt-0.5">
                          S/ {item.variant.price.toFixed(2)}
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 bg-white border border-slate-200 rounded-lg p-1">
                        <button
                          onClick={() => handleUpdateCartQty(item.variant.id, -1)}
                          className="p-1 hover:bg-slate-100 rounded text-slate-600"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-bold text-xs px-1">{item.quantity}</span>
                        <button
                          onClick={() => handleUpdateCartQty(item.variant.id, 1)}
                          className="p-1 hover:bg-slate-100 rounded text-slate-600"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Customer Checkout Data */}
              {cart.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-3 text-xs">
                  <div className="font-semibold text-slate-800">Tus Datos para el Pedido WhatsApp:</div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Tu Nombre Completo</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Tu Teléfono (WhatsApp)</label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Checkout Action */}
            {cart.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-700">Total a Pagar:</span>
                  <span className="font-black text-slate-900 text-lg">S/ {cartTotal.toFixed(2)}</span>
                </div>

                {checkoutFormError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
                    {checkoutFormError}
                  </div>
                )}

                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5 text-[11px] text-emerald-900 space-y-1">
                  <div className="font-semibold flex items-center justify-between">
                    <span>WhatsApp destino:</span>
                    <span className="font-mono font-bold text-emerald-700">{OFFICIAL_WHATSAPP_DISPLAY}</span>
                  </div>
                  <div className="text-[10px] text-emerald-800/90 leading-snug">
                    Se enviará el detalle del pedido <span className="font-mono font-bold">{draftOrderNumber}</span> ({cart.reduce((a, c) => a + c.quantity, 0)} art. • S/ {cartTotal.toFixed(2)}).
                  </div>
                </div>

                <a
                  href={draftWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleWhatsAppCheckout}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg transition cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Pedir por WhatsApp ({OFFICIAL_WHATSAPP_NUMBER})</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && selectedVariant && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 text-xs">
            {/* Modal Main Photo */}
            <div className="relative h-64 bg-slate-100">
              <img
                src={
                  (selectedProduct.images && selectedProduct.images[selectedProductPhotoIndex]) ||
                  selectedProduct.image
                }
                alt={`${selectedProduct.name} - Foto ${selectedProductPhotoIndex + 1}`}
                className="w-full h-full object-cover transition-all duration-300"
              />
              <div className="absolute top-3 left-3 flex items-center space-x-1.5">
                <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center space-x-1">
                  <ImageIcon className="w-3 h-3 text-cyan-400" />
                  <span>Foto {selectedProductPhotoIndex + 1} de 2</span>
                </span>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 bg-slate-900/70 text-white rounded-full p-1.5 hover:bg-slate-900 cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Photo Thumbnails in Modal */}
            <div className="px-6 pt-3 flex items-center space-x-2">
              {(selectedProduct.images && selectedProduct.images.length >= 2
                ? selectedProduct.images
                : [selectedProduct.image, selectedProduct.image]
              ).map((imgUrl, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedProductPhotoIndex(i)}
                  className={`flex items-center space-x-2 p-1.5 rounded-xl border-2 transition cursor-pointer text-left ${
                    selectedProductPhotoIndex === i
                      ? 'border-indigo-600 bg-indigo-50/70'
                      : 'border-slate-200 hover:bg-slate-50 opacity-75'
                  }`}
                >
                  <img src={imgUrl} alt={`Foto ${i + 1}`} className="w-12 h-10 rounded-lg object-cover" />
                  <div className="pr-2">
                    <div className="text-[11px] font-bold text-slate-800">
                      {i === 0 ? 'Foto 1: Principal' : 'Foto 2: Detalle'}
                    </div>
                    <div className="text-[10px] text-slate-400">Ver ángulo {i + 1}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="p-6 pt-3 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                    {selectedProduct.category}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-1">{selectedProduct.name}</h2>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-slate-900">
                    S/ {selectedVariant.price.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">SKU: {selectedVariant.sku}</div>
                </div>
              </div>

              <p className="text-slate-600 leading-relaxed text-xs">{selectedProduct.description}</p>

              <div>
                <label className="block font-semibold text-slate-800 mb-1.5">
                  Selecciona tu Variante:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {selectedProduct.variants.map((v) => {
                    const isSelected = selectedVariant.id === v.id;
                    const disp = v.stockActual - v.stockReservado;
                    return (
                      <div
                        key={v.id}
                        onClick={() => setSelectedVariant(v)}
                        className={`p-2.5 rounded-xl border cursor-pointer transition ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600 font-semibold'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-slate-900 font-medium truncate">{v.name}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          S/ {v.price} • {disp > 0 ? `${disp} disponibles` : 'Agotado'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center space-x-2">
                <button
                  onClick={() => setSelectedProduct(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => {
                    handleAddToCart(selectedProduct, selectedVariant, 1);
                    setSelectedProduct(null);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center space-x-1.5 shadow-xs"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Agregar al Carrito</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Book Showroom Appointment Modal */}
      {showBookAptModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Agendar Asesoría en Showroom</h2>
              <button onClick={() => setShowBookAptModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBookStorefrontApt} className="space-y-4 mt-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">WhatsApp de Contacto</label>
                <input
                  type="text"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo de Servicio</label>
                <select
                  value={aptService}
                  onChange={(e) => setAptService(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                >
                  <option value="Asesoría de Estilo & Vestuario">Asesoría de Estilo & Vestuario</option>
                  <option value="Retiro en Tienda & Ajuste Express">Retiro en Tienda & Ajuste Express</option>
                  <option value="Prueba VIP de Nueva Colección">Prueba VIP de Nueva Colección</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha</label>
                  <input
                    type="date"
                    required
                    value={aptDate}
                    onChange={(e) => setAptDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hora</label>
                  <input
                    type="time"
                    required
                    value={aptTime}
                    onChange={(e) => setAptTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBookAptModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                >
                  Confirmar Turno
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
