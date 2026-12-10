-- ==============================================================================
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
              AND pg_get_constraintdef(c.oid) ~* '\y(role|role_type|full_name)\y'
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
    -- Superusuario Global
    ('b0000000-0000-0000-0000-000000000001', NULL, 'superadmin', 'super123', 'Carlos Mendoza', 'admin@saasgalerias.pe', 'super_admin', 'superusuario', 'Superadministrador SaaS', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'Oficina Central Cayma, Arequipa', true),
    
    -- Cuenta 1: Galería Central Mercaderes (1 Admin y 1 Vendedor)
    ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'admin', 'admin123', 'Diego Morales', 'admin@galeriacentral.pe', 'tenant_admin', 'admin', 'Administrador de Tienda', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'Calle Mercaderes 314, Cercado de Arequipa', true),
    ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'vendedor', 'vendedor123', 'Sofía Castro', 'vendedor@galeriacentral.pe', 'employee', 'vendedor', 'Vendedora de Tienda', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', 'Calle Mercaderes 314, Cercado de Arequipa', true),
    
    -- Cuenta 2: Tech Store Yanahuara (1 Admin y 1 Vendedor)
    ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'admin_tech', 'admin123', 'Carlos Begazo', 'carlos@techstore.pe', 'tenant_admin', 'admin', 'Administrador Tech Store', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', 'Av. Ejército 710, Yanahuara, Arequipa', true),
    ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'vendedor_tech', 'vendedor123', 'Luciana Fuentes', 'luciana@techstore.pe', 'employee', 'vendedor', 'Vendedora Tech Store', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'Av. Ejército 710, Yanahuara, Arequipa', true),

    -- Cuenta 3: Deportes Total Arequipa (1 Admin y 1 Vendedor)
    ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'admin_deportes', 'admin123', 'Gabriela Mendoza', 'gabriela@deportestotal.pe', 'tenant_admin', 'admin', 'Administradora Deportes Total', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'Mall Plaza Arequipa, Cayma', true),
    ('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'vendedor_deportes', 'vendedor123', 'Renato Quispe', 'renato@deportestotal.pe', 'employee', 'vendedor', 'Vendedor Deportes Total', 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80', 'Mall Plaza Arequipa, Cayma', true),

    -- Cuenta 4: Librería Umacollo (1 Admin y 1 Vendedor)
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

-- 3. INSERTAR PRODUCTOS (Catálogo Multi-Foto)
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

-- 4. INSERTAR VARIANTES DE PRODUCTO CON STOCK EN AREQUIPA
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
    ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Lucía Paredes Zúñiga', '+51 954 112 233', 'lucia.paredes@gmail.com', 'WhatsApp', 'VIP', ARRAY['calzado_cuero', 'cliente_frecuente', 'yanahuara'], 6, 1780.00, 'Cliente preferencial de Yanahuara, compra botines y chompas de alpaca para temporada de invierno.'),
    ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Rodrigo Benavente Flores', '+51 987 334 455', 'rodrigo.b@outlook.com', 'Catálogo', 'Recurrente', ARRAY['mochilas', 'cercado'], 3, 627.00, 'Prefiere pagar por Yape y retirar en la tienda de Mercaderes.'),
    ('e0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Fiorella Málaga Valdivia', '+51 959 778 899', 'fiorella.malaga@gmail.com', 'WhatsApp', 'Nuevo', ARRAY['alpaca', 'primera_compra'], 1, 349.00, 'Adquirió chompa de alpaca por recomendación de Instagram.'),
    ('e0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'Jorge Luis Guillén', '+51 958 665 544', 'jorge.guillen@unsa.edu.pe', 'Local', 'Recurrente', ARRAY['accesorios', 'cayma'], 4, 380.00, 'Docente universitario en UNSA Arequipa, cliente habitual de fundas y cargadores.')
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    total_spent = EXCLUDED.total_spent,
    updated_at = NOW();

-- 6. INSERTAR PEDIDOS Y VENTAS (POS, Catálogo Web y WhatsApp)
INSERT INTO orders (id, tenant_id, order_number, customer_id, customer_name, customer_phone, channel, total, status, notes)
VALUES
    ('f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'PED-AQP-2026-001', 'e0000000-0000-0000-0000-000000000001', 'Lucía Paredes Zúñiga', '+51 954 112 233', 'WhatsApp', 638.00, 'confirmado', 'Pago recibido vía Yape al 987654321. Entrega coordinada para Yanahuara.'),
    ('f0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'PED-AQP-2026-002', 'e0000000-0000-0000-0000-000000000002', 'Rodrigo Benavente Flores', '+51 987 334 455', 'CatalogoWeb', 289.00, 'entregado', 'Venta originada en el Catálogo de Venta digital compartido. Retirado en tienda.'),
    ('f0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'PED-AQP-2026-003', 'e0000000-0000-0000-0000-000000000003', 'Fiorella Málaga Valdivia', '+51 959 778 899', 'TiendaFisica', 349.00, 'entregado', 'Venta en mostrador físico - Galería Central Mercaderes.'),
    ('f0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'PED-AQP-2026-004', 'e0000000-0000-0000-0000-000000000004', 'Jorge Luis Guillén', '+51 958 665 544', 'WhatsApp', 138.00, 'confirmado', '2 fundas MagSafe para entrega en Cayma.')
ON CONFLICT (id) DO UPDATE SET 
    total = EXCLUDED.total,
    status = EXCLUDED.status,
    updated_at = NOW();

-- 7. INSERTAR DETALLES DE PEDIDOS (UUIDs hexadecimales válidos)
INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, variant_name, quantity, unit_price, subtotal)
VALUES
    ('11000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'Botín de Cuero Genuino Arequipeño', 'Talla 40 / Cuero Marrón Tabaco', 1, 289.00, 289.00),
    ('11000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000004', 'Chompa 100% Fibra de Alpaca Arequipa', 'Talla M / Gris Vicuña Natural', 1, 349.00, 349.00),
    ('11000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'Botín de Cuero Genuino Arequipeño', 'Talla 41 / Cuero Marrón Tabaco', 1, 289.00, 289.00),
    ('11000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000005', 'Chompa 100% Fibra de Alpaca Arequipa', 'Talla L / Blanco Hueso', 1, 349.00, 349.00),
    ('11000000-0000-0000-0000-000000000005', 'f0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000008', 'Funda Antigolpes MagSafe Premium', 'iPhone 15 Pro / Titanio Natural', 2, 69.00, 138.00)
ON CONFLICT (id) DO NOTHING;

-- 8. INSERTAR CITAS DE AGENDA
INSERT INTO appointments (id, tenant_id, customer_id, customer_name, customer_phone, service_type, appointment_date, appointment_time, duration_minutes, status, staff_assigned, notes)
VALUES
    ('22000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Lucía Paredes Zúñiga', '+51 954 112 233', 'Muestra VIP & Prueba de Talla', CURRENT_DATE + INTERVAL '1 day', '11:00 AM', 45, 'confirmada', 'Diego Morales', 'Probar modelos nuevos de botines de invierno.'),
    ('22000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'Rodrigo Benavente Flores', '+51 987 334 455', 'Retiro en Tienda', CURRENT_DATE, '04:30 PM', 20, 'agendada', 'Sofía Castro', 'Retiro de mochila verde militar.'),
    ('22000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003', 'Fiorella Málaga Valdivia', '+51 959 778 899', 'Asesoría de Estilo Andino', CURRENT_DATE + INTERVAL '2 days', '03:00 PM', 60, 'agendada', 'Diego Morales', 'Selección de prendas para exportación.')
ON CONFLICT (id) DO UPDATE SET 
    status = EXCLUDED.status;

-- 9. INSERTAR PROVEEDORES DE AREQUIPA / PERÚ
INSERT INTO suppliers (id, name, contact, phone, email, lead_time_days)
VALUES
    ('44000000-0000-0000-0000-000000000001', 'Curtiembre Arequipa S.A.C.', 'Ing. Ernesto Salas', '+51 54 221 445', 'ventas@curtiembreaqp.pe', 3),
    ('44000000-0000-0000-0000-000000000002', 'Textiles Colca Alpaca S.R.L.', 'Sra. Marisol Quispe', '+51 959 332 100', 'pedidos@colcaalpaca.pe', 4),
    ('44000000-0000-0000-0000-000000000003', 'Importadora Tech Perú Lima-AQP', 'Carlos Paredes', '+51 987 110 220', 'b2b@importechperu.com', 2)
ON CONFLICT (id) DO NOTHING;

-- 10. INSERTAR AJUSTE DE INVENTARIO
INSERT INTO inventory_adjustments (id, tenant_id, code, variant_id, product_name, variant_name, system_stock, physical_stock, difference, reason, value_impact, status, approved_by)
VALUES
    ('33000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'AJ-2026-001', 'd0000000-0000-0000-0000-000000000001', 'Botín de Cuero Genuino Arequipeño', 'Talla 40 / Cuero Marrón Tabaco', 20, 18, -2, 'merma', -320.00, 'aprobado', 'Diego Morales')
ON CONFLICT (id) DO NOTHING;
