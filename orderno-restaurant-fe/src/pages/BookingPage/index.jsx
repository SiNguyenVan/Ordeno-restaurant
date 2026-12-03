import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  CalendarCheck,
  CheckCircle2,
  PhoneCall,
  User,
  Mail,
  UtensilsCrossed,
  ShieldCheck,
  AlertCircle,
  Search,
} from 'lucide-react';
import { spaceTypeAPI, bookingAPI } from '../../services';
import { formatVND } from '../../utils';
import { useRestaurant } from '../../context';

const TIME_SLOTS = {
  lunch: ['11:00', '11:30', '12:00', '12:30', '13:00', '13:30'],
  dinner: ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'],
};

let cachedSpaces = null;

function getOptimizedImageUrl(url, width = 400) {
  if (!url) {
    return '';
  }
  if (url.includes('images.unsplash.com')) {
    const base = url.split('?')[0];
    return `${base}?auto=format&fit=crop&w=${width}&q=75`;
  }
  return url;
}

export default function BookingPage() {
  const {
    preselectedSpaceId,
    cartItems,
    cartTotal,
    confirmBooking,
    latestBooking,
    hydrateCart,
    storedCart,
    restaurantInfo,
  } = useRestaurant();

  useEffect(() => {
    if (cartItems.length === 0 && storedCart?.length > 0) {
      hydrateCart();
    }
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  const [spaces, setSpaces] = useState(() => cachedSpaces ?? []);
  const [selectedSpace, setSelectedSpace] = useState(() => {
    if (preselectedSpaceId) return preselectedSpaceId;
    return cachedSpaces?.[0]?.id ?? null;
  });
  const [loadingSpaces, setLoadingSpaces] = useState(() => !cachedSpaces);
  const [apiError, setApiError] = useState(null);

  const [bookingDate, setBookingDate] = useState(todayStr);
  const [selectedTime, setSelectedTime] = useState('19:00');
  const [adults, setAdults] = useState(4);
  const [children, setChildren] = useState(0);
  const [attachCartMenu, setAttachCartMenu] = useState(true);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [specialNote, setSpecialNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedBooking, setSubmittedBooking] = useState(null);

  // Fetch live dining spaces from database
  useEffect(() => {
    let isMounted = true;
    async function loadSpaces() {
      try {
        const data = await spaceTypeAPI.getAll();
        const spaceList = Array.isArray(data) ? data : [];
        cachedSpaces = spaceList;
        if (isMounted) {
          setSpaces(spaceList);
          if (spaceList.length > 0) {
            setSelectedSpace((prev) => {
              if (preselectedSpaceId && spaceList.some((s) => s.id === preselectedSpaceId)) {
                return preselectedSpaceId;
              }
              const exists = spaceList.some((s) => s.id === prev);
              return exists ? prev : spaceList[0].id;
            });
          }
        }
      } catch (err) {
        console.error('Failed to load dining spaces from DB:', err);
        if (isMounted) {
          setApiError(err.message || 'Nie udało się załadować listy sal z bazy danych.');
        }
      } finally {
        if (isMounted) setLoadingSpaces(false);
      }
    }
    loadSpaces();
    return () => {
      isMounted = false;
    };
  }, [preselectedSpaceId]);

  const currentSpace = spaces.find((s) => s.id === selectedSpace) || spaces[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMsg('Proszę podać imię i nazwisko oraz numer telefonu, aby nasz konsjerż mógł się skontaktować.');
      return;
    }
    if (!currentSpace) {
      setErrorMsg('Proszę wybrać przestrzeń restauracyjną.');
      return;
    }
    setErrorMsg('');

    const combinedSpecialNote = specialNote ? specialNote.trim() : '';

    const preorderItemsPayload =
      attachCartMenu && Array.isArray(cartItems)
        ? cartItems
            .filter((item) => item.id)
            .map((item) => ({
              menu_item_id: Number(item.id),
              quantity: Number(item.quantity) || 1,
              note: item.note || null,
            }))
        : [];

    let bookingCode = 'BK-' + Math.floor(1000 + Math.random() * 9000);

    try {
      const apiPayload = {
        booking_type: adults + children >= 10 ? 'PARTY_EVENT' : 'REGULAR_TABLE',
        space_type_id: Number(currentSpace.id),
        rooms_requested: 1,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_email: customerEmail.trim() || null,
        booking_date: bookingDate,
        booking_time: selectedTime,
        duration_minutes: 120,
        guest_adults: Number(adults) || 2,
        guest_children: Number(children) || 0,
        event_type: null,
        special_requests: combinedSpecialNote || null,
        items: preorderItemsPayload,
      };

      const createdRes = await bookingAPI.createPublic(apiPayload);
      const createdData = createdRes?.data || createdRes;
      if (createdData?.booking_code) {
        bookingCode = createdData.booking_code;
      }
    } catch (err) {
      console.error('Error submitting reservation to server:', err);
      setErrorMsg(err.message || 'Nie udało się wysłać rezerwacji. Sprawdź wprowadzone dane.');
      return;
    }

    const newBooking = {
      code: bookingCode,
      space: currentSpace,
      date: bookingDate,
      time: selectedTime,
      adults,
      children,
      customerName,
      customerPhone,
      customerEmail,
      specialNote,
      attachedItems: attachCartMenu ? cartItems : [],
      attachedTotal: attachCartMenu ? cartTotal : 0,
      createdAt: new Date().toLocaleTimeString('pl-PL', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#d4af37', '#f5d77f', '#ffffff', '#10b981'],
    });

    setSubmittedBooking(newBooking);
    confirmBooking(newBooking);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 pb-24 sm:px-6">
      {/* Header */}
      <div className="mb-10 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-4 py-1.5 text-xs font-semibold tracking-wider text-[#d4af37] uppercase">
          <CalendarCheck className="h-3.5 w-3.5" />
          System rezerwacji stolików i sal VIP online
        </div>
        <h1 className="mt-3 font-serif-luxury text-3xl font-bold text-white sm:text-5xl">
          Rezerwacja z wyprzedzeniem — z dbałością o każdy detal
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-stone-300">
          Prosimy o rezerwację co najmniej 30 minut przed przybyciem, abyśmy mogli perfekcyjnie przygotować Ogród Zen, Bar Omakase lub prywatną salę VIP.
        </p>
      </div>

      {/* API Error Banner */}
      {apiError && (
        <div className="mb-8 flex items-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-300">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{apiError}</p>
        </div>
      )}

      {/* Confirmation Banner */}
      {submittedBooking && (
        <div
          className="mb-10 overflow-hidden rounded-3xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/60 via-[#151e18] to-[#14110e] p-6 shadow-2xl sm:p-8"
        >
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3.5 py-1 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Rezerwacja przyjęta pomyślnie • Kod rezerwacji #{submittedBooking.code}
              </div>
              <h2 className="font-serif-luxury text-2xl font-bold text-white sm:text-3xl">
                Dziękujemy, {submittedBooking.customerName}! Twój stolik został zarezerwowany.
              </h2>
              <p className="text-sm text-stone-300">
                Przestrzeń:{' '}
                <strong className="text-[#d4af37]">{submittedBooking.space?.name}</strong>
              </p>
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-stone-300">
                <span>
                  📅 Data: <strong>{submittedBooking.date}</strong>
                </span>
                <span>
                  ⏰ Godzina przybycia: <strong>{submittedBooking.time}</strong>
                </span>
                <span>
                  👥 Goście:{' '}
                  <strong>
                    {submittedBooking.adults} {submittedBooking.adults === 1 ? 'dorosły' : 'dorosłych'}
                    {submittedBooking.children > 0
                      ? `, ${submittedBooking.children} ${submittedBooking.children === 1 ? 'dziecko' : 'dzieci'}`
                      : ''}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to={`/tra-cuu?code=${encodeURIComponent(submittedBooking.code)}`}
                className="flex items-center gap-2 rounded-full border border-[#d4af37]/60 bg-[#d4af37]/15 px-5 py-3 text-xs font-bold text-[#d4af37] transition hover:bg-[#d4af37] hover:text-[#0c0a09]"
              >
                <Search className="h-4 w-4" />
                <span>Sprawdź status rezerwacji</span>
              </Link>
              <Link
                to="/menu"
                className="flex items-center gap-2 rounded-full bg-[#d4af37] px-5 py-3 text-xs font-bold text-[#0c0a09] shadow-lg transition hover:bg-[#e5c349]"
              >
                <UtensilsCrossed className="h-4 w-4" />
                <span>Wybierz dania do tego stolika</span>
              </Link>
              <button
                onClick={() => setSubmittedBooking(null)}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-stone-200 hover:bg-white/10"
              >
                Zarezerwuj kolejny stolik
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Booking Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* STEP 1 */}
          <div className="rounded-3xl border border-white/10 bg-[#14110e] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#d4af37] text-xs font-bold text-[#0c0a09]">
                  1
                </span>
                <h2 className="font-serif-luxury text-2xl font-bold text-white">
                  Wybierz przestrzeń restauracyjną lub salę VIP
                </h2>
              </div>
              <span className="shrink-0 rounded-full bg-[#d4af37]/15 px-3 py-1 text-xs font-semibold text-[#d4af37]">
                Dostępne sale: {spaces.length}
              </span>
            </div>

            {loadingSpaces ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-32 animate-pulse rounded-2xl bg-white/5" />
                ))}
              </div>
            ) : spaces.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-8 text-center text-xs text-stone-400">
                Obecnie brak dostępnych konfiguracji sal.
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {spaces.map((space) => {
                  const active = selectedSpace === space.id;
                  return (
                    <div
                      key={space.id}
                      onClick={() => setSelectedSpace(space.id)}
                      className={`group flex cursor-pointer gap-3.5 rounded-2xl border p-3.5 transition-all duration-200 transform-gpu ${
                        active
                          ? 'border-[#d4af37] bg-[#d4af37]/15 shadow-md shadow-[#d4af37]/10'
                          : 'border-white/10 bg-black/20 hover:border-white/25'
                      }`}
                    >
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-zinc-800 sm:h-24 sm:w-24">
                        <img
                          src={getOptimizedImageUrl(space.image || space.image_url, 360)}
                          alt={space.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[10px] font-bold tracking-wider text-[#d4af37] uppercase">
                            {space.badge || 'Standard'}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {space.capacity || `${space.min_capacity}–${space.max_capacity} gości`}
                          </span>
                        </div>
                        <h3 className="mt-0.5 font-serif-luxury text-lg font-bold text-white">
                          {space.name}
                        </h3>
                        {space.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-stone-400">
                            {space.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-semibold text-stone-300">
                            {space.surcharge || (Number(space.surcharge_fee) > 0 ? `+${formatVND(space.surcharge_fee)}` : 'Bez opłaty za salę')}
                          </span>
                          {active && (
                            <span className="font-bold text-[#d4af37]">✓ Wybrano</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* STEP 2 */}
          <div className="rounded-3xl border border-white/10 bg-[#14110e] p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#d4af37] text-xs font-bold text-[#0c0a09]">
                2
              </span>
              <h2 className="font-serif-luxury text-2xl font-bold text-white">
                Termin wizyty i liczba gości
              </h2>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-stone-300">
                  Data wizyty
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="mt-2 w-full min-w-0 rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-sm text-white focus:border-[#d4af37] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-stone-300">
                  Dorośli
                </label>
                <div className="mt-2 flex items-center justify-between rounded-xl border border-white/15 bg-black/40 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setAdults(Math.max(1, adults - 1))}
                    className="h-8 w-8 rounded-lg bg-white/5 text-white hover:bg-white/15"
                  >
                    -
                  </button>
                  <span className="text-sm font-bold text-white">{adults} os.</span>
                  <button
                    type="button"
                    onClick={() => setAdults(adults + 1)}
                    className="h-8 w-8 rounded-lg bg-white/5 text-white hover:bg-white/15"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-stone-300">
                  Dzieci (krzesełko dziecięce)
                </label>
                <div className="mt-2 flex items-center justify-between rounded-xl border border-white/15 bg-black/40 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setChildren(Math.max(0, children - 1))}
                    className="h-8 w-8 rounded-lg bg-white/5 text-white hover:bg-white/15"
                  >
                    -
                  </button>
                  <span className="text-sm font-bold text-white">{children} dz.</span>
                  <button
                    type="button"
                    onClick={() => setChildren(children + 1)}
                    className="h-8 w-8 rounded-lg bg-white/5 text-white hover:bg-white/15"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <span className="text-xs font-semibold text-stone-400">
                  Godziny lunchu:
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TIME_SLOTS.lunch.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setSelectedTime(t)}
                      className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        selectedTime === t
                          ? 'bg-[#d4af37] text-[#0c0a09] shadow'
                          : 'border border-white/10 bg-black/30 text-stone-300 hover:border-white/25'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-stone-400">
                  Godziny kolacji (najpopularniejsze):
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TIME_SLOTS.dinner.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setSelectedTime(t)}
                      className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        selectedTime === t
                          ? 'bg-[#d4af37] text-[#0c0a09] shadow'
                          : 'border border-white/10 bg-black/30 text-stone-300 hover:border-white/25'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* STEP 3 */}
          <div className="rounded-3xl border border-white/10 bg-[#14110e] p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#d4af37] text-xs font-bold text-[#0c0a09]">
                3
              </span>
              <h2 className="font-serif-luxury text-2xl font-bold text-white">
                Dane kontaktowe i życzenia specjalne
              </h2>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-stone-300">
                  Imię i nazwisko *
                </label>
                <div className="relative mt-1.5">
                  <User className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Jan Kowalski"
                    className="w-full rounded-xl border border-white/15 bg-black/40 py-3 pr-4 pl-10 text-sm text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-stone-300">
                  Numer telefonu do kodu rezerwacji *
                </label>
                <div className="relative mt-1.5">
                  <PhoneCall className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+48 501 234 567"
                    className="w-full rounded-xl border border-white/15 bg-black/40 py-3 pr-4 pl-10 text-sm text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-semibold text-stone-300">
                  Adres e-mail do potwierdzenia
                </label>
                <div className="relative mt-1.5">
                  <Mail className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="gosc@email.pl"
                    className="w-full rounded-xl border border-white/15 bg-black/40 py-3 pr-4 pl-10 text-sm text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6">
              <label className="block text-xs font-semibold text-stone-300">
                Życzenia specjalne (stolik przy stawie z karpiami Koi, życzenia urodzinowe...)
              </label>
              <textarea
                rows={2}
                value={specialNote}
                onChange={(e) => setSpecialNote(e.target.value)}
                placeholder="Wpisz swoje dodatkowe życzenia..."
                className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 p-3.5 text-sm text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-300">
                {errorMsg}
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Columns: Sticky Summary */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 space-y-6 rounded-3xl border border-[#d4af37]/40 bg-gradient-to-b from-[#1b1611] to-[#120f0c] p-6 shadow-2xl transform-gpu">
            <div className="border-b border-white/10 pb-4">
              <span className="text-[11px] font-semibold tracking-widest text-[#d4af37] uppercase">
                Podsumowanie rezerwacji
              </span>
              <h3 className="mt-1 font-serif-luxury text-2xl font-bold text-white">
                {restaurantInfo?.restaurant_name}
              </h3>
              <p className="mt-1 text-xs text-stone-400">
                {restaurantInfo?.opening_hours} • Bezpłatny parking valet
              </p>
            </div>

            <div className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Przestrzeń:</span>
                <span className="font-semibold text-[#d4af37]">
                  {currentSpace?.name || 'Ładowanie...'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Termin:</span>
                <span className="font-semibold text-white">
                  {selectedTime} • Data: {bookingDate}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Goście:</span>
                <span className="font-semibold text-white">
                  {adults} os. {children > 0 ? `+ ${children} dz.` : ''}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  Wcześniej wybrane dania do stolika
                </span>
                <Link
                  to="/menu"
                  className="text-xs font-semibold text-[#d4af37] hover:underline"
                >
                  {cartItems.length > 0 ? 'Edytuj dania' : '+ Zamów dania z wyprzedzeniem'}
                </Link>
              </div>

              {cartItems.length > 0 ? (
                <div className="mt-3 space-y-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-300">
                    <input
                      type="checkbox"
                      checked={attachCartMenu}
                      onChange={(e) => setAttachCartMenu(e.target.checked)}
                      className="accent-[#d4af37]"
                    />
                    <span>
                      Dołącz <strong>{cartItems.length} poz.</strong> z koszyka ({formatVND(cartTotal)})
                    </span>
                  </label>
                  <div className="max-h-32 space-y-1 overflow-y-auto border-t border-white/10 pt-2 text-[11px] text-stone-400">
                    {cartItems.map((item) => (
                      <div key={item.cartItemId} className="flex justify-between">
                        <span className="truncate pr-2">
                          {item.quantity}x {item.dish.name}
                        </span>
                        <span className="shrink-0 text-stone-300">
                          {formatVND(item.dish.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-stone-400">
                  Możesz zarezerwować stolik teraz i zamówić na miejscu, albo wybrać dania z wyprzedzeniem, aby skrócić czas oczekiwania.
                </p>
              )}
            </div>

            <div className="rounded-xl bg-[#d4af37]/10 p-3.5 text-xs text-stone-300 ring-1 ring-[#d4af37]/30">
              <div className="flex items-center gap-1.5 font-semibold text-[#d4af37]">
                <ShieldCheck className="h-4 w-4" />
                5-gwiazdkowa gwarancja stolika
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-stone-300">
                Stolik jest utrzymywany do 20 minut od godziny rezerwacji. Rezerwacja online jest w 100% bezpłatna.
              </p>
            </div>

            <button
              type="submit"
              disabled={loadingSpaces || !selectedSpace}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#d4af37] to-[#b8860b] py-4 text-sm font-bold text-[#0c0a09] shadow-xl shadow-[#d4af37]/25 transition hover:scale-[1.01] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CalendarCheck className="h-5 w-5" />
              <span>Potwierdź rezerwację</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
