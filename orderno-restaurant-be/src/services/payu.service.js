const axios = require('axios');
const crypto = require('crypto');
const { assertPayUConfig } = require('../config/payu.config');
const HttpError = require('../utils/HttpError');

let cachedToken = null;
let tokenExpiresAt = 0;

const getAccessToken = async ({ forceRefresh = false } = {}) => {
  const config = assertPayUConfig();
  const now = Date.now();

  if (!forceRefresh && cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }

  const formBody = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });

  try {
    const res = await axios.post(
      `${config.baseUrl}/pl/standard/user/oauth/authorize`,
      formBody.toString(),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 15000,
      }
    );

    const accessToken = res.data?.access_token;
    const expiresIn = Number(res.data?.expires_in);

    if (!accessToken) {
      throw new HttpError(502, 'PayU OAuth response did not include an access_token');
    }

    cachedToken = accessToken;
    tokenExpiresAt = now + Math.max(expiresIn - 60, 30) * 1000;
    return cachedToken;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    const detail = err.response?.data || err.message;
    throw new HttpError(502, 'Failed to authenticate with PayU OAuth', detail);
  }
};

const retrievePaymentMethods = async () => {
  const config = assertPayUConfig();
  const token = await getAccessToken();

  try {
    const res = await axios.get(`${config.baseUrl}/api/v2_1/payment-methods`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      timeout: 15000,
    });
    return res.data;
  } catch (err) {
    const detail = err.response?.data || err.message;
    throw new HttpError(502, 'Failed to retrieve PayU payment methods', detail);
  }
};

const toPayUAmount = (amount) => Math.max(0, Math.round((Number(amount) || 0) * 100));

const buildOrderProducts = (booking, shippingFee = 0) => {
  const products = [];

  if (Array.isArray(booking.items) && booking.items.length > 0) {
    for (const item of booking.items) {
      const unitPrice = toPayUAmount(item.unit_price);
      const quantity = Math.max(1, Number(item.quantity) || 1);
      if (unitPrice > 0) {
        products.push({
          name: item.item_name || `Menu Item #${item.menu_item_id}`,
          unitPrice: String(unitPrice),
          quantity: String(quantity),
        });
      }
    }
  }

  const roomSurcharge = toPayUAmount(booking.room_surcharge_total);
  if (roomSurcharge > 0) {
    products.push({
      name: booking.space_display_name
        ? `Room Surcharge (${booking.space_display_name})`
        : 'Room Surcharge',
      unitPrice: String(roomSurcharge),
      quantity: '1',
    });
  }

  const normalizedShipping = toPayUAmount(shippingFee);
  if (booking.booking_type === 'DELIVERY' && normalizedShipping > 0) {
    products.push({
      name: 'Delivery Shipping Fee',
      unitPrice: String(normalizedShipping),
      quantity: '1',
    });
  }

  if (products.length === 0) {
    const fallbackAmount = toPayUAmount(booking.estimated_budget);
    if (fallbackAmount > 0) {
      products.push({
        name: `Orderno Reservation #${booking.booking_code}`,
        unitPrice: String(fallbackAmount),
        quantity: '1',
      });
    }
  }

  const totalAmount = products.reduce(
    (sum, p) => sum + Number(p.unitPrice) * Number(p.quantity),
    0
  );

  return { products, totalAmount };
};

const splitCustomerName = (fullName = '') => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Guest', lastName: 'Customer' };
  if (parts.length === 1) return { firstName: parts[0], lastName: 'Customer' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
};

const buildContinueUrl = (baseRedirectUrl, bookingCode) => {
  if (!baseRedirectUrl) return '';
  const separator = baseRedirectUrl.includes('?') ? '&' : '?';
  return `${baseRedirectUrl}${separator}code=${encodeURIComponent(bookingCode)}`;
};

const createOrder = async ({
  booking,
  extOrderId,
  customerIp = '127.0.0.1',
  shippingFee = 0,
  notifyUrl,
  continueUrl,
  currencyCode = 'PLN',
}) => {
  const config = assertPayUConfig();
  const token = await getAccessToken();

  const { products, totalAmount } = buildOrderProducts(booking, shippingFee);
  if (totalAmount <= 0) {
    throw new HttpError(400, 'Order total amount must be greater than 0 to pay with PayU');
  }

  const { firstName, lastName } = splitCustomerName(booking.customer_name);

  const payload = {
    customerIp: customerIp || '127.0.0.1',
    merchantPosId: config.posId,
    description: `Orderno Restaurant - ${booking.booking_code}`,
    currencyCode,
    totalAmount: String(totalAmount),
    extOrderId,
    continueUrl: continueUrl || buildContinueUrl(config.redirectUrl, booking.booking_code),
    buyer: {
      ...(booking.customer_email ? { email: booking.customer_email } : {}),
      phone: booking.customer_phone ?? '',
      firstName,
      lastName,
      language: 'en',
    },
    products,
  };

  const resolvedNotifyUrl = notifyUrl || config.notifyUrl;
  if (resolvedNotifyUrl) {
    payload.notifyUrl = resolvedNotifyUrl;
  }

  try {
    const res = await axios.post(`${config.baseUrl}/api/v2_1/orders`, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
      timeout: 15000,
    });

    const data = res.data || {};
    const statusCode = data.status?.statusCode;
    const redirectUri = data.redirectUri || res.headers?.location;

    if (statusCode !== 'SUCCESS' || !redirectUri) {
      throw new HttpError(502, 'PayU did not return a valid redirectUri', data);
    }

    return {
      orderId: data.orderId,
      extOrderId: data.extOrderId || extOrderId,
      redirectUri,
      totalAmount,
      currencyCode,
      raw: data,
    };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    const detail = err.response?.data || err.message;
    throw new HttpError(502, 'Failed to create PayU payment order', detail);
  }
};

const retrieveOrder = async (payuOrderId) => {
  const config = assertPayUConfig();
  const token = await getAccessToken();

  try {
    const res = await axios.get(
      `${config.baseUrl}/api/v2_1/orders/${encodeURIComponent(payuOrderId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        timeout: 15000,
      }
    );
    return res.data;
  } catch (err) {
    const detail = err.response?.data || err.message;
    throw new HttpError(502, 'Failed to retrieve PayU order details', detail);
  }
};

const parseSignatureHeader = (signatureHeader) => {
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return null;
  }

  const parsed = {};
  for (const part of signatureHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim().toLowerCase();
    const value = part.slice(eqIndex + 1).trim();
    if (key) parsed[key] = value;
  }
  return parsed;
};

const verifyWebhookSignature = (rawBody, signatureHeader) => {
  if (typeof rawBody !== 'string' || rawBody.length === 0) {
    return { valid: false, reason: 'Missing raw request body' };
  }

  const parsed = parseSignatureHeader(signatureHeader);
  if (!parsed || !parsed.signature) {
    return { valid: false, reason: 'Missing or malformed OpenPayu-Signature header' };
  }

  const algorithmKey = (parsed.algorithm || 'MD5').toUpperCase();

  const { secondKey } = assertPayUConfig({ requireSecondKey: true });

  const expectedSignature = crypto
    .createHash('md5')
    .update(rawBody + secondKey, 'utf8')
    .digest('hex')
    .toLowerCase();

  const receivedSignature = parsed.signature.toLowerCase();

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const receivedBuf = Buffer.from(receivedSignature, 'utf8');

  if (expectedBuf.length !== receivedBuf.length) {
    return { valid: false, algorithm: algorithmKey, reason: 'Signature length mismatch' };
  }

  const isValid = crypto.timingSafeEqual(expectedBuf, receivedBuf);
  return {
    valid: isValid,
    algorithm: algorithmKey,
    reason: isValid ? null : 'Signature mismatch',
  };
};

module.exports = {
  getAccessToken,
  retrievePaymentMethods,
  createOrder,
  retrieveOrder,
  parseSignatureHeader,
  verifyWebhookSignature,
};
