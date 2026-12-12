'use client';

export const dynamic = 'force-dynamic';
export const runtime = 'edge';

import React, { useState, useEffect, useCallback } from 'react';
import {
  useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { createStoreAction } from '@/app/admin/actions';
import CloudinaryUpload from '@/components/CloudinaryUpload';
import MultiImageUpload from '@/components/MultiImageUpload';
import { deleteProductAction, deleteStoreAction } from '@/app/admin/actions';
import {
  Store,
  Package,
  Plus,
  Trash2,
  ExternalLink,
  LogOut,
  Save,
  Loader2,
  Eye,
  EyeOff,
  ShieldAlert,
  Users,
  Copy,
  CheckCircle,
  KeyRound,
  Sparkles,
  Search,
  Pencil,
  X,
  LayoutGrid,
  List,
  Tag,
} from 'lucide-react';

interface StoreData {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  qr_yape_url?: string | null;
  whatsapp_number: string;
  yape_number: string;
  theme_color: string;
  user_id?: string;
  created_at?: string;
}

interface Product {
  id: string;
  store_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  images?: string[] | null;
  category: string;
  is_active: boolean;
}

interface NewStoreResult {
  store: StoreData;
  owner: {
    email: string;
    temporary_password: string;
    user_id: string;
  };
}

export default function AdminPage() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState<string>('');

  // Estados para Dueño de Tienda
  const [savingStore, setSavingStore] = useState(false);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [store, setStore] = useState<StoreData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Estados para Super Admin
  const [allStores, setAllStores] = useState<StoreData[]>([]);
  const [creatingStore, setCreatingStore] = useState(false);
  const [newStoreModalResult, setNewStoreModalResult] = useState<NewStoreResult | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Estados para Buscador y Modal de Edición (Super Admin)
  const [searchTerm, setSearchTerm] = useState('')
  const [editingStore, setEditingStore] = useState<StoreData | null>(null)
  const [editForm, setEditForm] = useState({ name: '', slug: '', whatsapp_number: '', yape_number: '', theme_color: '#dc2626', logo_url: '', qr_yape_url: '' })
  const [savingEdit, setSavingEdit] = useState(false)
  const [editMessage, setEditMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [deletingStore, setDeletingStore] = useState<StoreData | null>(null)
  const [isDeletingStore, setIsDeletingStore] = useState(false)

  // Formulario de Super Admin para Crear Tienda + Usuario
  const [adminCreateStoreForm, setAdminCreateStoreForm] = useState({
    owner_email: '',
    owner_password: '',
    name: '',
    slug: '',
    whatsapp_number: '',
    yape_number: '',
    theme_color: '#dc2626',
    logo_url: '',
    qr_yape_url: '',
  });

  // Formulario de Edición de Tienda (Dueño)
  const [storeForm, setStoreForm] = useState({
    slug: '',
    name: '',
    logo_url: '',
    qr_yape_url: '',
    whatsapp_number: '',
    yape_number: '',
    theme_color: '#dc2626',
  });

  // Formulario de Nuevo Producto (Dueño)
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    image_url: '',
    images: [] as string[],
    category: '',
  });
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingProductForm, setEditingProductForm] = useState({
    name: '',
    description: '',
    price: '',
    image_url: '',
    images: [] as string[],
    category: '',
  });
  const [savingEditProduct, setSavingEditProduct] = useState(false);

  // Conmutadores de Vista (Grid vs. Lista)
  const [storeViewMode, setStoreViewMode] = useState<'grid' | 'list'>('grid');
  const [productViewMode, setProductViewMode] = useState<'grid' | 'list'>('grid');

  // Gestión de Categorías
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isRenamingCategory, setIsRenamingCategory] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [reassignCategory, setReassignCategory] = useState<string>('');
  const [isDeletingCategory, setIsDeletingCategory] = useState(false);

  // Categorías existentes derivadas de los productos
  const existingCategories = React.useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      const cat = (p.category || '').trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const categoryCounts = React.useMemo(() => {
    const map: Record<string, number> = {};
    products.forEach((p) => {
      const cat = (p.category || '').trim() || 'Sin categoría';
      map[cat] = (map[cat] || 0) + 1;
    });
    return map;
  }, [products]);

  const loadUserData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();

      if (userError || !user) {
        router.push('/login');
        return;
      }

      setCurrentUserEmail(user.email || '');

      // Verificar si el usuario es Super Admin (por metadata o correo admin)
      let adminCheck =
        user.user_metadata?.role === 'admin' ||
        user.app_metadata?.role === 'admin' ||
        user.email?.toLowerCase().includes('admin@feriadigital.pe');

      // Verificación y auto-creación defensiva del perfil en public.profiles
      try {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, role, full_name')
          .eq('id', user.id)
          .maybeSingle();

        if (profileError) {
          console.warn('[Admin loadUserData] Advertencia en consulta a profiles (esquema o red):', profileError.message || profileError);
        } else if (!profileData) {
          // Si no existe el perfil tras el login, crearlo automáticamente
          await supabase.from('profiles').upsert({
            id: user.id,
            email: user.email,
            role: adminCheck ? 'admin' : 'user',
            full_name: user.user_metadata?.full_name || user.email?.split('@')[0],
            updated_at: new Date().toISOString(),
          });
        } else if (profileData.role === 'admin' || profileData.role === 'super_admin') {
          adminCheck = true;
        }
      } catch (profileCatchErr) {
        // Aseguramos que un error de esquema en profiles no rompa la aplicación
        console.warn('[Admin loadUserData] Excepción de esquema en profiles manejada defensivamente:', profileCatchErr);
      }

      setIsAdmin(!!adminCheck);

      if (adminCheck) {
        // Cargar todas las tiendas para el Super Admin
        try {
          const res = await fetch('/api/admin/stores');
          if (res.ok) {
            const data = await res.json();
            setAllStores(data.stores || []);
          }
        } catch (err) {
          console.error('Error al cargar tiendas como admin:', err);
        }
      } else {
        // Cargar la tienda propia del usuario de manera defensiva (stores / businesses)
        try {
          const { data: storeData, error: storeError } = await supabase
            .from('stores')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

          if (storeError) {
            console.warn('[Admin loadUserData] Error al consultar store (controlado):', storeError.message || storeError);
          }

          if (storeData) {
            setStore(storeData);
            setStoreForm({
              slug: storeData.slug,
              name: storeData.name,
              logo_url: storeData.logo_url || '',
              qr_yape_url: storeData.qr_yape_url || '',
              whatsapp_number: storeData.whatsapp_number,
              yape_number: storeData.yape_number,
              theme_color: storeData.theme_color || '#dc2626',
            });

            // Cargar productos
            try {
              const { data: productsData, error: productsError } = await supabase
                .from('products')
                .select('*')
                .eq('store_id', storeData.id)
                .order('created_at', { ascending: false });

              if (productsError) {
                console.warn('[Admin loadUserData] Error al consultar products:', productsError.message || productsError);
              }
              if (productsData) setProducts(productsData);
            } catch (prodCatchErr) {
              console.warn('[Admin loadUserData] Excepción en products manejada:', prodCatchErr);
            }
          }
        } catch (storeCatchErr) {
          console.warn('[Admin loadUserData] Excepción en store manejada defensivamente:', storeCatchErr);
        }
      }
    } catch (globalAdminErr) {
      console.warn('[Admin loadUserData] Error global manejado defensivamente:', globalAdminErr);
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  // Handler para Super Admin: Crear Tienda y Cuenta de Dueño
  const handleAdminCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStore(true);
    setMessage(null);

    try {
      let result;
      try {
        result = await createStoreAction(adminCreateStoreForm);
      } catch (actionErr) {
        console.warn('Fallback a API route tras excepción en Server Action:', actionErr);
        const res = await fetch('/api/admin/create-store', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(adminCreateStoreForm),
        });
        result = await res.json();
      }

      if (!result || !result.success || !result.store || !result.owner) {
        throw new Error(result?.error || 'Error al registrar el negocio.');
      }

      setNewStoreModalResult({
        store: result.store,
        owner: result.owner,
      });
      setMessage({ text: '¡Tienda y credenciales creadas con éxito!', type: 'success' });
      setAdminCreateStoreForm({
        owner_email: '',
        owner_password: '',
        name: '',
        slug: '',
        whatsapp_number: '',
        yape_number: '',
        theme_color: '#dc2626',
        logo_url: '',
        qr_yape_url: '',
      });

      // Recargar lista de tiendas
      const listRes = await fetch('/api/admin/stores');
      if (listRes.ok) {
        const listData = await listRes.json();
        setAllStores(listData.stores || []);
      }
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : 'Error inesperado al crear el negocio.';
      setMessage({ text: errMessage, type: 'error' });
    } finally {
      setCreatingStore(false);
    }
  };

  // Handler para Dueño: Guardar Datos de su Tienda
  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    setMessage(null);

    if (!store) return;

    const normalizedSlug = storeForm.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-');

    const { data, error } = await supabase
      .from('stores')
      .update({
        slug: normalizedSlug,
        name: storeForm.name,
        logo_url: storeForm.logo_url,
        qr_yape_url: storeForm.qr_yape_url || null,
        whatsapp_number: storeForm.whatsapp_number,
        yape_number: storeForm.yape_number,
        theme_color: storeForm.theme_color,
      })
      .eq('id', store.id)
      .select()
      .single();

    if (error) {
      setMessage({ text: 'Error al actualizar la tienda: ' + error.message, type: 'error' });
    } else {
      setStore(data);
      setMessage({ text: '¡Configuración de tienda guardada exitosamente!', type: 'success' });
    }
    setSavingStore(false);
  };

  // Handler para Dueño: Crear Producto
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) {
      setMessage({ text: 'No tienes una tienda asignada para crear productos.', type: 'error' });
      return;
    }

    setCreatingProduct(true);
    setMessage(null);

    const { data, error } = await supabase
      .from('products')
      .insert({
        store_id: store.id,
        name: productForm.name,
        description: productForm.description,
        price: parseFloat(productForm.price),
        image_url: (productForm.images.length > 0 ? productForm.images[0] : productForm.image_url) || null,
        images: productForm.images || [],
        category: productForm.category.trim() || 'General',
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      setMessage({ text: 'Error al agregar producto: ' + error.message, type: 'error' });
    } else {
      setProducts([data, ...products]);
      setProductForm({
        name: '',
        description: '',
        price: '',
        image_url: '',
        images: [],
        category: '',
      });
      setMessage({ text: '¡Producto añadido correctamente!', type: 'success' });
    }
    setCreatingProduct(false);
  };

  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    const prodImages = prod.images && prod.images.length > 0 ? prod.images : (prod.image_url ? [prod.image_url] : []);
    setEditingProductForm({
      name: prod.name,
      description: prod.description || '',
      price: prod.price.toString(),
      image_url: prod.image_url || '',
      images: prodImages,
      category: prod.category || '',
    });
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEditProduct(true);

    try {
      const primaryImg = (editingProductForm.images.length > 0 ? editingProductForm.images[0] : editingProductForm.image_url) || null;
      const { data: updated, error } = await supabase
        .from('products')
        .update({
          name: editingProductForm.name.trim(),
          description: editingProductForm.description.trim() || null,
          price: parseFloat(editingProductForm.price),
          image_url: primaryImg,
          images: editingProductForm.images || [],
          category: editingProductForm.category.trim() || 'General',
        })
        .eq('id', editingProduct.id)
        .select()
        .single();

      if (error) throw new Error(error.message);

      setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? { ...p, ...updated } : p)));
      setMessage({ text: 'Producto actualizado exitosamente.', type: 'success' });
      setEditingProduct(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar producto.';
      setMessage({ text: msg, type: 'error' });
    } finally {
      setSavingEditProduct(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setIsDeleting(true);
    try {
      const res = await deleteProductAction(deletingProduct.id);
      if (!res.success) {
        // Fallback supabase client si la action reporta error
        const { error } = await supabase.from('products').delete().eq('id', deletingProduct.id);
        if (error) throw new Error(error.message);
      }
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      setMessage({ text: 'Producto eliminado correctamente.', type: 'success' });
      setDeletingProduct(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar producto.';
      setMessage({ text: msg, type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleProductStatus = async (product: Product) => {
    const { error } = await supabase
      .from('products')
      .update({ is_active: !product.is_active })
      .eq('id', product.id);

    if (!error) {
      setProducts(
        products.map((p) => (p.id === product.id ? { ...p, is_active: !product.is_active } : p))
      );
    }
  };

  // Handler: abrir modal de edición pre-llenado
  const handleOpenEdit = (item: StoreData) => {
    setEditingStore(item);
    setEditForm({
      name: item.name,
      slug: item.slug,
      whatsapp_number: item.whatsapp_number,
      yape_number: item.yape_number,
      theme_color: item.theme_color || '#dc2626',
      logo_url: item.logo_url || '',
      qr_yape_url: item.qr_yape_url || '',
    });
    setEditMessage(null);
  };

  // Handler: guardar cambios del modal de edición vía Supabase client
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStore) return;
    setSavingEdit(true);
    setEditMessage(null);

    const normalizedSlug = editForm.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/, '');
    const { data: updated, error } = await supabase
      .from('stores')
      .update({
        name: editForm.name.trim(),
        slug: normalizedSlug,
        whatsapp_number: editForm.whatsapp_number.trim(),
        yape_number: editForm.yape_number.trim(),
        theme_color: editForm.theme_color,
        logo_url: editForm.logo_url || null,
        qr_yape_url: editForm.qr_yape_url || null,
      })
      .eq('id', editingStore.id)
      .select()
      .single();

    if (error) {
      setEditMessage({ text: 'Error al actualizar: ' + error.message, type: 'error' });
    } else {
      setAllStores((prev) => prev.map((s) => (s.id === editingStore.id ? { ...s, ...updated } : s)));
      setEditMessage({ text: '¡Negocio actualizado correctamente!', type: 'success' });
      setTimeout(() => {
        setEditingStore(null);
        setMessage({ text: '¡Negocio actualizado correctamente!', type: 'success' });
      }, 1200);
    }
    setSavingEdit(false);
  };

  const handleConfirmDeleteStore = async () => {
    if (!deletingStore) return;
    setIsDeletingStore(true);
    try {
      const res = await deleteStoreAction(deletingStore.id);
      if (!res.success) {
        throw new Error(res.error || 'Error al eliminar el negocio.');
      }
      setAllStores((prev) => prev.filter((s) => s.id !== deletingStore.id));
      setMessage({ text: `Negocio "${deletingStore.name}" y todo su contenido fueron eliminados correctamente.`, type: 'success' });
      setDeletingStore(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar negocio.';
      setMessage({ text: msg, type: 'error' });
    } finally {
      setIsDeletingStore(false);
    }
  };

  // Handlers para Gestión de Categorías
  const handleRenameCategory = async (oldName: string, newName: string) => {
    if (!store) return;
    const trimmed = newName.trim();
    if (!trimmed || trimmed.toLowerCase() === oldName.toLowerCase()) {
      setRenamingCategory(null);
      return;
    }
    setIsRenamingCategory(true);
    try {
      const { error } = await supabase
        .from('products')
        .update({ category: trimmed })
        .eq('store_id', store.id)
        .eq('category', oldName);

      if (error) throw error;

      setProducts((prev) =>
        prev.map((p) => (p.category === oldName ? { ...p, category: trimmed } : p))
      );
      setMessage({
        text: `Categoría "${oldName}" renombrada a "${trimmed}" en todos los productos asociados.`,
        type: 'success',
      });
      setRenamingCategory(null);
      setNewCategoryName('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al renombrar categoría.';
      setMessage({ text: msg, type: 'error' });
    } finally {
      setIsRenamingCategory(false);
    }
  };

  const handleConfirmDeleteCategory = async (catToDelete: string, targetCat: string) => {
    if (!store) return;
    setIsDeletingCategory(true);
    try {
      const target = targetCat.trim() || 'General';
      const { error } = await supabase
        .from('products')
        .update({ category: target })
        .eq('store_id', store.id)
        .eq('category', catToDelete);

      if (error) throw error;

      setProducts((prev) =>
        prev.map((p) => (p.category === catToDelete ? { ...p, category: target } : p))
      );
      setMessage({
        text: `Categoría "${catToDelete}" eliminada. Sus productos fueron reasignados a "${target}".`,
        type: 'success',
      });
      setCategoryToDelete(null);
      setReassignCategory('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar categoría.';
      setMessage({ text: msg, type: 'error' });
    } finally {
      setIsDeletingCategory(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const copyCredentialsToClipboard = () => {
    if (!newStoreModalResult) return;
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://feria-digital.pages.dev';
    const text = `🎉 ¡Hola! Tu catálogo digital en Feria Digital ha sido creado.\n\n🔗 Catálogo Público: ${baseUrl}/${newStoreModalResult.store.slug}\n🔑 Panel de Control: ${baseUrl}/login\n📧 Usuario / Correo: ${newStoreModalResult.owner.email}\n🔒 Contraseña Temporal: ${newStoreModalResult.owner.temporary_password}\n\nInicia sesión para subir tus productos y personalizar tu catálogo.`;
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-red-600" />
      </div>
    );
  }

  // ==========================================
  // VISTA 1: SUPER ADMINISTRADOR
  // ==========================================
  if (isAdmin) {
    return (
      <div className="min-h-screen bg-gray-100">
        {/* Top Navbar Super Admin */}
        <nav className="bg-gray-900 border-b border-gray-800 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <ShieldAlert className="w-6 h-6 text-red-500" />
              <div>
                <span className="font-bold text-lg leading-none block">Panel de Super Administrador</span>
                <span className="text-xs text-gray-400 font-mono">{currentUserEmail}</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={handleLogout}
                className="inline-flex items-center text-sm font-medium text-gray-300 hover:text-white bg-gray-800 px-3 py-1.5 rounded-lg transition"
              >
                <LogOut className="w-4 h-4 mr-1.5" />
                Cerrar Sesión
              </button>
            </div>
          </div>
        </nav>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {message && (
            <div
              className={`p-4 rounded-xl text-sm font-medium ${
                message.type === 'success'
                  ? 'bg-green-50 text-green-800 border border-green-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              {message.text}
            </div>
          )}

          {/* Modal / Banner de Credenciales Generadas */}
          {newStoreModalResult && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 shadow-md">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2 text-amber-900 font-bold text-lg mb-2">
                  <Sparkles className="w-6 h-6 text-amber-600" />
                  <h3>¡Tienda Registrada y Credenciales Generadas!</h3>
                </div>
                <button
                  onClick={() => setNewStoreModalResult(null)}
                  className="text-amber-700 hover:text-amber-900 text-xs font-semibold px-2 py-1 rounded bg-amber-100"
                >
                  Cerrar
                </button>
              </div>
              <p className="text-sm text-amber-800 mb-4">
                Comparte las siguientes credenciales con el emprendedor para que pueda gestionar su catálogo:
              </p>

              <div className="bg-white p-4 rounded-xl border border-amber-200 font-mono text-sm space-y-2">
                <div><span className="text-gray-500 font-sans">Tienda:</span> <strong className="text-gray-900 font-sans">{newStoreModalResult.store.name}</strong></div>
                <div><span className="text-gray-500 font-sans">URL Catálogo:</span> <strong className="text-red-600">/{newStoreModalResult.store.slug}</strong></div>
                <div><span className="text-gray-500 font-sans">Correo / Usuario:</span> <strong>{newStoreModalResult.owner.email}</strong></div>
                <div><span className="text-gray-500 font-sans">Contraseña Inicial:</span> <strong className="text-amber-700">{newStoreModalResult.owner.temporary_password}</strong></div>
              </div>

              <div className="mt-4 flex gap-3">
                <button
                  onClick={copyCredentialsToClipboard}
                  className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition"
                >
                  {copiedKey ? (
                    <>
                      <CheckCircle className="w-4 h-4 mr-1.5" />
                      ¡Mensaje Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-1.5" />
                      Copiar Mensaje para WhatsApp del Dueño
                    </>
                  )}
                </button>
                <a
                  href={`/${newStoreModalResult.store.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 transition"
                >
                  Ver Catálogo Creado
                  <ExternalLink className="w-4 h-4 ml-1.5" />
                </a>
              </div>
            </div>
          )}

          {/* Formulario de Registro de Nuevo Negocio / Tienda */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-gray-900 mb-2 flex items-center">
              <Plus className="w-5 h-5 mr-2 text-red-600" />
              Crear Nuevo Negocio y Asignar Credenciales
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              Registra una nueva tienda en la plataforma y define las credenciales de acceso para su dueño.
            </p>

            <form onSubmit={handleAdminCreateStore} className="space-y-6">
              {/* Sección 1: Datos de Acceso del Dueño */}
              <div className="bg-gray-50 p-5 rounded-xl border border-gray-200 space-y-4">
                <h3 className="text-sm font-bold text-gray-800 flex items-center">
                  <KeyRound className="w-4 h-4 mr-1.5 text-gray-600" />
                  Credenciales de Acceso para el Dueño
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Correo Electrónico del Dueño *
                    </label>
                    <input
                      type="email"
                      required
                      value={adminCreateStoreForm.owner_email}
                      onChange={(e) => setAdminCreateStoreForm({ ...adminCreateStoreForm, owner_email: e.target.value })}
                      placeholder="emprendedor@ejemplo.com"
                      className="block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Contraseña Inicial *
                    </label>
                    <input
                      type="text"
                      required
                      value={adminCreateStoreForm.owner_password}
                      onChange={(e) => setAdminCreateStoreForm({ ...adminCreateStoreForm, owner_password: e.target.value })}
                      placeholder="Clave1234!"
                      className="block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 2: Información Básica del Negocio */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Nombre del Negocio / Tienda *</label>
                  <input
                    type="text"
                    required
                    value={adminCreateStoreForm.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                      setAdminCreateStoreForm({
                        ...adminCreateStoreForm,
                        name,
                        slug: adminCreateStoreForm.slug ? adminCreateStoreForm.slug : slug,
                      });
                    }}
                    placeholder="Ej: Dulces y Detalles Santa"
                    className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Slug de la URL (Único) *</label>
                  <div className="mt-1 flex rounded-md shadow-sm">
                    <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm font-mono">
                      /
                    </span>
                    <input
                      type="text"
                      required
                      value={adminCreateStoreForm.slug}
                      onChange={(e) => setAdminCreateStoreForm({ ...adminCreateStoreForm, slug: e.target.value })}
                      placeholder="dulces-santa"
                      className="block w-full min-w-0 flex-1 rounded-none rounded-r-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">WhatsApp Oficial (con código país) *</label>
                  <input
                    type="text"
                    required
                    value={adminCreateStoreForm.whatsapp_number}
                    onChange={(e) => setAdminCreateStoreForm({ ...adminCreateStoreForm, whatsapp_number: e.target.value })}
                    placeholder="Ej: 51987654321"
                    className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Número de Yape / Plin *</label>
                  <input
                    type="text"
                    required
                    value={adminCreateStoreForm.yape_number}
                    onChange={(e) => setAdminCreateStoreForm({ ...adminCreateStoreForm, yape_number: e.target.value })}
                    placeholder="Ej: 987654321"
                    className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Color Distintivo del Catálogo</label>
                  <div className="mt-1 flex items-center space-x-3">
                    <input
                      type="color"
                      value={adminCreateStoreForm.theme_color}
                      onChange={(e) => setAdminCreateStoreForm({ ...adminCreateStoreForm, theme_color: e.target.value })}
                      className="h-10 w-16 p-1 border border-gray-300 rounded cursor-pointer"
                    />
                    <span className="text-sm font-mono text-gray-600">{adminCreateStoreForm.theme_color}</span>
                  </div>
                </div>

                <div>
                  <CloudinaryUpload
                    label="Logo de la Tienda (Opcional)"
                    currentImageUrl={adminCreateStoreForm.logo_url}
                    onUploadSuccess={(url) => setAdminCreateStoreForm({ ...adminCreateStoreForm, logo_url: url })}
                    allowRemove
                  />
                </div>

                <div>
                  <CloudinaryUpload
                    label="QR Oficial de Yape / Plin (Opcional)"
                    currentImageUrl={adminCreateStoreForm.qr_yape_url}
                    onUploadSuccess={(url) => setAdminCreateStoreForm({ ...adminCreateStoreForm, qr_yape_url: url })}
                    allowRemove
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creatingStore}
                  className="inline-flex items-center px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 shadow-md transition disabled:opacity-50"
                >
                  {creatingStore ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                  Registrar Negocio y Crear Credenciales
                </button>
              </div>
            </form>
          </div>

          {/* Listado de Negocios Registrados */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <h2 className="text-xl font-bold text-gray-900 flex items-center shrink-0">
                <Users className="w-5 h-5 mr-2 text-red-600" />
                Negocios Registrados ({allStores.length})
              </h2>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                {/* Buscador en tiempo real */}
                <div className="relative flex-1 sm:w-72">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar por nombre, slug, WhatsApp..."
                    className="w-full pl-9 pr-9 py-2 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent focus:bg-white transition"
                  />
                  {searchTerm && (
                    <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {/* Selector de Vista Grid / Lista Compacta */}
                <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStoreViewMode('grid')}
                    className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                      storeViewMode === 'grid'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                    title="Vista Cuadrícula"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoreViewMode('list')}
                    className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                      storeViewMode === 'list'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                    title="Vista Lista Compacta"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {(() => {
              const q = searchTerm.trim().toLowerCase();
              const filtered = q === ''
                ? allStores
                : allStores.filter((s) =>
                    (s.name || '').toLowerCase().includes(q) ||
                    (s.slug || '').toLowerCase().includes(q) ||
                    (s.whatsapp_number || '').includes(q) ||
                    (s.yape_number || '').includes(q)
                  );

              if (allStores.length === 0) {
                return (
                  <div className="text-center py-12 text-gray-500">
                    Aún no hay negocios creados. Utiliza el formulario superior para registrar el primero.
                  </div>
                );
              }

              if (filtered.length === 0) {
                return (
                  <div className="text-center py-12 text-gray-400">
                    <Search className="w-8 h-8 mx-auto mb-3 opacity-40" />
                    <p className="font-medium text-gray-600">No se encontraron negocios que coincidan con la búsqueda.</p>
                    <button onClick={() => setSearchTerm('')} className="mt-3 text-sm text-red-600 hover:underline font-semibold">
                      Limpiar filtro
                    </button>
                  </div>
                );
              }

              if (storeViewMode === 'list') {
                return (
                  <div className="overflow-x-auto border border-gray-200 rounded-2xl bg-white shadow-xs">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-gray-200 text-gray-500 font-semibold uppercase bg-gray-50">
                          <th className="py-3 px-4">Negocio</th>
                          <th className="py-3 px-4">Enlace Slug</th>
                          <th className="py-3 px-4">WhatsApp / Yape</th>
                          <th className="py-3 px-4 text-center">Color</th>
                          <th className="py-3 px-4 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filtered.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50/80 transition">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {item.logo_url ? (
                                  <img
                                    src={item.logo_url}
                                    alt={item.name}
                                    className="w-10 h-10 rounded-xl object-contain border border-gray-200 p-0.5 shrink-0 bg-white shadow-xs"
                                  />
                                ) : (
                                  <div
                                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-xs"
                                    style={{ backgroundColor: item.theme_color || '#dc2626' }}
                                  >
                                    {item.name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <span className="font-bold text-gray-900 text-sm leading-tight block">{item.name}</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-red-600 font-semibold">
                              /{item.slug}
                            </td>
                            <td className="py-3 px-4 text-gray-600 space-y-0.5">
                              <div><span className="text-gray-400 font-sans">WA:</span> {item.whatsapp_number}</div>
                              <div><span className="text-gray-400 font-sans">Yape:</span> {item.yape_number}</div>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="inline-flex items-center gap-1.5 font-mono text-xs text-gray-500">
                                <span className="w-3.5 h-3.5 rounded-full border border-gray-300" style={{ backgroundColor: item.theme_color }} />
                                <span>{item.theme_color}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <a
                                  href={`/${item.slug}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-2.5 py-1.5 rounded-lg transition"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Ver</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-2.5 py-1.5 rounded-lg transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingStore(item)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-lg transition"
                                  title="Eliminar Negocio y Contenido"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Eliminar</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filtered.map((item) => (
                    <div
                      key={item.id}
                      className="border border-gray-200 rounded-2xl p-5 bg-white shadow-sm hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-3 mb-3">
                          {item.logo_url ? (
                            <img
                              src={item.logo_url}
                              alt={item.name}
                              className="w-12 h-12 rounded-xl object-contain border border-gray-200 p-1 shrink-0 bg-white shadow-sm"
                            />
                          ) : (
                            <div
                              className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-lg shrink-0 shadow-sm"
                              style={{ backgroundColor: item.theme_color || '#dc2626' }}
                            >
                              {item.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 text-sm leading-tight line-clamp-1">{item.name}</h3>
                            <span className="text-xs font-mono text-red-600 font-semibold">/{item.slug}</span>
                          </div>
                        </div>

                        <div className="text-xs text-gray-600 space-y-1 pt-3 border-t border-gray-100">
                          <div><span className="font-semibold text-gray-500">WhatsApp:</span> {item.whatsapp_number}</div>
                          <div><span className="font-semibold text-gray-500">Yape / Plin:</span> {item.yape_number}</div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-gray-500">Color:</span>
                            <span className="inline-block w-3.5 h-3.5 rounded-full border border-gray-300" style={{ backgroundColor: item.theme_color }} />
                            <span className="font-mono text-[11px] text-gray-500">{item.theme_color}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-1.5">
                        <a
                          href={`/${item.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1 text-xs font-bold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-2 py-2 rounded-xl transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Ver</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1 text-xs font-bold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-2 py-2 rounded-xl transition"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingStore(item)}
                          className="inline-flex items-center justify-center gap-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-2 rounded-xl transition"
                          title="Eliminar Negocio y Contenido"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </main>

        {/* ── Modal Editar Negocio ───────────────────────────────────────── */}
        {editingStore && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setEditingStore(null); }}
          >
            <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 bg-gray-900 text-white">
                <div className="flex items-center gap-2">
                  <Pencil className="w-4 h-4" />
                  <h2 className="font-bold text-base">Editar Datos del Negocio</h2>
                </div>
                <button onClick={() => setEditingStore(null)} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition" aria-label="Cerrar">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Feedback */}
              {editMessage && (
                <div className={`mx-6 mt-4 px-4 py-2.5 rounded-lg text-sm font-medium ${editMessage.type === "success" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
                  {editMessage.text}
                </div>
              )}

              <form onSubmit={handleSaveEdit} className="px-6 py-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Nombre del Negocio *</label>
                    <input type="text" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Slug de la URL *</label>
                    <div className="flex rounded-lg shadow-sm">
                      <span className="inline-flex items-center px-2.5 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-xs font-mono">/</span>
                      <input type="text" required value={editForm.slug} onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })}
                        className="flex-1 min-w-0 rounded-r-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">WhatsApp Oficial *</label>
                    <input type="text" required value={editForm.whatsapp_number} onChange={(e) => setEditForm({ ...editForm, whatsapp_number: e.target.value })}
                      placeholder="51987654321" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Número de Yape / Plin *</label>
                    <input type="text" required value={editForm.yape_number} onChange={(e) => setEditForm({ ...editForm, yape_number: e.target.value })}
                      placeholder="987654321" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent" />
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Color del Catálogo</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={editForm.theme_color} onChange={(e) => setEditForm({ ...editForm, theme_color: e.target.value })}
                        className="h-9 w-14 p-1 border border-gray-300 rounded cursor-pointer" />
                      <span className="text-xs font-mono text-gray-600">{editForm.theme_color}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <CloudinaryUpload
                    label="Logo de la Tienda"
                    currentImageUrl={editForm.logo_url}
                    onUploadSuccess={(url) => setEditForm({ ...editForm, logo_url: url })}
                    allowRemove
                  />
                  <CloudinaryUpload
                    label="QR Oficial de Yape / Plin (Opcional)"
                    currentImageUrl={editForm.qr_yape_url}
                    onUploadSuccess={(url) => setEditForm({ ...editForm, qr_yape_url: url })}
                    allowRemove
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setEditingStore(null)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 transition">
                    Cancelar
                  </button>
                  <button type="submit" disabled={savingEdit}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm transition disabled:opacity-60 flex items-center justify-center gap-2">
                    {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Guardar Cambios
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Confirmación para Eliminar Negocio */}
        {deletingStore && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={(e) => { if (e.target === e.currentTarget && !isDeletingStore) setDeletingStore(null); }}
          >
            <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200 space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="text-center">
                <h3 className="text-base font-bold text-gray-900">¿Eliminar este negocio?</h3>
                <p className="text-xs text-gray-500 mt-2">
                  ¿Estás seguro de que deseas eliminar permanentemente a <strong className="text-gray-900 font-bold">&quot;{deletingStore.name}&quot;</strong>?
                </p>
                <div className="mt-3 p-2.5 bg-red-50 border border-red-200 rounded-xl text-left text-xs text-red-700 space-y-1">
                  <p className="font-semibold text-red-800 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    Esta acción eliminará:
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px] text-red-600 pl-1">
                    <li>La tienda y su catálogo público</li>
                    <li>Todos los productos y fotos</li>
                    <li>La cuenta de acceso del dueño</li>
                  </ul>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeletingStore}
                  onClick={() => setDeletingStore(null)}
                  className="flex-1 py-2 px-3 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingStore}
                  onClick={handleConfirmDeleteStore}
                  className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white transition flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                >
                  {isDeletingStore ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  Eliminar Todo
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VISTA 2: DUEÑO DE TIENDA AUTORIZADO
  // ==========================================
  if (!store) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-gray-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Tienda no vinculada</h2>
          <p className="text-sm text-gray-600">
            Tu cuenta ({currentUserEmail}) está autenticada pero aún no tiene un catálogo asignado. Contacta al administrador para habilitar tu tienda.
          </p>
          <button
            onClick={handleLogout}
            className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Cerrar Sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Top Navbar Dueño */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Store className="w-6 h-6 text-red-600" />
            <div>
              <span className="font-bold text-lg text-gray-900 block leading-tight">{store.name}</span>
              <span className="text-xs text-gray-500 font-mono">/{store.slug}</span>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <a
              href={`/${store.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center text-sm font-semibold text-red-600 hover:text-red-700 bg-red-50 px-3 py-1.5 rounded-lg transition"
            >
              Ver Mi Catálogo
              <ExternalLink className="w-4 h-4 ml-1.5" />
            </a>
            <button
              onClick={handleLogout}
              className="inline-flex items-center text-sm font-medium text-gray-600 hover:text-gray-900"
            >
              <LogOut className="w-4 h-4 mr-1.5" />
              Salir
            </button>
          </div>
        </div>
      </nav>

      {/* Main Container Dueño */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {message && (
          <div
            className={`p-4 rounded-xl text-sm font-medium ${
              message.type === 'success'
                ? 'bg-green-50 text-green-800 border border-green-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Sección: Configuración de la Tienda */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
            <Store className="w-5 h-5 mr-2 text-red-600" />
            Datos de tu Tienda y Medios de Pago
          </h2>

          <form onSubmit={handleSaveStore} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700">Nombre de la Tienda</label>
                <input
                  type="text"
                  required
                  value={storeForm.name}
                  onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                  placeholder="Ej: Regalos y Detalles Santa Claus"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Slug de la URL (Único)</label>
                <div className="mt-1 flex rounded-md shadow-sm">
                  <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm font-mono">
                    /
                  </span>
                  <input
                    type="text"
                    required
                    value={storeForm.slug}
                    onChange={(e) => setStoreForm({ ...storeForm, slug: e.target.value })}
                    placeholder="mis-detalles-navidenos"
                    className="block w-full min-w-0 flex-1 rounded-none rounded-r-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Número de WhatsApp (con código de país)</label>
                <input
                  type="text"
                  required
                  value={storeForm.whatsapp_number}
                  onChange={(e) => setStoreForm({ ...storeForm, whatsapp_number: e.target.value })}
                  placeholder="Ej: 51987654321"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Número de Yape / Plin</label>
                <input
                  type="text"
                  required
                  value={storeForm.yape_number}
                  onChange={(e) => setStoreForm({ ...storeForm, yape_number: e.target.value })}
                  placeholder="Ej: 987654321"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Color Distintivo del Catálogo</label>
                <div className="mt-1 flex items-center space-x-3">
                  <input
                    type="color"
                    value={storeForm.theme_color}
                    onChange={(e) => setStoreForm({ ...storeForm, theme_color: e.target.value })}
                    className="h-10 w-16 p-1 border border-gray-300 rounded cursor-pointer"
                  />
                  <span className="text-sm font-mono text-gray-600">{storeForm.theme_color}</span>
                </div>
              </div>

              <div>
                <CloudinaryUpload
                  label="Logo de la Tienda (Opcional)"
                  currentImageUrl={storeForm.logo_url}
                  onUploadSuccess={(url) => setStoreForm({ ...storeForm, logo_url: url })}
                  allowRemove
                />
              </div>

              <div>
                <CloudinaryUpload
                  label="QR Oficial de Yape / Plin (Opcional)"
                  currentImageUrl={storeForm.qr_yape_url}
                  onUploadSuccess={(url) => setStoreForm({ ...storeForm, qr_yape_url: url })}
                  allowRemove
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingStore}
                className="inline-flex items-center px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 shadow-sm transition disabled:opacity-50"
              >
                {savingStore ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Guardar Configuración
              </button>
            </div>
          </form>
        </div>

        {/* Sección: Crear Producto */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
            <Plus className="w-5 h-5 mr-2 text-red-600" />
            Agregar Nuevo Producto
          </h2>

          <form onSubmit={handleCreateProduct} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700">Nombre del Producto</label>
                <input
                  type="text"
                  required
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  placeholder="Ej: Panetón Artesanal Navideño 900g"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Precio (S/)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  placeholder="35.00"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">Categoría</label>
                  <button
                    type="button"
                    onClick={() => setShowCategoryManager(true)}
                    className="inline-flex items-center gap-1 text-xs text-purple-700 hover:text-purple-900 font-semibold transition"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Gestionar Categorías</span>
                  </button>
                </div>
                <input
                  type="text"
                  list="store-categories-list"
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  placeholder="Escribe una categoría nueva (ej: Postres) o selecciona una existente"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
                <datalist id="store-categories-list">
                  {existingCategories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Descripción</label>
                <input
                  type="text"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="Detalles sobre presentación, empaque o sabor"
                  className="mt-1 block w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-red-500 focus:border-red-500"
                />
              </div>

              <div className="md:col-span-2">
                <MultiImageUpload
                  label="Fotos del Producto (Galería)"
                  images={productForm.images}
                  onChange={(imgs) => setProductForm({ ...productForm, images: imgs, image_url: imgs[0] || "" })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingProduct}
                className="inline-flex items-center px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-gray-900 hover:bg-black shadow-sm transition disabled:opacity-50"
              >
                {creatingProduct ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                Publicar Producto
              </button>
            </div>
          </form>
        </div>

        {/* Sección: Lista de Productos */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8">
          {/* Header con buscador, gestión de categorías y toggle grid/list */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h2 className="text-xl font-bold text-gray-900 flex items-center shrink-0">
              <Package className="w-5 h-5 mr-2 text-red-600" />
              Tus Productos Publicados ({products.length})
            </h2>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setShowCategoryManager(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl transition shadow-xs shrink-0"
              >
                <Tag className="w-3.5 h-3.5 text-purple-600" />
                <span>Gestionar Categorías</span>
              </button>
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  value={productSearchTerm}
                  onChange={(e) => setProductSearchTerm(e.target.value)}
                  placeholder="Buscar por nombre, categoría..."
                  className="w-full pl-9 pr-9 py-2 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition"
                />
                {productSearchTerm && (
                  <button onClick={() => setProductSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setProductViewMode('grid')}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                    productViewMode === 'grid'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  title="Vista Cuadrícula"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setProductViewMode('list')}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                    productViewMode === 'list'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  title="Vista Lista Compacta"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {products.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              Aún no has registrado productos. Usa el formulario de arriba para agregar el primero.
            </div>
          ) : (
            <>
              {(() => {
                const pq = productSearchTerm.trim().toLowerCase();
                const filteredProds = pq === '' ? products : products.filter((p) =>
                  (p.name || '').toLowerCase().includes(pq) ||
                  (p.category || '').toLowerCase().includes(pq) ||
                  (p.description || '').toLowerCase().includes(pq)
                );
                if (filteredProds.length === 0) {
                  return (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      No se encontraron productos que coincidan con &quot;{productSearchTerm}&quot;.
                    </div>
                  );
                }

                if (productViewMode === 'list') {
                  return (
                    <div className="overflow-x-auto border border-gray-200 rounded-2xl bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-gray-200 text-gray-500 font-semibold uppercase bg-gray-50">
                            <th className="py-3 px-4">Producto</th>
                            <th className="py-3 px-4">Categoría</th>
                            <th className="py-3 px-4">Precio</th>
                            <th className="py-3 px-4 text-center">Estado</th>
                            <th className="py-3 px-4 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {filteredProds.map((product) => (
                            <tr
                              key={product.id}
                              className={`hover:bg-gray-50/80 transition ${!product.is_active ? 'opacity-60 bg-gray-50/40' : ''}`}
                            >
                              <td className="py-2.5 px-4">
                                <div className="flex items-center gap-3">
                                  {product.image_url ? (
                                    <img
                                      src={product.image_url}
                                      alt={product.name}
                                      className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center text-[10px] text-gray-400 font-semibold shrink-0 border border-gray-200">
                                      Sin foto
                                    </div>
                                  )}
                                  <div className="min-w-0 max-w-xs md:max-w-md">
                                    <p className="font-bold text-gray-900 text-sm truncate">{product.name}</p>
                                    {product.description && (
                                      <p className="text-[11px] text-gray-500 truncate">{product.description}</p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 whitespace-nowrap">
                                <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                                  {product.category || 'General'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-extrabold text-red-600 text-sm whitespace-nowrap">
                                S/ {Number(product.price).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-4 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleProductStatus(product)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition ${
                                    product.is_active
                                      ? 'bg-green-50 text-green-700 hover:bg-green-100'
                                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                  }`}
                                >
                                  {product.is_active ? (
                                    <>
                                      <Eye className="w-3.5 h-3.5 text-green-600" />
                                      <span>Activo</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5 text-gray-400" />
                                      <span>Oculto</span>
                                    </>
                                  )}
                                </button>
                              </td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditProduct(product)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition"
                                    title="Editar producto"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingProduct(product)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 transition"
                                    title="Eliminar producto"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Eliminar</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredProds.map((product) => (
                      <div
                        key={product.id}
                        className={`border rounded-xl p-4 flex flex-col justify-between transition ${
                          product.is_active ? 'border-gray-200 bg-white' : 'border-gray-200 bg-gray-50 opacity-60'
                        }`}
                      >
                        <div>
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-full h-40 object-cover rounded-lg mb-3"
                            />
                          ) : (
                            <div className="w-full h-40 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 mb-3">
                              Sin Imagen
                            </div>
                          )}
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                            {product.category}
                          </span>
                          <h3 className="font-bold text-gray-900 mt-2">{product.name}</h3>
                          {product.description && (
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{product.description}</p>
                          )}
                          <p className="text-base font-extrabold text-red-600 mt-2">
                            S/ {Number(product.price).toFixed(2)}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                          <button
                            onClick={() => handleToggleProductStatus(product)}
                            className="inline-flex items-center text-xs font-medium text-gray-600 hover:text-gray-900"
                          >
                            {product.is_active ? (
                              <>
                                <Eye className="w-3.5 h-3.5 mr-1 text-green-600" />
                                Activo
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5 mr-1 text-gray-400" />
                                Oculto
                              </>
                            )}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditProduct(product)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition"
                              title="Editar producto"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingProduct(product)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 transition"
                              title="Eliminar producto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      </main>

            {/* Modal de Editar Producto */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={(e) => { if (e.target === e.currentTarget && !savingEditProduct) setEditingProduct(null); }}
        >
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-gray-900 text-white">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4" />
                <h2 className="font-bold text-base">Editar Producto</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditProduct} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nombre del Producto *</label>
                  <input
                    type="text"
                    required
                    value={editingProductForm.name}
                    onChange={(e) => setEditingProductForm({ ...editingProductForm, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Precio (S/) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editingProductForm.price}
                    onChange={(e) => setEditingProductForm({ ...editingProductForm, price: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-gray-700">Categoría</label>
                  </div>
                  <input
                    type="text"
                    list="store-categories-edit-list"
                    value={editingProductForm.category}
                    onChange={(e) => setEditingProductForm({ ...editingProductForm, category: e.target.value })}
                    placeholder="Escribe una categoría nueva (ej: Postres) o selecciona una existente"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                  <datalist id="store-categories-edit-list">
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Descripción</label>
                  <textarea
                    rows={2}
                    value={editingProductForm.description}
                    onChange={(e) => setEditingProductForm({ ...editingProductForm, description: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <MultiImageUpload
                    label="Fotos del Producto (Galería)"
                    images={editingProductForm.images}
                    onChange={(imgs) => setEditingProductForm({ ...editingProductForm, images: imgs, image_url: imgs[0] || '' })}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={savingEditProduct}
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-300 text-sm font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEditProduct}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-bold text-white transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {savingEditProduct ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación para Eliminar Producto */}
      {deletingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={(e) => { if (e.target === e.currentTarget && !isDeleting) setDeletingProduct(null); }}
        >
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-gray-900">¿Eliminar este producto?</h3>
              <p className="text-xs text-gray-500 mt-1">
                ¿Estás seguro de que deseas eliminar <strong className="text-gray-800">"{deletingProduct.name}"</strong>? Esta acción no se puede deshacer.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingProduct(null)}
                className="flex-1 py-2 px-3 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white transition flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal de Gestión de Categorías */}
      {showCategoryManager && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isRenamingCategory && !isDeletingCategory) {
              setShowCategoryManager(false);
              setRenamingCategory(null);
              setCategoryToDelete(null);
            }
          }}
        >
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-purple-900 text-white">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-purple-300" />
                <h2 className="font-bold text-base">Gestionar Categorías del Catálogo</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCategoryManager(false);
                  setRenamingCategory(null);
                  setCategoryToDelete(null);
                }}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-gray-500">
                Administra, renombra o elimina categorías. Renombrar una categoría actualizará automáticamente todos los productos vinculados a ella.
              </p>

              {existingCategories.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-xs">
                  Aún no tienes categorías registradas en tus productos.
                </div>
              ) : (
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden bg-gray-50/50">
                  {existingCategories.map((cat) => {
                    const count = categoryCounts[cat] || 0;
                    const isEditing = renamingCategory === cat;
                    const isDeletingThis = categoryToDelete === cat;

                    return (
                      <div key={cat} className="p-3 bg-white space-y-2">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newCategoryName}
                              onChange={(e) => setNewCategoryName(e.target.value)}
                              placeholder="Nuevo nombre de categoría"
                              className="flex-1 border border-purple-300 rounded-lg px-2.5 py-1.5 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                              autoFocus
                            />
                            <button
                              type="button"
                              disabled={isRenamingCategory || !newCategoryName.trim()}
                              onClick={() => handleRenameCategory(cat, newCategoryName)}
                              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition disabled:opacity-50"
                            >
                              {isRenamingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingCategory(null);
                                setNewCategoryName('');
                              }}
                              className="px-2.5 py-1.5 border border-gray-300 text-gray-600 hover:bg-gray-100 rounded-lg text-xs font-semibold transition"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : isDeletingThis ? (
                          <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
                            <p className="text-xs font-bold text-red-900">
                              ¿Eliminar categoría &quot;{cat}&quot;?
                            </p>
                            <p className="text-[11px] text-red-700">
                              Tiene {count} {count === 1 ? 'producto asociado' : 'productos asociados'}. Elige a qué categoría reasignarlos antes de borrar:
                            </p>
                            <div className="flex items-center gap-2">
                              <select
                                value={reassignCategory}
                                onChange={(e) => setReassignCategory(e.target.value)}
                                className="flex-1 bg-white border border-red-300 rounded-lg px-2 py-1.5 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500"
                              >
                                <option value="General">Reasignar a &quot;General&quot;</option>
                                <option value="Sin categoría">Reasignar a &quot;Sin categoría&quot;</option>
                                {existingCategories
                                  .filter((c) => c !== cat)
                                  .map((c) => (
                                    <option key={c} value={c}>
                                      Reasignar a &quot;{c}&quot;
                                    </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                disabled={isDeletingCategory}
                                onClick={() => handleConfirmDeleteCategory(cat, reassignCategory || 'General')}
                                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition disabled:opacity-50"
                              >
                                {isDeletingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Reasignar y Eliminar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setCategoryToDelete(null)}
                                className="px-2.5 py-1.5 border border-gray-300 text-gray-600 hover:bg-white rounded-lg text-xs font-semibold transition"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gray-900 text-xs">{cat}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                                {count} {count === 1 ? 'producto' : 'productos'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingCategory(cat);
                                  setNewCategoryName(cat);
                                  setCategoryToDelete(null);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                                title="Renombrar categoría"
                              >
                                <Pencil className="w-3.5 h-3.5 text-gray-500" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCategoryToDelete(cat);
                                  setReassignCategory('General');
                                  setRenamingCategory(null);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                                title="Eliminar categoría"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowCategoryManager(false);
                  setRenamingCategory(null);
                  setCategoryToDelete(null);
                }}
                className="px-4 py-2 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl transition"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}