-- ==============================================================================
-- GALERÍAS SAAS (AREQUIPA, PERÚ) - ESTRUCTURA DE BASE DE DATOS SUPABASE
-- Multi-Tenancy con Aislamiento RLS (Row Level Security) y Moneda Soles (PEN)
-- ==============================================================================

-- 1. EXTENSIONES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. ENUMS
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'tenant_owner', 'tenant_admin', 'employee');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE user_role_type AS ENUM ('superusuario', 'admin', 'vendedor');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE subscription_plan AS ENUM ('basico', 'pro', 'premium', 'business');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE subscription_status AS ENUM ('active', 'trial', 'past_due', 'canceled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_channel AS ENUM ('WhatsApp', 'CatalogoWeb', 'TiendaFisica');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_status AS ENUM ('creado', 'confirmado', 'entregado', 'cancelado');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE customer_segment AS ENUM ('Nuevo', 'Recurrente', 'VIP', 'En Riesgo');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE appointment_status AS ENUM ('agendada', 'confirmada', 'realizada', 'no_show', 'cancelada');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE purchase_order_status AS ENUM ('borrador', 'enviada', 'recibida', 'cancelada');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE transfer_status AS ENUM ('pendiente', 'en_transito', 'completada');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE adjustment_status AS ENUM ('pendiente', 'aprobado', 'rechazado');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. TABLA: TENANTS (Comercios y Galerías en Arequipa - Plan Único S/ 99.00 PEN)
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    business_type VARCHAR(80) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120) NOT NULL,
    logo TEXT,
    plan subscription_plan NOT NULL DEFAULT 'pro',
    status subscription_status NOT NULL DEFAULT 'active',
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

-- 4. TABLA: USUARIOS (Superusuario + 2 por Tenant: Administrador y Vendedor)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    supabase_auth_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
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

-- Asegurar columnas si las tablas ya existían de una versión previa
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

-- Eliminar políticas previas antes de convertir columnas ENUM heredadas a VARCHAR(40)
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

-- Convertir role y role_type a VARCHAR(40) si existían como ENUM incompleto y quitar CHECK previos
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

-- 5. TABLA: PRODUCTOS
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

-- 6. TABLA: VARIANTES DE PRODUCTO (Stock Físico y Almacén en Arequipa)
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

-- 7. TABLA: CLIENTES (CRM)
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120),
    source VARCHAR(50) NOT NULL DEFAULT 'WhatsApp',
    segment customer_segment NOT NULL DEFAULT 'Nuevo',
    tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    total_orders INTEGER NOT NULL DEFAULT 0,
    total_spent NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    last_purchase_date TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. TABLA: INTERACCIONES CRM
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

-- 9. TABLA: PEDIDOS Y VENTAS
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_number VARCHAR(40) NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,
    channel order_channel NOT NULL DEFAULT 'WhatsApp',
    total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status order_status NOT NULL DEFAULT 'creado',
    notes TEXT,
    delivery_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. TABLA: ITEMS DE PEDIDO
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

-- 11. TABLA: CITAS / AGENDA
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,
    service_type VARCHAR(100) NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time VARCHAR(10) NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    status appointment_status NOT NULL DEFAULT 'agendada',
    staff_assigned VARCHAR(120) NOT NULL,
    notes TEXT,
    linked_order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. TABLA: PROVEEDORES
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    contact VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120) NOT NULL,
    lead_time_days INTEGER NOT NULL DEFAULT 3,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. TABLA: ÓRDENES DE COMPRA
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    oc_number VARCHAR(40) NOT NULL,
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    supplier_name VARCHAR(150) NOT NULL,
    status purchase_order_status NOT NULL DEFAULT 'borrador',
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    received_at TIMESTAMPTZ
);

ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 14. TABLA: TRANSFERENCIAS Y AJUSTES DE STOCK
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
    status transfer_status NOT NULL DEFAULT 'pendiente',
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
    status adjustment_status NOT NULL DEFAULT 'pendiente',
    approved_by VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. TABLA: EVENTOS DEL SISTEMA / EVENT BUS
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
ALTER TABLE IF EXISTS public.customers ADD COLUMN IF NOT EXISTS segment customer_segment NOT NULL DEFAULT 'Nuevo';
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

    -- Eliminar CHECK constraints heredadas y convertir cualquier ENUM (USER-DEFINED) en tablas operativas a VARCHAR(50)
    FOR con IN
        SELECT c.conname, t.relname
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_namespace n ON t.relnamespace = n.oid
        WHERE n.nspname = 'public'
          AND t.relname IN ('tenants', 'customers', 'orders', 'appointments', 'purchase_orders', 'stock_transfers', 'inventory_adjustments')
          AND c.contype = 'c'
          AND pg_get_constraintdef(c.oid) ~* '\y(plan|status|segment|source|channel)\y'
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

-- ==============================================================================
-- ÍNDICES PARA ALTO RENDIMIENTO
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_products_tenant ON products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_variants_tenant ON product_variants(tenant_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant ON orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_customers_tenant ON customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_appointments_tenant ON appointments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);

-- Regla de Integridad de Usuarios: Solo 2 usuarios por Tenant (1 Administrador y 1 Vendedor)
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_all ON users (username); EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_user_role ON users (tenant_id, role_type) WHERE tenant_id IS NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_sku_idx ON product_variants (tenant_id, sku); EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ==============================================================================
-- PERMISOS DE ESQUEMA, TABLAS Y ROW LEVEL SECURITY (RLS) - LECTURA Y ESCRITURA
-- ==============================================================================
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

-- Eliminar TODAS las políticas previas que puedan estar bloqueando escrituras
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

-- Funciones auxiliares SECURITY DEFINER (evitan recursión RLS en public.users)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role TEXT;
BEGIN
    v_role := NULLIF(auth.jwt() -> 'app_metadata' ->> 'role', '');
    IF v_role IS NOT NULL THEN RETURN v_role; END IF;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.role::text INTO v_role FROM public.users u
        WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role_type()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role_type TEXT;
BEGIN
    v_role_type := NULLIF(auth.jwt() -> 'app_metadata' ->> 'role_type', '');
    IF v_role_type IS NOT NULL THEN RETURN v_role_type; END IF;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.role_type::text INTO v_role_type FROM public.users u
        WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_role_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tenant UUID;
BEGIN
    BEGIN
        v_tenant := NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::UUID;
        IF v_tenant IS NOT NULL THEN RETURN v_tenant; END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    IF auth.uid() IS NOT NULL THEN
        SELECT u.tenant_id INTO v_tenant FROM public.users u
        WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid() LIMIT 1;
    END IF;
    RETURN v_tenant;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(public.current_user_role(), '') = 'super_admin'
        OR COALESCE(public.current_user_role_type(), '') = 'superusuario';
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.is_super_admin()
        OR COALESCE(public.current_user_role(), '') IN ('tenant_owner', 'tenant_admin')
        OR COALESCE(public.current_user_role_type(), '') = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_member(row_tenant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.is_super_admin()
        OR (row_tenant_id IS NOT NULL AND row_tenant_id = public.current_user_tenant_id());
$$;

-- Políticas por nivel de privilegio (authenticated) + acceso operativo de app (anon)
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

-- Recargar caché de esquema de PostgREST para que las columnas agregadas estén disponibles de inmediato
NOTIFY pgrst, 'reload schema';
