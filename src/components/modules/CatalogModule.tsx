import React, { useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import { Product, ProductVariant } from '../../types/saas';
import {
  Plus,
  Search,
  Eye,
  ShoppingCart,
  AlertTriangle,
  Sparkles,
  Filter,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pencil,
  Trash2,
  X,
  Check,
  Package,
  MapPin,
  Tag,
  DollarSign,
  Boxes,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { ImageUploadField } from '../common/ImageUploadField';

const PRODUCT_PHOTO_PRESETS = [
  {
    name: 'Reloj / Accesorio',
    f1: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80',
    f2: 'https://images.unsplash.com/photo-1508057198894-247b23fe5ade?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Zapatos / Cuero',
    f1: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=80',
    f2: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Funda / Tecnología',
    f1: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=800&auto=format&fit=crop&q=80',
    f2: 'https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?w=800&auto=format&fit=crop&q=80',
  },
  {
    name: 'Mochila / Moda',
    f1: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=80',
    f2: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&auto=format&fit=crop&q=80',
  },
];

export const CatalogModule: React.FC = () => {
  const {
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    incrementProductViews,
    emitSystemEvent,
    hasPermission,
    currentUser,
  } = useSaas();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activePhotoByProduct, setActivePhotoByProduct] = useState<Record<string, number>>({});
  const [modalActivePhotoIndex, setModalActivePhotoIndex] = useState(0);

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editFormData, setEditFormData] = useState<{
    name: string;
    category: string;
    description: string;
    basePrice: number;
    image1: string;
    image2: string;
    variants: ProductVariant[];
  }>({
    name: '',
    category: '',
    description: '',
    basePrice: 0,
    image1: '',
    image2: '',
    variants: [],
  });

  // Delete Product Confirmation State
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  // New product form with 2 photos
  const [newProductName, setNewProductName] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Accesorios');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [newProductPrice, setNewProductPrice] = useState(25.0);
  const [newProductImage1, setNewProductImage1] = useState(PRODUCT_PHOTO_PRESETS[0].f1);
  const [newProductImage2, setNewProductImage2] = useState(PRODUCT_PHOTO_PRESETS[0].f2);
  const [newProductStock, setNewProductStock] = useState(25);
  const [newProductSku, setNewProductSku] = useState('');
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [productFormError, setProductFormError] = useState<string | null>(null);

  const canManageProducts =
    hasPermission('gestionar_catalogo') &&
    (currentUser.role === 'tenant_admin' ||
      currentUser.role === 'tenant_owner' ||
      currentUser.role === 'super_admin');

  const categories = ['all', ...Array.from(new Set(products.map((p) => p.category)))];

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.variants.some(
        (v) =>
          v.name.toLowerCase().includes(search.toLowerCase()) ||
          v.sku.toLowerCase().includes(search.toLowerCase())
      );
    const matchesCat = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  // 1. CREATE PRODUCT
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductName.trim()) return;
    setProductFormError(null);

    const img1 = newProductImage1.trim() || PRODUCT_PHOTO_PRESETS[0].f1;
    const img2 = newProductImage2.trim() || img1;

    const cleanPrefix =
      newProductName
        .trim()
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 3)
        .toUpperCase() || 'PRD';
    const uniqueTag = Date.now().toString(36).slice(-4).toUpperCase();
    const baseSku = newProductSku.trim() || `${cleanPrefix}-${uniqueTag}-01`;
    const variant2Sku = baseSku.endsWith('-01') ? baseSku.replace(/-01$/, '-02') : `${baseSku}-02`;

    const baseVariants: ProductVariant[] = [
      {
        id: `var-${Date.now()}-1`,
        sku: baseSku,
        name: 'Estándar / Modelo Base',
        price: Number(newProductPrice),
        cost: Number(newProductPrice) * 0.45,
        stockActual: Number(newProductStock) || 20,
        stockReservado: 0,
        puntoReorden: 8,
        location: 'Almacén Central',
      },
      {
        id: `var-${Date.now()}-2`,
        sku: variant2Sku,
        name: 'Edición Especial / Color Dark',
        price: Number(newProductPrice) * 1.2,
        cost: Number(newProductPrice) * 0.5,
        stockActual: Math.floor(Number(newProductStock) * 0.6) || 12,
        stockReservado: 0,
        puntoReorden: 5,
        location: 'Almacén Central',
      },
    ];

    setIsSavingProduct(true);
    try {
      await addProduct({
        name: newProductName.trim(),
        category: newProductCategory.trim(),
        description: newProductDesc.trim() || 'Producto comercial con inventario optimizado.',
        image: img1,
        images: [img1, img2],
        basePrice: Number(newProductPrice),
        variants: baseVariants,
      });

      setShowAddModal(false);
      setNewProductName('');
      setNewProductDesc('');
      setNewProductSku('');
    } catch (err: any) {
      setProductFormError(err?.message || 'No se pudo publicar el producto en Supabase.');
    } finally {
      setIsSavingProduct(false);
    }
  };

  // 2. OPEN EDIT MODAL
  const handleOpenEditModal = (p: Product) => {
    setProductFormError(null);
    setEditingProduct(p);
    const imgs = p.images && p.images.length >= 2 ? p.images : [p.image, p.image];
    setEditFormData({
      name: p.name,
      category: p.category,
      description: p.description,
      basePrice: p.basePrice,
      image1: imgs[0] || p.image,
      image2: imgs[1] || p.image,
      variants: p.variants.map((v) => ({ ...v })),
    });
  };

  // 3. SUBMIT EDIT PRODUCT
  const handleEditFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setProductFormError(null);

    const img1 = editFormData.image1.trim() || PRODUCT_PHOTO_PRESETS[0].f1;
    const img2 = editFormData.image2.trim() || img1;

    setIsSavingProduct(true);
    try {
      await updateProduct(editingProduct.id, {
        name: editFormData.name.trim(),
        category: editFormData.category.trim(),
        description: editFormData.description.trim(),
        basePrice: Number(editFormData.basePrice),
        image: img1,
        images: [img1, img2],
        variants: editFormData.variants,
      });

      setEditingProduct(null);
    } catch (err: any) {
      setProductFormError(err?.message || 'No se pudo actualizar el producto en Supabase.');
    } finally {
      setIsSavingProduct(false);
    }
  };

  // 4. CONFIRM DELETE PRODUCT
  const handleConfirmDelete = () => {
    if (deletingProduct) {
      deleteProduct(deletingProduct.id);
      setDeletingProduct(null);
    }
  };

  // Helper to add variant in edit form
  const handleAddVariantToEdit = () => {
    const nextIdx = editFormData.variants.length + 1;
    const cleanPrefix =
      editFormData.name
        .trim()
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 3)
        .toUpperCase() || 'PRD';
    const uniqueTag = Date.now().toString(36).slice(-3).toUpperCase();
    const newV: ProductVariant = {
      id: `var-${Date.now()}-${nextIdx}`,
      sku: `${cleanPrefix}-V${nextIdx}-${uniqueTag}`,
      name: `Variante ${nextIdx} (Nueva)`,
      price: editFormData.basePrice,
      cost: editFormData.basePrice * 0.5,
      stockActual: 15,
      stockReservado: 0,
      puntoReorden: 6,
      location: 'Almacén Central',
    };
    setEditFormData((prev) => ({
      ...prev,
      variants: [...prev.variants, newV],
    }));
  };

  // Helper to remove variant in edit form
  const handleRemoveVariantFromEdit = (vId: string) => {
    if (editFormData.variants.length <= 1) return;
    setEditFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((v) => v.id !== vId),
    }));
  };

  const handleSimulateAddToCart = (product: Product, variant: ProductVariant) => {
    emitSystemEvent('catalogo.producto.agregado_carrito', {
      producto_id: product.id,
      variante_id: variant.id,
      nombre_producto: product.name,
      nombre_variante: variant.name,
      cantidad: 1,
    });
  };

  const handleOpenProductModal = (product: Product) => {
    setSelectedProduct(product);
    setModalActivePhotoIndex(0);
    incrementProductViews(product.id);
  };

  return (
    <div className="space-y-6">
      {/* Module Title & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl">📦</span>
            <h1 className="text-xl font-bold text-slate-900">Módulo Catálogo & Variantes</h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              2 Fotos por Producto • Galería Dual
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Gestión completa del catálogo comercial en Arequipa: crear, editar, fijar stock de variantes y eliminar productos en Soles (PEN).
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {canManageProducts && (
            <button
              onClick={() => {
                setProductFormError(null);
                setShowAddModal(true);
              }}
              className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Producto (2 Fotos)</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar por nombre, variante o SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium text-slate-900"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs capitalize whitespace-nowrap transition cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white font-medium shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat === 'all' ? 'Todas las Categorías' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid with 2-Photo Switcher and Admin Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.map((product) => {
          const totalStock = product.variants.reduce((acc, v) => acc + v.stockActual, 0);
          const totalReserved = product.variants.reduce((acc, v) => acc + v.stockReservado, 0);
          const availableStock = totalStock - totalReserved;
          const hasLowStock = product.variants.some((v) => v.stockActual <= v.puntoReorden);

          const productImages =
            product.images && product.images.length >= 2
              ? product.images
              : [product.image, product.image];

          const activeImgIdx = activePhotoByProduct[product.id] || 0;
          const displayImage = productImages[activeImgIdx] || product.image;

          return (
            <div
              key={product.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between group"
            >
              <div>
                {/* Product Image Area with 2 Photos Toggle */}
                <div className="relative h-48 sm:h-52 w-full bg-slate-100 overflow-hidden select-none">
                  <img
                    src={displayImage}
                    alt={`${product.name} - Foto ${activeImgIdx + 1}`}
                    className="w-full h-full object-cover transition-all duration-500 group-hover:scale-102"
                  />

                  {/* Top Badges */}
                  <div className="absolute top-2.5 left-2.5 flex items-center space-x-1.5 z-10">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/95 backdrop-blur-xs text-slate-800 shadow-xs">
                      {product.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-900/85 backdrop-blur-xs text-white shadow-xs flex items-center space-x-1">
                      <ImageIcon className="w-3 h-3 text-cyan-400" />
                      <span>2 Fotos</span>
                    </span>
                    {hasLowStock && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500 text-white flex items-center space-x-1 shadow-xs">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Stock Bajo</span>
                      </span>
                    )}
                  </div>

                  <div className="absolute top-2.5 right-2.5 bg-slate-900/85 backdrop-blur-xs text-white text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center space-x-1 z-10">
                    <Eye className="w-3 h-3 text-cyan-400" />
                    <span>{product.viewsCount} vistas</span>
                  </div>

                  {/* Interactive 2-Photo Switcher Pill at bottom of image */}
                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center bg-slate-900/80 backdrop-blur-md rounded-full p-1 shadow-lg z-10 space-x-1 border border-white/20">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePhotoByProduct((prev) => ({ ...prev, [product.id]: 0 }));
                      }}
                      className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full transition cursor-pointer ${
                        activeImgIdx === 0
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                      title="Ver Foto 1 (Principal)"
                    >
                      Foto 1
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePhotoByProduct((prev) => ({ ...prev, [product.id]: 1 }));
                      }}
                      className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full transition cursor-pointer ${
                        activeImgIdx === 1
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                      title="Ver Foto 2 (Detalle / Ángulo secundario)"
                    >
                      Foto 2
                    </button>
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{product.name}</h3>
                    <span className="text-sm font-extrabold text-indigo-600 shrink-0 tabular-nums">
                      S/ {product.basePrice.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{product.description}</p>

                  {/* Variants Summary with Live Stock */}
                  <div className="mt-3.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span className="font-semibold text-slate-700">Variantes ({product.variants.length})</span>
                      <span>
                        Disponible:{' '}
                        <strong className={availableStock < 5 ? 'text-rose-600' : 'text-emerald-600'}>
                          {availableStock} u.
                        </strong>
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {product.variants.map((variant) => {
                        const isLow = variant.stockActual <= variant.puntoReorden;
                        return (
                          <div
                            key={variant.id}
                            className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded-lg text-xs border border-slate-100"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-medium text-slate-800 truncate">{variant.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{variant.sku}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-bold text-slate-900 tabular-nums">
                                S/ {variant.price.toFixed(2)}
                              </span>
                              <div className="text-[10px]">
                                <span className={isLow ? 'text-amber-600 font-semibold' : 'text-slate-500'}>
                                  {variant.stockActual} en mano
                                </span>
                                {variant.stockReservado > 0 && (
                                  <span className="text-indigo-600 ml-1">({variant.stockReservado} res)</span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Customer actions & Admin CRUD controls */}
              <div className="p-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-1.5 text-xs">
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => handleOpenProductModal(product)}
                    className="flex items-center space-x-1 text-slate-600 hover:text-indigo-600 py-1.5 px-2 rounded-lg hover:bg-white transition cursor-pointer font-medium"
                    title="Ver ficha con 2 fotos"
                  >
                    <Eye className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Ver</span>
                  </button>

                  <button
                    onClick={() => handleSimulateAddToCart(product, product.variants[0])}
                    title="Simular agregar al carrito"
                    className="flex items-center space-x-1 text-indigo-600 hover:text-indigo-700 font-semibold py-1.5 px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>+ Carrito</span>
                  </button>
                </div>

                {/* Admin Management Buttons (Editar & Eliminar) */}
                {canManageProducts && (
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleOpenEditModal(product)}
                      title="Modificar producto, fotos y stock de variantes"
                      className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition cursor-pointer flex items-center space-x-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline font-semibold text-[11px]">Editar</span>
                    </button>

                    <button
                      onClick={() => setDeletingProduct(product)}
                      title="Eliminar producto del catálogo"
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL 1: PRODUCT DETAIL MODAL (2 PHOTOS) */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-slate-900">{selectedProduct.name}</h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                  {selectedProduct.category}
                </span>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Photo Switcher Area */}
              <div className="relative h-64 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={
                    selectedProduct.images && selectedProduct.images[modalActivePhotoIndex]
                      ? selectedProduct.images[modalActivePhotoIndex]
                      : selectedProduct.image
                  }
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-xs text-white text-xs px-2.5 py-1 rounded-full font-bold">
                  {modalActivePhotoIndex === 0 ? 'Foto 1: Vista Frontal' : 'Foto 2: Vista de Detalle / Reverso'}
                </div>

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center space-x-2 bg-slate-900/80 backdrop-blur-xs p-1.5 rounded-full">
                  <button
                    onClick={() => setModalActivePhotoIndex(0)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                      modalActivePhotoIndex === 0
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Foto 1 (Frontal)
                  </button>
                  <button
                    onClick={() => setModalActivePhotoIndex(1)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                      modalActivePhotoIndex === 1
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Foto 2 (Detalle)
                  </button>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 mb-1">Descripción</h4>
                <p className="text-xs text-slate-700 leading-relaxed">{selectedProduct.description}</p>
              </div>

              <div>
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 mb-2">
                  Variantes Disponibles y Stock Físico
                </h4>
                <div className="space-y-2">
                  {selectedProduct.variants.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{v.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          SKU: {v.sku} • Sede: {v.location}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-indigo-700">S/ {v.price.toFixed(2)}</div>
                        <div className="text-[11px] text-slate-600 font-medium">
                          Stock: <strong className="text-slate-900">{v.stockActual} u.</strong> (Disp:{' '}
                          {v.stockActual - v.stockReservado})
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
              <button
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition cursor-pointer"
              >
                Cerrar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD PRODUCT MODAL (Supports 2 Photos Inputs with Previews) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Crear Nuevo Producto</h2>
                  <p className="text-[11px] text-slate-500">Configuración comercial con 2 fotos e inventario inicial</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nombre del Producto *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Mochila Urbana Impermeable"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-medium text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Categoría</label>
                  <input
                    type="text"
                    required
                    value={newProductCategory}
                    onChange={(e) => setNewProductCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Precio Base (S/ PEN) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stock Inicial Base</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newProductStock}
                    onChange={(e) => setNewProductStock(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Código SKU Referencial</label>
                  <input
                    type="text"
                    placeholder="MOC-URB-01"
                    value={newProductSku}
                    onChange={(e) => setNewProductSku(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white font-mono text-slate-900"
                  />
                </div>
              </div>

              {/* 2 Photo Inputs with PC & Mobile Upload */}
              <div className="space-y-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block">
                  Galería de 2 Fotos del Producto (PC / Móvil / URL):
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Foto 1 (Principal)"
                    value={newProductImage1}
                    onChange={setNewProductImage1}
                    maxSizePx={900}
                    fallbackUrl={PRODUCT_PHOTO_PRESETS[0].f1}
                    compact
                  />
                  <ImageUploadField
                    label="Foto 2 (Detalle / Ángulo)"
                    value={newProductImage2}
                    onChange={setNewProductImage2}
                    maxSizePx={900}
                    fallbackUrl={PRODUCT_PHOTO_PRESETS[0].f2}
                    compact
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] text-slate-400">Presets rápidos:</span>
                  {PRODUCT_PHOTO_PRESETS.map((pr, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setNewProductImage1(pr.f1);
                        setNewProductImage2(pr.f2);
                      }}
                      className="text-[10px] px-2 py-0.5 rounded bg-white hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200 transition cursor-pointer"
                    >
                      {pr.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={newProductDesc}
                  onChange={(e) => setNewProductDesc(e.target.value)}
                  placeholder="Detalles de materiales, acabados y especificaciones para el cliente..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900"
                />
              </div>

              {productFormError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{productFormError}</span>
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSavingProduct}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-xs cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {isSavingProduct ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Publicar Producto (2 Fotos)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EDIT PRODUCT MODAL (Supports Modifying Details, 2 Photos & Variants Stock) */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Modificar Producto: {editingProduct.name}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Edita precios, 2 fotos y stock de almacén de cada variante
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditFormSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nombre del Producto *</label>
                <input
                  type="text"
                  required
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Categoría</label>
                  <input
                    type="text"
                    required
                    value={editFormData.category}
                    onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Precio Base (S/ PEN) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editFormData.basePrice}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, basePrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white font-bold text-slate-900"
                  />
                </div>
              </div>

              {/* 2 Photos Gallery Inputs with PC & Mobile Upload */}
              <div className="space-y-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider block">
                  Galería de 2 Fotos del Producto (PC / Móvil / URL):
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Foto 1 (Principal)"
                    value={editFormData.image1}
                    onChange={(val) => setEditFormData((prev) => ({ ...prev, image1: val }))}
                    maxSizePx={900}
                    fallbackUrl={PRODUCT_PHOTO_PRESETS[0].f1}
                    compact
                  />
                  <ImageUploadField
                    label="Foto 2 (Detalle / Ángulo)"
                    value={editFormData.image2}
                    onChange={(val) => setEditFormData((prev) => ({ ...prev, image2: val }))}
                    maxSizePx={900}
                    fallbackUrl={PRODUCT_PHOTO_PRESETS[0].f2}
                    compact
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-slate-900"
                />
              </div>

              {/* VARIANTS & STOCK MANAGEMENT TABLE */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                    Variantes y Stock de Almacén:
                  </span>
                  <button
                    type="button"
                    onClick={handleAddVariantToEdit}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Variante</span>
                  </button>
                </div>

                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {editFormData.variants.map((v, idx) => (
                    <div
                      key={v.id || idx}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-12 gap-2 items-center text-xs"
                    >
                      <div className="col-span-12 sm:col-span-4">
                        <label className="block text-[10px] text-slate-500 font-medium">Nombre de Variante</label>
                        <input
                          type="text"
                          required
                          value={v.name}
                          onChange={(e) => {
                            const newVariants = [...editFormData.variants];
                            newVariants[idx].name = e.target.value;
                            setEditFormData({ ...editFormData, variants: newVariants });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white text-slate-900"
                        />
                      </div>

                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] text-slate-500 font-medium">SKU</label>
                        <input
                          type="text"
                          required
                          value={v.sku}
                          onChange={(e) => {
                            const newVariants = [...editFormData.variants];
                            newVariants[idx].sku = e.target.value;
                            setEditFormData({ ...editFormData, variants: newVariants });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 font-mono text-xs bg-white text-slate-900"
                        />
                      </div>

                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] text-slate-500 font-medium">Precio (S/)</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={v.price}
                          onChange={(e) => {
                            const newVariants = [...editFormData.variants];
                            newVariants[idx].price = Number(e.target.value);
                            setEditFormData({ ...editFormData, variants: newVariants });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 font-bold text-xs bg-white text-slate-900"
                        />
                      </div>

                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] text-emerald-700 font-bold">Stock Físico (u.)</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={v.stockActual}
                          onChange={(e) => {
                            const newVariants = [...editFormData.variants];
                            newVariants[idx].stockActual = Number(e.target.value);
                            setEditFormData({ ...editFormData, variants: newVariants });
                          }}
                          className="w-full px-2 py-1 rounded border border-emerald-400 bg-emerald-50/60 font-bold text-xs text-slate-900"
                        />
                      </div>

                      <div className="col-span-6 sm:col-span-2 flex items-center justify-end space-x-1 pt-3 sm:pt-0">
                        {editFormData.variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveVariantFromEdit(v.id)}
                            className="p-1 rounded text-rose-500 hover:bg-rose-100 transition"
                            title="Eliminar esta variante"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {productFormError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{productFormError}</span>
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSavingProduct}
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-bold transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-xs cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {isSavingProduct ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Guardar Modificaciones</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: DELETE PRODUCT CONFIRMATION */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-extrabold text-base text-slate-900">
                ¿Eliminar Producto del Catálogo?
              </h3>
              <p className="text-xs text-slate-500">
                Estás a punto de eliminar <strong>"{deletingProduct.name}"</strong> (Categoría: {deletingProduct.category}) y todas sus variantes asociadas.
              </p>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] space-y-0.5">
              <div className="font-bold flex items-center space-x-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Advertencia de Inventario</span>
              </div>
              <p>El producto dejará de ser visible en el catálogo público y se retirará del control de almacén.</p>
            </div>

            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="w-1/2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="w-1/2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shadow-xs cursor-pointer"
              >
                Confirmar Eliminación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
