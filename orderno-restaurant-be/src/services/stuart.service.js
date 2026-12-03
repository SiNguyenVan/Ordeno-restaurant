const axios = require('axios');
const { assertStuartConfig } = require('../config/stuart.config');
const {
  TRANSPORT_TYPE,
  TRANSPORT_TYPE_VALUES,
  isValidTransportType,
} = require('../enums/transportType.enum');
const HttpError = require('../utils/HttpError');

let cachedToken = null;
let tokenExpiresAt = 0;
const reverseGeocodeCache = new Map();

const parseLocationCoords = (rawLocation) => {
  if (!rawLocation) return null;
  try {
    const parsed = typeof rawLocation === 'string' ? JSON.parse(rawLocation) : rawLocation;
    if (parsed && parsed.lat != null && parsed.lng != null) {
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      if (!isNaN(lat) && !isNaN(lng)) {
        return { lat, lng };
      }
    }
  } catch {
    return null;
  }
  return null;
};

const resolveAddressFromCoords = async ({ lat, lng }) => {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (isNaN(numLat) || isNaN(numLng)) {
    throw new HttpError(400, 'Invalid restaurant location coordinates (lat, lng)');
  }

  const cacheKey = `${numLat.toFixed(6)},${numLng.toFixed(6)}`;
  if (reverseGeocodeCache.has(cacheKey)) {
    return reverseGeocodeCache.get(cacheKey);
  }

  try {
    const res = await axios.get('https://nominatim.openstreetmap.org/reverse', {
      params: {
        format: 'json',
        lat: numLat,
        lon: numLng,
        zoom: 18,
        addressdetails: 1,
      },
      headers: {
        'User-Agent': 'OrdenoRestaurant/1.0',
        'Accept-Language': 'en',
      },
      timeout: 10000,
    });

    const addrObj = res.data?.address || {};
    const street = [addrObj.road, addrObj.house_number].filter(Boolean).join(' ');
    const city = addrObj.city || addrObj.town || addrObj.village || '';
    const postcode = addrObj.postcode || '';
    const country = addrObj.country || '';

    const formatted =
      street && city
        ? [street, [postcode, city].filter(Boolean).join(' '), country].filter(Boolean).join(', ')
        : res.data?.display_name || '';

    if (!formatted) {
      throw new HttpError(400, `Could not resolve street address for coordinates (${numLat}, ${numLng})`);
    }

    reverseGeocodeCache.set(cacheKey, formatted);
    return formatted;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(502, `Failed to reverse-geocode restaurant coordinates: ${err.message}`);
  }
};

const getAccessToken = async ({ forceRefresh = false } = {}) => {
  const config = assertStuartConfig();
  const now = Date.now();

  if (!forceRefresh && cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }

  const formBody = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: 'api',
  });

  try {
    const res = await axios.post(`${config.apiUrl}/oauth/token`, formBody.toString(), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 15000,
    });

    const accessToken = res.data?.access_token;
    const expiresIn = Number(res.data?.expires_in) || 3600;

    if (!accessToken) {
      throw new HttpError(502, 'Stuart OAuth response did not include an access_token');
    }

    cachedToken = accessToken;
    tokenExpiresAt = now + Math.max(expiresIn - 60, 30) * 1000;
    return cachedToken;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    const detail = err.response?.data || err.message;
    throw new HttpError(502, 'Failed to authenticate with Stuart OAuth', detail);
  }
};

const extractDeliveryAddress = (specialRequests = '') => {
  if (!specialRequests || typeof specialRequests !== 'string') return '';
  const match = specialRequests.match(/Delivery Address:\s*([^|]+)/i);
  if (match && match[1]) {
    return match[1].trim();
  }
  return specialRequests.trim();
};

const extractDeliveryCoords = (specialRequests = '') => {
  if (!specialRequests || typeof specialRequests !== 'string') return null;
  const match = specialRequests.match(/GPS:\s*\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/i);
  if (match && match[1] && match[2]) {
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
  }
  return null;
};

const extractDeliveryNote = (specialRequests = '') => {
  if (!specialRequests || typeof specialRequests !== 'string') return '';
  const match = specialRequests.match(/Note:\s*([^|]+)/i);
  return match && match[1] ? match[1].trim() : '';
};

const splitName = (fullName = '') => {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstname: 'Customer', lastname: 'Guest' };
  if (parts.length === 1) return { firstname: parts[0], lastname: 'Guest' };
  return {
    firstname: parts[0],
    lastname: parts.slice(1).join(' '),
  };
};

const validateTransportType = (transportType) => {
  const cleaned =
    transportType !== undefined && transportType !== null
      ? String(transportType).trim().toLowerCase()
      : '';
  if (!isValidTransportType(cleaned)) {
    throw new HttpError(
      400,
      `Invalid or missing transport_type. Allowed values: ${TRANSPORT_TYPE_VALUES.join(', ')}`
    );
  }
  return cleaned;
};

const createDeliveryJob = async ({
  booking,
  restaurantInfo = {},
  transportType,
}) => {
  const config = assertStuartConfig();
  const token = await getAccessToken();
  const resolvedTransportType = validateTransportType(
    transportType !== undefined ? transportType : booking?.transport_type
  );

  const pickupCoords = parseLocationCoords(restaurantInfo.location);
  if (!pickupCoords) {
    throw new HttpError(400, 'Restaurant GPS location (lat, lng) is not configured in settings');
  }

  const pickupAddress = await resolveAddressFromCoords(pickupCoords);
  const dropoffCoords = extractDeliveryCoords(booking.special_requests);
  const dropoffAddress = dropoffCoords
    ? await resolveAddressFromCoords(dropoffCoords)
    : extractDeliveryAddress(booking.special_requests);

  if (!dropoffAddress) {
    throw new HttpError(400, `Booking ${booking.booking_code} is missing a delivery dropoff address`);
  }

  const { firstname, lastname } = splitName(booking.customer_name);
  const deliveryNote = extractDeliveryNote(booking.special_requests);

  const itemsSummary = Array.isArray(booking.items)
    ? booking.items.map((it) => `${it.quantity}x ${it.item_name}`).join(', ')
    : '';

  const stuartOrderId = 'ORD' + String(Date.now());

  const payload = {
    job: {
      assignment_code: stuartOrderId,
      transport_type: resolvedTransportType,
      pickups: [
        {
          address: pickupAddress,
          coordinates: {
            lat: pickupCoords.lat,
            long: pickupCoords.lng,
          },
          comment: `Pickup order ${booking.booking_code}`,
          contact: {
            firstname: restaurantInfo.restaurant_name,
            lastname: 'Kitchen',
            phone: restaurantInfo.restaurant_hotline
              ? String(restaurantInfo.restaurant_hotline).replace(/\s+/g, '')
              : restaurantInfo.restaurant_hotline,
            email: restaurantInfo.restaurant_email,
            company: restaurantInfo.restaurant_name,
          },
        },
      ],
      dropoffs: [
        {
          package_description: itemsSummary
            ? `Order ${booking.booking_code}: ${itemsSummary}`.slice(0, 250)
            : `Order ${booking.booking_code}`,
          client_reference: stuartOrderId,
          address: dropoffAddress,
          ...(dropoffCoords
            ? {
                coordinates: {
                  lat: dropoffCoords.lat,
                  long: dropoffCoords.lng,
                },
              }
            : {}),
          ...(deliveryNote ? { comment: deliveryNote } : {}),
          contact: {
            firstname,
            lastname,
            phone: booking.customer_phone
              ? String(booking.customer_phone).replace(/\s+/g, '')
              : booking.customer_phone,
            ...(booking.customer_email ? { email: booking.customer_email } : {}),
          },
        },
      ],
    },
  };

  try {
    const res = await axios.post(`${config.apiUrl}/v2/jobs`, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    });

    const data = res.data || {};
    const firstDelivery = Array.isArray(data.deliveries) ? data.deliveries[0] : null;

    return {
      externalJobId: data.id ? String(data.id) : null,
      status: data.status ? String(data.status).toUpperCase() : 'DISPATCHED',
      trackingUrl: firstDelivery?.tracking_url || data.tracking_url || null,
      pickupAddress,
      dropoffAddress,
      raw: data,
    };
  } catch (err) {
    const detail = err.response?.data || err.message;
    const message =
      err.response?.data?.message ||
      (typeof err.response?.data === 'object'
        ? JSON.stringify(err.response.data)
        : err.message);
    throw new HttpError(502, `Stuart API create job failed: ${message}`, detail);
  }
};

const validateAddress = async ({ address, type = 'delivering', phone = '' }) => {
  const config = assertStuartConfig();
  const cleanAddress = address ? String(address).trim() : '';
  const cleanPhone = phone ? String(phone).trim() : '';
  if (!cleanAddress) {
    return { valid: false, message: 'Delivery address is required', raw: null };
  }

  const token = await getAccessToken();
  console.log('[Stuart Address Validation] Validating address:', cleanAddress, 'Type:', type);
  try {
    const res = await axios.get(`${config.apiUrl}/v2/addresses/validate`, {
      params: {
        address: cleanAddress,
        type,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
      timeout: 15000,
    });

    const isSuccess = Boolean(res.data?.success);
    return {
      valid: isSuccess,
      message: isSuccess ? 'Address is valid for Stuart delivery' : 'Address is not deliverable by Stuart',
      raw: res.data,
    };
  } catch (err) {
    const data = err.response?.data;
    const message = data?.message || data?.error || err.message;
    if (err.response && err.response.status >= 400 && err.response.status < 500) {
      return { valid: false, message, raw: data };
    }
    throw new HttpError(502, `Stuart address validation failed: ${message}`, data);
  }
};

const getJobPricing = async ({
  pickupLocation,
  dropoffLocation = null,
  dropoffAddress = '',
  pickupPhone = '',
  dropoffPhone = '',
  transportType,
}) => {
  const config = assertStuartConfig();
  const pickupCoords = parseLocationCoords(pickupLocation);
  const dropoffCoords = parseLocationCoords(dropoffLocation);
  const cleanPickupPhone = pickupPhone ? String(pickupPhone).trim() : '';
  const cleanDropoffPhone = dropoffPhone ? String(dropoffPhone).trim() : '';
  const resolvedTransportType = validateTransportType(transportType);

  if (!pickupCoords) {
    throw new HttpError(400, 'Restaurant GPS location (lat, lng) is not configured in settings');
  }

  const resolvedPickupAddress = await resolveAddressFromCoords(pickupCoords);
  const explicitDropoff = dropoffAddress ? String(dropoffAddress).trim() : '';
  const resolvedDropoffAddress = explicitDropoff
    ? explicitDropoff
    : dropoffCoords
      ? await resolveAddressFromCoords(dropoffCoords)
      : '';

  if (!resolvedDropoffAddress) {
    throw new HttpError(400, 'Delivery dropoff location is required');
  }

  const token = await getAccessToken();

  try {
    const res = await axios.post(
      `${config.apiUrl}/v2/jobs/pricing`,
      {
        job: {
          transport_type: resolvedTransportType,
          pickups: [
            {
              address: resolvedPickupAddress,
              coordinates: {
                lat: pickupCoords.lat,
                long: pickupCoords.lng,
              },
              ...(cleanPickupPhone ? { contact: { phone: cleanPickupPhone } } : {}),
            },
          ],
          dropoffs: [
            {
              address: resolvedDropoffAddress,
              ...(dropoffCoords
                ? {
                    coordinates: {
                      lat: dropoffCoords.lat,
                      long: dropoffCoords.lng,
                    },
                  }
                : {}),
              ...(cleanDropoffPhone ? { contact: { phone: cleanDropoffPhone } } : {}),
            },
          ],
        },
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

    const rawAmount = Number(res.data?.amount_with_tax ?? res.data?.amount);
    if (!Number.isFinite(rawAmount)) {
      throw new HttpError(502, 'Invalid pricing amount returned from Stuart', res.data);
    }
    const shippingFee = Number(rawAmount.toFixed(2));

    return {
      valid: true,
      amount: shippingFee,
      amount_excl_tax: Number(res.data?.amount),
      shipping_fee: shippingFee,
      currency: res.data?.currency,
      raw: res.data,
    };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    const data = err.response?.data;
    const message = data?.message || data?.error || err.message;
    if (err.response && err.response.status >= 400 && err.response.status < 500) {
      return { valid: false, amount: null, currency: null, message, raw: data };
    }
    throw new HttpError(502, `Stuart pricing request failed: ${message}`, data);
  }
};

const validateAndPriceDelivery = async ({
  pickupLocation,
  dropoffLocation = null,
  dropoffAddress = '',
  pickupPhone = '',
  dropoffPhone = '',
  transportType,
}) => {
  const dropoffCoords = parseLocationCoords(dropoffLocation);
  const explicitDropoff = dropoffAddress ? String(dropoffAddress).trim() : '';
  const targetDropoffAddress = explicitDropoff
    ? explicitDropoff
    : dropoffCoords
      ? await resolveAddressFromCoords(dropoffCoords)
      : '';

  const addrCheck = await validateAddress({
    address: targetDropoffAddress,
    type: 'delivering',
    phone: dropoffPhone || pickupPhone,
  });
  if (!addrCheck.valid) {
    return {
      valid: false,
      shippingFee: null,
      currency: null,
      message: addrCheck.message,
      raw: addrCheck.raw,
    };
  }

  const pricing = await getJobPricing({
    pickupLocation,
    dropoffLocation: dropoffCoords,
    dropoffAddress: targetDropoffAddress,
    pickupPhone,
    dropoffPhone,
    transportType,
  });
  if (!pricing.valid) {
    return {
      valid: false,
      shippingFee: null,
      currency: null,
      message: pricing.message,
      raw: pricing.raw,
    };
  }

  return {
    valid: true,
    shippingFee: pricing.amount,
    currency: pricing.currency,
    message: 'Delivery location validated by Stuart',
    raw: pricing.raw,
  };
};

const getJob = async (jobId) => {
  const config = assertStuartConfig();
  const token = await getAccessToken();

  try {
    const res = await axios.get(`${config.apiUrl}/v2/jobs/${encodeURIComponent(jobId)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      timeout: 15000,
    });
    return res.data;
  } catch (err) {
    const detail = err.response?.data || err.message;
    throw new HttpError(502, 'Failed to retrieve Stuart delivery job', detail);
  }
};

module.exports = {
  TRANSPORT_TYPE,
  TRANSPORT_TYPE_VALUES,
  validateTransportType,
  getAccessToken,
  parseLocationCoords,
  resolveAddressFromCoords,
  extractDeliveryAddress,
  extractDeliveryCoords,
  validateAddress,
  getJobPricing,
  validateAndPriceDelivery,
  createDeliveryJob,
  getJob,
};
