-- ==============================================================================
-- FERIA DIGITAL - ESQUEMA GLOBAL CONSOLIDADO E IDEMPOTENTE (schema.sql)
-- ==============================================================================
-- Este archivo es la fuente única de la verdad para la base de datos de Supabase.
-- Puede ser ejecutado múltiples veces sin errores gracias a las cláusulas
-- IF NOT EXISTS, DROP POLICY IF EXISTS y bloques DO $$.
-- ==============================================================================

-- 1. EXTENSIONES Y PERMISOS BASE
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated;

-- Permisos adicionales para service_role y postgres
GRANT ALL ON SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, service_role;

-- ==============================================================================
-- 2. TABLAS PRINCIPALES
-- ==============================================================================

-- A. TABLA: profiles (Perfiles y roles de usuarios vinculados a auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'super_admin', 'user')),
    full_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- B. TABLA: stores (Negocios / Tiendas de Emprendedores)
CREATE TABLE IF NOT EXISTS public.stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    logo_url TEXT,
    qr_yape_url TEXT,
    whatsapp_number TEXT NOT NULL,
    yape_number TEXT NOT NULL,
    theme_color TEXT NOT NULL DEFAULT '#dc2626',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_stores_slug ON public.stores(slug);
CREATE INDEX IF NOT EXISTS idx_stores_user_id ON public.stores(user_id);

-- C. TABLA: products (Productos de cada Catálogo)
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    image_url TEXT,
    images TEXT[] DEFAULT '{}',
    category TEXT NOT NULL DEFAULT 'General',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_products_store_id ON public.products(store_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);

-- ==============================================================================
-- 3. TRIGGERS Y FUNCIONES DE SINCRONIZACIÓN AUTOMÁTICA
-- ==============================================================================

-- Función para manejar la creación automática del perfil al registrar un usuario en auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
    assigned_role TEXT;
BEGIN
    -- Asignar rol 'admin' si el email es admin@feriadigital.pe o si viene en los metadatos
    IF NEW.email = 'admin@feriadigital.pe'
       OR (NEW.raw_user_meta_data->>'role') = 'admin'
       OR (NEW.raw_app_meta_data->>'role') = 'admin' THEN
        assigned_role := 'admin';
    ELSE
        assigned_role := COALESCE(NEW.raw_user_meta_data->>'role', 'user');
    END IF;

    INSERT INTO public.profiles (id, email, role, full_name, created_at, updated_at)
    VALUES (
        NEW.id,
        NEW.email,
        assigned_role,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        now(),
        now()
    )
    ON CONFLICT (id) DO UPDATE
    SET 
        email = EXCLUDED.email,
        role = EXCLUDED.role,
        updated_at = now();

    RETURN NEW;
END;
$$;

-- Trigger sobre auth.users
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created'
    ) THEN
        CREATE TRIGGER on_auth_user_created
        AFTER INSERT ON auth.users
        FOR EACH ROW
        EXECUTE FUNCTION public.handle_new_user();
    END IF;
END $$;

-- ==============================================================================
-- 4. HABILITACIÓN DE ROW LEVEL SECURITY (RLS)
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 5. POLÍTICAS RLS IDEMPOTENTES
-- ==============================================================================

-- A. Políticas para PROFILES
DROP POLICY IF EXISTS "Lectura de perfiles para usuarios autenticados" ON public.profiles;
CREATE POLICY "Lectura de perfiles para usuarios autenticados"
ON public.profiles
FOR SELECT
TO authenticated
USING (
    auth.uid() = id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

DROP POLICY IF EXISTS "Actualización de perfiles por dueño o admin" ON public.profiles;
CREATE POLICY "Actualización de perfiles por dueño o admin"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
    auth.uid() = id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
WITH CHECK (
    auth.uid() = id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

DROP POLICY IF EXISTS "Creación de perfiles por el propio usuario o admin" ON public.profiles;
DROP POLICY IF EXISTS "Creación de perfiles por dueño o admin" ON public.profiles;
CREATE POLICY "Creación de perfiles por el propio usuario o admin"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- B. Políticas para STORES
DROP POLICY IF EXISTS "Lectura pública de tiendas" ON public.stores;
CREATE POLICY "Lectura pública de tiendas"
ON public.stores
FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Creación de tiendas restringida a administradores" ON public.stores;
DROP POLICY IF EXISTS "Creación de tienda para usuarios autenticados" ON public.stores;
CREATE POLICY "Creación de tiendas restringida a administradores"
ON public.stores
FOR INSERT
TO authenticated
WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR auth.uid() = user_id
);

DROP POLICY IF EXISTS "Actualización de tienda por su dueño o admin" ON public.stores;
DROP POLICY IF EXISTS "Actualización de tienda por su dueño" ON public.stores;
CREATE POLICY "Actualización de tienda por su dueño o admin"
ON public.stores
FOR UPDATE
TO authenticated
USING (
    auth.uid() = user_id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
WITH CHECK (
    auth.uid() = user_id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

DROP POLICY IF EXISTS "Eliminación de tienda por su dueño o admin" ON public.stores;
DROP POLICY IF EXISTS "Eliminación de tienda por su dueño" ON public.stores;
CREATE POLICY "Eliminación de tienda por su dueño o admin"
ON public.stores
FOR DELETE
TO authenticated
USING (
    auth.uid() = user_id
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- C. Políticas para PRODUCTS
DROP POLICY IF EXISTS "Lectura pública de productos" ON public.products;
CREATE POLICY "Lectura pública de productos"
ON public.products
FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Creación de productos por dueño de tienda" ON public.products;
CREATE POLICY "Creación de productos por dueño de tienda"
ON public.products
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.stores
        WHERE stores.id = products.store_id
          AND (
              stores.user_id = auth.uid()
              OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
              OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
          )
    )
);

DROP POLICY IF EXISTS "Actualización de productos por dueño de tienda" ON public.products;
CREATE POLICY "Actualización de productos por dueño de tienda"
ON public.products
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.stores
        WHERE stores.id = products.store_id
          AND (
              stores.user_id = auth.uid()
              OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
              OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
          )
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.stores
        WHERE stores.id = products.store_id
          AND (
              stores.user_id = auth.uid()
              OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
              OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
          )
    )
);

DROP POLICY IF EXISTS "Eliminación de productos por dueño de tienda" ON public.products;
CREATE POLICY "Eliminación de productos por dueño de tienda"
ON public.products
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.stores
        WHERE stores.id = products.store_id
          AND (
              stores.user_id = auth.uid()
              OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
              OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
          )
    )
);

-- ==============================================================================
-- 6. ASIGNACIÓN / INICIALIZACIÓN DE ROL SUPER ADMIN
-- ==============================================================================

-- Asignar rol de super_admin en public.profiles para el usuario existente en auth.users
INSERT INTO public.profiles (id, email, role, full_name, updated_at)
SELECT id, email, 'admin', 'Super Administrador', timezone('utc'::text, now())
FROM auth.users
WHERE email = 'admin@feriadigital.pe'
ON CONFLICT (id) DO UPDATE 
SET 
    role = 'admin',
    email = EXCLUDED.email,
    updated_at = timezone('utc'::text, now());

-- ==============================================================================
-- 7. REAFIRMACIÓN DE PERMISOS DE ESQUEMA Y RECARGA DE CACHÉ POSTGREST
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;

-- Notificar a PostgREST para recargar el esquema en caché inmediatamente
NOTIFY pgrst, 'reload schema';

-- ==============================================================================
-- 8. SANITIZACIÓN DE TOKENS EN AUTH.USERS Y CONFIRMACIÓN DE ADMIN
-- ==============================================================================
-- Previene errores de escaneo en GoTrue (NULL to string unsupported)
UPDATE auth.users
SET 
    confirmation_token = COALESCE(confirmation_token, ''),
    recovery_token = COALESCE(recovery_token, ''),
    email_change_token_new = COALESCE(email_change_token_new, ''),
    email_change = COALESCE(email_change, '')
WHERE confirmation_token IS NULL 
   OR recovery_token IS NULL 
   OR email_change_token_new IS NULL 
   OR email_change IS NULL;

-- Confirmar automáticamente al usuario administrador
UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE email = 'admin@feriadigital.pe';




-- Migración defensiva: asegurar columna images en products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}';

-- Migración defensiva: asegurar columna qr_yape_url en stores
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS qr_yape_url TEXT;
