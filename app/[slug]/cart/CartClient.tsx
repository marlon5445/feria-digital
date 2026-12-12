'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCartStore } from '@/store/useCartStore';
import {
  ArrowLeft,
  Trash2,
  Plus,
  Minus,
  MessageCircle,
  Truck,
  CheckCircle,
  Copy,
  QrCode,
  Wallet,
  Banknote,
  ShoppingBag,
  ChevronDown,
  Download,
} from 'lucide-react';

interface Store {
  id: string;
  slug: string;
  name: string;
  whatsapp_number: string;
  yape_number: string;
  theme_color: string;
  qr_yape_url?: string | null;
}

// ─── Tipos de método de pago ───────────────────────────────────────────────
type PaymentMethod = 'yape' | 'cash' | 'transfer';

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  yape: 'Yape / Plin',
  cash: 'Pago contra entrega / Efectivo',
  transfer: 'Transferencia Bancaria',
};

// ─── Utilidades de formato ─────────────────────────────────────────────────
function formatYapeNumber(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return raw || '';
  return digits.replace(/(\d{3})(?=\d)/g, '$1 ');
}

// ─── Tarjeta Inline de Yape/Plin ───────────────────────────────────────────
function InlineYapeCard({
  store,
  totalPrice,
}: {
  store: Store;
  totalPrice: number;
}) {
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [isMobile, setIsMobile] = useState(true);
  const [showMobileQr, setShowMobileQr] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const [qrSavedToast, setQrSavedToast] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      const mobileByWidth = window.innerWidth < 768;
      const mobileByUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent
      );
      setIsMobile(mobileByWidth || mobileByUa);
    };
    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  const formattedAmount = totalPrice.toFixed(2);
  const rawYapeNumber = (store.yape_number || '').replace(/\s+/g, '');
  const displayYapeNumber = formatYapeNumber(store.yape_number);
  const officialQrUrl = (store.qr_yape_url || '').trim();
  const hasQr = officialQrUrl.length > 0;

  const handleCopyAmount = () => {
    navigator.clipboard.writeText(formattedAmount);
    setCopiedAmount(true);
    setTimeout(() => setCopiedAmount(false), 2000);
  };

  const handleCopyNumber = () => {
    navigator.clipboard.writeText(rawYapeNumber);
    setCopiedNumber(true);
    setTimeout(() => setCopiedNumber(false), 2000);
  };

  const handleDownloadQr = async () => {
    if (!officialQrUrl) return;
    setSavingQr(true);
    setQrSavedToast(false);
    try {
      const response = await fetch(officialQrUrl, { mode: 'cors' });
      if (!response.ok) {
        throw new Error('No se pudo descargar la imagen del QR');
      }
      const blob = await response.blob();
      const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png';
      const fileName = `qr-yape-${store.slug}.${ext}`;

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);

      setQrSavedToast(true);
      setTimeout(() => setQrSavedToast(false), 6000);
    } catch {
      window.open(officialQrUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setSavingQr(false);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50 via-white to-purple-50/70 p-4 sm:p-5 space-y-4 shadow-xs animate-in fade-in slide-in-from-top-2 duration-200">
      {/* Cabecera */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <QrCode className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-bold text-purple-950 leading-tight">
            Datos para transferir por Yape / Plin
          </p>
          <p className="text-[11px] text-purple-700">
            Copia el monto y número en 1 toque
          </p>
        </div>
      </div>

      {/* Contenido adaptable Desktop vs Mobile */}
      <div className={!isMobile && hasQr ? 'grid grid-cols-[1fr_auto] items-center gap-5' : 'space-y-3'}>
        {/* Datos copiables */}
        <div className="space-y-2.5">
          {/* Monto Total */}
          <div className="bg-white border border-purple-200/90 rounded-xl px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-purple-600 font-semibold uppercase tracking-wide block">
                Monto Total a transferir
              </span>
              <p className="text-xl font-black text-purple-950 mt-0.5">
                S/ {formattedAmount}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyAmount}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer ${
                copiedAmount
                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  : 'bg-purple-100 text-purple-700 hover:bg-purple-200 border border-purple-200'
              }`}
            >
              {copiedAmount ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>¡Copiado! ✓</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar monto</span>
                </>
              )}
            </button>
          </div>

          {/* Número de Yape / Plin */}
          <div className="bg-white border border-purple-200/90 rounded-xl px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-purple-600 font-semibold uppercase tracking-wide block">
                Número de Yape / Plin
              </span>
              <p className="text-xl font-black text-purple-950 font-mono tracking-wider mt-0.5">
                {displayYapeNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyNumber}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer ${
                copiedNumber
                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  : 'bg-purple-100 text-purple-700 hover:bg-purple-200 border border-purple-200'
              }`}
            >
              {copiedNumber ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>¡Copiado! ✓</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar número</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* QR Abierto en Desktop (solo si existe qr_yape_url) */}
        {!isMobile && hasQr && (
          <div className="bg-white border border-purple-200 rounded-2xl p-3.5 flex flex-col items-center text-center shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={officialQrUrl}
              alt="QR Oficial de Yape / Plin"
              width={176}
              height={176}
              className="w-44 h-44 rounded-xl object-contain"
            />
            <p className="text-[11px] font-semibold text-purple-800 mt-2 max-w-[176px] leading-snug">
              Escanea desde tu celular con Yape o Plin
            </p>
          </div>
        )}
      </div>

      {/* Acordeón QR discreto en Celular (solo si existe qr_yape_url) */}
      {isMobile && hasQr && (
        <div className="border-t border-purple-200/70 pt-3">
          <button
            type="button"
            onClick={() => setShowMobileQr((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold text-purple-700 hover:text-purple-900 py-1.5 px-2 rounded-lg hover:bg-purple-100/60 transition"
            aria-expanded={showMobileQr}
          >
            <span className="flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>Ver QR (si pagas desde otro celular o deseas descargarlo)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                showMobileQr ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showMobileQr && (
            <div className="mt-3 bg-white border border-purple-200 rounded-xl p-4 flex flex-col items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-150">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={officialQrUrl}
                alt="QR Oficial de Yape / Plin"
                width={190}
                height={190}
                className="w-48 h-48 rounded-xl border border-purple-100 object-contain"
              />
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={savingQr}
                className="w-full inline-flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 active:scale-[0.98] text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-sm transition disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{savingQr ? 'Descargando QR...' : '📥 Guardar / Descargar QR'}</span>
              </button>
              {qrSavedToast && (
                <p className="w-full text-center text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  ✓ QR guardado en tu celular. Ábrelo desde Yape/Plin &gt; Subir QR de galería
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Componente Principal ──────────────────────────────────────────────────
export default function CartClient({ store }: { store: Store }) {
  const { items, updateQuantity, removeItem, clearCart, getTotalPrice } = useCartStore();

  const [customerName, setCustomerName] = useState('');
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('yape');

  const totalPrice = getTotalPrice();
  const themeColor = store.theme_color || '#dc2626';

  // ── Opciones de método de pago ──────────────────────────────────────────
  const paymentOptions: { id: PaymentMethod; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'yape',
      label: 'Yape / Plin',
      icon: <QrCode className="w-5 h-5 text-purple-600" />,
      badge: 'Recomendado',
    },
    {
      id: 'cash',
      label: 'Pago contra entrega / Efectivo',
      icon: <Banknote className="w-5 h-5 text-emerald-600" />,
    },
    {
      id: 'transfer',
      label: 'Transferencia Bancaria',
      icon: <Wallet className="w-5 h-5 text-blue-600" />,
    },
  ];

  // ─── Construcción del mensaje de WhatsApp ──────────────────────────────────
  const handleSendOrder = (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerName.trim()) {
      alert('Por favor ingresa tu nombre completo.');
      return;
    }
    if (items.length === 0) {
      alert('Tu carrito está vacío.');
      return;
    }

    const modalidadEntrega = deliveryType === 'delivery' ? 'Envío a Domicilio' : 'Recojo en Tienda';
    const direccionReferencia = deliveryType === 'delivery'
      ? (address.trim() || 'Coordinar por WhatsApp')
      : 'Recojo en tienda';

    const paymentLabel = PAYMENT_LABELS[paymentMethod] || 'Yape / Plin';

    const itemsDetail = items
      .map(
        (item) =>
          `• [${item.category || 'General'}] ${item.name} x${item.quantity} - S/ ${(item.price * item.quantity).toFixed(2)}`
      )
      .join('\n');

    const totalMonto = totalPrice.toFixed(2);

    let mensajeTexto = `🛍️ *NUEVO PEDIDO — ${store.name}*\n\n`;
    mensajeTexto += `👤 *Cliente:* ${customerName.trim()}\n`;
    mensajeTexto += `🛵 *Entrega:* ${modalidadEntrega}\n`;
    mensajeTexto += `📍 *Dirección:* ${direccionReferencia}\n`;
    mensajeTexto += `💳 *Método de Pago:* ${paymentLabel}\n\n`;
    mensajeTexto += `📦 *DETALLE DEL PEDIDO:*\n`;
    mensajeTexto += `${itemsDetail}\n\n`;
    mensajeTexto += `💰 *TOTAL A PAGAR: S/ ${totalMonto}*`;

    if (paymentMethod === 'yape') {
      mensajeTexto += `\n\n💳 Método de pago: Yape / Plin (Te envío mi captura de pago por aquí 👇)`;
    }

    const rawPhone = (store.whatsapp_number || '').replace(/\D/g, '');
    const cleanPhone = rawPhone.length === 9 ? `51${rawPhone}` : rawPhone;
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(mensajeTexto)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  // ── Carrito vacío ───────────────────────────────────────────────────────
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Tu carrito está vacío</h2>
          <p className="text-sm text-slate-500 mt-2">
            Aún no has seleccionado productos de este catálogo.
          </p>
          <Link
            href={`/${store.slug}`}
            className="mt-6 inline-flex items-center px-6 py-2.5 rounded-xl font-bold text-sm text-white transition shadow-sm"
            style={{ backgroundColor: themeColor }}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Explorar Catálogo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">

      {/* ── Topbar ──────────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href={`/${store.slug}`}
            className="inline-flex items-center text-sm font-semibold text-slate-600 hover:text-slate-900 transition"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Seguir Comprando
          </Link>
          <span className="font-bold text-slate-900">Finalizar Pedido</span>
          <button
            onClick={clearCart}
            className="text-xs text-red-500 hover:text-red-700 font-semibold transition"
          >
            Vaciar
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-5">

        {/* ── 1. Resumen de Productos ────────────────────────────────────── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 text-base">Resumen de Productos</h2>
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {item.image_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-12 h-12 object-cover rounded-xl border border-slate-100 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-300 shrink-0">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-slate-900 line-clamp-1">{item.name}</h3>
                    <p className="text-xs text-slate-500">S/ {item.price.toFixed(2)} c/u</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900 transition"
                      aria-label="Disminuir"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 text-xs font-bold text-slate-900">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900 transition"
                      aria-label="Aumentar"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="font-bold text-sm text-slate-900 min-w-[66px] text-right">
                    S/ {(item.price * item.quantity).toFixed(2)}
                  </span>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-slate-300 hover:text-red-500 p-1 transition"
                    aria-label="Eliminar producto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
            <span className="font-bold text-slate-700">Total a Pagar:</span>
            <span className="text-xl font-black text-slate-900">S/ {totalPrice.toFixed(2)}</span>
          </div>
        </section>

        {/* ── 2. Método de Pago ─────────────────────────────────────────── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 text-base">Método de Pago</h2>

          <div className="space-y-2">
            {paymentOptions.map((option) => {
              const isActive = paymentMethod === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPaymentMethod(option.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${
                    isActive
                      ? 'border-purple-500 bg-purple-50'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {/* Radio visual */}
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      isActive ? 'border-purple-500' : 'border-slate-300'
                    }`}
                  >
                    {isActive && (
                      <span className="w-2 h-2 rounded-full bg-purple-500" />
                    )}
                  </span>

                  {/* Icono */}
                  <span className="shrink-0">{option.icon}</span>

                  {/* Etiqueta */}
                  <span
                    className={`text-sm font-semibold flex-1 ${
                      isActive ? 'text-purple-900' : 'text-slate-700'
                    }`}
                  >
                    {option.label}
                  </span>

                  {/* Badge */}
                  {option.badge && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                      {option.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tarjeta Inline de Yape / Plin */}
          {paymentMethod === 'yape' && (
            <InlineYapeCard store={store} totalPrice={totalPrice} />
          )}
        </section>

        {/* ── 3. Datos de Entrega y Contacto ────────────────────────────── */}
        <form onSubmit={handleSendOrder} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
          <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Truck className="w-5 h-5 text-slate-500" />
            Datos de Entrega y Contacto
          </h2>

          {/* Nombre */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Tu Nombre Completo <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ej: María Gómez"
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition"
            />
          </div>

          {/* Modalidad */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Modalidad de Entrega
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { value: 'delivery', label: 'Envío a Domicilio' },
                  { value: 'pickup', label: 'Recojo en Tienda' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDeliveryType(opt.value)}
                  className={`py-2.5 px-4 rounded-xl text-xs font-bold border-2 transition ${
                    deliveryType === opt.value
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dirección */}
          {deliveryType === 'delivery' && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Dirección y Referencia
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Av. Principal 123, Dpto 402 — Frente al parque"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition resize-none"
              />
            </div>
          )}

          {/* Botón enviar */}
          <button
            type="submit"
            className="w-full flex items-center justify-center py-3.5 px-4 rounded-xl font-bold text-base text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] shadow-lg shadow-emerald-100 transition"
          >
            <MessageCircle className="w-5 h-5 mr-2" />
            Confirmar Pedido por WhatsApp
          </button>
        </form>
      </main>
    </div>
  );
}
