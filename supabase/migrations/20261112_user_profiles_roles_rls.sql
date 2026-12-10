-- ==============================================================================
-- MIGRACIÓN SQL: PERFILES DE USUARIO (role, role_type) Y POLÍTICAS RLS POR PRIVILEGIO
-- Proyecto: Galerías SaaS (Arequipa, Perú)
-- Idempotente y segura para ejecutar en Supabase SQL Editor sin pérdida de datos
-- ==============================================================================

-- 1. Eliminar políticas previas ANTES de modificar tipos de columna (evita error de dependencia en políticas)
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

-- 2. Asegurar tabla de perfiles de usuario (users) con columnas explícitas 'role' y 'role_type'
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

-- Sincronizar valores coherentes entre 'role' y 'role_type'
UPDATE public.users SET role_type = 'superusuario' WHERE role::text IN ('super_admin', 'superusuario') AND COALESCE(role_type::text, '') <> 'superusuario';
UPDATE public.users SET role_type = 'vendedor'     WHERE role::text IN ('employee', 'vendedor', 'seller', 'empleado') AND COALESCE(role_type::text, '') <> 'vendedor';
UPDATE public.users SET role_type = 'admin'        WHERE role::text IN ('tenant_admin', 'tenant_owner', 'admin') AND COALESCE(role_type::text, '') <> 'admin';

UPDATE public.users SET role = 'super_admin'  WHERE role_type::text = 'superusuario' AND COALESCE(role::text, '') <> 'super_admin';
UPDATE public.users SET role = 'employee'     WHERE role_type::text = 'vendedor'     AND COALESCE(role::text, '') <> 'employee';
UPDATE public.users SET role = 'tenant_admin' WHERE role_type::text = 'admin'        AND COALESCE(role::text, '') NOT IN ('tenant_admin', 'tenant_owner');

-- Si existiera una tabla alternativa 'public.profiles', asegurar también 'role' y 'role_type'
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

-- Asegurar columnas faltantes en otras tablas operativas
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

-- Índices de unicidad para usuarios (máx. 1 Admin y 1 Vendedor por Tenant)
DO $$
BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_all ON public.users (username);
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_user_role ON public.users (tenant_id, role_type) WHERE tenant_id IS NOT NULL;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_sku_idx ON public.product_variants (tenant_id, sku);
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 3. Permisos de esquema y objetos para roles Supabase
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

-- 4. Funciones auxiliares SECURITY DEFINER (evitan recursión RLS en public.users)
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
    IF v_role IS NOT NULL THEN
        RETURN v_role;
    END IF;

    IF auth.uid() IS NOT NULL THEN
        SELECT u.role::text INTO v_role
        FROM public.users u
        WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid()
        LIMIT 1;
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
    IF v_role_type IS NOT NULL THEN
        RETURN v_role_type;
    END IF;

    IF auth.uid() IS NOT NULL THEN
        SELECT u.role_type::text INTO v_role_type
        FROM public.users u
        WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid()
        LIMIT 1;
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
        IF v_tenant IS NOT NULL THEN
            RETURN v_tenant;
        END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

    IF auth.uid() IS NOT NULL THEN
        SELECT u.tenant_id INTO v_tenant
        FROM public.users u
        WHERE u.supabase_auth_id = auth.uid() OR u.id = auth.uid()
        LIMIT 1;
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

-- 5. Limpiar políticas anteriores y configurar RLS por nivel de privilegio
DO $$
DECLARE
    pol RECORD;
    tbl TEXT;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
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
END $$;

-- ------------------------------------------------------------------------------
-- POLÍTICAS PARA USUARIOS AUTENTICADOS (POR NIVEL DE PRIVILEGIO RBAC)
-- Superusuario: control total global
-- Administrador de Tienda: lectura/escritura completa en su tenant_id
-- Vendedor: lectura en su tenant_id + escritura operativa (pedidos, clientes, citas)
-- ------------------------------------------------------------------------------

DO $$
BEGIN
    -- USERS
    IF to_regclass('public.users') IS NOT NULL THEN
        CREATE POLICY "users_auth_superadmin_all" ON public.users AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
        CREATE POLICY "users_auth_admin_tenant_all" ON public.users AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id())
            WITH CHECK (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id());
        CREATE POLICY "users_auth_member_read" ON public.users AS PERMISSIVE FOR SELECT TO authenticated
            USING (id = auth.uid() OR supabase_auth_id = auth.uid() OR tenant_id = public.current_user_tenant_id());
        -- Cliente de la app (login y gestión directa sin JWT Supabase Auth)
        CREATE POLICY "users_anon_all" ON public.users AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    -- PROFILES (si existe)
    IF to_regclass('public.profiles') IS NOT NULL THEN
        CREATE POLICY "profiles_auth_superadmin_all" ON public.profiles AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
        CREATE POLICY "profiles_auth_self_rw" ON public.profiles AS PERMISSIVE FOR ALL TO authenticated
            USING (id = auth.uid() OR public.is_tenant_member(tenant_id))
            WITH CHECK (id = auth.uid() OR (public.is_tenant_admin() AND tenant_id = public.current_user_tenant_id()));
        CREATE POLICY "profiles_anon_all" ON public.profiles AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    -- TENANTS
    IF to_regclass('public.tenants') IS NOT NULL THEN
        CREATE POLICY "tenants_auth_superadmin_all" ON public.tenants AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
        CREATE POLICY "tenants_auth_member_read" ON public.tenants AS PERMISSIVE FOR SELECT TO authenticated
            USING (id = public.current_user_tenant_id());
        CREATE POLICY "tenants_auth_admin_update" ON public.tenants AS PERMISSIVE FOR UPDATE TO authenticated
            USING (public.is_tenant_admin() AND id = public.current_user_tenant_id())
            WITH CHECK (public.is_tenant_admin() AND id = public.current_user_tenant_id());
        CREATE POLICY "tenants_anon_all" ON public.tenants AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    -- PRODUCTS & VARIANTS (Admin gestiona catálogo; Vendedor lee catálogo y actualiza stock reservado/vendido)
    IF to_regclass('public.products') IS NOT NULL THEN
        CREATE POLICY "products_auth_member_read" ON public.products AS PERMISSIVE FOR SELECT TO authenticated
            USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "products_auth_admin_write" ON public.products AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id))
            WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "products_anon_all" ON public.products AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.product_variants') IS NOT NULL THEN
        CREATE POLICY "variants_auth_member_read" ON public.product_variants AS PERMISSIVE FOR SELECT TO authenticated
            USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "variants_auth_member_stock_update" ON public.product_variants AS PERMISSIVE FOR UPDATE TO authenticated
            USING (public.is_tenant_member(tenant_id))
            WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "variants_auth_admin_write" ON public.product_variants AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id))
            WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "variants_anon_all" ON public.product_variants AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    -- OPERACIÓN COMERCIAL (Admin y Vendedor leen y escriben dentro de su tenant_id)
    IF to_regclass('public.customers') IS NOT NULL THEN
        CREATE POLICY "customers_auth_member_rw" ON public.customers AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "customers_anon_all" ON public.customers AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.customer_interactions') IS NOT NULL THEN
        CREATE POLICY "interactions_auth_member_rw" ON public.customer_interactions AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "interactions_anon_all" ON public.customer_interactions AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.orders') IS NOT NULL THEN
        CREATE POLICY "orders_auth_member_rw" ON public.orders AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "orders_anon_all" ON public.orders AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.order_items') IS NOT NULL THEN
        CREATE POLICY "order_items_auth_member_rw" ON public.order_items AS PERMISSIVE FOR ALL TO authenticated
            USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_tenant_member(o.tenant_id)))
            WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND public.is_tenant_member(o.tenant_id)));
        CREATE POLICY "order_items_anon_all" ON public.order_items AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.appointments') IS NOT NULL THEN
        CREATE POLICY "appointments_auth_member_rw" ON public.appointments AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));
        CREATE POLICY "appointments_anon_all" ON public.appointments AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    -- ALMACÉN Y PROVEEDORES (Admin/Superusuario escriben; Vendedor solo lectura)
    IF to_regclass('public.suppliers') IS NOT NULL THEN
        CREATE POLICY "suppliers_auth_read" ON public.suppliers AS PERMISSIVE FOR SELECT TO authenticated USING (true);
        CREATE POLICY "suppliers_auth_admin_write" ON public.suppliers AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin()) WITH CHECK (public.is_tenant_admin());
        CREATE POLICY "suppliers_anon_all" ON public.suppliers AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.purchase_orders') IS NOT NULL THEN
        CREATE POLICY "purchase_orders_auth_member_read" ON public.purchase_orders AS PERMISSIVE FOR SELECT TO authenticated
            USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "purchase_orders_auth_admin_write" ON public.purchase_orders AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id))
            WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "purchase_orders_anon_all" ON public.purchase_orders AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.stock_transfers') IS NOT NULL THEN
        CREATE POLICY "stock_transfers_auth_member_read" ON public.stock_transfers AS PERMISSIVE FOR SELECT TO authenticated
            USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "stock_transfers_auth_admin_write" ON public.stock_transfers AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id))
            WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "stock_transfers_anon_all" ON public.stock_transfers AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    IF to_regclass('public.inventory_adjustments') IS NOT NULL THEN
        CREATE POLICY "inventory_adjustments_auth_member_read" ON public.inventory_adjustments AS PERMISSIVE FOR SELECT TO authenticated
            USING (public.is_tenant_member(tenant_id));
        CREATE POLICY "inventory_adjustments_auth_admin_write" ON public.inventory_adjustments AS PERMISSIVE FOR ALL TO authenticated
            USING (public.is_tenant_admin() AND public.is_tenant_member(tenant_id))
            WITH CHECK (public.is_tenant_admin() AND public.is_tenant_member(tenant_id));
        CREATE POLICY "inventory_adjustments_anon_all" ON public.inventory_adjustments AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
    END IF;

    -- EVENT BUS LOGS
    IF to_regclass('public.system_event_logs') IS NOT NULL THEN
        CREATE POLICY "system_events_auth_member_rw" ON public.system_event_logs AS PERMISSIVE FOR ALL TO authenticated
            USING (tenant_id IS NULL OR public.is_tenant_member(tenant_id))
            WITH CHECK (tenant_id IS NULL OR public.is_tenant_member(tenant_id));
        CREATE POLICY "system_events_anon_all" ON public.system_event_logs AS PERMISSIVE FOR ALL TO anon
            USING (true) WITH CHECK (true);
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

