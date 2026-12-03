let runtimeNotifyUrl = '';

const setRuntimeNotifyUrl = (url) => {
  runtimeNotifyUrl = url ? String(url).trim() : '';
};

const normalizeBaseUrl = (url) => {
  if (!url) return '';
  return String(url).trim().replace(/\/+$/, '');
};

const isLocalhostUrl = (url) => {
  if (!url) return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(url).trim());
};

const getPayUConfig = () => {
  const clientId = process.env.PAYU_CLIENT_ID ? process.env.PAYU_CLIENT_ID.trim() : '';
  const clientSecret = process.env.PAYU_CLIENT_SECRET_KEY
    ? process.env.PAYU_CLIENT_SECRET_KEY.trim()
    : '';
  const posId = process.env.POS_ID ? process.env.POS_ID.trim() : '';
  const secondKey = process.env.PAYU_SECOND_KEY ? process.env.PAYU_SECOND_KEY.trim() : '';
  const baseUrl = normalizeBaseUrl(process.env.PAYU_BASE_URL);
  const frontendUrl = normalizeBaseUrl(process.env.FRONTEND_URL);

  const envRedirectUrl = normalizeBaseUrl(process.env.PAYU_REDIRECT_URL);
  const redirectUrl = envRedirectUrl || (frontendUrl ? `${frontendUrl}/payment/result` : '');

  const envNotifyUrl = process.env.PAYU_NOTIFY_URL ? process.env.PAYU_NOTIFY_URL.trim() : '';
  // Prefer an explicit public PAYU_NOTIFY_URL; if PAYU_NOTIFY_URL is empty or localhost while ngrok is active, use the ngrok webhook URL
  const notifyUrl =
    envNotifyUrl && !isLocalhostUrl(envNotifyUrl)
      ? envNotifyUrl
      : runtimeNotifyUrl || envNotifyUrl;

  return {
    clientId,
    clientSecret,
    posId,
    secondKey,
    baseUrl,
    redirectUrl,
    notifyUrl,
    frontendUrl,
  };
};

const assertPayUConfig = ({ requireSecondKey = false } = {}) => {
  const config = getPayUConfig();
  const missing = [];

  if (!config.clientId) missing.push('PAYU_CLIENT_ID');
  if (!config.clientSecret) missing.push('PAYU_CLIENT_SECRET_KEY');
  if (!config.posId) missing.push('POS_ID');
  if (!config.baseUrl) missing.push('PAYU_BASE_URL');
  if (!config.redirectUrl) missing.push('PAYU_REDIRECT_URL');
  if (requireSecondKey && !config.secondKey) missing.push('PAYU_SECOND_KEY');

  if (missing.length > 0) {
    const err = new Error(`Missing required PayU environment variables: ${missing.join(', ')}`);
    err.status = 500;
    throw err;
  }

  return config;
};

module.exports = {
  getPayUConfig,
  assertPayUConfig,
  setRuntimeNotifyUrl,
};
