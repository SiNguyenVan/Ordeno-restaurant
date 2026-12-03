const getRedisConnectionOptions = () => {
  const host = process.env.REDIS_HOST ? process.env.REDIS_HOST.trim() : '';
  const portRaw = process.env.REDIS_PORT ? process.env.REDIS_PORT.trim() : '';
  const password = process.env.REDIS_PASSWORD ? process.env.REDIS_PASSWORD.trim() : undefined;

  const missing = [];
  if (!host) missing.push('REDIS_HOST');
  if (!portRaw || isNaN(Number(portRaw))) missing.push('REDIS_PORT');

  if (missing.length > 0) {
    const err = new Error(`Missing required Redis environment variables: ${missing.join(', ')}`);
    err.status = 500;
    throw err;
  }

  return {
    host,
    port: Number(portRaw),
    ...(password ? { password } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
};

module.exports = {
  getRedisConnectionOptions,
};
