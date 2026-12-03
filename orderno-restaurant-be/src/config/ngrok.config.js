const ngrok = require('@ngrok/ngrok');
const { setRuntimeNotifyUrl } = require('./payu.config');

let activeListener = null;

const startNgrokTunnel = async (port) => {
  const enabled = String(process.env.ENABLE_NGROK || '').trim().toLowerCase() === 'true';
  if (!enabled) {
    return null;
  }

  const authtoken = (process.env.NGROK_AUTHTOKEN || '').trim();
  if (!authtoken) {
    console.warn('[ngrok] ENABLE_NGROK=true nhưng thiếu NGROK_AUTHTOKEN trong .env');
    return null;
  }

  try {
    activeListener = await ngrok.forward({
      addr: Number(port),
      authtoken,
    });

    const publicUrl = activeListener.url().replace(/\/+$/, '');
    const webhookUrl = `${publicUrl}/api/payments/payu/webhook`;
    const stuartWebhookUrl = `${publicUrl}/api/payments/stuart/webhook`;

    setRuntimeNotifyUrl(webhookUrl);

    console.log(`[ngrok] Public URL        : ${publicUrl}`);
    console.log(`[ngrok] PayU Webhook URL  : ${webhookUrl}`);
    console.log(`[ngrok] Stuart Webhook URL: ${stuartWebhookUrl}`);

    return { publicUrl, webhookUrl };
  } catch (err) {
    console.error('[ngrok] Không thể khởi tạo ngrok tunnel:', err.message);
    return null;
  }
};

const stopNgrokTunnel = async () => {
  if (!activeListener) return;
  try {
    await activeListener.close();
    activeListener = null;
    console.log('[ngrok] Đã đóng tunnel.');
  } catch (err) {
    console.warn('[ngrok] Lỗi khi đóng tunnel:', err.message);
  }
};

module.exports = {
  startNgrokTunnel,
  stopNgrokTunnel,
};
