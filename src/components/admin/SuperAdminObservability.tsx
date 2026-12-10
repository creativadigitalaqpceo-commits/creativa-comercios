import React, { useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import { PlanType, Tenant, User, OFFICIAL_WHATSAPP_DISPLAY } from '../../types/saas';
import {
  Activity,
  Server,
  Database,
  Radio,
  BarChart,
  ShieldAlert,
  CheckCircle,
  AlertTriangle,
  Building2,
  Users,
  CreditCard,
  ExternalLink,
  Cpu,
  KeyRound,
  ShieldCheck,
  MapPin,
  Clock,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Sparkles,
  Phone,
  Mail,
  AlertCircle,
  Store,
  UserCheck,
  UserPlus,
  Eye,
  EyeOff,
  Copy,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { SupabaseManager } from './SupabaseManager';
import { ImageUploadField } from '../common/ImageUploadField';

function generateCredentialPassword(prefix = 'Aqp'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let rand = '';
  for (let i = 0; i < 5; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}#${rand}`;
}


const PLAN_INFO: Record<
  PlanType,
  { label: string; fee: number; badgeColor: string; description: string; features: string[] }
> = {
  basico: {
    label: 'Plan Único Galerías',
    fee: 99,
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    description: 'Suscripción única todo incluido: Catálogo, POS, CRM, Agenda, Almacén y Análisis',
    features: ['Catálogo de Venta Digital', 'POS y WhatsApp', 'CRM y Agenda', 'Control de Almacén', '2 Usuarios (Admin y Vendedor)'],
  },
  pro: {
    label: 'Plan Único Galerías',
    fee: 99,
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    description: 'Suscripción única todo incluido: Catálogo, POS, CRM, Agenda, Almacén y Análisis',
    features: ['Catálogo de Venta Digital', 'POS y WhatsApp', 'CRM y Agenda', 'Control de Almacén', '2 Usuarios (Admin y Vendedor)'],
  },
  premium: {
    label: 'Plan Único Galerías',
    fee: 99,
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    description: 'Suscripción única todo incluido: Catálogo, POS, CRM, Agenda, Almacén y Análisis',
    features: ['Catálogo de Venta Digital', 'POS y WhatsApp', 'CRM y Agenda', 'Control de Almacén', '2 Usuarios (Admin y Vendedor)'],
  },
  business: {
    label: 'Plan Único Galerías',
    fee: 99,
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    description: 'Suscripción única todo incluido: Catálogo, POS, CRM, Agenda, Almacén y Análisis',
    features: ['Catálogo de Venta Digital', 'POS y WhatsApp', 'CRM y Agenda', 'Control de Almacén', '2 Usuarios (Admin y Vendedor)'],
  },
};


const LOGO_PRESETS = [
  {
    name: 'Galería / Moda',
    url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&auto=format&fit=crop&q=80',
  },
  {
    name: 'Tecnología',
    url: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=200&auto=format&fit=crop&q=80',
  },
  {
    name: 'Deportes',
    url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=200&auto=format&fit=crop&q=80',
  },
  {
    name: 'Librería',
    url: 'https://images.unsplash.com/photo-1507842229452-e5b945412756?w=200&auto=format&fit=crop&q=80',
  },
  {
    name: 'Cafetería / Gourmet',
    url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=200&auto=format&fit=crop&q=80',
  },
];

const AREQUIPA_ADDRESS_PRESETS = [
  'Calle Mercaderes 314, Cercado de Arequipa',
  'Av. Ejército 710, Yanahuara, Arequipa',
  'Mall Aventura Porongoche, Paucarpata, Arequipa',
  'Calle San Francisco 204, Cercado de Arequipa',
  'Av. Cayma 608, Cayma, Arequipa',
  'Calle San Camilo 115, Cercado de Arequipa',
];

const USER_AVATAR_PRESETS = [
  { label: 'Avatar 1 (Hombre)', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
  { label: 'Avatar 2 (Mujer)', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' },
  { label: 'Avatar 3 (Hombre)', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80' },
  { label: 'Avatar 4 (Mujer)', url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80' },
  { label: 'Avatar 5 (Hombre)', url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80' },
];

export const SuperAdminObservability: React.FC = () => {
  const {
    tenants,
    activeTenant,
    setActiveTenantId,
    currentUser,
    availableUsers,
    setCurrentUserRole,
    createTenant,
    updateTenant,
    deleteTenant,
    createUser,
    updateUser,
    deleteUser,
  } = useSaas();

  const [timeRange, setTimeRange] = useState('Última hora');
  const [activeSection, setActiveSection] = useState<'all' | 'tenants' | 'users' | 'supabase'>('all');
  const canManageGlobal = currentUser.role === 'super_admin';


  // -------------------------------------------------------------
  // TENANT CRUD MODAL STATES
  // -------------------------------------------------------------
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    businessType: '',
    phone: '',
    email: '',
    logo: LOGO_PRESETS[0].url,
    plan: 'pro' as PlanType,
    monthlyFee: 99,
    address: AREQUIPA_ADDRESS_PRESETS[0],
    adminName: '',
    adminUsername: '',
    adminPassword: '',
    vendedorName: '',
    vendedorUsername: '',
    vendedorPassword: '',
  });

  const [deleteConfirmTenant, setDeleteConfirmTenant] = useState<Tenant | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingTenant, setIsSavingTenant] = useState(false);

  // -------------------------------------------------------------
  // CLIENT USER CRUD MODAL STATES (Admin & Vendedor)
  // -------------------------------------------------------------
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userModalMode, setUserModalMode] = useState<'create' | 'edit'>('create');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const [userFormData, setUserFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    tenantId: tenants[0]?.id || '',
    roleType: 'vendedor' as 'admin' | 'vendedor',
    location: `${AREQUIPA_ADDRESS_PRESETS[0]}, Arequipa`,
    avatar: USER_AVATAR_PRESETS[1].url,
  });

  const [deleteConfirmUser, setDeleteConfirmUser] = useState<User | null>(null);
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [showUserPassword, setShowUserPassword] = useState(true);
  const [createdCredentialsBanner, setCreatedCredentialsBanner] = useState<{
    name: string;
    username: string;
    password: string;
    email: string;
    roleTitle: string;
    tenantName: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Calculate MRR
  const totalMrr = tenants.reduce((acc, t) => acc + t.monthlyFee, 0);

  // Top 5 Tenants by calculated usage
  const topTenants = tenants
    .slice(0, 5)
    .map((t, idx) => ({
      name: `${idx + 1}. ${t.name}`,
      percent: t.resourceUsagePercent || Math.floor(Math.random() * 20) + 10,
      color:
        idx === 0
          ? 'bg-indigo-600'
          : idx === 1
          ? 'bg-purple-600'
          : idx === 2
          ? 'bg-sky-600'
          : idx === 3
          ? 'bg-emerald-600'
          : 'bg-amber-600',
    }));

  // -------------------------------------------------------------
  // TENANT HANDLERS
  // -------------------------------------------------------------
  const handleOpenCreateModal = () => {
    setModalMode('create');
    setSelectedTenantId(null);
    setFormData({
      name: '',
      slug: '',
      businessType: 'Moda y Calzado',
      phone: OFFICIAL_WHATSAPP_DISPLAY,
      email: '',
      logo: LOGO_PRESETS[0].url,
      plan: 'pro',
      monthlyFee: 99,
      address: AREQUIPA_ADDRESS_PRESETS[0],
      adminName: 'Administrador de Tienda',
      adminUsername: '',
      adminPassword: generateCredentialPassword('Adm'),
      vendedorName: 'Vendedor de Tienda',
      vendedorUsername: '',
      vendedorPassword: generateCredentialPassword('Vnd'),
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (t: Tenant) => {
    setModalMode('edit');
    setSelectedTenantId(t.id);
    setFormData({
      name: t.name,
      slug: t.slug,
      businessType: t.businessType,
      phone: t.phone,
      email: t.email,
      logo: t.logo,
      plan: t.plan,
      monthlyFee: 99,
      address: t.address || AREQUIPA_ADDRESS_PRESETS[0],
      adminName: '',
      adminUsername: '',
      adminPassword: '',
      vendedorName: '',
      vendedorUsername: '',
      vendedorPassword: '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handlePlanChange = (plan: PlanType) => {
    setFormData((prev) => ({
      ...prev,
      plan,
      monthlyFee: PLAN_INFO[plan].fee,
    }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim()) {
      setFormError('El nombre del comercio es requerido.');
      return;
    }

    setIsSavingTenant(true);
    try {
      if (modalMode === 'create') {
        const generatedSlug =
          formData.slug.trim().toLowerCase() ||
          formData.name.toLowerCase().replace(/[^a-z0-9]/g, '');

        const adminUsr = formData.adminUsername.trim() || `admin_${generatedSlug}`;
        const adminPwd = formData.adminPassword.trim();
        const vendUsr = formData.vendedorUsername.trim() || `vendedor_${generatedSlug}`;
        const vendPwd = formData.vendedorPassword.trim();

        if (adminPwd.length < 4 || vendPwd.length < 4) {
          setFormError('Las contraseñas del Administrador y del Vendedor deben tener al menos 4 caracteres.');
          setIsSavingTenant(false);
          return;
        }

        await createTenant({
          name: formData.name.trim(),
          slug: generatedSlug,
          businessType: formData.businessType.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || `contacto@${generatedSlug}.pe`,
          logo: formData.logo,
          plan: formData.plan,
          monthlyFee: 99,
          address: formData.address,
          initialAdmin: {
            name: formData.adminName.trim() || `Administrador ${formData.name.trim()}`,
            username: adminUsr,
            email: `admin@${generatedSlug}.pe`,
            password: adminPwd,
          },
          initialVendedor: {
            name: formData.vendedorName.trim() || `Vendedor ${formData.name.trim()}`,
            username: vendUsr,
            email: `vendedor@${generatedSlug}.pe`,
            password: vendPwd,
          },
        });
      } else if (modalMode === 'edit' && selectedTenantId) {
        await updateTenant(selectedTenantId, {
          name: formData.name.trim(),
          slug: formData.slug.trim(),
          businessType: formData.businessType.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          logo: formData.logo,
          plan: formData.plan,
          monthlyFee: 99,
          address: formData.address,
        });
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Error guardando comercio en Supabase.');
    } finally {
      setIsSavingTenant(false);
    }
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmTenant) {
      deleteTenant(deleteConfirmTenant.id);
      setDeleteConfirmTenant(null);
    }
  };

  // -------------------------------------------------------------
  // CLIENT USER HANDLERS (Admin & Vendedor)
  // Regla Superusuario: Solo debe existir dos usuarios por cuenta (Tenant): Administrador y Vendedor
  // -------------------------------------------------------------
  const handleOpenCreateUserModal = () => {
    setUserModalMode('create');
    setSelectedUserId(null);

    // Priorizar un tenant que tenga menos de 2 usuarios
    const tenantWithFreeSlot = tenants.find(
      (t) => availableUsers.filter((u) => u.tenantId === t.id).length < 2
    ) || tenants[0] || activeTenant;

    const existingInTarget = availableUsers.filter((u) => u.tenantId === tenantWithFreeSlot.id);
    const hasAdmin = existingInTarget.some((u) => u.roleType === 'admin');
    const hasVendedor = existingInTarget.some((u) => u.roleType === 'vendedor');

    const recommendedRole: 'admin' | 'vendedor' = hasAdmin && !hasVendedor ? 'vendedor' : 'admin';

    setUserFormData({
      name: '',
      username: '',
      email: '',
      password: '',
      tenantId: tenantWithFreeSlot.id,
      roleType: recommendedRole,
      location: `${tenantWithFreeSlot.address || 'Cercado'}, Arequipa`,
      avatar: USER_AVATAR_PRESETS[recommendedRole === 'admin' ? 0 : 1].url,
    });
    setShowUserPassword(true);
    setUserFormError(null);
    setIsUserModalOpen(true);
  };

  const handleOpenEditUserModal = (u: User) => {
    setUserModalMode('edit');
    setSelectedUserId(u.id);
    const targetTenant = tenants.find((t) => t.id === u.tenantId) || tenants[0];
    setUserFormData({
      name: u.name,
      username: u.username,
      email: u.email,
      password: u.password || '',
      tenantId: u.tenantId || targetTenant?.id || '',
      roleType: (u.roleType === 'admin' ? 'admin' : 'vendedor') as 'admin' | 'vendedor',
      location: u.location || `${targetTenant?.address || 'Cercado'}, Arequipa`,
      avatar: u.avatar || USER_AVATAR_PRESETS[0].url,
    });
    setShowUserPassword(true);
    setUserFormError(null);
    setIsUserModalOpen(true);
  };

  const handleUserFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError(null);

    if (!userFormData.name.trim()) {
      setUserFormError('El nombre completo es requerido.');
      return;
    }

    const cleanUsername = userFormData.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!cleanUsername || cleanUsername.length < 3) {
      setUserFormError('Debes crear un usuario de acceso (mínimo 3 caracteres alfanuméricos).');
      return;
    }

    const cleanPassword = userFormData.password.trim();
    if (!cleanPassword || cleanPassword.length < 4) {
      setUserFormError('Debes crear una contraseña de acceso (mínimo 4 caracteres).');
      return;
    }

    const cleanEmail = userFormData.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setUserFormError('Ingresa un correo electrónico válido para el usuario.');
      return;
    }

    // Validación estricta: Solo 2 usuarios por Tenant (1 Administrador y 1 Vendedor)
    const otherTenantUsers = availableUsers.filter(
      (u) => u.tenantId === userFormData.tenantId && (userModalMode === 'create' || u.id !== selectedUserId)
    );

    if (userModalMode === 'create' && otherTenantUsers.length >= 2) {
      setUserFormError(
        'Esta cuenta comercial ya cuenta con sus 2 usuarios obligatorios asignados (Administrador y Vendedor).'
      );
      return;
    }

    if (otherTenantUsers.some((u) => u.roleType === userFormData.roleType)) {
      const roleName = userFormData.roleType === 'admin' ? 'Administrador' : 'Vendedor';
      setUserFormError(
        `Este comercio ya cuenta con un usuario ${roleName}. La cuenta debe tener únicamente 1 Administrador y 1 Vendedor.`
      );
      return;
    }

    // Check duplicate username & email
    const dupUsername = availableUsers.some(
      (u) => (userModalMode === 'create' || u.id !== selectedUserId) && (u.username || '').toLowerCase() === cleanUsername
    );
    if (dupUsername) {
      setUserFormError(`El nombre de usuario "${cleanUsername}" ya se encuentra registrado.`);
      return;
    }

    const dupEmail = availableUsers.some(
      (u) => (userModalMode === 'create' || u.id !== selectedUserId) && (u.email || '').toLowerCase() === cleanEmail
    );
    if (dupEmail) {
      setUserFormError(`El correo "${cleanEmail}" ya se encuentra registrado en otra cuenta.`);
      return;
    }

    setIsSavingUser(true);
    try {
      if (userModalMode === 'create') {
        const created = await createUser({
          name: userFormData.name.trim(),
          username: cleanUsername,
          email: cleanEmail,
          password: cleanPassword,
          tenantId: userFormData.tenantId,
          roleType: userFormData.roleType,
          location: userFormData.location,
          avatar: userFormData.avatar,
        });
        const assignedTenant = tenants.find((t) => t.id === userFormData.tenantId);
        setCreatedCredentialsBanner({
          name: created.name,
          username: created.username,
          password: cleanPassword,
          email: created.email,
          roleTitle: created.roleTitle,
          tenantName: assignedTenant?.name || 'Comercio Arequipa',
        });
      } else if (userModalMode === 'edit' && selectedUserId) {
        await updateUser(selectedUserId, {
          name: userFormData.name.trim(),
          username: cleanUsername,
          email: cleanEmail,
          password: cleanPassword,
          tenantId: userFormData.tenantId,
          roleType: userFormData.roleType,
          location: userFormData.location,
          avatar: userFormData.avatar,
        });
      }
      setIsUserModalOpen(false);
    } catch (err: any) {
      setUserFormError(err?.message || 'Error al guardar el usuario en Supabase.');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleConfirmDeleteUser = () => {
    if (deleteConfirmUser) {
      deleteUser(deleteConfirmUser.id);
      setDeleteConfirmUser(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Observability Header */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <span className="text-2xl">🖥️</span>
            <div>
              <h1 className="text-lg font-bold">Monitoreo del Sistema & Administración Multi-Tenant</h1>
              <p className="text-xs text-slate-400">
                Observabilidad en tiempo real y ciclo de vida de tenants y usuarios en Arequipa, Perú (Zona Horaria: Lima UTC-5)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-400">Rango:</span>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="bg-slate-800 text-white px-3 py-1.5 rounded-lg border border-slate-700 font-semibold focus:outline-none"
            >
              <option value="Última hora">Última hora</option>
              <option value="Últimas 6 horas">Últimas 6 horas</option>
              <option value="Últimas 24 horas">Últimas 24 horas</option>
              <option value="Últimos 7 días">Últimos 7 días</option>
            </select>
          </div>
        </div>

        {/* General Status Bar */}
        <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-300">ESTADO GENERAL:</span>
            <span className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>OPERATIVO</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-300 font-mono">
            <span>Uptime: <strong className="text-emerald-400">99.98%</strong></span>
            <span>Tenants Registrados: <strong className="text-cyan-400">{tenants.length} comercios</strong></span>
            <span>Usuarios Clientes: <strong className="text-purple-400">{availableUsers.length} activos</strong></span>
            <span>MRR Total: <strong className="text-amber-400">S/ {totalMrr.toLocaleString()} PEN/mes</strong></span>
          </div>
        </div>

        {/* Super Admin Section Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          <button
            onClick={() => setActiveSection('all')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSection === 'all'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/50'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Vista General & Telemetría</span>
          </button>

          <button
            onClick={() => setActiveSection('tenants')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSection === 'tenants'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/50'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Tenants & Suscripciones ({tenants.length})</span>
          </button>

          <button
            onClick={() => setActiveSection('users')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSection === 'users'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/50'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Usuarios Clientes ({availableUsers.length})</span>
          </button>

          <button
            onClick={() => setActiveSection('supabase')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSection === 'supabase'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/50 ring-2 ring-emerald-400/40'
                : 'bg-slate-800 text-emerald-400 hover:text-emerald-300 hover:bg-slate-700 border border-emerald-500/30'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Base de Datos Supabase (PostgreSQL)</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          </button>
        </div>
      </div>


      {!canManageGlobal && (
        <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <span className="font-bold">Vista de Observabilidad en Modo Demostración:</span> Para crear,
              editar o eliminar Tenants y Usuarios Clientes, debes contar con permisos de Superusuario.
            </div>
          </div>
        </div>
      )}

      {/* Infrastructure Telemetry Grid */}
      {activeSection === 'all' && (
      <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Card 1: API Gateway */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">API Gateway (Express)</span>
            <Server className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-slate-900">4,280</span>
            <span className="text-xs text-slate-500 font-mono">req/min</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
            <span className="text-slate-500">Latencia p95:</span>
            <span className="font-mono font-bold text-emerald-600">42ms 🟢</span>
          </div>
        </div>

        {/* Card 2: PostgreSQL Multi-Tenant RLS */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">PostgreSQL + RLS</span>
            <Database className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-slate-900">18/50</span>
            <span className="text-xs text-slate-500 font-mono">conexiones pool</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
            <span className="text-slate-500">Aislamiento RLS:</span>
            <span className="font-mono font-bold text-emerald-600">Activo (100%) 🟢</span>
          </div>
        </div>

        {/* Card 3: Redis Streams Event Bus */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Redis Streams</span>
            <Radio className="w-4 h-4 text-rose-600" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-slate-900">312</span>
            <span className="text-xs text-slate-500 font-mono">eventos/seg</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
            <span className="text-slate-500">Consumer Lag:</span>
            <span className="font-mono font-bold text-emerald-600">0ms (Al día) 🟢</span>
          </div>
        </div>

        {/* Card 4: MRR & Facturación */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Facturación SaaS</span>
            <CreditCard className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-amber-700">S/ {totalMrr.toLocaleString()}</span>
            <span className="text-xs text-slate-500 font-mono">PEN/mes</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
            <span className="text-slate-500">Comercios Activos:</span>
            <span className="font-mono font-bold text-indigo-600">{tenants.length} en Arequipa</span>
          </div>
        </div>
      </div>

      {/* Top 5 Tenants Usage & Global Business Today */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top Tenants (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-900">
              Top Comercios (Por Uso de Recursos de Servidor)
            </h3>
            <span className="text-[11px] text-slate-400">Umbral de alerta: &gt; 30%</span>
          </div>

          <div className="space-y-3 pt-2">
            {topTenants.map((item, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{item.name}</span>
                  <span className="font-mono font-bold text-slate-900">{item.percent}% 🟢</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(item.percent * 3, 100)}%` }}
                    className={`h-full ${item.color} rounded-full transition-all duration-500`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Global Business Metrics (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-slate-900">
            Métricas Comerciales en Arequipa (Hoy)
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-500 text-[11px]">Pedidos Procesados</div>
              <div className="text-xl font-black text-slate-900 mt-1">1,245</div>
              <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">↑ 12% vs ayer</div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-500 text-[11px]">Ventas Globales</div>
              <div className="text-xl font-black text-slate-900 mt-1">S/ 46,850</div>
              <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">↑ 8% vs ayer</div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-500 text-[11px]">Nuevos Clientes</div>
              <div className="text-xl font-black text-slate-900 mt-1">45</div>
              <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">↑ 5 hoy</div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-500 text-[11px]">Citas Agendadas</div>
              <div className="text-xl font-black text-slate-900 mt-1">89</div>
              <div className="text-[10px] text-cyan-600 font-semibold mt-0.5">Cercado & Yanahuara</div>
            </div>
          </div>
        </div>
      </div>
      </>
      )}

      {/* SECTION 1: TENANTS & SAAS SUBSCRIPTIONS CRUD MANAGEMENT */}

      {(activeSection === 'all' || activeSection === 'tenants') && (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-base text-slate-900">
                Gestión de Tenants y Suscripciones SaaS
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Control Super Admin
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Crea, modifica planes de suscripción y elimina comercios en Arequipa. Moneda: <strong>Soles (PEN)</strong>.
            </p>
          </div>

          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear Nuevo Tenant</span>
          </button>
        </div>

        {/* Tenants Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
              <tr>
                <th className="p-3">Comercio (Tenant)</th>
                <th className="p-3">Suscripción SaaS</th>
                <th className="p-3">Ubicación & Contacto</th>
                <th className="p-3 text-center">Cuota Mensual</th>
                <th className="p-3 text-center">Recursos & Usuarios</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {tenants.map((t) => {
                const planDetails = PLAN_INFO[t.plan] || PLAN_INFO.pro;
                const isCurrentActive = activeTenant.id === t.id;

                return (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition">
                    <td className="p-3">
                      <div className="flex items-center space-x-3">
                        <img
                          src={t.logo}
                          alt={t.name}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                            <span className="truncate">{t.name}</span>
                            {isCurrentActive && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                Contexto Activo
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{t.businessType}</div>
                          <div className="text-[10px] text-slate-400 font-mono">ID: {t.id}</div>
                        </div>
                      </div>
                    </td>

                    <td className="p-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase inline-block border ${planDetails.badgeColor}`}
                      >
                        Plan {planDetails.label}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-1 max-w-[200px] truncate">
                        {planDetails.description}
                      </div>
                    </td>

                    <td className="p-3">
                      <div className="text-slate-800 flex items-center space-x-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <span className="truncate max-w-[190px]">{t.address || 'Arequipa, Perú'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center space-x-1 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{t.phone}</span>
                      </div>
                    </td>

                    <td className="p-3 text-center">
                      <div className="font-bold text-slate-900 text-sm">
                        S/ {t.monthlyFee}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono block">PEN / mes</span>
                    </td>

                    <td className="p-3 text-center">
                      <div className="inline-flex items-center space-x-1 font-mono text-xs">
                        <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-700 font-bold">
                          {t.resourceUsagePercent || 15}%
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600">{t.activeUsers || 1} usr</span>
                      </div>
                    </td>

                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        {/* Switch / Inspect Context */}
                        <button
                          onClick={() => setActiveTenantId(t.id)}
                          title="Conmutar contexto a este comercio"
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            isCurrentActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isCurrentActive ? 'En Uso' : 'Conmutar'}
                        </button>

                        {/* Edit Button */}
                        <button
                          onClick={() => handleOpenEditModal(t)}
                          title="Modificar comercio y suscripción"
                          className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => setDeleteConfirmTenant(t)}
                          title="Eliminar comercio y suscripción"
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* SECTION 2: CLIENT USERS CRUD MANAGEMENT (Admin & Vendedor) */}
      {(activeSection === 'all' || activeSection === 'users') && (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <KeyRound className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-base text-slate-900">
                Administración de Usuarios Clientes (Admin & Vendedor)
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                Control Exclusivo Superusuario
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Gestión de cuentas para los comercios de Arequipa: exactamente <strong>2 usuarios por cuenta (Tenant)</strong>: 1 Administrador y 1 Vendedor.
            </p>
          </div>

          <button
            onClick={handleOpenCreateUserModal}
            className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm transition shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Crear Usuario Cliente</span>
          </button>
        </div>

        {/* Rule Banner: 2 Users per Tenant */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-purple-50 via-indigo-50 to-slate-50 border border-purple-100 flex items-start space-x-3 text-xs">
          <ShieldAlert className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
          <div className="text-slate-700 space-y-1">
            <span className="font-bold text-purple-900 block">
              Regla de Cuentas: Exactamente 2 Usuarios por Tenant (Administrador y Vendedor)
            </span>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Cada comercio registrado en Arequipa dispone de <strong>1 cuenta de Administrador</strong> (control integral, almacén y configuración) y <strong>1 cuenta de Vendedor</strong> (atención al cliente, catálogo y CRM comercial). El Superusuario gestiona la plataforma globalmente.
            </p>
          </div>
        </div>

        {/* Newly Created Credentials Confirmation Banner */}
        {createdCredentialsBanner && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-extrabold text-emerald-900">
                  Credenciales creadas y guardadas en Supabase ({createdCredentialsBanner.roleTitle})
                </span>
              </div>
              <div className="text-[11px] text-emerald-800 flex flex-wrap gap-x-4 gap-y-1 font-mono">
                <span>Comercio: <strong>{createdCredentialsBanner.tenantName}</strong></span>
                <span>Usuario: <strong className="text-indigo-700">{createdCredentialsBanner.username}</strong></span>
                <span>Contraseña: <strong className="text-indigo-700">{createdCredentialsBanner.password}</strong></span>
                <span>Correo: <strong>{createdCredentialsBanner.email}</strong></span>
              </div>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const txt = `Comercio: ${createdCredentialsBanner.tenantName}\nRol: ${createdCredentialsBanner.roleTitle}\nUsuario: ${createdCredentialsBanner.username}\nCorreo: ${createdCredentialsBanner.email}\nContraseña: ${createdCredentialsBanner.password}`;
                  navigator.clipboard.writeText(txt);
                  setCopiedCreds(true);
                  setTimeout(() => setCopiedCreds(false), 2500);
                }}
                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition cursor-pointer"
              >
                {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCreds ? 'Copiado' : 'Copiar Credenciales'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentialsBanner(null)}
                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                title="Cerrar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
              <tr>
                <th className="p-3">Usuario Cliente</th>
                <th className="p-3">Rol Asignado</th>
                <th className="p-3">Comercio Asignado</th>
                <th className="p-3">Ubicación Arequipa</th>
                <th className="p-3">Credenciales de Acceso</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {availableUsers.map((u) => {
                const assignedTenant = tenants.find((t) => t.id === u.tenantId);
                const isSuper = u.roleType === 'superusuario' || u.role === 'super_admin';
                const isAdmin = u.roleType === 'admin' || u.role === 'tenant_admin' || u.role === 'tenant_owner';
                const isVendedor = u.roleType === 'vendedor' || u.role === 'employee';

                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition">
                    <td className="p-3">
                      <div className="flex items-center space-x-2.5">
                        <img
                          src={u.avatar}
                          alt={u.name}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{u.name}</div>
                          <div className="text-slate-400 font-mono text-[11px] truncate">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase inline-flex items-center space-x-1 border ${
                          isSuper
                            ? 'bg-purple-100 text-purple-800 border-purple-200'
                            : isAdmin
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {isSuper && <ShieldCheck className="w-3 h-3 mr-1" />}
                        {isAdmin && <Building2 className="w-3 h-3 mr-1" />}
                        {isVendedor && <Users className="w-3 h-3 mr-1" />}
                        <span>{u.roleTitle || (u.role || 'tenant_admin').replace('_', ' ')}</span>
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800 truncate max-w-[200px]">
                        {isSuper ? 'Global (Todos los Tenants)' : assignedTenant?.name || 'Galería Central Mercaderes'}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate max-w-[200px]">
                        {isSuper ? 'all-tenants' : `Tenant: ${u.tenantId}`}
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="text-slate-800 font-medium flex items-center space-x-1">
                        <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate max-w-[180px]">{u.location || 'Arequipa, Perú'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">Lima (UTC-5)</div>
                    </td>
                    <td className="p-3 font-mono">
                      <div className="text-slate-700 text-[11px]">
                        usr: <strong className="text-indigo-600">{u.username}</strong>
                      </div>
                      <div className="text-[10px] text-slate-400">pass: {u.password || '123'}</div>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        {/* Simulate Session */}
                        <button
                          onClick={() => {
                            setCurrentUserRole(u.role);
                            if (u.tenantId && u.tenantId !== 'all') {
                              setActiveTenantId(u.tenantId);
                            }
                          }}
                          title="Simular inicio de sesión con este usuario"
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs transition cursor-pointer"
                        >
                          Simular
                        </button>

                        {/* Edit User Button */}
                        {!isSuper && (
                          <button
                            onClick={() => handleOpenEditUserModal(u)}
                            title="Modificar usuario cliente"
                            className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete User Button (Disabled for super admin) */}
                        {!isSuper && (
                          <button
                            onClick={() => setDeleteConfirmUser(u)}
                            title="Eliminar usuario cliente"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* SECTION 3: SUPABASE DATABASE ARCHITECTURE & INTEGRATION */}
      {(activeSection === 'all' || activeSection === 'supabase') && (
        <div className="space-y-4">
          <SupabaseManager />
        </div>
      )}

      {/* MODAL 1: CREATE & EDIT TENANT */}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
                  {modalMode === 'create' ? <Plus className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {modalMode === 'create'
                      ? 'Registrar Nuevo Comercio (Tenant)'
                      : `Modificar Tenant & Suscripción: ${formData.name}`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Arequipa, Perú • Zona Horaria Lima (America/Lima)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* 1. Basic Commercial Data */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre Comercial del Tenant *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Zapatería Arequipeña"
                    value={formData.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        name,
                        slug:
                          modalMode === 'create'
                            ? name.toLowerCase().replace(/[^a-z0-9]/g, '')
                            : prev.slug,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Giro / Rubro Comercial *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Moda, Calzado y Cuero"
                    value={formData.businessType}
                    onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-medium text-slate-900"
                  />
                </div>
              </div>

              {/* 2. SaaS Subscription Plan Banner (Single Plan: 99.00 PEN) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Plan de Suscripción SaaS (Tarifa Única Oficial) *
                </label>
                <div className="p-4 rounded-2xl border-2 border-indigo-500 bg-gradient-to-r from-indigo-50/80 via-purple-50/60 to-indigo-50/80 shadow-xs space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-indigo-100">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">
                        Plan Único Comercial
                      </span>
                      <h4 className="text-sm font-black text-slate-900">
                        Suscripción Estándar Todo Incluido
                      </h4>
                    </div>
                    <div className="flex items-baseline space-x-1">
                      <span className="text-2xl font-black text-indigo-700">S/ 99.00</span>
                      <span className="text-xs text-slate-500 font-semibold">PEN / mes</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>Catálogo de Venta público con enlace único</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>2 Usuarios incluidos: 1 Admin y 1 Vendedor</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>Pedidos WhatsApp, POS y Carrito Web</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>Control de Almacén Arequipa & CRM</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Monthly Fee & Subdomain */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cuota Mensual Oficial (S/ PEN)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 font-bold text-slate-500">S/</span>
                    <input
                      type="number"
                      readOnly
                      value={99.00}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-100 font-black text-indigo-700 font-mono cursor-not-allowed text-sm"
                    />
                    <span className="absolute right-3 top-2 text-[11px] font-bold text-emerald-600">
                      Tarifa Plana
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subdominio / Slug</label>
                  <input
                    type="text"
                    required
                    placeholder="zapateria-arequipa"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '') })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-mono text-slate-900 text-xs"
                  />
                </div>
              </div>

              {/* 3. Location in Arequipa */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Dirección en Arequipa, Perú *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Calle Mercaderes 314, Cercado de Arequipa"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 text-slate-900"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  <span className="text-[10px] text-slate-400 self-center">Sugerencias:</span>
                  {AREQUIPA_ADDRESS_PRESETS.slice(0, 3).map((addr, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setFormData({ ...formData, address: addr })}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                    >
                      {addr.split(',')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Contact Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Teléfono WhatsApp</label>
                  <input
                    type="text"
                    placeholder="+51 954 123 456"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Correo de Contacto</label>
                  <input
                    type="email"
                    placeholder="contacto@comercio.pe"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 text-slate-900"
                  />
                </div>
              </div>

              {/* 5. Logo Selection (PC, Mobile & URL) */}
              <div className="space-y-2">
                <ImageUploadField
                  label="Imagen / Logo Comercial (PC, Móvil o URL)"
                  value={formData.logo}
                  onChange={(val) => setFormData({ ...formData, logo: val })}
                  shape="square"
                  maxSizePx={420}
                  fallbackUrl={LOGO_PRESETS[0].url}
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-slate-400">Presets:</span>
                  {LOGO_PRESETS.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setFormData({ ...formData, logo: p.url })}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200 transition cursor-pointer"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 6. Initial Users Credentials Setup (Only for Create) */}
              {modalMode === 'create' && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="font-bold text-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Credenciales de Acceso Iniciales (2 Usuarios del Tenant)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          adminPassword: generateCredentialPassword('Adm'),
                          vendedorPassword: generateCredentialPassword('Vnd'),
                        }))
                      }
                      className="text-[10px] px-2 py-0.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold flex items-center space-x-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Regenerar Claves</span>
                    </button>
                  </div>

                  {/* Admin credentials */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        Usuario Administrador
                      </label>
                      <input
                        type="text"
                        placeholder={formData.slug ? `admin_${formData.slug}` : 'admin_comercio'}
                        value={formData.adminUsername}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            adminUsername: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        Contraseña Administrador *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Mín. 4 caracteres"
                        value={formData.adminPassword}
                        onChange={(e) => setFormData({ ...formData, adminPassword: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Vendedor credentials */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        Usuario Vendedor
                      </label>
                      <input
                        type="text"
                        placeholder={formData.slug ? `vendedor_${formData.slug}` : 'vendedor_comercio'}
                        value={formData.vendedorUsername}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            vendedorUsername: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        Contraseña Vendedor *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Mín. 4 caracteres"
                        value={formData.vendedorPassword}
                        onChange={(e) => setFormData({ ...formData, vendedorPassword: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-mono text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  disabled={isSavingTenant}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingTenant}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-xs cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {isSavingTenant ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>
                        {modalMode === 'create' ? 'Crear Tenant y Suscripción' : 'Guardar Modificaciones'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CREATE & EDIT CLIENT USER (Admin & Vendedor) */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-purple-50/60">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-700 text-white flex items-center justify-center font-bold">
                  {userModalMode === 'create' ? <UserPlus className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {userModalMode === 'create'
                      ? 'Registrar Nuevo Usuario Cliente'
                      : `Modificar Usuario Cliente: ${userFormData.name}`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Asignación de rol (Admin o Vendedor con CRM) en Arequipa, Perú
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsUserModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Form */}
            <form onSubmit={handleUserFormSubmit} className="p-6 space-y-4 text-xs">
              {userFormError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{userFormError}</span>
                </div>
              )}

              {/* 1. Full Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Lucía Benavides"
                    value={userFormData.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setUserFormData((prev) => ({
                        ...prev,
                        name,
                        username:
                          userModalMode === 'create' && !prev.username
                            ? name.toLowerCase().replace(/[^a-z0-9]/g, '')
                            : prev.username,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Correo Electrónico *</label>
                  <input
                    type="email"
                    required
                    placeholder="lucia@galeriacentral.pe"
                    value={userFormData.email}
                    onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 font-medium text-slate-900"
                  />
                </div>
              </div>

              {/* 2. Credenciales de Acceso (Usuario y Contraseña obligatorias) */}
              <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-1.5 font-bold text-purple-900 text-xs">
                    <KeyRound className="w-4 h-4 text-purple-700" />
                    <span>Credenciales de Acceso del Usuario *</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const base = (userFormData.name || 'usuario')
                          .toLowerCase()
                          .replace(/[^a-z0-9]/g, '')
                          .slice(0, 12);
                        const prefix = userFormData.roleType === 'admin' ? 'admin' : 'vendedor';
                        const suggested = `${prefix}_${base || 'aqp'}`;
                        setUserFormData((prev) => ({
                          ...prev,
                          username: suggested,
                          email: prev.email || `${suggested}@galerias.pe`,
                          password: prev.password || generateCredentialPassword('Aqp'),
                        }));
                      }}
                      className="text-[10px] px-2 py-1 rounded-lg bg-white hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold flex items-center space-x-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Autocompletar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setUserFormData((prev) => ({
                          ...prev,
                          password: generateCredentialPassword(prev.roleType === 'admin' ? 'Adm' : 'Vnd'),
                        }))
                      }
                      className="text-[10px] px-2 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold flex items-center space-x-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Generar Clave</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Usuario de Acceso *</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      placeholder="Ej. vendedor_lucia"
                      value={userFormData.username}
                      onChange={(e) =>
                        setUserFormData({
                          ...userFormData,
                          username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contraseña de Acceso *</label>
                    <div className="relative">
                      <input
                        type={showUserPassword ? 'text' : 'password'}
                        required
                        minLength={4}
                        placeholder="Mín. 4 caracteres (ej. Aqp#2026)"
                        value={userFormData.password}
                        onChange={(e) => setUserFormData({ ...userFormData, password: e.target.value })}
                        className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 font-mono text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowUserPassword((prev) => !prev)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={showUserPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      >
                        {showUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Role Selector (Admin vs Vendedor - Strict 2 users per tenant rule) */}
              {(() => {
                const otherUsersInSelectedTenant = availableUsers.filter(
                  (u) => u.tenantId === userFormData.tenantId && (userModalMode === 'create' || u.id !== selectedUserId)
                );
                const selectedHasAdmin = otherUsersInSelectedTenant.some((u) => u.roleType === 'admin');
                const selectedHasVendedor = otherUsersInSelectedTenant.some((u) => u.roleType === 'vendedor');
                const selectedIsFull = otherUsersInSelectedTenant.length >= 2;

                return (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-slate-700">
                        Rol del Usuario Cliente (1 Admin y 1 Vendedor por cuenta) *
                      </label>
                      {selectedIsFull && (
                        <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                          Cuenta con 2/2 usuarios completos
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {/* Admin Option */}
                      <div
                        onClick={() => {
                          if (!selectedHasAdmin) {
                            setUserFormData({ ...userFormData, roleType: 'admin' });
                          }
                        }}
                        className={`p-3 rounded-2xl border transition ${
                          selectedHasAdmin
                            ? 'opacity-50 cursor-not-allowed bg-slate-100 border-slate-200'
                            : userFormData.roleType === 'admin'
                            ? 'border-indigo-600 bg-indigo-50/70 shadow-xs ring-1 ring-indigo-500 cursor-pointer'
                            : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                              <Building2 className="w-3.5 h-3.5" />
                            </div>
                            <span className="font-extrabold text-xs text-slate-900">Cliente Admin</span>
                          </div>
                          {selectedHasAdmin && (
                            <span className="text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                              Ocupado
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Administrador del comercio: 6 módulos completos, catálogo, pedidos, CRM, almacén y análisis.
                        </p>
                      </div>

                      {/* Vendedor Option */}
                      <div
                        onClick={() => {
                          if (!selectedHasVendedor) {
                            setUserFormData({ ...userFormData, roleType: 'vendedor' });
                          }
                        }}
                        className={`p-3 rounded-2xl border transition ${
                          selectedHasVendedor
                            ? 'opacity-50 cursor-not-allowed bg-slate-100 border-slate-200'
                            : userFormData.roleType === 'vendedor'
                            ? 'border-emerald-600 bg-emerald-50/70 shadow-xs ring-1 ring-emerald-500 cursor-pointer'
                            : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                              <Users className="w-3.5 h-3.5" />
                            </div>
                            <span className="font-extrabold text-xs text-slate-900">Cliente Vendedor</span>
                          </div>
                          {selectedHasVendedor && (
                            <span className="text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                              Ocupado
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Empleado de atención y ventas con <strong>acceso autorizado a CRM</strong>, Catálogo, Pedidos y Agenda.
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 4. Assigned Tenant (Comercio en Arequipa) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Comercio Asignado (Tenant en Arequipa) *
                </label>
                <select
                  value={userFormData.tenantId}
                  onChange={(e) => {
                    const tId = e.target.value;
                    const matchedTenant = tenants.find((t) => t.id === tId);
                    const tenantExistingUsers = availableUsers.filter(
                      (u) => u.tenantId === tId && (userModalMode === 'create' || u.id !== selectedUserId)
                    );
                    const hasAdmin = tenantExistingUsers.some((u) => u.roleType === 'admin');
                    const hasVendedor = tenantExistingUsers.some((u) => u.roleType === 'vendedor');

                    let nextRole = userFormData.roleType;
                    if (hasAdmin && !hasVendedor) nextRole = 'vendedor';
                    else if (hasVendedor && !hasAdmin) nextRole = 'admin';

                    setUserFormData({
                      ...userFormData,
                      tenantId: tId,
                      roleType: nextRole,
                      location: matchedTenant ? `${matchedTenant.address || 'Cercado'}, Arequipa` : userFormData.location,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 font-medium text-slate-900"
                >
                  {tenants.map((t) => {
                    const tUsers = availableUsers.filter(
                      (u) => u.tenantId === t.id && (userModalMode === 'create' || u.id !== selectedUserId)
                    );
                    const isFull = tUsers.length >= 2;
                    const slotInfo = isFull
                      ? '✓ 2/2 usuarios completos'
                      : tUsers.length === 1
                      ? `1/2 usuarios (disponible: ${tUsers[0].roleType === 'admin' ? 'Vendedor' : 'Admin'})`
                      : '0/2 usuarios (ambos disponibles)';

                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} — {slotInfo}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* 5. Geographic Location */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Sede / Ubicación Geográfica en Arequipa
                </label>
                <input
                  type="text"
                  value={userFormData.location}
                  onChange={(e) => setUserFormData({ ...userFormData, location: e.target.value })}
                  placeholder="Calle Mercaderes 314, Cercado de Arequipa"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none text-slate-900"
                />
              </div>

              {/* 6. Avatar Selection (PC, Mobile & Presets) */}
              <div className="space-y-2">
                <ImageUploadField
                  label="Avatar de Perfil (PC, Móvil o URL)"
                  value={userFormData.avatar}
                  onChange={(val) => setUserFormData({ ...userFormData, avatar: val })}
                  shape="circle"
                  maxSizePx={400}
                  fallbackUrl={USER_AVATAR_PRESETS[0].url}
                  accentColor="purple"
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-slate-400">Presets:</span>
                  {USER_AVATAR_PRESETS.map((av, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setUserFormData({ ...userFormData, avatar: av.url })}
                      className={`text-[10px] px-2 py-0.5 rounded-lg border transition cursor-pointer ${
                        userFormData.avatar === av.url
                          ? 'bg-purple-100 text-purple-800 border-purple-400 font-bold'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                      }`}
                    >
                      {av.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  disabled={isSavingUser}
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold transition shadow-xs cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {isSavingUser ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>
                        {userModalMode === 'create' ? 'Crear Usuario y Credenciales' : 'Guardar Modificaciones'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE TENANT CONFIRMATION */}
      {deleteConfirmTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-extrabold text-base text-slate-900">
                ¿Eliminar Tenant y Suscripción?
              </h3>
              <p className="text-xs text-slate-500">
                Estás a punto de eliminar al comercio <strong>"{deleteConfirmTenant.name}"</strong> y revocar
                su suscripción SaaS del plan {(deleteConfirmTenant.plan || 'pro').toUpperCase()} (S/ {deleteConfirmTenant.monthlyFee}/mes) en Arequipa.
              </p>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] space-y-0.5">
              <div className="font-bold flex items-center space-x-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Advertencia de Superusuario</span>
              </div>
              <p>Los catálogos, pedidos y credenciales asociadas a este tenant serán dados de baja.</p>
            </div>

            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmTenant(null)}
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

      {/* MODAL 4: DELETE CLIENT USER CONFIRMATION */}
      {deleteConfirmUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-extrabold text-base text-slate-900">
                ¿Eliminar Usuario Cliente?
              </h3>
              <p className="text-xs text-slate-500">
                Estás a punto de dar de baja al usuario <strong>"{deleteConfirmUser.name}"</strong> (
                {deleteConfirmUser.roleTitle}), usuario <code>{deleteConfirmUser.username}</code>.
              </p>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] space-y-0.5">
              <div className="font-bold flex items-center space-x-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Revocación de Credenciales</span>
              </div>
              <p>Este usuario ya no podrá iniciar sesión en la plataforma ni acceder a los datos de la tienda.</p>
            </div>

            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                className="w-1/2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUser}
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
