const normalizeBaseUrl = (url) => {
  if (!url) return '';
  return String(url).trim().replace(/\/+$/, '');
};

const getStuartConfig = () => {
  const apiUrl = normalizeBaseUrl(process.env.STUART_API_URL);
  const clientId = process.env.STUART_CLIENT_ID ? process.env.STUART_CLIENT_ID.trim() : '';
  const clientSecret = process.env.STUART_CLIENT_SECRET
    ? process.env.STUART_CLIENT_SECRET.trim()
    : '';

  return {
    apiUrl,
    clientId,
    clientSecret,
  };
};

const assertStuartConfig = () => {
  const config = getStuartConfig();
  const missing = [];

  if (!config.apiUrl) missing.push('STUART_API_URL');
  if (!config.clientId) missing.push('STUART_CLIENT_ID');
  if (!config.clientSecret) missing.push('STUART_CLIENT_SECRET');

  if (missing.length > 0) {
    const err = new Error(`Missing required Stuart environment variables: ${missing.join(', ')}`);
    err.status = 500;
    throw err;
  }

  return config;
};

module.exports = {
  getStuartConfig,
  assertStuartConfig,
};
