import React, { useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import { PublicCatalog } from '../public/PublicCatalog';
import {
  OFFICIAL_WHATSAPP_DISPLAY,
  OFFICIAL_WHATSAPP_INTL,
  OFFICIAL_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
} from '../../types/saas';
import {
  Share2,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  QrCode,
  Sparkles,
  ShoppingBag,
  Store,
  MapPin,
  Clock,
  Eye,
  CheckCircle2,
  Download,
  X,
  Smartphone,
  Globe,
} from 'lucide-react';

export const CatalogoVentaModule: React.FC = () => {
  const { activeTenant, products, setViewMode, currentUser } = useSaas();
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  // Generate unique URL based on current domain and active tenant slug.
  // The app is served under GitHub Pages at /creativa-comercios/, so
  // window.location.origin alone drops the base path and produces broken links
  // like ...?tienda=... instead of .../creativa-comercios/?tienda=....
  const basePath = (import.meta.env as any).BASE_URL || '/creativa-comercios/';
  const originUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.origin.includes('localhost') ? '' : basePath}`
    : `https://galerias.pe${basePath}`;
  const uniqueUrl = `${originUrl}?tienda=${activeTenant.slug}`;

  // WhatsApp share link (Official WhatsApp 983844572)
  const whatsappShareMessage = `¡Hola! Te comparto el Catálogo Oficial de ventas de ${activeTenant.name} (Arequipa). Revisa nuestros productos con fotos, stock y precios en Soles (S/ PEN) aquí: ${uniqueUrl}`;
  const whatsappShareUrl = buildWhatsAppUrl(whatsappShareMessage, OFFICIAL_WHATSAPP_INTL);

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(uniqueUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const totalVariants = products.reduce((acc, p) => acc + p.variants.length, 0);
  const totalViews = products.reduce((acc, p) => acc + p.viewsCount, 0);

  return (
    <div className="space-y-6">
      {/* 1. Header & Unique Link Sharing Control Center */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Banner with gradient */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-6 text-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-pink-500 flex items-center justify-center text-white shadow-xs">
                  <ShoppingBag className="w-4.5 h-4.5" />
                </span>
                <h1 className="text-xl font-bold tracking-tight">Catálogo de Venta Online</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Link Único Activo</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                Este es el enlace único y público de <strong className="text-white">{activeTenant.name}</strong> para compartir con tus clientes finales por WhatsApp, redes sociales, volantes o mostrador en Arequipa.
              </p>
            </div>

            {/* Quick action buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition"
                title={`WhatsApp Oficial: ${OFFICIAL_WHATSAPP_DISPLAY}`}
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp ({OFFICIAL_WHATSAPP_NUMBER})</span>
              </a>

              <button
                onClick={() => setShowQrModal(true)}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 transition"
              >
                <QrCode className="w-4 h-4" />
                <span>Código QR</span>
              </button>

              <button
                onClick={() => setViewMode('public_catalog')}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Ver Tienda Completa</span>
              </button>
            </div>
          </div>

          {/* Unique Link Box */}
          <div className="mt-5 p-3.5 rounded-xl bg-slate-800/90 border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2 min-w-0">
              <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  Enlace Permanente para Clientes Finales
                </div>
                <div className="font-mono text-cyan-300 text-xs sm:text-sm font-semibold truncate select-all">
                  {uniqueUrl}
                </div>
              </div>
            </div>

            <button
              onClick={handleCopyLink}
              className={`shrink-0 flex items-center justify-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                copied
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-slate-900 hover:bg-slate-100'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>¡Enlace Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Enlace Único</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Catalog stats banner */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <Store className="w-4 h-4 text-indigo-600 shrink-0" />
            <div>
              <span className="text-slate-500 text-[11px] block">Comercio:</span>
              <strong className="text-slate-900 truncate block">{activeTenant.name}</strong>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <ShoppingBag className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <span className="text-slate-500 text-[11px] block">Productos en Catálogo:</span>
              <strong className="text-slate-900">{products.length} productos ({totalVariants} variantes)</strong>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
            <div>
              <span className="text-slate-500 text-[11px] block">Ubicación de Despacho:</span>
              <strong className="text-slate-900">{activeTenant.city || 'Arequipa, Perú'}</strong>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 text-cyan-600 shrink-0" />
            <div>
              <span className="text-slate-500 text-[11px] block">Vistas Totales de Catálogo:</span>
              <strong className="text-slate-900">{totalViews} visualizaciones</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Interactive Storefront Preview for End Customers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Smartphone className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Vista Previa Interactiva del Catálogo (Lo que ve tu cliente final)
            </h2>
          </div>
          <span className="text-xs text-slate-500 hidden sm:inline">
            2 fotos por producto • Selección de variantes • Pedido directo por WhatsApp
          </span>
        </div>

        {/* Embedded Public Catalog Component */}
        <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs bg-white">
          <PublicCatalog />
        </div>
      </div>

      {/* 3. QR Code Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="text-left">
                <h3 className="font-bold text-slate-900 text-base">Código QR del Catálogo</h3>
                <p className="text-xs text-slate-500">Para mostrador y exhibición física en Arequipa</p>
              </div>
              <button
                onClick={() => setShowQrModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* QR Visual */}
            <div className="bg-gradient-to-b from-indigo-50 to-slate-50 p-6 rounded-2xl border border-indigo-100 inline-block mb-4">
              <div className="w-48 h-48 bg-white p-3 rounded-xl shadow-xs border border-slate-200 mx-auto flex flex-col items-center justify-center relative">
                {/* Simulated high-fidelity QR Code representation */}
                <svg className="w-full h-full text-slate-900" viewBox="0 0 100 100" fill="currentColor">
                  {/* Outer corner squares */}
                  <rect x="5" y="5" width="26" height="26" rx="4" fill="currentColor" />
                  <rect x="9" y="9" width="18" height="18" rx="2" fill="white" />
                  <rect x="13" y="13" width="10" height="10" rx="1" fill="#4f46e5" />

                  <rect x="69" y="5" width="26" height="26" rx="4" fill="currentColor" />
                  <rect x="73" y="9" width="18" height="18" rx="2" fill="white" />
                  <rect x="77" y="13" width="10" height="10" rx="1" fill="#4f46e5" />

                  <rect x="5" y="69" width="26" height="26" rx="4" fill="currentColor" />
                  <rect x="9" y="73" width="18" height="18" rx="2" fill="white" />
                  <rect x="13" y="77" width="10" height="10" rx="1" fill="#4f46e5" />

                  {/* QR Pattern dots */}
                  <rect x="36" y="8" width="5" height="5" />
                  <rect x="46" y="8" width="5" height="5" />
                  <rect x="56" y="8" width="5" height="5" />
                  <rect x="36" y="18" width="5" height="5" />
                  <rect x="46" y="23" width="5" height="5" />
                  <rect x="56" y="18" width="5" height="5" />

                  <rect x="8" y="36" width="5" height="5" />
                  <rect x="18" y="36" width="5" height="5" />
                  <rect x="8" y="46" width="5" height="5" />
                  <rect x="23" y="46" width="5" height="5" />
                  <rect x="13" y="56" width="5" height="5" />

                  <rect x="36" y="36" width="10" height="10" fill="#4f46e5" />
                  <rect x="54" y="36" width="5" height="5" />
                  <rect x="64" y="36" width="5" height="5" />
                  <rect x="74" y="46" width="5" height="5" />
                  <rect x="84" y="36" width="5" height="5" />

                  <rect x="36" y="51" width="5" height="5" />
                  <rect x="46" y="51" width="10" height="5" />
                  <rect x="61" y="51" width="5" height="5" />
                  <rect x="71" y="51" width="8" height="5" />
                  <rect x="84" y="51" width="5" height="5" />

                  <rect x="36" y="66" width="8" height="5" />
                  <rect x="49" y="66" width="5" height="5" />
                  <rect x="59" y="66" width="8" height="5" />
                  <rect x="74" y="66" width="5" height="5" />
                  <rect x="84" y="66" width="5" height="5" />

                  <rect x="36" y="76" width="5" height="5" />
                  <rect x="46" y="76" width="8" height="5" />
                  <rect x="59" y="76" width="5" height="5" />
                  <rect x="74" y="76" width="8" height="5" />
                  <rect x="87" y="76" width="5" height="5" />

                  <rect x="41" y="86" width="5" height="5" />
                  <rect x="51" y="86" width="8" height="5" />
                  <rect x="66" y="86" width="5" height="5" />
                  <rect x="76" y="86" width="10" height="5" />
                </svg>

                {/* Central logo badge */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-md border-2 border-white">
                    G
                  </div>
                </div>
              </div>
              <div className="mt-3">
                <div className="font-bold text-xs text-slate-900">{activeTenant.name}</div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate max-w-[220px] mx-auto">
                  {uniqueUrl}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Imprime o muestra este código QR en tu tienda física en Arequipa para que tus clientes escaneen y hagan pedidos desde su móvil.
            </p>

            <div className="flex items-center justify-center space-x-2">
              <button
                onClick={handleCopyLink}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Enlace</span>
              </button>
              <button
                onClick={() => {
                  handleCopyLink();
                  setShowQrModal(false);
                }}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Listo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
