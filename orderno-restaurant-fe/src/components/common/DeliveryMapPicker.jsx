import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatVND } from '../../utils';
import { settingAPI } from '../../services';

// ==========================================
// 1. IN-MEMORY CACHES (Address & Place Name Search)
// ==========================================
const geocodeCache = new Map();
const searchCache = new Map();

const getCoordKey = (lat, lng) => `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;

// ==========================================
// 2. STATIC PINS
// ==========================================
const createTextPin = (labelText, bgColor, borderColor) => {
  return L.divIcon({
    className: 'custom-text-pin',
    html: `
      <div style="
        display: flex;
        flex-direction: column;
        align-items: center;
        user-select: none;
      ">
        <div style="
          background: ${bgColor};
          color: #0c0a09;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 11px;
          font-weight: 800;
          padding: 4px 10px;
          border-radius: 9999px;
          box-shadow: 0 4px 14px rgba(0,0,0,0.4);
          border: 2px solid ${borderColor};
          letter-spacing: 0.5px;
          white-space: nowrap;
        ">
          ${labelText}
        </div>
        <div style="
          width: 0;
          height: 0;
          border-left: 6px solid transparent;
          border-right: 6px solid transparent;
          border-top: 7px solid ${borderColor};
          margin-top: -1px;
        "></div>
        <div style="
          width: 8px;
          height: 8px;
          background: ${bgColor};
          border-radius: 50%;
          margin-top: 1px;
          box-shadow: 0 0 8px ${bgColor};
        "></div>
      </div>
    `,
    iconSize: [96, 42],
    iconAnchor: [48, 42],
    popupAnchor: [0, -42],
  });
};

const restaurantPin = createTextPin('RESTAURACJA', '#d4af37', '#ffffff');
const customerPin = createTextPin('DOSTAWA', '#10b981', '#ffffff');

// ==========================================
// 3. LEAFLET CONTROLLERS
// ==========================================
const FitBounds = React.memo(function FitBounds({ bounds }) {
  const map = useMap();
  useEffect(() => {
    if (bounds && bounds.length >= 2) {
      try {
        map.fitBounds(bounds, {
          padding: [50, 50],
          maxZoom: 16,
          animate: true,
        });
      } catch {
        // silent catch
      }
    }
  }, [bounds, map]);
  return null;
});

const MapResizeHandler = React.memo(function MapResizeHandler({ isPopupOpen }) {
  const map = useMap();
  useEffect(() => {
    const timer1 = setTimeout(() => map.invalidateSize(), 150);
    const timer2 = setTimeout(() => map.invalidateSize(), 350);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [isPopupOpen, map]);
  return null;
});

const MapClickHandler = React.memo(function MapClickHandler({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
});

// ==========================================
// 4. MEMOIZED SEARCH COMPONENT
// ==========================================
const MapSearchSection = React.memo(function MapSearchSection({
  onSelectLocation,
  placeholder = 'Wyszukaj adres lub punkt orientacyjny...',
  onExpandFullscreen = null,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const abortCtrlRef = useRef(null);

  useEffect(() => {
    return () => {
      if (abortCtrlRef.current) abortCtrlRef.current.abort();
    };
  }, []);

  const handleExecuteSearch = async () => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed || trimmed.length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    if (abortCtrlRef.current) abortCtrlRef.current.abort();

    if (searchCache.has(trimmed)) {
      setResults(searchCache.get(trimmed));
      setShowDropdown(true);
      setHasSearched(true);
      return;
    }

    const controller = new AbortController();
    abortCtrlRef.current = controller;
    setSearching(true);
    setHasSearched(true);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          trimmed
        )}&limit=7&addressdetails=1`,
        {
          signal: controller.signal,
          headers: { 'Accept-Language': 'pl' },
        }
      );
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      const items = Array.isArray(data) ? data : [];
      searchCache.set(trimmed, items);
      setResults(items);
      setShowDropdown(true);
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.warn('Location search error:', err);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleExecuteSearch();
    }
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setShowDropdown(false);
    setHasSearched(false);
  };

  const handleSelectResult = (item) => {
    setShowDropdown(false);
    onSelectLocation(parseFloat(item.lat), parseFloat(item.lon), item.display_name);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-[#d4af37] uppercase tracking-wider">
          Wyszukaj lokalizację
        </label>
        {onExpandFullscreen && (
          <button
            type="button"
            onClick={onExpandFullscreen}
            className="text-xs font-bold text-[#d4af37] hover:underline"
          >
            [ Pełny ekran ]
          </button>
        )}
      </div>

      <div className="relative">
        <div className="flex items-center gap-1.5 rounded-2xl border border-white/15 bg-black/50 p-1.5 shadow-inner focus-within:border-[#d4af37]">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (results.length > 0) setShowDropdown(true);
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 w-full bg-transparent px-2.5 py-1 text-xs text-white placeholder-stone-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="shrink-0 px-2 py-1 text-xs font-semibold text-stone-400 hover:text-white transition"
            >
              Wyczyść
            </button>
          )}
          <button
            type="button"
            disabled={searching || !query.trim()}
            onClick={handleExecuteSearch}
            className="shrink-0 rounded-xl bg-[#d4af37] px-4 py-1.5 text-xs font-bold text-[#0c0a09] transition hover:bg-[#e5c349] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {searching ? 'Wyszukiwanie...' : 'Szukaj'}
          </button>
        </div>

        {/* Dropdown */}
        {showDropdown && (
          <div className="absolute top-full left-0 right-0 z-[1001] mt-1 max-h-56 overflow-y-auto rounded-2xl border border-[#d4af37]/40 bg-[#14110e] p-1.5 shadow-2xl backdrop-blur-md">
            {results.length > 0 ? (
              results.map((item) => {
                const parts = item.display_name.split(',');
                const mainName = parts[0];
                const secondary = parts.slice(1, 4).join(', ');
                return (
                  <button
                    type="button"
                    key={item.place_id || item.osm_id}
                    onClick={() => handleSelectResult(item)}
                    className="flex w-full flex-col items-start rounded-xl p-2.5 text-left transition hover:bg-[#d4af37]/15"
                  >
                    <span className="text-xs font-bold text-[#f5d77f]">
                      {mainName}
                    </span>
                    <span className="text-[11px] text-stone-400 line-clamp-1">
                      {secondary}
                    </span>
                  </button>
                );
              })
            ) : hasSearched && !searching ? (
              <div className="p-3 text-center text-xs text-stone-400">
                Nie znaleziono lokalizacji pasujących do „{query}”
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
});

// ==========================================
// 5. MEMOIZED LEAFLET MAP VIEW
// ==========================================
const DeliveryMapView = React.memo(function DeliveryMapView({
  heightClass = 'h-80',
  isPopup = false,
  isPopupOpen = false,
  customerCoords,
  restCoords,
  restaurantName,
  restaurantAddress,
  addressText,
  routeCoordinates,
  isDeliverable = null,
  onLocationSelect,
  onOpenFullscreen,
}) {
  const mapBounds = useMemo(() => {
    if (!restCoords || !customerCoords) return null;
    return [
      [restCoords[0], restCoords[1]],
      [customerCoords[0], customerCoords[1]],
    ];
  }, [restCoords, customerCoords]);

  const mapCenter = customerCoords || restCoords;

  if (!mapCenter) {
    return (
      <div
        className={`flex items-center justify-center rounded-3xl border border-[#d4af37]/30 bg-black/60 text-xs text-stone-400 ${heightClass}`}
      >
        Ładowanie lokalizacji restauracji na mapie...
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border border-[#d4af37]/30 bg-black/60 shadow-2xl ${heightClass}`}
    >
      <MapContainer
        center={mapCenter}
        zoom={14}
        scrollWheelZoom={true}
        preferCanvas={true}
        className="h-full w-full"
        style={{ background: '#120f0c', height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          keepBuffer={4}
          updateWhenIdle={false}
          updateWhenZooming={false}
          maxNativeZoom={18}
          maxZoom={19}
        />

        <MapResizeHandler isPopupOpen={isPopupOpen} />
        <FitBounds bounds={mapBounds} />
        <MapClickHandler onLocationSelect={onLocationSelect} />

        {/* Marker 1: Restaurant Pin */}
        {restCoords && (
          <Marker position={restCoords} icon={restaurantPin}>
            <Popup className="ordeno-map-popup">
              <div className="p-1 text-xs font-sans">
                <strong className="block text-[#b8860b]">
                  {restaurantName}
                </strong>
                <p className="mt-0.5 text-stone-600">{restaurantAddress}</p>
                <span className="mt-1 inline-block rounded bg-[#d4af37]/20 px-2 py-0.5 text-[10px] font-bold text-[#996515]">
                  Punkt startowy
                </span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Marker 2: Customer Delivery Pin (Rendered ONLY after user clicks on the map) */}
        {customerCoords && (
          <Marker
            position={customerCoords}
            icon={customerPin}
            draggable={true}
            eventHandlers={{
              dragend: (e) => {
                const marker = e.target;
                const position = marker.getLatLng();
                onLocationSelect(position.lat, position.lng);
              },
            }}
          >
            <Popup className="ordeno-map-popup">
              <div className="p-1 text-xs font-sans">
                <strong className="block text-emerald-700">
                  Twój punkt dostawy
                </strong>
                <p className="mt-0.5 text-stone-600 line-clamp-2">
                  {addressText || 'Aktualizowanie adresu...'}
                </p>
                <span className="mt-1 inline-block text-[10px] text-stone-500">
                  Przeciągnij pinezkę, aby dopasować, a następnie kliknij Potwierdź lokalizację
                </span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Route Polyline (Drawn only after confirmation) */}
        {routeCoordinates.length > 0 && (
          <Polyline
            positions={routeCoordinates}
            pathOptions={{
              color: isDeliverable === false ? '#f43f5e' : '#d4af37',
              weight: 5,
              opacity: 0.9,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
        )}
      </MapContainer>

      {/* Expand Fullscreen Floating Button */}
      {!isPopup && onOpenFullscreen && (
        <button
          type="button"
          onClick={onOpenFullscreen}
          className="absolute top-3 right-3 z-[400] rounded-xl border border-[#d4af37]/50 bg-[#0c0a09]/90 px-3 py-1.5 text-[11px] font-bold text-[#d4af37] shadow-lg backdrop-blur-sm transition hover:bg-[#d4af37] hover:text-[#0c0a09]"
        >
          Pełny ekran
        </button>
      )}

      {/* Subtle Bottom Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[400] flex justify-center">
        <span className="rounded-full bg-[#0c0a09]/85 px-3 py-1 text-[10px] font-medium text-stone-300 border border-white/10 backdrop-blur-sm">
          {customerCoords
            ? 'Kliknij Potwierdź lokalizację, aby obliczyć trasę'
            : 'Kliknij w dowolnym miejscu na mapie, aby wskazać adres dostawy'}
        </span>
      </div>
    </div>
  );
});

// ==========================================
// 6. MAIN DELIVERY MAP PICKER COMPONENT
// ==========================================
export default function DeliveryMapPicker({
  restaurantPosition = null,
  restaurantName = '',
  restaurantAddress = '',
  customerPhone = '',
  transportType = '',
  initialCustomerCoords = null,
  onDeliveryInfoChange = () => {},
}) {
  // Parse restaurant coordinates strictly from DB setting
  const restCoords = useMemo(() => {
    if (!restaurantPosition) return null;
    if (typeof restaurantPosition === 'string') {
      try {
        const parsed = JSON.parse(restaurantPosition);
        if (parsed?.lat != null && parsed?.lng != null) {
          return [Number(parsed.lat), Number(parsed.lng)];
        }
      } catch {
        return null;
      }
    } else if (
      typeof restaurantPosition === 'object' &&
      restaurantPosition.lat != null &&
      restaurantPosition.lng != null
    ) {
      return [Number(restaurantPosition.lat), Number(restaurantPosition.lng)];
    }
    return null;
  }, [restaurantPosition]);

  // Customer selected location [lat, lng] — null by default until user clicks on map
  const [customerCoords, setCustomerCoords] = useState(
    () => initialCustomerCoords || null
  );

  // Address text state
  const [addressText, setAddressText] = useState('');
  const [geocoding, setGeocoding] = useState(false);

  // Routing and fee states (Calculated strictly by Backend upon confirmation)
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [routeDistanceKm, setRouteDistanceKm] = useState(0);
  const [routeDurationMin, setRouteDurationMin] = useState(0);
  const [calculatedShippingFee, setCalculatedShippingFee] = useState(0);
  const [isDeliverable, setIsDeliverable] = useState(null);
  const [maxDeliverableRadius, setMaxDeliverableRadius] = useState(20);

  // Status flags
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  // Popup modal state
  const [isPopupOpen, setIsPopupOpen] = useState(false);

  const geocodeAbortRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (geocodeAbortRef.current) geocodeAbortRef.current.abort();
    };
  }, []);

  // Close popup with Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isPopupOpen) {
        setIsPopupOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPopupOpen]);

  // Lock body scroll when popup is open
  useEffect(() => {
    if (isPopupOpen) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isPopupOpen]);

  // Fast reverse geocoding with cache & abort
  const reverseGeocode = useCallback(async (lat, lng) => {
    const key = getCoordKey(lat, lng);
    if (geocodeCache.has(key)) {
      const cached = geocodeCache.get(key);
      setAddressText(cached);
      return cached;
    }

    if (geocodeAbortRef.current) geocodeAbortRef.current.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;

    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        {
          signal: controller.signal,
          headers: { 'Accept-Language': 'pl' },
        }
      );
      if (!res.ok) throw new Error('Geocoding failed');
      const data = await res.json();
      if (data && data.display_name) {
        geocodeCache.set(key, data.display_name);
        if (isMountedRef.current) setAddressText(data.display_name);
        return data.display_name;
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        const fallbackStr = `Współrzędne: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        if (isMountedRef.current) setAddressText(fallbackStr);
        return fallbackStr;
      }
    } finally {
      if (isMountedRef.current) setGeocoding(false);
    }
    return '';
  }, []);

  // When user clicks on map or selects a search result
  const handleLocationSelect = useCallback(
    async (lat, lng, explicitAddress = '') => {
      setCustomerCoords([lat, lng]);
      setIsConfirmed(false);
      setIsDeliverable(null);
      setRouteCoordinates([]);
      setConfirmError('');

      let finalAddr = explicitAddress;
      if (!finalAddr) {
        finalAddr = await reverseGeocode(lat, lng);
      } else {
        setAddressText(finalAddr);
      }

      onDeliveryInfoChange({
        lat,
        lng,
        address: finalAddr || addressText,
        distanceKm: 0,
        durationMin: 0,
        shippingFee: null,
        isConfirmed: false,
        isDeliverable: null,
      });
    },
    [reverseGeocode, onDeliveryInfoChange, addressText]
  );

  // Reset confirmation when transportType changes so fee is recalculated
  const prevTransportTypeRef = useRef(transportType);
  useEffect(() => {
    if (prevTransportTypeRef.current !== transportType) {
      prevTransportTypeRef.current = transportType;
      setIsConfirmed(false);
      setIsDeliverable(null);
      setRouteCoordinates([]);
      setCalculatedShippingFee(0);
      setConfirmError('');
      if (customerCoords) {
        onDeliveryInfoChange({
          lat: customerCoords[0],
          lng: customerCoords[1],
          address: addressText,
          distanceKm: 0,
          durationMin: 0,
          shippingFee: null,
          isConfirmed: false,
          isDeliverable: null,
          errorMessage: '',
        });
      }
    }
  }, [transportType, customerCoords, addressText, onDeliveryInfoChange]);

  // Confirm location via Backend API
  const handleConfirmLocation = async () => {
    if (!customerCoords) {
      setConfirmError('Proszę najpierw kliknąć na mapie, aby wybrać adres dostawy.');
      return;
    }
    if (!transportType) {
      setConfirmError('Proszę najpierw wybrać rodzaj transportu (walk, bike, motorbike, cargobike, car).');
      return;
    }

    setConfirming(true);
    setConfirmError('');

    try {
      const res = await settingAPI.calculateShipping({
        lat: customerCoords[0],
        lng: customerCoords[1],
        address: addressText,
        phone: customerPhone,
        transport_type: transportType,
      });

      const data = res?.data || res;
      const payload = data?.data || data;

      if (payload) {
        const dist = payload.distanceKm || 0;
        const dur = payload.durationMin || 0;
        const fee = payload.shippingFee;
        const coords = payload.routeCoordinates || [];
        const addr = payload.address || addressText;
        const deliverable = payload.isDeliverable ?? true;
        const maxDist = payload.maxDeliverable || 20;

        setRouteDistanceKm(dist);
        setRouteDurationMin(dur);
        setCalculatedShippingFee(fee || 0);
        setRouteCoordinates(coords);
        setIsDeliverable(deliverable);
        setMaxDeliverableRadius(maxDist);
        setIsConfirmed(true);

        if (!deliverable) {
          setConfirmError(payload.message);
        } else {
          setConfirmError('');
        }

        onDeliveryInfoChange({
          lat: customerCoords[0],
          lng: customerCoords[1],
          address: addr,
          distanceKm: dist,
          durationMin: dur,
          shippingFee: fee,
          isDeliverable: deliverable,
          isConfirmed: true,
          errorMessage: !deliverable ? payload.message : '',
        });

        if (isPopupOpen && deliverable) {
          setIsPopupOpen(false);
        }
      }
    } catch (err) {
      console.error('Failed to calculate delivery route from backend:', err);
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Nie udało się obliczyć trasy dostawy z serwera. Spróbuj ponownie.';
      setConfirmError(errMsg);
      setIsConfirmed(false);
      setIsDeliverable(false);
      onDeliveryInfoChange({
        lat: customerCoords[0],
        lng: customerCoords[1],
        address: addressText,
        isConfirmed: false,
        isDeliverable: false,
        shippingFee: null,
        errorMessage: errMsg,
      });
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Search Bar */}
      <MapSearchSection
        onSelectLocation={handleLocationSelect}
        onExpandFullscreen={() => setIsPopupOpen(true)}
      />

      {/* 2. Embedded Map View */}
      {!isPopupOpen ? (
        <DeliveryMapView
          heightClass="h-80"
          isPopup={false}
          isPopupOpen={false}
          customerCoords={customerCoords}
          restCoords={restCoords}
          restaurantName={restaurantName}
          restaurantAddress={restaurantAddress}
          addressText={addressText}
          routeCoordinates={routeCoordinates}
          isDeliverable={isDeliverable}
          onLocationSelect={handleLocationSelect}
          onOpenFullscreen={() => setIsPopupOpen(true)}
        />
      ) : (
        <div
          onClick={() => setIsPopupOpen(true)}
          className="flex flex-col items-center justify-center h-80 w-full rounded-3xl border border-[#d4af37]/40 bg-[#14110e] p-6 text-center shadow-xl cursor-pointer transition hover:border-[#d4af37]"
        >
          <div className="font-serif-luxury text-base font-bold text-[#d4af37]">
            Mapa otwarta na pełnym ekranie
          </div>
          <p className="mt-1 text-xs text-stone-400">
            Proszę wybrać lokalizację w oknie mapy pełnoekranowej...
          </p>
          <button
            type="button"
            onClick={() => setIsPopupOpen(true)}
            className="mt-3 rounded-full bg-[#d4af37] px-5 py-2 text-xs font-bold text-[#0c0a09] transition hover:bg-[#e5c349]"
          >
            Wróć do mapy pełnoekranowej
          </button>
        </div>
      )}

      {/* 3. Real-time Route Metrics */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-[#16120e] p-3.5 sm:grid-cols-3">
        <div className="rounded-xl bg-black/30 p-2.5">
          <span className="text-[11px] text-stone-400 block">Odległość dostawy</span>
          <div className="font-bold text-white text-sm mt-0.5">
            {isConfirmed && routeDistanceKm > 0 ? (
              `${routeDistanceKm} km`
            ) : (
              <span className="text-stone-500 font-normal text-xs">Oczekuje</span>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-black/30 p-2.5">
          <span className="text-[11px] text-stone-400 block">Szacowany czas</span>
          <div className="font-bold text-emerald-400 text-sm mt-0.5">
            {isConfirmed && routeDurationMin > 0 ? (
              `~${routeDurationMin} min`
            ) : (
              <span className="text-stone-500 font-normal text-xs">Oczekuje</span>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-black/30 p-2.5">
          <span className="text-[11px] text-stone-400 block">Koszt dostawy</span>
          <div className="font-bold text-sm mt-0.5">
            {isConfirmed ? (
              isDeliverable ? (
                <span className="text-[#d4af37]">{formatVND(calculatedShippingFee)}</span>
              ) : (
                <span className="text-rose-400 font-semibold text-xs">Nieobsługiwany obszar</span>
              )
            ) : (
              <span className="text-stone-500 font-normal text-xs">Oczekuje</span>
            )}
          </div>
        </div>
      </div>

      {/* 4. Display Selected Address */}
      <div className="rounded-2xl border border-white/10 bg-black/30 p-3 text-xs text-stone-300">
        <span className="font-semibold text-white block">Wybrany adres dostawy:</span>
        <p className="mt-1 text-stone-300 break-words leading-relaxed">
          {geocoding
            ? 'Ustalanie adresu...'
            : addressText || 'Kliknij na mapie, aby wybrać lokalizację dostawy'}
        </p>
      </div>

      {/* Out of Delivery Range / Stuart Validation Error Banner */}
      {isConfirmed && isDeliverable === false && (
        <div className="rounded-2xl border border-rose-500/50 bg-rose-500/15 p-3.5 text-xs text-rose-200 shadow-lg">
          <div className="font-bold text-rose-300 uppercase tracking-wider text-[11px]">
            Dostawa niedostępna
          </div>
          <p className="mt-1 leading-relaxed text-stone-200">
            {confirmError}
          </p>
        </div>
      )}

      {/* General Error Notice */}
      {confirmError && isDeliverable !== false && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {confirmError}
        </div>
      )}

      {/* 5. Confirm Location Button */}
      <div className="pt-1">
        <button
          type="button"
          disabled={confirming || !customerCoords}
          onClick={handleConfirmLocation}
          className={`w-full py-3 px-5 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-xl ${
            confirming || !customerCoords
              ? 'bg-stone-800 text-stone-400'
              : !isConfirmed
              ? 'bg-[#d4af37] text-[#0c0a09] hover:bg-[#e5c349] ring-2 ring-[#d4af37]/40'
              : isDeliverable === false
              ? 'bg-rose-600/30 border border-rose-500/50 text-rose-200 hover:bg-rose-600/40'
              : 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/35'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {confirming ? (
            <span>Obliczanie trasy z serwera...</span>
          ) : !customerCoords ? (
            <span>Kliknij na mapie, aby wybrać lokalizację dostawy</span>
          ) : !isConfirmed ? (
            <span>Potwierdź lokalizację dostawy</span>
          ) : isDeliverable === false ? (
            <span>{confirmError ? `${confirmError} — Spróbuj ponownie` : 'Ponów potwierdzenie lokalizacji'}</span>
          ) : (
            <span>Lokalizacja potwierdzona ✓ (Kliknij, aby przeliczyć po zmianie)</span>
          )}
        </button>
      </div>

      {/* 6. Fullscreen Popup Modal */}
      {isPopupOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex h-[100dvh] w-full flex-col bg-[#0c0a09] p-3 sm:p-5 overflow-hidden">
            {/* Header */}
            <div className="flex flex-col gap-2.5 border-b border-white/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="text-[10px] font-bold tracking-widest text-[#d4af37] uppercase">
                  Pełnoekranowa mapa dostawy
                </span>
                <h2 className="font-serif-luxury text-lg font-bold text-white sm:text-2xl">
                  Wybierz lokalizację dostawy i trasę
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPopupOpen(false)}
                  className="rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold text-stone-300 hover:border-[#d4af37] hover:text-white transition"
                >
                  Minimalizuj mapę
                </button>
                <button
                  type="button"
                  disabled={confirming || !customerCoords}
                  onClick={handleConfirmLocation}
                  className="rounded-full bg-[#d4af37] px-5 py-1.5 text-xs font-bold text-[#0c0a09] shadow-md transition hover:bg-[#e5c349] disabled:opacity-50"
                >
                  {confirming ? 'Obliczanie...' : 'Potwierdź lokalizację'}
                </button>
              </div>
            </div>

            {/* Search bar in Fullscreen */}
            <div className="pt-3 pb-2">
              <MapSearchSection onSelectLocation={handleLocationSelect} />
            </div>

            {/* Validation Error Banner in Modal */}
            {isConfirmed && isDeliverable === false && (
              <div className="mb-2 rounded-xl border border-rose-500/50 bg-rose-500/20 p-2.5 text-xs text-rose-200">
                <strong>Dostawa niedostępna:</strong> {confirmError}
              </div>
            )}

            {/* Fullscreen Map Area */}
            <div className="flex-1 w-full min-h-0 my-1">
              <DeliveryMapView
                heightClass="h-full"
                isPopup={true}
                isPopupOpen={isPopupOpen}
                customerCoords={customerCoords}
                restCoords={restCoords}
                restaurantName={restaurantName}
                restaurantAddress={restaurantAddress}
                addressText={addressText}
                routeCoordinates={routeCoordinates}
                isDeliverable={isDeliverable}
                onLocationSelect={handleLocationSelect}
                onOpenFullscreen={null}
              />
            </div>

            {/* Fullscreen Bottom Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs">
              <div className="min-w-0 w-full space-y-0.5 max-w-xl sm:w-auto">
                <div className="text-stone-300 truncate">
                  <span className="font-semibold text-white">Adres dostawy: </span>
                  {addressText || 'Nie wybrano lokalizacji (kliknij na mapie, aby ustawić pinezkę)'}
                </div>
                <div className="hidden text-[11px] text-stone-500 sm:block">
                  Kliknij na mapie lub przeciągnij pinezkę DOSTAWA, a następnie kliknij Potwierdź tę lokalizację
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="rounded-xl bg-black/40 px-3 py-1.5 border border-white/10">
                  <span className="text-stone-400 text-[11px]">Odległość: </span>
                  <strong className="text-white">
                    {isConfirmed && routeDistanceKm > 0 ? `${routeDistanceKm} km` : 'Oczekuje'}
                  </strong>
                </div>
                <div className="rounded-xl bg-black/40 px-3 py-1.5 border border-white/10">
                  <span className="text-stone-400 text-[11px]">Czas: </span>
                  <strong className="text-emerald-400">
                    {isConfirmed && routeDurationMin > 0 ? `~${routeDurationMin} min` : 'Oczekuje'}
                  </strong>
                </div>
                <div className="rounded-xl bg-black/40 px-3 py-1.5 border border-[#d4af37]/30">
                  <span className="text-stone-400 text-[11px]">Dostawa: </span>
                  <strong className="text-[#d4af37]">
                    {isConfirmed ? (
                      isDeliverable ? (
                        formatVND(calculatedShippingFee)
                      ) : (
                        <span className="text-rose-400">{confirmError}</span>
                      )
                    ) : (
                      'Oczekuje'
                    )}
                  </strong>
                </div>
                <button
                  type="button"
                  disabled={confirming || !customerCoords}
                  onClick={handleConfirmLocation}
                  className={`w-full rounded-full px-6 py-2 text-xs font-bold shadow-lg transition sm:w-auto ${
                    isConfirmed && isDeliverable === false
                      ? 'bg-rose-600/40 border border-rose-500 text-rose-200 hover:bg-rose-600/60'
                      : 'bg-[#d4af37] text-[#0c0a09] hover:bg-[#e5c349]'
                  } disabled:opacity-50`}
                >
                  {confirming
                    ? 'Obliczanie...'
                    : isConfirmed && isDeliverable === false
                    ? 'Wybierz inną lokalizację'
                    : 'Potwierdź tę lokalizację'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
