import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CalendarCheck,
  Plus,
  Search,
  Users,
  Phone,
  Mail,
  Clock,
  Calendar,
  UtensilsCrossed,
  CheckCircle2,
  AlertCircle,
  Eye,
  Edit2,
  Trash2,
  Loader2,
  RotateCw,
  X,
  XCircle,
  PartyPopper,
  Truck,
  Compass,
  ExternalLink,
  CreditCard,
} from 'lucide-react';
import { bookingAPI, spaceTypeAPI } from '../../../services';
import {
  bookingFormSchema,
  BOOKING_STATUS_OPTIONS,
  BOOKING_TYPE_OPTIONS,
} from '../../../schemas';
import { formatVND } from '../../../utils';

const STATUS_BADGE_MAP = {
  WAITING_CONFIRMATION: {
    label: 'Oczekuje na potwierdzenie',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400 animate-pulse',
  },
  CONFIRM: {
    label: 'Potwierdzona',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  CANCEL: {
    label: 'Anulowana',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
};

const PAYMENT_STATUS_BADGE_MAP = {
  PAID: {
    label: 'Opłacono',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  PENDING: {
    label: 'Oczekuje (PayU)',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  FAILED: {
    label: 'Niepowodzenie',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  CANCELLED: {
    label: 'Anulowano płatność',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  UNPAID: {
    label: 'Nieopłacone',
    className: 'bg-zinc-800 text-zinc-400 border-zinc-700',
  },
};

export default function AdminBookingPage() {
  const todayStr = new Date().toISOString().split('T')[0];

  // 1. Data States
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [spaceTypes, setSpaceTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // 2. Filter States
  const [search, setSearch] = useState('');
  const [selectedSpaceType, setSelectedSpaceType] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedDate, setSelectedDate] = useState('');
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // 3. Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [formModalError, setFormModalError] = useState('');

  // Detail & Pre-order Modal
  const [detailBooking, setDetailBooking] = useState(null);
  const [quickNote, setQuickNote] = useState('');
  const [quickStatus, setQuickStatus] = useState('WAITING_CONFIRMATION');
  const [savingDetailNote, setSavingDetailNote] = useState(false);

  // Delete Confirm Modal
  const [deleteConfirmBooking, setDeleteConfirmBooking] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // 4. React Hook Form Setup
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      booking_type: 'REGULAR_TABLE',
      space_type_id: '',
      rooms_requested: 1,
      customer_name: '',
      customer_phone: '',
      customer_email: '',
      booking_date: todayStr,
      booking_time: '19:00',
      duration_minutes: 120,
      guest_adults: 2,
      guest_children: 0,
      event_type: '',
      special_requests: '',
      status: 'WAITING_CONFIRMATION',
      admin_note: '',
    },
  });

  const watchedBookingType = watch('booking_type');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // 5. Data Fetching
  const fetchReferenceData = useCallback(async () => {
    try {
      const spacesRes = await spaceTypeAPI.getAdminList();
      const spaceList = Array.isArray(spacesRes) ? spacesRes : spacesRes?.data || [];
      setSpaceTypes(spaceList);
    } catch (err) {
      console.warn('Failed to load reference data for bookings:', err);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const params = {};
      if (selectedDate) params.booking_date = selectedDate;

      const res = await bookingAPI.getAdminStats(params);
      const data = res?.data || res;
      if (data) {
        setStats(data);
      }
    } catch (err) {
      console.warn('Failed to load reservation statistics:', err);
    }
  }, [selectedDate]);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (selectedSpaceType !== 'ALL') params.space_type_id = selectedSpaceType;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;
      if (selectedType !== 'ALL') params.booking_type = selectedType;
      if (selectedDate) params.booking_date = selectedDate;

      const res = await bookingAPI.getAdminList(params);
      const list = Array.isArray(res) ? res : res?.data || [];
      setBookings(list);
    } catch (err) {
      console.error('Failed to load reservations:', err);
      showToast(err.message || 'Nie udało się wczytać rezerwacji', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, selectedSpaceType, selectedStatus, selectedType, selectedDate]);

  useEffect(() => {
    fetchReferenceData();
  }, [fetchReferenceData]);

  useEffect(() => {
    fetchStats();
    fetchBookings();
  }, [fetchStats, fetchBookings]);

  // Ensure valid space_type_id when booking_type changes inside modal
  useEffect(() => {
    if (!formModalOpen) return;
    if (watchedBookingType === 'DELIVERY') {
      setValue('space_type_id', '');
      return;
    }
    const currentSpaceId = watch('space_type_id');
    const stillValid = spaceTypes.some((sp) => Number(sp.id) === Number(currentSpaceId));
    if (!stillValid && spaceTypes.length > 0) {
      setValue('space_type_id', spaceTypes[0].id);
    }
  }, [watchedBookingType, spaceTypes, formModalOpen, setValue, watch]);

  // 6. Action Handlers
  const handleOpenCreateModal = () => {
    setEditingBooking(null);
    setFormModalError('');

    reset({
      booking_type: 'REGULAR_TABLE',
      space_type_id: spaceTypes[0]?.id || '',
      rooms_requested: 1,
      customer_name: '',
      customer_phone: '',
      customer_email: '',
      booking_date: selectedDate || todayStr,
      booking_time: '19:00',
      duration_minutes: 120,
      guest_adults: 4,
      guest_children: 0,
      event_type: '',
      special_requests: '',
      status: 'WAITING_CONFIRMATION',
      admin_note: '',
    });
    setFormModalOpen(true);
  };

  const handleOpenEditModal = (booking) => {
    setEditingBooking(booking);
    setFormModalError('');
    reset({
      booking_type: booking.booking_type || 'REGULAR_TABLE',
      space_type_id:
        booking.booking_type === 'DELIVERY' ? '' : booking.space_type_id || '',
      rooms_requested: booking.rooms_requested || 1,
      customer_name: booking.customer_name || '',
      customer_phone: booking.customer_phone || '',
      customer_email: booking.customer_email || '',
      booking_date: booking.booking_date || todayStr,
      booking_time: booking.booking_time ? booking.booking_time.substring(0, 5) : '19:00',
      duration_minutes: booking.duration_minutes || 120,
      guest_adults: booking.guest_adults || 2,
      guest_children: booking.guest_children || 0,
      event_type: booking.event_type || '',
      special_requests: booking.special_requests || '',
      status: booking.status || 'WAITING_CONFIRMATION',
      admin_note: booking.admin_note || '',
    });
    setFormModalOpen(true);
  };

  const onSubmitBookingForm = async (data) => {
    setFormModalError('');
    try {
      const payload = {
        ...data,
        space_type_id:
          data.booking_type === 'DELIVERY' ? null : Number(data.space_type_id),
        event_type:
          data.booking_type === 'PARTY_EVENT' || data.booking_type === 'DELIVERY'
            ? data.event_type || null
            : null,
      };

      if (editingBooking) {
        await bookingAPI.updateAdmin(editingBooking.id, payload);
        showToast(
          `Rezerwacja ${editingBooking.booking_code} została pomyślnie zaktualizowana!`,
          'success'
        );
      } else {
        const created = await bookingAPI.createAdmin(payload);
        showToast(
          `Nowa rezerwacja ${created?.booking_code || ''} została pomyślnie utworzona!`,
          'success'
        );
      }

      setFormModalOpen(false);
      fetchBookings();
      fetchStats();
    } catch (err) {
      console.error('Error saving reservation:', err);
      setFormModalError(err.message || 'Nie udało się zapisać rezerwacji');
    }
  };

  const handleQuickStatusChange = async (booking, nextStatus) => {
    setUpdatingStatusId(booking.id);
    try {
      const updated = await bookingAPI.updateStatus(booking.id, {
        status: nextStatus,
        admin_note: booking.admin_note,
      });
      showToast(
        `Rezerwacja ${booking.booking_code} oznaczona jako: ${STATUS_BADGE_MAP[nextStatus]?.label || nextStatus}`,
        'success'
      );
      setBookings((prev) =>
        prev.map((item) => (item.id === booking.id ? { ...item, ...(updated || { status: nextStatus }) } : item))
      );
      if (detailBooking && detailBooking.id === booking.id) {
        setDetailBooking((prev) => ({ ...prev, status: nextStatus }));
        setQuickStatus(nextStatus);
      }
      fetchStats();
    } catch (err) {
      console.error('Failed to update status:', err);
      showToast(err.message || 'Nie udało się zaktualizować statusu rezerwacji', 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleOpenDetailModal = (booking) => {
    setDetailBooking(booking);
    setQuickStatus(booking.status || 'WAITING_CONFIRMATION');
    setQuickNote(booking.admin_note || '');
  };

  const handleSaveDetailStatusAndNote = async () => {
    if (!detailBooking) return;
    setSavingDetailNote(true);
    try {
      const updated = await bookingAPI.updateStatus(detailBooking.id, {
        status: quickStatus,
        admin_note: quickNote,
      });
      showToast(`Rezerwacja ${detailBooking.booking_code} została zaktualizowana!`, 'success');
      setDetailBooking(updated || { ...detailBooking, status: quickStatus, admin_note: quickNote });
      fetchBookings();
      fetchStats();
    } catch (err) {
      showToast(err.message || 'Nie udało się zaktualizować notatki rezerwacji', 'error');
    } finally {
      setSavingDetailNote(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmBooking) return;
    setDeleting(true);
    try {
      await bookingAPI.deleteAdmin(deleteConfirmBooking.id);
      showToast(
        `Rezerwacja ${deleteConfirmBooking.booking_code} została usunięta.`,
        'success'
      );
      setDeleteConfirmBooking(null);
      if (detailBooking?.id === deleteConfirmBooking.id) {
        setDetailBooking(null);
      }
      fetchBookings();
      fetchStats();
    } catch (err) {
      console.error('Delete reservation error:', err);
      showToast(err.message || 'Nie udało się usunąć rezerwacji', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const statusTabs = [
    { id: 'ALL', label: 'Wszystkie rezerwacje', count: stats?.total_bookings },
    { id: 'WAITING_CONFIRMATION', label: 'Oczekujące', count: stats?.waiting_confirmation_count },
    { id: 'CONFIRM', label: 'Potwierdzone', count: stats?.confirm_count },
    { id: 'CANCEL', label: 'Anulowane', count: stats?.cancel_count },
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-2xl border text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-950/90 text-rose-200 border-rose-800 backdrop-blur-md'
              : 'bg-emerald-950/90 text-emerald-200 border-emerald-800 backdrop-blur-md'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-6">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="p-2 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <CalendarCheck className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-500/90">
              Recepcja i obsługa gości
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif tracking-tight text-zinc-100">
            Rezerwacje, bankiety i dostawy
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Koordynuj rezerwacje stolików, prywatne sale VIP, przyjęcia okolicznościowe i zamówienia z dostawą.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              fetchStats();
              fetchBookings();
            }}
            className="p-2.5 rounded-xl border border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
            title="Odśwież rezerwacje"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-zinc-950 font-medium rounded-xl text-sm transition-all shadow-lg shadow-amber-500/20 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Nowa rezerwacja</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Wszystkie rezerwacje
            </span>
            <CalendarCheck className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-serif text-zinc-100 mt-2 font-semibold">
            {stats ? stats.total_bookings : '—'}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            {stats
              ? `${stats.party_event_count || 0} przyjęć • ${stats.delivery_count || 0} dostaw`
              : 'Wszystkie aktywne rezerwacje'}
          </p>
        </div>

        <div className="bg-zinc-900/60 border border-amber-500/20 rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-amber-400/90">
              Wymagają reakcji
            </span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-serif text-amber-400 mt-2 font-semibold">
            {stats ? stats.pending_count : '—'}
          </div>
          <p className="text-xs text-zinc-500 mt-1">Oczekują na potwierdzenie recepcji</p>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Potwierdzone i przy stoliku
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-serif text-emerald-400 mt-2 font-semibold">
            {stats ? (stats.confirmed_count || 0) + (stats.seated_count || 0) : '—'}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            {stats
              ? `${stats.confirmed_count || 0} potwierdzonych • ${stats.seated_count || 0} przy stoliku`
              : 'Gotowe do obsługi'}
          </p>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Oczekiwani goście
            </span>
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-serif text-purple-400 mt-2 font-semibold">
            {stats ? `${stats.total_guests} gości` : '—'}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            {stats ? `Szac. wartość: ${formatVND(stats.estimated_revenue || 0)}` : 'Łączna liczba gości'}
          </p>
        </div>
      </div>

      {/* Status Quick-Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {statusTabs.map((tab) => {
          const active = selectedStatus === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedStatus(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors border ${
                active
                  ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-md shadow-amber-500/15'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:bg-zinc-800/60'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    active ? 'bg-zinc-950/20 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-zinc-900/50 border border-zinc-800/70 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 flex-wrap">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Szukaj po kodzie rezerwacji, nazwisku gościa, telefonie, okazji..."
              className="w-full pl-10 pr-4 py-2 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 transition-colors"
            />
          </div>

          {/* Space Type Filter */}
          <select
            value={selectedSpaceType}
            onChange={(e) => setSelectedSpaceType(e.target.value)}
            className="bg-zinc-800/60 border border-zinc-700/60 text-zinc-300 rounded-xl text-sm px-3 py-2 focus:outline-none focus:border-amber-500/60 transition-colors"
          >
            <option value="ALL">Wszystkie strefy</option>
            {spaceTypes.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          {/* Booking Type Filter */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="bg-zinc-800/60 border border-zinc-700/60 text-zinc-300 rounded-xl text-sm px-3 py-2 focus:outline-none focus:border-amber-500/60 transition-colors"
          >
            <option value="ALL">Wszystkie typy rezerwacji</option>
            <option value="REGULAR_TABLE">Stolik / Sala standardowa</option>
            <option value="PARTY_EVENT">Bankiet i przyjęcie</option>
            <option value="DELIVERY">Dostawa do domu</option>
          </select>

          {/* Date Filter */}
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-zinc-800/60 border border-zinc-700/60 text-zinc-300 rounded-xl text-sm px-3 py-2 focus:outline-none focus:border-amber-500/60 transition-colors"
            />
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="px-2.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-amber-400 border border-zinc-700 transition-colors"
            >
              Dzisiaj
            </button>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 border border-zinc-700 transition-colors"
                title="Wyczyść filtr daty"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Reservations Table */}
      {loading ? (
        <div className="min-h-[320px] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
          <p className="text-sm text-zinc-400">Wczytywanie harmonogramu rezerwacji...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="min-h-[300px] border border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center p-8 text-center bg-zinc-900/30">
          <CalendarCheck className="w-12 h-12 text-zinc-600 mb-3" />
          <h3 className="text-lg font-serif text-zinc-300">Nie znaleziono rezerwacji</h3>
          <p className="text-sm text-zinc-500 max-w-sm mt-1 mb-5">
            {search ||
            selectedSpaceType !== 'ALL' ||
            selectedStatus !== 'ALL' ||
            selectedType !== 'ALL' ||
            selectedDate
              ? 'Żadna rezerwacja nie spełnia aktywnych filtrów. Spróbuj wyczyścić część filtrów.'
              : 'Utwórz nową rezerwację stolika lub przyjęcia, aby rozpocząć.'}
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-xl text-sm font-medium transition-colors"
          >
            + Utwórz nową rezerwację
          </button>
        </div>
      ) : (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-zinc-300">
              <thead className="bg-zinc-800/50 text-xs uppercase tracking-wider text-zinc-400 border-b border-zinc-800">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Kod rezerwacji</th>
                  <th className="py-3.5 px-4 font-semibold">Dane gościa</th>
                  <th className="py-3.5 px-4 font-semibold">Strefa / Forma</th>
                  <th className="py-3.5 px-4 font-semibold">Termin i goście</th>
                  <th className="py-3.5 px-4 font-semibold">Zamówione dania</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Status i szybkie akcje</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {bookings.map((booking) => {
                  const statusMeta = STATUS_BADGE_MAP[booking.status] || STATUS_BADGE_MAP.WAITING_CONFIRMATION;
                  const isParty = booking.booking_type === 'PARTY_EVENT';
                  const isDelivery = booking.booking_type === 'DELIVERY';
                  const hasPreorder = Number(booking.preorder_items_count) > 0;

                  return (
                    <tr key={booking.id} className="hover:bg-zinc-800/30 transition-colors">
                      {/* Booking Code & Type */}
                      <td className="py-4 px-4 align-top">
                        <div className="font-mono font-semibold text-amber-400 text-xs sm:text-sm">
                          {booking.booking_code}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {isParty ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/30">
                              <PartyPopper className="w-3 h-3" />
                              <span>Przyjęcie</span>
                            </span>
                          ) : isDelivery ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                              <Truck className="w-3 h-3" />
                              <span>Dostawa</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-zinc-800 text-zinc-400 border border-zinc-700">
                              <span>Stolik</span>
                            </span>
                          )}
                        </div>
                        {booking.event_type && (
                          <div className="text-xs text-purple-300/90 mt-1 line-clamp-1">
                            {booking.event_type}
                          </div>
                        )}
                        {(booking.payment_method === 'PAYU' || booking.payment) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              <CreditCard className="w-2.5 h-2.5" />
                              <span>{booking.payment?.provider || booking.payment_method}</span>
                            </span>
                            {booking.payment_status && (
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
                                  (PAYMENT_STATUS_BADGE_MAP[booking.payment_status] || PAYMENT_STATUS_BADGE_MAP.UNPAID).className
                                }`}
                              >
                                {(PAYMENT_STATUS_BADGE_MAP[booking.payment_status] || PAYMENT_STATUS_BADGE_MAP.UNPAID).label}
                              </span>
                            )}
                          </div>
                        )}
                        {booking.payment?.provider_order_id && (
                          <div className="mt-0.5 font-mono text-[10px] text-zinc-500 truncate max-w-[160px]" title={booking.payment.provider_order_id}>
                            PayU: {booking.payment.provider_order_id}
                          </div>
                        )}
                      </td>

                      {/* Guest Details */}
                      <td className="py-4 px-4 align-top">
                        <div className="font-semibold text-zinc-100">{booking.customer_name}</div>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-mono mt-0.5">
                          <Phone className="w-3 h-3 text-amber-400 shrink-0" />
                          <a
                            href={`tel:${booking.customer_phone}`}
                            className="hover:text-amber-400 transition-colors"
                          >
                            {booking.customer_phone}
                          </a>
                        </div>
                        {booking.customer_email && (
                          <div className="flex items-center gap-1.5 text-xs text-zinc-500 mt-0.5 truncate max-w-[180px]">
                            <Mail className="w-3 h-3 shrink-0" />
                            <span className="truncate">{booking.customer_email}</span>
                          </div>
                        )}
                      </td>

                      {/* Dining Space / Format */}
                      <td className="py-4 px-4 align-top">
                        {isDelivery ? (
                          <div>
                            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-cyan-400 font-medium">
                              <Truck className="w-3.5 h-3.5" />
                              <span>Wysyłka z dostawą do domu</span>
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5 space-y-0.5">
                              {booking.transport_type && (
                                <div className="font-mono text-amber-300">
                                  Transport: {booking.transport_type}
                                </div>
                              )}
                              {booking.stuart_id && (
                                <div className="font-mono text-zinc-300">
                                  Stuart ID: #{booking.stuart_id}
                                </div>
                              )}
                              <div>
                                {booking.delivery_status
                                  ? `Status Stuart: ${String(booking.delivery_status).toUpperCase()}`
                                  : 'Oczekuje na nadanie Stuart'}
                              </div>
                            </div>
                            {(booking.stuart_tracking_url || booking.delivery_tracking_url) && (
                              <a
                                href={booking.stuart_tracking_url || booking.delivery_tracking_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                              >
                                <span>Śledź kuriera</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center gap-1.5 font-medium text-sky-400 text-xs sm:text-sm">
                              <Compass className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {booking.space_display_name || `Strefa #${booking.space_type_id}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                              {booking.rooms_requested || 1} szt. (sala / stolik)
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Schedule & Party Size */}
                      <td className="py-4 px-4 align-top">
                        <div className="flex items-center gap-1.5 font-medium text-zinc-100 text-xs sm:text-sm">
                          <Calendar className="w-3.5 h-3.5 text-amber-400" />
                          <span>{booking.booking_date}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-mono mt-0.5">
                          <Clock className="w-3.5 h-3.5 text-zinc-500" />
                          <span>
                            {booking.booking_time ? booking.booking_time.substring(0, 5) : '19:00'}{' '}
                            ({booking.duration_minutes || 120} min)
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-1 text-xs text-zinc-300 bg-zinc-800/80 px-2 py-0.5 rounded-md border border-zinc-700/60 mt-1.5">
                          <Users className="w-3 h-3 text-amber-400" />
                          <span>
                            {booking.guest_adults} dorosłych
                            {booking.guest_children > 0 ? `, ${booking.guest_children} dzieci` : ''}
                          </span>
                        </div>
                      </td>

                      {/* Pre-order */}
                      <td className="py-4 px-4 align-top">
                        {hasPreorder ? (
                          <div>
                            <button
                              onClick={() => handleOpenDetailModal(booking)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                            >
                              <UtensilsCrossed className="w-3.5 h-3.5" />
                              <span>{booking.preorder_items_count} zamówionych dań</span>
                            </button>
                            <div className="text-xs font-mono text-zinc-300 mt-0.5">
                              {formatVND(booking.preorder_total)}
                            </div>
                          </div>
                        ) : booking.estimated_budget > 0 ? (
                          <div className="text-xs font-mono text-zinc-300">
                            Szac. suma: {formatVND(booking.estimated_budget)}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">Zamówienie przy stoliku</span>
                        )}

                        {booking.special_requests && (
                          <p
                            className="text-[11px] text-zinc-400 italic mt-1 line-clamp-1 max-w-[200px]"
                            title={booking.special_requests}
                          >
                            „{booking.special_requests}”
                          </p>
                        )}
                      </td>

                      {/* Status & Quick Actions */}
                      <td className="py-4 px-4 align-top text-center">
                        <div className="flex flex-col items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${statusMeta.className}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                            <span>{statusMeta.label}</span>
                          </span>

                          {updatingStatusId === booking.id ? (
                            <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                          ) : (
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {booking.status === 'WAITING_CONFIRMATION' && (
                                <>
                                  <button
                                    onClick={() => handleQuickStatusChange(booking, 'CONFIRM')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-colors"
                                    title="Potwierdź rezerwację"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Potwierdź</span>
                                  </button>
                                  <button
                                    onClick={() => handleQuickStatusChange(booking, 'CANCEL')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-[11px] font-medium transition-colors"
                                    title="Anuluj rezerwację"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    <span>Anuluj</span>
                                  </button>
                                </>
                              )}

                              {booking.status === 'CONFIRM' && (
                                <button
                                  onClick={() => handleQuickStatusChange(booking, 'CANCEL')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-[11px] font-medium transition-colors"
                                  title="Anuluj rezerwację"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>Anuluj</span>
                                </button>
                              )}

                              {booking.status === 'CANCEL' && (
                                <button
                                  onClick={() =>
                                    handleQuickStatusChange(booking, 'WAITING_CONFIRMATION')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-medium transition-colors"
                                  title="Przywróć do oczekujących"
                                >
                                  <RotateCw className="w-3 h-3" />
                                  <span>Przywróć</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Quick Actions (View, Call, Delete - Edit disabled) */}
                      <td className="py-4 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {booking.customer_phone && (
                            <a
                              href={`tel:${booking.customer_phone.replace(/\s+/g, '')}`}
                              className="p-1.5 text-zinc-400 hover:text-emerald-400 hover:bg-emerald-950/30 rounded-lg transition-colors"
                              title={`Zadzwoń: ${booking.customer_phone}`}
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            onClick={() => handleOpenDetailModal(booking)}
                            className="p-1.5 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 rounded-lg transition-colors"
                            title="Pokaż pełne szczegóły i zamówione dania"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmBooking(booking)}
                            className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors"
                            title="Usuń rezerwację"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* ================= MODAL 1: RESERVATION DETAILS & PRE-ORDER ITEMS ================= */}
      {detailBooking && (
        <div
          onClick={() => setDetailBooking(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[88vh] flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-zinc-800 bg-zinc-900">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-lg font-bold text-amber-400">
                    {detailBooking.booking_code}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                      STATUS_BADGE_MAP[detailBooking.status]?.className || ''
                    }`}
                  >
                    {STATUS_BADGE_MAP[detailBooking.status]?.label || detailBooking.status}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Utworzono: {detailBooking.created_at} •{' '}
                  {detailBooking.booking_type === 'PARTY_EVENT'
                    ? 'Rezerwacja bankietu i przyjęcia'
                    : detailBooking.booking_type === 'DELIVERY'
                      ? 'Zamówienie z dostawą do domu'
                      : 'Standardowa rezerwacja stolika / sali'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailBooking(null)}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl transition-colors"
                title="Zamknij okno"
              >
                <X className="w-4 h-4" />
                <span>Zamknij</span>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Guest & Venue Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-zinc-800/40 border border-zinc-800 rounded-2xl p-4">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Dane gościa
                  </div>
                  <div className="text-base font-semibold text-zinc-100">
                    {detailBooking.customer_name}
                  </div>
                  <div className="text-xs text-zinc-300 font-mono flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-amber-400" />
                    <span>{detailBooking.customer_phone}</span>
                  </div>
                  {detailBooking.customer_email && (
                    <div className="text-xs text-zinc-400 flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{detailBooking.customer_email}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Strefa i harmonogram
                  </div>
                  {detailBooking.booking_type === 'DELIVERY' ? (
                    <div className="inline-flex items-center gap-1.5 text-sm text-cyan-400 font-semibold">
                      <Truck className="w-4 h-4" />
                      <span>Dostawa do domu (sala nie jest wymagana)</span>
                    </div>
                  ) : (
                    <div className="text-sm text-sky-400 font-semibold">
                      {detailBooking.space_display_name || `Strefa #${detailBooking.space_type_id}`} •{' '}
                      {detailBooking.rooms_requested || 1} szt. (sala / stolik)
                    </div>
                  )}
                  <div className="text-xs text-zinc-300 font-mono">
                    {detailBooking.booking_date} o godz.{' '}
                    {detailBooking.booking_time ? detailBooking.booking_time.substring(0, 5) : '19:00'}{' '}
                    ({detailBooking.duration_minutes || 120} min) • {detailBooking.guest_adults} dorosłych,{' '}
                    {detailBooking.guest_children || 0} dzieci
                  </div>
                </div>
              </div>

              {/* PayU Payment & Stuart Delivery Info */}
              {(detailBooking.payment_method === 'PAYU' ||
                detailBooking.payment ||
                detailBooking.booking_type === 'DELIVERY' ||
                detailBooking.delivery ||
                detailBooking.stuart_id ||
                detailBooking.transport_type) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* PayU Payment Card */}
                  <div className="bg-zinc-800/40 border border-zinc-800 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-amber-400">
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Płatność PayU</span>
                      </span>
                      {detailBooking.payment_status && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                            (PAYMENT_STATUS_BADGE_MAP[detailBooking.payment_status] || PAYMENT_STATUS_BADGE_MAP.UNPAID).className
                          }`}
                        >
                          {(PAYMENT_STATUS_BADGE_MAP[detailBooking.payment_status] || PAYMENT_STATUS_BADGE_MAP.UNPAID).label}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5 text-zinc-300">
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Metoda:</span>
                        <span className="font-mono font-semibold text-zinc-100">
                          {detailBooking.payment?.provider || detailBooking.payment_method}
                        </span>
                      </div>
                      {detailBooking.payment?.provider_order_id && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">PayU Order ID:</span>
                          <span className="font-mono text-zinc-200 break-all text-right">
                            {detailBooking.payment.provider_order_id}
                          </span>
                        </div>
                      )}
                      {detailBooking.payment?.ext_order_id && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Ext Order ID:</span>
                          <span className="font-mono text-zinc-300 break-all text-right">
                            {detailBooking.payment.ext_order_id}
                          </span>
                        </div>
                      )}
                      {detailBooking.payment?.status && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Status transakcji:</span>
                          <span className="font-mono font-semibold text-amber-300">
                            {detailBooking.payment.status}
                          </span>
                        </div>
                      )}
                      {detailBooking.payment?.amount != null && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Kwota PayU:</span>
                          <span className="font-mono font-semibold text-emerald-400">
                            {formatVND(detailBooking.payment.amount)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Stuart Delivery Card */}
                  <div className="bg-zinc-800/40 border border-zinc-800 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-cyan-400">
                        <Truck className="w-3.5 h-3.5" />
                        <span>Dostawa Stuart</span>
                      </span>
                      {detailBooking.delivery_status && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                          {String(detailBooking.delivery_status).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5 text-zinc-300">
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Rodzaj transportu:</span>
                        <span className="font-mono font-semibold text-amber-300">
                          {detailBooking.transport_type || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Stuart ID:</span>
                        <span className="font-mono text-zinc-100">
                          {detailBooking.stuart_id ? `#${detailBooking.stuart_id}` : '—'}
                        </span>
                      </div>
                      {Number(detailBooking.shipping_fee) > 0 && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Koszt dostawy:</span>
                          <span className="font-mono font-semibold text-emerald-400">
                            {formatVND(detailBooking.shipping_fee)}
                          </span>
                        </div>
                      )}
                      {detailBooking.courier_name && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Kurier:</span>
                          <span className="text-zinc-100">{detailBooking.courier_name}</span>
                        </div>
                      )}
                      {detailBooking.courier_phone && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Telefon kuriera:</span>
                          <a
                            href={`tel:${detailBooking.courier_phone}`}
                            className="font-mono text-amber-400 hover:underline"
                          >
                            {detailBooking.courier_phone}
                          </a>
                        </div>
                      )}
                      {detailBooking.delivery?.error_message && (
                        <div className="mt-1 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-300">
                          Błąd Stuart: {detailBooking.delivery.error_message}
                        </div>
                      )}
                      {(detailBooking.stuart_tracking_url || detailBooking.delivery_tracking_url) && (
                        <div className="pt-1">
                          <a
                            href={detailBooking.stuart_tracking_url || detailBooking.delivery_tracking_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                          >
                            <span>Otwórz link śledzenia Stuart</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Event / Special Requests */}
              {(detailBooking.event_type || detailBooking.special_requests) && (
                <div className="bg-zinc-800/30 border border-zinc-800 rounded-2xl p-4 space-y-2 text-sm">
                  {detailBooking.event_type && (
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 text-xs uppercase tracking-wider">
                        Tytuł wydarzenia / zamówienia:
                      </span>
                      <span className="font-semibold text-purple-300">
                        {detailBooking.event_type}
                      </span>
                    </div>
                  )}
                  {detailBooking.estimated_budget > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 text-xs uppercase tracking-wider">
                        Szacowany budżet:
                      </span>
                      <span className="font-mono font-semibold text-emerald-400">
                        {formatVND(detailBooking.estimated_budget)}
                      </span>
                    </div>
                  )}
                  {detailBooking.special_requests && (
                    <div className="pt-2 border-t border-zinc-800">
                      <span className="text-zinc-400 text-xs uppercase tracking-wider block mb-1">
                        Prośby specjalne gościa / Adres dostawy:
                      </span>
                      <p className="text-zinc-200 text-xs italic bg-zinc-900/70 p-3 rounded-xl border border-zinc-800">
                        „{detailBooking.special_requests}”
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Pre-ordered Dishes Section */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-amber-400" />
                  <span>
                    Zamówione dania ({detailBooking.items?.length || 0})
                  </span>
                </h4>

                {!detailBooking.items || detailBooking.items.length === 0 ? (
                  <div className="p-4 rounded-xl bg-zinc-800/30 border border-zinc-800 text-xs text-zinc-500 text-center">
                    Nie zamówiono wcześniej żadnych dań. Gość złoży zamówienie przy stoliku.
                  </div>
                ) : (
                  <div className="border border-zinc-800 rounded-xl overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-xs text-zinc-300">
                      <thead className="bg-zinc-800/60 text-zinc-400 uppercase">
                        <tr>
                          <th className="py-2.5 px-3">Danie</th>
                          <th className="py-2.5 px-3 text-center">Ilość</th>
                          <th className="py-2.5 px-3 text-right">Cena jedn.</th>
                          <th className="py-2.5 px-3 text-right">Suma</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {detailBooking.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-zinc-100">
                                {item.item_name || `Pozycja menu #${item.menu_item_id}`}
                              </div>
                              {item.note && (
                                <div className="text-[11px] text-amber-400/90 italic mt-0.5">
                                  Uwaga dla kuchni: {item.note}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono">
                              x{item.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              {formatVND(item.unit_price)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-400">
                              {formatVND(item.line_total || item.quantity * item.unit_price)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-zinc-800/40 border-t border-zinc-800">
                        <tr>
                          <td colSpan={3} className="py-2.5 px-3 text-right font-semibold text-zinc-300">
                            Razem za zamówione dania:
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-400 text-sm">
                            {formatVND(detailBooking.preorder_total || 0)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              {/* Concierge Status & Internal Note Update Box */}
              <div className="bg-zinc-800/40 border border-zinc-800 rounded-2xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Status rezerwacji
                    </label>
                    <select
                      value={quickStatus}
                      onChange={(e) => setQuickStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    >
                      {BOOKING_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Wewnętrzna notatka recepcji i kuchni
                    </label>
                    <input
                      type="text"
                      value={quickNote}
                      onChange={(e) => setQuickNote(e.target.value)}
                      placeholder="np. Zaliczka wpłacona przez PayU, przypisano kelnera VIP..."
                      className="w-full px-3.5 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-t border-zinc-800 bg-zinc-900">
              <button
                type="button"
                onClick={() => setDetailBooking(null)}
                className="px-4 py-2 rounded-xl border border-zinc-700 text-zinc-300 text-xs font-medium hover:bg-zinc-800 transition-colors"
              >
                Zamknij okno
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {detailBooking.status !== 'CONFIRM' && (
                  <button
                    type="button"
                    disabled={savingDetailNote}
                    onClick={async () => {
                      setQuickStatus('CONFIRM');
                      await handleQuickStatusChange(detailBooking, 'CONFIRM');
                      setDetailBooking((prev) => (prev ? { ...prev, status: 'CONFIRM' } : prev));
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Szybkie potwierdzenie</span>
                  </button>
                )}
                {detailBooking.status !== 'CANCEL' && (
                  <button
                    type="button"
                    disabled={savingDetailNote}
                    onClick={async () => {
                      setQuickStatus('CANCEL');
                      await handleQuickStatusChange(detailBooking, 'CANCEL');
                      setDetailBooking((prev) => (prev ? { ...prev, status: 'CANCEL' } : prev));
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Szybkie anulowanie</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveDetailStatusAndNote}
                  disabled={savingDetailNote}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-semibold transition-all"
                >
                  {savingDetailNote && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Zapisz status i notatkę</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: CREATE / EDIT RESERVATION ================= */}
      {formModalOpen && (
        <div
          onClick={() => setFormModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[88vh] flex flex-col bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900">
              <div>
                <h3 className="text-xl font-serif font-semibold text-zinc-100">
                  {editingBooking
                    ? `Edytuj rezerwację (${editingBooking.booking_code})`
                    : 'Utwórz nową rezerwację'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Wprowadź dane kontaktowe gościa, przydział strefy oraz preferowany termin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Zamknij</span>
              </button>
            </div>

            <form
              onSubmit={handleSubmit(onSubmitBookingForm)}
              className="flex-1 flex flex-col overflow-hidden"
            >
              {/* Scrollable Form Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {formModalError && (
                  <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-800/80 text-rose-300 text-sm flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{formModalError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Booking Type */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Typ rezerwacji <span className="text-amber-500">*</span>
                    </label>
                    <select
                      {...register('booking_type')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    >
                      {BOOKING_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Dining Space (Only for Dine-in / Party Event) */}
                  {watchedBookingType === 'DELIVERY' ? (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                        Forma realizacji
                      </label>
                      <div className="w-full px-3.5 py-2.5 bg-cyan-950/20 border border-cyan-500/30 rounded-xl text-xs text-cyan-300 flex items-center gap-2 font-medium">
                        <Truck className="w-4 h-4 shrink-0" />
                        <span>Dostawa do domu (sala nie jest wymagana)</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                          Strefa / Sala <span className="text-amber-500">*</span>
                        </label>
                        <select
                          {...register('space_type_id')}
                          className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                        >
                          <option value="">Wybierz strefę</option>
                          {spaceTypes.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.name} (maks. {sp.max_capacity} gości)
                            </option>
                          ))}
                        </select>
                        {errors.space_type_id && (
                          <p className="text-rose-400 text-xs mt-1">{errors.space_type_id.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                          Liczba sal / stolików
                        </label>
                        <input
                          type="number"
                          min="1"
                          {...register('rooms_requested')}
                          className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500 font-mono"
                        />
                      </div>
                    </>
                  )}

                  {/* Guest Name */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Imię i nazwisko gościa <span className="text-amber-500">*</span>
                    </label>
                    <input
                      type="text"
                      {...register('customer_name')}
                      placeholder="np. Jan Kowalski"
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                    {errors.customer_name && (
                      <p className="text-rose-400 text-xs mt-1">{errors.customer_name.message}</p>
                    )}
                  </div>

                  {/* Guest Phone */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Numer telefonu <span className="text-amber-500">*</span>
                    </label>
                    <input
                      type="text"
                      {...register('customer_phone')}
                      placeholder="np. +48 600 123 456"
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500 font-mono"
                    />
                    {errors.customer_phone && (
                      <p className="text-rose-400 text-xs mt-1">{errors.customer_phone.message}</p>
                    )}
                  </div>

                  {/* Guest Email */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Adres e-mail
                    </label>
                    <input
                      type="email"
                      {...register('customer_email')}
                      placeholder="gosc@example.pl"
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                    {errors.customer_email && (
                      <p className="text-rose-400 text-xs mt-1">{errors.customer_email.message}</p>
                    )}
                  </div>

                  {/* Booking Date */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Data rezerwacji <span className="text-amber-500">*</span>
                    </label>
                    <input
                      type="date"
                      {...register('booking_date')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                    {errors.booking_date && (
                      <p className="text-rose-400 text-xs mt-1">{errors.booking_date.message}</p>
                    )}
                  </div>

                  {/* Booking Time */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Godzina przybycia / dostawy <span className="text-amber-500">*</span>
                    </label>
                    <input
                      type="time"
                      {...register('booking_time')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                    {errors.booking_time && (
                      <p className="text-rose-400 text-xs mt-1">{errors.booking_time.message}</p>
                    )}
                  </div>

                  {/* Duration */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Czas trwania (minuty)
                    </label>
                    <input
                      type="number"
                      step="30"
                      min="30"
                      max="480"
                      {...register('duration_minutes')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>

                  {/* Adults */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Liczba dorosłych / porcji <span className="text-amber-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      {...register('guest_adults')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500 font-mono"
                    />
                    {errors.guest_adults && (
                      <p className="text-rose-400 text-xs mt-1">{errors.guest_adults.message}</p>
                    )}
                  </div>

                  {/* Children */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Liczba dzieci
                    </label>
                    <input
                      type="number"
                      min="0"
                      {...register('guest_children')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Status rezerwacji
                    </label>
                    <select
                      {...register('status')}
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    >
                      {BOOKING_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Party & Event Specific Fields */}
                  {watchedBookingType === 'PARTY_EVENT' && (
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1.5">
                        Nazwa okazji / wydarzenia
                      </label>
                      <input
                        type="text"
                        {...register('event_type')}
                        placeholder="np. Gala firmowa, Przyjęcie urodzinowe"
                        className="w-full px-3.5 py-2.5 bg-purple-950/20 border border-purple-500/30 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  )}

                  {/* Admin Note */}
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Wewnętrzna notatka recepcji
                    </label>
                    <input
                      type="text"
                      {...register('admin_note')}
                      placeholder="np. Potwierdzono telefonicznie, zaliczka otrzymana..."
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Guest Special Requests */}
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      {watchedBookingType === 'DELIVERY'
                        ? 'Adres dostawy i instrukcje pakowania'
                        : 'Prośby specjalne gościa i uwagi dietetyczne'}
                    </label>
                    <textarea
                      rows={2}
                      {...register('special_requests')}
                      placeholder={
                        watchedBookingType === 'DELIVERY'
                          ? 'Pełny adres dostawy, uwagi dla kuriera, pakowanie termiczne...'
                          : 'Stolik przy oknie, krzesełko dla dziecka, alergie pokarmowe, dekoracja kwiatowa...'
                      }
                      className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-xl text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="shrink-0 flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800 bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-zinc-700 text-zinc-300 text-sm font-medium hover:bg-zinc-800 transition-colors"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-sm font-semibold transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingBooking ? 'Zapisz zmiany' : 'Utwórz rezerwację'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: DELETE CONFIRMATION ================= */}
      {deleteConfirmBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-6 text-zinc-100">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-4">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="text-xl font-serif font-semibold text-zinc-100">
              Usunąć rezerwację?
            </h3>
            <p className="text-sm text-zinc-400 mt-2">
              Czy na pewno chcesz usunąć rezerwację{' '}
              <span className="text-amber-400 font-mono font-semibold">
                {deleteConfirmBooking.booking_code}
              </span>{' '}
              dla gościa{' '}
              <span className="text-zinc-200 font-semibold">
                {deleteConfirmBooking.customer_name}
              </span>
              ?
            </p>
            <p className="text-xs text-zinc-500 mt-2">
              Ta operacja archiwizuje rezerwację (miękkie usunięcie), aby zachować historię w dzienniku zdarzeń.
            </p>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setDeleteConfirmBooking(null)}
                className="px-4 py-2.5 rounded-xl border border-zinc-700 text-zinc-300 text-sm font-medium hover:bg-zinc-800 transition-colors"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-all shadow-lg shadow-rose-600/20 disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Potwierdź usunięcie</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
