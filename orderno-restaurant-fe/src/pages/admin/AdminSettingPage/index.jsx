import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Settings,
  Search,
  Edit2,
  RotateCw,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sliders,
  Store,
  MapPin,
  Save,
  Lock,
} from 'lucide-react';
import { settingAPI } from '../../../services';
import { settingFormSchema, SETTING_TYPES } from '../../../schemas';
import { useRestaurant } from '../../../context';

const restaurantPinIcon = L.divIcon({
  className: 'admin-restaurant-pin',
  html: `
    <div style="display:flex;flex-direction:column;align-items:center;user-select:none;">
      <div style="
        background:#d4af37;color:#0c0a09;font-family:system-ui,-apple-system,sans-serif;
        font-size:11px;font-weight:800;padding:4px 10px;border-radius:9999px;
        box-shadow:0 4px 14px rgba(0,0,0,0.45);border:2px solid #ffffff;
        letter-spacing:0.5px;white-space:nowrap;
      ">LOKALIZACJA</div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid #ffffff;margin-top:-1px;"></div>
      <div style="width:8px;height:8px;background:#d4af37;border-radius:50%;margin-top:1px;box-shadow:0 0 8px #d4af37;"></div>
    </div>
  `,
  iconSize: [110, 42],
  iconAnchor: [55, 42],
  popupAnchor: [0, -42],
});

function MapClickSelector({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

function MapCenterUpdater({ coords }) {
  const map = useMap();
  useEffect(() => {
    if (coords && coords.length === 2) {
      map.setView(coords, map.getZoom(), { animate: true });
    }
  }, [coords, map]);
  return null;
}

function parseLocationValue(raw) {
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (parsed && parsed.lat != null && parsed.lng != null) {
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
    }
  } catch {
    return null;
  }
  return null;
}

export default function AdminSettingPage() {
  const { refreshRestaurantInfo } = useRestaurant();
  const mapSectionRef = useRef(null);

  // 1. Data States
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');

  // 2. Map Location Picker State (key: 'location')
  const [locationSetting, setLocationSetting] = useState(null);
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [placeResults, setPlaceResults] = useState([]);

  // 3. Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSetting, setEditingSetting] = useState(null);
  const [modalError, setModalError] = useState('');

  // 4. React Hook Form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(settingFormSchema),
    defaultValues: {
      key: '',
      type: SETTING_TYPES.RESTAURANT_INFO,
      value: '',
      description: '',
    },
  });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // 5. Fetch Settings
  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await settingAPI.getAllByType(SETTING_TYPES.RESTAURANT_INFO);
      const list = Array.isArray(res) ? res : res?.data || [];
      setSettings(list);

      const locItem = list.find((s) => s.key === 'location');
      setLocationSetting(locItem || null);
      if (locItem?.value) {
        const parsed = parseLocationValue(locItem.value);
        if (parsed) setSelectedCoords(parsed);
      }
    } catch (err) {
      console.error('Failed to fetch settings:', err);
      showToast(err.message || 'Nie udało się wczytać ustawień', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Search place via Nominatim
  const handleSearchPlace = async (e) => {
    e.preventDefault();
    const q = placeQuery.trim();
    if (q.length < 2) return;
    setSearchingPlace(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5`,
        { headers: { 'Accept-Language': 'pl' } }
      );
      const data = await res.json();
      setPlaceResults(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Place search error:', err);
      showToast('Nie można teraz wyszukać lokalizacji', 'error');
    } finally {
      setSearchingPlace(false);
    }
  };

  // Save selected lat/lng to DB (key: 'location')
  const handleSaveLocation = async () => {
    if (!selectedCoords || isNaN(selectedCoords.lat) || isNaN(selectedCoords.lng)) {
      showToast('Najpierw kliknij na mapie, aby wybrać prawidłową lokalizację', 'error');
      return;
    }

    setSavingLocation(true);
    try {
      const payloadValue = JSON.stringify({
        lat: Number(selectedCoords.lat.toFixed(6)),
        lng: Number(selectedCoords.lng.toFixed(6)),
      });

      if (locationSetting?.id) {
        await settingAPI.update(locationSetting.id, {
          value: payloadValue,
          type: SETTING_TYPES.RESTAURANT_INFO,
          description: locationSetting.description || 'Współrzędne GPS restauracji',
        });
      } else {
        await settingAPI.create({
          key: 'location',
          value: payloadValue,
          type: SETTING_TYPES.RESTAURANT_INFO,
          description: 'Współrzędne GPS restauracji',
        });
      }

      showToast(
        `Zapisano lokalizację lokalu: ${selectedCoords.lat.toFixed(6)}, ${selectedCoords.lng.toFixed(6)}`
      );
      await fetchSettings();
      await refreshRestaurantInfo();
    } catch (err) {
      console.error('Failed to save location:', err);
      showToast(err.message || 'Nie udało się zapisać lokalizacji lokalu', 'error');
    } finally {
      setSavingLocation(false);
    }
  };

  // Open Edit Modal
  const handleOpenEditModal = (item) => {
    if (item.key === 'location') {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setEditingSetting(item);
    setModalError('');
    reset({
      key: item.key,
      type: item.type,
      value: item.value,
      description: item.description || '',
    });
    setModalOpen(true);
  };

  // Submit Edit
  const onSubmit = async (formData) => {
    if (!editingSetting) return;
    setModalError('');
    try {
      await settingAPI.update(editingSetting.id, {
        value: formData.value,
        type: SETTING_TYPES.RESTAURANT_INFO,
        description: formData.description,
      });
      showToast(`Zaktualizowano ustawienie „${formData.key}”`);
      setModalOpen(false);
      await fetchSettings();
      await refreshRestaurantInfo();
    } catch (err) {
      console.error('Error saving setting:', err);
      setModalError(err.response?.data?.message || err.message || 'Nie udało się zapisać ustawienia');
    }
  };

  // Filtered settings
  const filteredSettings = useMemo(() => {
    return settings.filter((s) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        s.key?.toLowerCase().includes(q) ||
        s.value?.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q)
      );
    });
  }, [settings, search]);

  const renderSettingValue = (item) => {
    if (item.key === 'location') {
      const parsed = parseLocationValue(item.value);
      if (parsed) {
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#d4af37]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#d4af37]">
              Szer.: {parsed.lat}
            </span>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-300">
              Dł.: {parsed.lng}
            </span>
          </div>
        );
      }
    }
    return (
      <span className="text-xs text-stone-200 line-clamp-2 max-w-md break-words">
        {item.value}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-20 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-md transition-all ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/80 text-rose-200 shadow-rose-900/30'
              : 'border-[#d4af37]/40 bg-[#1e1913]/90 text-[#f5d77f] shadow-[#d4af37]/20'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-[#d4af37]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#d4af37] uppercase">
            <Sliders className="h-4 w-4" />
            <span>Parametry aplikacji</span>
          </div>
          <h1 className="mt-1 font-serif-luxury text-2xl font-bold text-white sm:text-3xl">
            Ustawienia restauracji i lokalizacja lokalu
          </h1>
          <p className="mt-1 text-xs text-stone-400">
            Zarządzaj parametrami profilu restauracji i kliknij na mapie poniżej, aby ustawić dokładne współrzędne GPS.
          </p>
        </div>

        <button
          onClick={fetchSettings}
          disabled={loading}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-stone-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          title="Odśwież ustawienia"
        >
          <RotateCw className={`h-4 w-4 ${loading ? 'animate-spin text-[#d4af37]' : ''}`} />
        </button>
      </div>

      {/* 2. Interactive Store Location Map Card */}
      <div
        ref={mapSectionRef}
        className="rounded-3xl border border-[#d4af37]/35 bg-gradient-to-b from-[#1a1510] to-[#120f0c] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#d4af37] uppercase">
              <MapPin className="h-4 w-4" />
              <span>Lokalizacja GPS lokalu</span>
            </div>
            <p className="mt-1 text-xs text-stone-400">
              Kliknij dowolne miejsce na mapie lub przeciągnij pinezkę, aby wybrać szerokość i długość geograficzną lokalu, a następnie kliknij Zapisz lokalizację.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSaveLocation}
            disabled={savingLocation || !selectedCoords}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#d4af37] to-[#b8860b] px-5 py-2.5 text-xs font-bold text-[#0c0a09] shadow-lg shadow-[#d4af37]/20 transition hover:brightness-110 disabled:opacity-50"
          >
            {savingLocation ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>Zapisz lokalizację</span>
          </button>
        </div>

        {/* Search Place Bar */}
        <form onSubmit={handleSearchPlace} className="relative">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                placeholder="Wyszukaj adres lub punkt orientacyjny, aby przejść na mapie..."
                className="w-full rounded-xl border border-white/15 bg-black/40 py-2.5 pr-4 pl-10 text-xs text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searchingPlace}
              className="rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/15 px-4 py-2.5 text-xs font-semibold text-[#d4af37] hover:bg-[#d4af37] hover:text-[#0c0a09] transition disabled:opacity-50"
            >
              {searchingPlace ? 'Szukanie...' : 'Szukaj'}
            </button>
          </div>

          {placeResults.length > 0 && (
            <div className="mt-2 rounded-xl border border-white/15 bg-[#16120e] divide-y divide-white/5 overflow-hidden">
              {placeResults.map((item) => (
                <button
                  type="button"
                  key={item.place_id}
                  onClick={() => {
                    setSelectedCoords({
                      lat: Number(Number(item.lat).toFixed(6)),
                      lng: Number(Number(item.lon).toFixed(6)),
                    });
                    setPlaceResults([]);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs text-stone-200 hover:bg-[#d4af37]/15 transition"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
                  <span className="truncate">{item.display_name}</span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Live Coordinates Bar */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
              Szerokość geograficzna
            </span>
            <span className="mt-0.5 block font-mono text-sm font-bold text-[#d4af37]">
              {selectedCoords ? selectedCoords.lat : '—'}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
              Długość geograficzna
            </span>
            <span className="mt-0.5 block font-mono text-sm font-bold text-emerald-300">
              {selectedCoords ? selectedCoords.lng : '—'}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
              Zapisana wartość JSON
            </span>
            <code className="mt-0.5 block truncate font-mono text-xs text-stone-200">
              {selectedCoords
                ? JSON.stringify({ lat: selectedCoords.lat, lng: selectedCoords.lng })
                : 'Nie ustawiono'}
            </code>
          </div>
        </div>

        {/* Leaflet Map */}
        <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-white/10 bg-black/50">
          {selectedCoords ? (
            <MapContainer
              center={[selectedCoords.lat, selectedCoords.lng]}
              zoom={15}
              scrollWheelZoom={true}
              className="h-full w-full z-0"
              style={{ height: '100%', width: '100%', background: '#120f0c' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapCenterUpdater coords={[selectedCoords.lat, selectedCoords.lng]} />
              <MapClickSelector
                onSelect={(lat, lng) => setSelectedCoords({ lat, lng })}
              />
              <Marker
                position={[selectedCoords.lat, selectedCoords.lng]}
                icon={restaurantPinIcon}
                draggable={true}
                eventHandlers={{
                  dragend: (e) => {
                    const pos = e.target.getLatLng();
                    setSelectedCoords({
                      lat: Number(pos.lat.toFixed(6)),
                      lng: Number(pos.lng.toFixed(6)),
                    });
                  },
                }}
              >
                <Popup>
                  <div className="text-xs font-sans">
                    <strong className="block text-[#b8860b]">Lokalizacja lokalu</strong>
                    <span>
                      {selectedCoords.lat}, {selectedCoords.lng}
                    </span>
                  </div>
                </Popup>
              </Marker>
            </MapContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-stone-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#d4af37]" />
              Wczytywanie lokalizacji lokalu z bazy danych...
            </div>
          )}
        </div>
      </div>

      {/* 3. Search & Summary Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#14110e] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-stone-300">
          <Settings className="h-4 w-4 text-[#d4af37]" />
          <span>
            Parametry restauracji: <strong className="text-white">{settings.length}</strong>
          </span>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj po kluczu, wartości lub opisie..."
            className="w-full rounded-xl border border-white/10 bg-black/40 py-1.5 pr-4 pl-9 text-xs text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
          />
        </div>
      </div>

      {/* 4. Settings Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#120f0c] shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-white/[0.02] text-stone-400 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Klucz</th>
                <th className="py-3.5 px-4 font-semibold">Typ</th>
                <th className="py-3.5 px-4 font-semibold">Wartość</th>
                <th className="py-3.5 px-4 font-semibold">Opis</th>
                <th className="py-3.5 px-4 font-semibold text-right">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-stone-300">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-500">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#d4af37]" />
                    <p className="mt-2 text-xs">Wczytywanie ustawień...</p>
                  </td>
                </tr>
              ) : filteredSettings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-500">
                    Nie znaleziono pasujących ustawień
                  </td>
                </tr>
              ) : (
                filteredSettings.map((item) => (
                  <tr key={item.id} className="transition hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs font-semibold text-[#f5d77f]">
                        {item.key}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d4af37]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#d4af37] ring-1 ring-[#d4af37]/30">
                        <Store className="h-3 w-3" />
                        <span>{item.type}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4">{renderSettingValue(item)}</td>
                    <td className="py-3.5 px-4 text-stone-400 max-w-xs">
                      <span className="line-clamp-2">{item.description || '—'}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEditModal(item)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-stone-300 transition hover:border-[#d4af37] hover:text-[#d4af37]"
                          title={item.key === 'location' ? 'Wybierz lokalizację na mapie' : 'Edytuj ustawienie'}
                        >
                          {item.key === 'location' ? (
                            <MapPin className="h-3.5 w-3.5" />
                          ) : (
                            <Edit2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/5 bg-white/[0.02] text-stone-600 cursor-not-allowed"
                          title="Parametru systemowego restauracji nie można usunąć"
                        >
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Edit Modal (Non-location RESTAURANT_INFO settings) */}
      {modalOpen && editingSetting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative max-h-[90vh] overflow-y-auto w-full max-w-lg rounded-3xl border border-[#d4af37]/40 bg-[#16120e] p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d4af37]/15 text-[#d4af37]">
                  <Sliders className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif-luxury text-lg font-bold text-white">
                    Edytuj ustawienie
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Zaktualizuj wartość dla <code className="text-[#f5d77f]">{editingSetting.key}</code>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300">
                  Klucz
                </label>
                <input
                  type="text"
                  disabled
                  {...register('key')}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 font-mono text-xs text-white disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300">
                  Wartość *
                </label>
                <textarea
                  rows={2}
                  placeholder="Wprowadź wartość ustawienia..."
                  {...register('value')}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 p-3 font-mono text-xs text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
                />
                {errors.value && (
                  <p className="mt-1 text-[11px] text-rose-400">{errors.value.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300">
                  Opis
                </label>
                <input
                  type="text"
                  placeholder="Opis ustawienia..."
                  {...register('description')}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-stone-500 focus:border-[#d4af37] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-stone-300 transition hover:bg-white/10"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#d4af37] to-[#b8860b] px-6 py-2 text-xs font-bold text-[#0c0a09] shadow-lg shadow-[#d4af37]/20 transition hover:brightness-110 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Zapisz zmiany</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
