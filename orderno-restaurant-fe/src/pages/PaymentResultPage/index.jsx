import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  CreditCard,
  Receipt,
  User,
  Mail,
  Phone,
  Clock,
  Search,
  UtensilsCrossed,
  Home,
  RefreshCw,
  Wifi,
  AlertCircle,
  Bike,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import { paymentAPI } from '../../services';
import { formatVND } from '../../utils';

const formatTimestamp = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('pl-PL', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

export default function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const bookingCode = (searchParams.get('code') || '').trim();

  const [paymentData, setPaymentData] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [sseError, setSseError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const confettiFiredRef = useRef(false);

  useEffect(() => {
    if (!bookingCode) return;

    const streamUrl = paymentAPI.getStreamUrl(bookingCode);
    const eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('connected', () => {
      setSseConnected(true);
      setSseError('');
    });

    eventSource.addEventListener('payment_update', (event) => {
      try {
        const parsed = JSON.parse(event.data);
        setPaymentData(parsed);
        setSseConnected(true);
        setSseError('');

        const st = (parsed.status || '').toUpperCase();
        const isDeliveryOrder =
          parsed.booking_type === 'DELIVERY' || Boolean(parsed.delivery);
        const deliverySt = String(
          parsed.delivery_status || parsed.stuart_status || parsed.delivery?.status || ''
        ).toLowerCase();
        const isDeliveryTerminal = [
          'delivered',
          'finished',
          'canceled',
          'cancelled',
          'expired',
          'failed',
        ].includes(deliverySt);

        if (st === 'COMPLETED' || parsed.payment_status === 'PAID') {
          if (!confettiFiredRef.current) {
            confettiFiredRef.current = true;
            confetti({
              particleCount: 110,
              spread: 80,
              origin: { y: 0.55 },
              colors: ['#d4af37', '#f5d77f', '#10b981', '#ffffff'],
            });
          }
          if (!isDeliveryOrder || isDeliveryTerminal) {
            eventSource.close();
            setSseConnected(false);
          }
        } else if (st === 'CANCELED' || parsed.payment_status === 'FAILED') {
          eventSource.close();
          setSseConnected(false);
        }
      } catch (err) {
        console.error('Failed to parse SSE payment_update payload:', err);
      }
    });

    eventSource.onerror = () => {
      setSseConnected(false);
      setSseError('Ponowne łączenie ze strumieniem płatności na żywo...');
    };

    return () => {
      eventSource.close();
    };
  }, [bookingCode]);

  const normalizedStatus = (paymentData?.status || '').toUpperCase();
  const isSuccess =
    normalizedStatus === 'COMPLETED' || paymentData?.payment_status === 'PAID';
  const isFailed =
    normalizedStatus === 'CANCELED' || paymentData?.payment_status === 'FAILED';
  const isPending = !isSuccess && !isFailed;

  const isDeliveryOrder =
    paymentData?.booking_type === 'DELIVERY' || Boolean(paymentData?.delivery);
  const deliveryInfo = paymentData?.delivery || null;
  const trackingUrl =
    paymentData?.tracking_url ||
    paymentData?.stuart_tracking_url ||
    deliveryInfo?.tracking_url ||
    null;
  const stuartJobId = paymentData?.stuart_job_id || deliveryInfo?.external_job_id || null;
  const deliveryStatus = String(
    paymentData?.delivery_status ||
      paymentData?.stuart_status ||
      deliveryInfo?.stuart_status ||
      deliveryInfo?.status ||
      ''
  ).toUpperCase();
  const courierName = paymentData?.courier_name || deliveryInfo?.courier_name || null;
  const courierPhone = paymentData?.courier_phone || deliveryInfo?.courier_phone || null;

  // Poll status periodically for paid delivery orders to pick up Stuart tracking URL & live courier status
  useEffect(() => {
    if (!bookingCode || !isSuccess || !isDeliveryOrder) return;

    const terminalStates = new Set([
      'DELIVERED',
      'FINISHED',
      'CANCELED',
      'CANCELLED',
      'EXPIRED',
      'FAILED',
    ]);
    if (trackingUrl && terminalStates.has(deliveryStatus)) return;

    const intervalMs = trackingUrl ? 12000 : 3000;
    const timer = setInterval(async () => {
      try {
        const fresh = await paymentAPI.getStatusByBookingCode(bookingCode);
        if (fresh && typeof fresh === 'object') {
          setPaymentData((prev) => ({ ...(prev || {}), ...fresh }));
        }
      } catch {
        // Ignore transient polling errors
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [bookingCode, isSuccess, isDeliveryOrder, trackingUrl, deliveryStatus]);

  const handleRetryPayment = async () => {
    if (!paymentData?.booking_id) return;
    setRetrying(true);
    try {
      const res = await paymentAPI.createPayUOrder({
        booking_id: paymentData.booking_id,
      });
      if (res?.redirectUri) {
        window.location.href = res.redirectUri;
        return;
      }
      setSseError('Nie udało się utworzyć nowej sesji płatności PayU.');
    } catch (err) {
      setSseError(err.message || 'Nie udało się ponowić płatności PayU.');
    } finally {
      setRetrying(false);
    }
  };

  if (!bookingCode) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-white/10 bg-[#14110e] p-10 shadow-2xl">
          <AlertCircle className="mx-auto h-12 w-12 text-amber-400" />
          <h1 className="mt-4 font-serif-luxury text-2xl font-bold text-white">
            Brak numeru zamówienia
          </h1>
          <p className="mt-2 text-sm text-stone-400">
            W adresie powrotu z płatności nie przekazano kodu rezerwacji.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/tra-cuu"
              className="rounded-full bg-[#d4af37] px-6 py-2.5 text-xs font-bold text-[#0c0a09] hover:bg-[#e5c349]"
            >
              Sprawdź zamówienie
            </Link>
            <Link
              to="/"
              className="rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-xs font-semibold text-stone-200 hover:bg-white/10"
            >
              Powrót na stronę główną
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const products = Array.isArray(paymentData?.products) ? paymentData.products : [];
  const buyer = paymentData?.buyer || null;
  const buyerName = [buyer?.firstName, buyer?.lastName].filter(Boolean).join(' ').trim();
  const totalAmountNum = Number(paymentData?.totalAmount ?? 0);
  const currencyCode = paymentData?.currencyCode ?? '';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 pb-24 sm:px-6">
      <div
        className={`overflow-hidden rounded-3xl border bg-[#14110e] p-6 shadow-2xl sm:p-10 ${
          isSuccess
            ? 'border-emerald-500/40'
            : isFailed
              ? 'border-rose-500/40'
              : 'border-[#d4af37]/40'
        }`}
      >
        {/* Top Status Emblem & Headline */}
        <div className="flex flex-col items-center text-center">
          {isSuccess ? (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40">
              <CheckCircle2 className="h-9 w-9" />
            </div>
          ) : isFailed ? (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/40">
              <XCircle className="h-9 w-9" />
            </div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#d4af37]/15 text-[#d4af37] ring-1 ring-[#d4af37]/40">
              <Loader2 className="h-9 w-9 animate-spin" />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full bg-[#d4af37]/15 px-3.5 py-1 font-mono text-xs font-bold text-[#d4af37]">
              #{bookingCode}
            </span>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                isSuccess
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : isFailed
                    ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                    : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
              }`}
            >
              {isSuccess
                ? 'PayU: OPŁACONO'
                : isFailed
                  ? 'PayU: ANULOWANO'
                  : `PayU: ${normalizedStatus || 'OCZEKIWANIE NA POTWIERDZENIE'}`}
            </span>
            {isPending && sseConnected && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <Wifi className="h-3 w-3" />
                Na żywo (SSE)
              </span>
            )}
          </div>

          <h1 className="mt-4 font-serif-luxury text-3xl font-bold text-white sm:text-4xl">
            {isSuccess
              ? 'Płatność zakończona pomyślnie!'
              : isFailed
                ? 'Płatność nieudana lub anulowana'
                : 'Weryfikacja Twojej płatności...'}
          </h1>

          <p className="mt-2 max-w-lg text-sm text-stone-300">
            {isSuccess
              ? 'Dziękujemy za płatność przez PayU. Twoje zamówienie zostało automatycznie zweryfikowane i potwierdzone.'
              : isFailed
                ? 'Transakcja PayU nie została ukończona. Możesz ponowić płatność poniżej lub wrócić do menu.'
                : 'Czekamy na potwierdzenie płatności z PayU w czasie rzeczywistym. Prosimy nie zamykać tej strony.'}
          </p>
        </div>

        {sseError && isPending && (
          <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{sseError}</span>
          </div>
        )}

        {/* Transaction Details from PayU Webhook */}
        {paymentData && (
          <div className="mt-8 space-y-5">
            {/* Live Courier Tracking Card (for completed Delivery orders) */}
            {isSuccess && isDeliveryOrder && (
              <div className="rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/35 via-[#181410] to-black/40 p-5 text-xs shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30">
                      <Bike className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs font-bold tracking-wider text-emerald-300 uppercase">
                        Śledzenie kuriera na żywo (Stuart)
                      </div>
                      <div className="text-[11px] text-stone-400">
                        Kurier rowerowy i podgląd trasy w czasie rzeczywistym
                      </div>
                    </div>
                  </div>

                  <span
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
                      deliveryStatus === 'FAILED'
                        ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                        : trackingUrl
                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {deliveryStatus || 'PRZYDZIELANIE'}
                  </span>
                </div>

                <div className="mt-4 space-y-2 border-t border-white/10 pt-3 text-stone-300">
                  {stuartJobId && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400">Numer zlecenia Stuart:</span>
                      <span className="font-mono font-semibold text-white">#{stuartJobId}</span>
                    </div>
                  )}

                  {courierName && (
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-stone-400">
                        <User className="h-3.5 w-3.5 text-emerald-400" />
                        Kurier:
                      </span>
                      <span className="font-semibold text-white">{courierName}</span>
                    </div>
                  )}

                  {courierPhone && (
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-stone-400">
                        <Phone className="h-3.5 w-3.5 text-emerald-400" />
                        Telefon kuriera:
                      </span>
                      <a
                        href={`tel:${courierPhone}`}
                        className="font-mono font-semibold text-[#d4af37] hover:underline"
                      >
                        {courierPhone}
                      </a>
                    </div>
                  )}

                  {deliveryInfo?.dropoff_address && (
                    <div className="flex items-start gap-2 pt-1 text-[11px] text-stone-400">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
                      <span>Adres doręczenia: {deliveryInfo.dropoff_address}</span>
                    </div>
                  )}

                  {!trackingUrl && deliveryStatus !== 'FAILED' && (
                    <div className="flex items-center gap-2 pt-1 text-amber-200/90">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d4af37]" />
                      <span>Przydzielanie kuriera Stuart i generowanie mapy śledzenia...</span>
                    </div>
                  )}

                  {deliveryStatus === 'FAILED' && deliveryInfo?.error_message && (
                    <div className="pt-1 text-rose-300">
                      Uwaga dotycząca dostawy: {deliveryInfo.error_message}
                    </div>
                  )}
                </div>

                {trackingUrl && (
                  <div className="mt-4">
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-xs font-bold text-[#07130e] shadow-lg shadow-emerald-500/20 transition hover:brightness-110 sm:w-auto"
                    >
                      <Bike className="h-4 w-4" />
                      <span>Śledź trasę kuriera</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-black/35 p-5 text-xs sm:grid-cols-2">
              <div className="space-y-1">
                <span className="flex items-center gap-1.5 text-stone-400">
                  <Receipt className="h-3.5 w-3.5 text-[#d4af37]" />
                  ID zamówienia PayU
                </span>
                <div className="font-mono font-semibold text-white break-all">
                  {paymentData.orderId || '—'}
                </div>
              </div>

              <div className="space-y-1">
                <span className="flex items-center gap-1.5 text-stone-400">
                  <CreditCard className="h-3.5 w-3.5 text-[#d4af37]" />
                  ID płatności / Metoda
                </span>
                <div className="font-mono font-semibold text-white">
                  {paymentData.paymentId || '—'}
                  {paymentData.payMethod?.type ? ` • ${paymentData.payMethod.type}` : ''}
                </div>
              </div>

              <div className="space-y-1">
                <span className="flex items-center gap-1.5 text-stone-400">
                  <Clock className="h-3.5 w-3.5 text-[#d4af37]" />
                  Data i godzina transakcji
                </span>
                <div className="font-medium text-stone-200">
                  {formatTimestamp(
                    paymentData.localReceiptDateTime || paymentData.orderCreateDate
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-stone-400">Numer referencyjny</span>
                <div className="font-mono text-stone-200 break-all">
                  {paymentData.extOrderId || bookingCode}
                </div>
              </div>
            </div>

            {/* Buyer Information (from PayU webhook buyer object) */}
            {buyer && (buyerName || buyer.email || buyer.phone) && (
              <div className="rounded-2xl border border-white/10 bg-black/30 p-5 text-xs">
                <div className="font-semibold tracking-wider text-stone-400 uppercase">
                  Dane kupującego
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {buyerName && (
                    <div className="flex items-center gap-2 text-stone-200">
                      <User className="h-3.5 w-3.5 text-[#d4af37]" />
                      <span className="font-semibold text-white">{buyerName}</span>
                    </div>
                  )}
                  {buyer.email && (
                    <div className="flex items-center gap-2 text-stone-300 truncate">
                      <Mail className="h-3.5 w-3.5 text-[#d4af37] shrink-0" />
                      <span className="truncate">{buyer.email}</span>
                    </div>
                  )}
                  {buyer.phone && (
                    <div className="flex items-center gap-2 font-mono text-stone-300">
                      <Phone className="h-3.5 w-3.5 text-[#d4af37] shrink-0" />
                      <span>{buyer.phone}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Products List (from PayU webhook products array) */}
            {products.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-black/30 p-5 text-sm">
                <div className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
                  Podsumowanie zamówienia
                </div>
                <div className="mt-3 divide-y divide-white/5">
                  {products.map((p, idx) => {
                    const qty = Number(p.quantity) || 1;
                    const unit = Number(p.unitPrice) || 0;
                    return (
                      <div
                        key={`${p.name}-${idx}`}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs sm:text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-white">
                            {qty}x {p.name}
                          </span>
                          <div className="text-[11px] text-stone-400">
                            {unit} {currencyCode} / szt.
                          </div>
                        </div>
                        <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-[#d4af37]">
                          {qty * unit} {currencyCode}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-4">
                  <span className="font-serif-luxury text-base font-bold text-white">
                    {isSuccess ? 'Zapłacono łącznie' : 'Kwota całkowita'}
                  </span>
                  <span className="font-serif-luxury text-2xl font-bold text-[#d4af37]">
                    {currencyCode === 'PLN'
                      ? formatVND(totalAmountNum)
                      : `${totalAmountNum} ${currencyCode}`}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {isFailed && paymentData?.booking_id && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetryPayment}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#d4af37] to-[#b8860b] px-6 py-3 text-xs font-bold text-[#0c0a09] shadow-lg transition hover:brightness-110 disabled:opacity-50"
            >
              {retrying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>Ponów płatność przez PayU</span>
            </button>
          )}

          {isSuccess && isDeliveryOrder && trackingUrl && (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 px-6 py-3 text-xs font-bold text-[#07130e] shadow-lg shadow-emerald-500/25 transition hover:brightness-110"
            >
              <Bike className="h-4 w-4" />
              <span>Śledź trasę kuriera</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {isSuccess && isDeliveryOrder && !trackingUrl && deliveryStatus !== 'FAILED' && (
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-6 py-3 text-xs font-semibold text-emerald-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Przygotowywanie trasy kuriera...</span>
            </span>
          )}

          <Link
            to={`/tra-cuu?code=${encodeURIComponent(bookingCode)}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/60 bg-[#d4af37]/15 px-6 py-3 text-xs font-bold text-[#d4af37] transition hover:bg-[#d4af37] hover:text-[#0c0a09]"
          >
            <Search className="h-4 w-4" />
            <span>Sprawdź status zamówienia</span>
          </Link>

          <Link
            to="/menu"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-xs font-semibold text-stone-200 transition hover:bg-white/10"
          >
            <UtensilsCrossed className="h-4 w-4 text-[#d4af37]" />
            <span>Poznaj menu</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-xs font-semibold text-stone-200 transition hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            <span>Powrót na stronę główną</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
