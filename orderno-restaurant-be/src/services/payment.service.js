const { BookingRepository, PaymentRepository, DeliveryRepository } = require('../repositories');
const PayUService = require('./payu.service');
const StuartService = require('./stuart.service');
const PaymentSSE = require('../utils/paymentSSE');
const { enqueueStuartDelivery } = require('../queues/stuartDelivery.queue');
const HttpError = require('../utils/HttpError');

const TERMINAL_STUART_STATUSES = new Set([
  'delivered',
  'finished',
  'canceled',
  'cancelled',
  'expired',
]);
const lastStuartSyncAt = new Map();

const syncDeliveryFromStuartIfNeeded = async (booking, delivery) => {
  if (!booking || !delivery || !delivery.external_job_id) return delivery;

  const currentSt = String(delivery.stuart_status || delivery.status || '').toLowerCase();
  if (TERMINAL_STUART_STATUSES.has(currentSt)) {
    return delivery;
  }

  const now = Date.now();
  const lastSync = lastStuartSyncAt.get(delivery.external_job_id) || 0;
  if (now - lastSync < 10000) {
    return delivery;
  }
  lastStuartSyncAt.set(delivery.external_job_id, now);

  try {
    const jobData = await StuartService.getJob(delivery.external_job_id);
    if (!jobData) return delivery;
    const firstDelivery = Array.isArray(jobData.deliveries) ? jobData.deliveries[0] : null;
    const trackingUrl =
      firstDelivery?.tracking_url || jobData.tracking_url || delivery.tracking_url || null;
    const nextStatus = jobData.status
      ? String(jobData.status).toUpperCase()
      : delivery.status || 'DISPATCHED';

    return DeliveryRepository.markDispatched({
      booking_id: booking.id,
      external_job_id: delivery.external_job_id,
      status: nextStatus,
      tracking_url: trackingUrl,
      raw_response: jobData,
    });
  } catch {
    return delivery;
  }
};

const normalizeClientIp = (rawIp) => {
  if (!rawIp || typeof rawIp !== 'string') return '127.0.0.1';
  const first = rawIp.split(',')[0].trim();
  if (first === '::1' || first === '::ffff:127.0.0.1') return '127.0.0.1';
  return first.replace(/^::ffff:/, '') || '127.0.0.1';
};

const buildWebhookEventPayload = ({ booking, payment, delivery = null, webhookPayload = null }) =>
  PaymentSSE.buildStreamPayload({ booking, payment, delivery, webhookPayload });

const PaymentService = {
  createPayUOrder: async ({ bookingId, shippingFee = 0, customerIp }) => {
    const booking = BookingRepository.getById(bookingId);
    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    if (booking.payment_status === 'PAID') {
      throw new HttpError(400, 'This booking has already been paid');
    }

    const extOrderId = `${booking.booking_code}-${Date.now()}`;
    const clientIp = normalizeClientIp(customerIp);
    const resolvedShippingFee =
      booking.shipping_fee !== undefined && booking.shipping_fee !== null
        ? Number(booking.shipping_fee)
        : Number(shippingFee);

    const payuResult = await PayUService.createOrder({
      booking,
      extOrderId,
      customerIp: clientIp,
      shippingFee: resolvedShippingFee,
    });

    const payment = PaymentRepository.create({
      booking_id: booking.id,
      provider: 'PAYU',
      provider_order_id: payuResult.orderId,
      ext_order_id: payuResult.extOrderId,
      amount: payuResult.totalAmount,
      currency: payuResult.currencyCode,
      status: 'PENDING',
      redirect_url: payuResult.redirectUri,
    });

    return {
      payment_id: payment.id,
      booking_id: booking.id,
      booking_code: booking.booking_code,
      orderId: payuResult.orderId,
      extOrderId: payuResult.extOrderId,
      redirectUri: payuResult.redirectUri,
      amount: payuResult.totalAmount,
      currency: payuResult.currencyCode,
    };
  },

  handlePayUWebhook: async ({ rawBody, signatureHeader, payload }) => {
    const verification = PayUService.verifyWebhookSignature(rawBody, signatureHeader);
    if (!verification.valid) {
      console.warn('[PayU Webhook] Signature verification FAILED:', verification.reason);
      throw new HttpError(401, `Invalid PayU webhook signature: ${verification.reason}`);
    }

    console.log(`[PayU Webhook] Signature VERIFIED (${verification.algorithm})`);
    console.log('[PayU Webhook] Body:', JSON.stringify(payload, null, 2));

    const order = payload?.order;
    if (!order || (!order.extOrderId && !order.orderId)) {
      throw new HttpError(400, 'Invalid PayU webhook payload: missing order reference');
    }

    let payment = order.extOrderId
      ? PaymentRepository.findByExtOrderId(order.extOrderId)
      : null;

    if (!payment && order.orderId) {
      payment = PaymentRepository.findByProviderOrderId(order.orderId);
    }

    if (!payment) {
      throw new HttpError(404, 'Payment record not found for PayU notification');
    }

    const updatedPayment = PaymentRepository.applyWebhookUpdate({
      paymentId: payment.id,
      providerOrderId: order.orderId,
      payuStatus: order.status,
      rawWebhook: rawBody,
    });

    const updatedBooking = BookingRepository.getById(updatedPayment.booking_id);
    if (updatedBooking?.booking_code) {
      const eventPayload = buildWebhookEventPayload({
        booking: updatedBooking,
        payment: updatedPayment,
        webhookPayload: payload,
      });
      PaymentSSE.publish(updatedBooking.booking_code, eventPayload);
    }

    // Enqueue Stuart delivery job via Redis when PayU payment is COMPLETED for a DELIVERY booking
    if (
      (order.status || '').toUpperCase() === 'COMPLETED' &&
      updatedBooking?.booking_type === 'DELIVERY'
    ) {
      try {
        await enqueueStuartDelivery(updatedBooking);
      } catch (queueErr) {
        console.error(
          `[Stuart Queue] Failed to enqueue delivery job for ${updatedBooking.booking_code}:`,
          queueErr.message
        );
      }
    }

    return {
      payment_id: updatedPayment.id,
      booking_id: updatedPayment.booking_id,
      ext_order_id: updatedPayment.ext_order_id,
      provider_order_id: updatedPayment.provider_order_id,
      status: updatedPayment.status,
    };
  },

  getWebhookSnapshotByBookingCode: async (bookingCode) => {
    const booking = BookingRepository.getByCode(bookingCode);
    if (!booking) return null;

    const latestPayment = PaymentRepository.findLatestByBookingId(booking.id);
    let delivery = DeliveryRepository.findByBookingId(booking.id);
    if (delivery) {
      delivery = await syncDeliveryFromStuartIfNeeded(booking, delivery);
    }

    return buildWebhookEventPayload({
      booking,
      payment: latestPayment,
      delivery,
      webhookPayload: null,
    });
  },

  getPaymentStatusByBookingCode: async (bookingCode) => {
    const booking = BookingRepository.getByCode(bookingCode);
    if (!booking) {
      throw new HttpError(404, `Booking '${bookingCode}' not found`);
    }

    const latestPayment = PaymentRepository.findLatestByBookingId(booking.id);
    let delivery = DeliveryRepository.findByBookingId(booking.id);
    if (delivery) {
      delivery = await syncDeliveryFromStuartIfNeeded(booking, delivery);
    }

    const streamSnapshot = buildWebhookEventPayload({
      booking,
      payment: latestPayment,
      delivery,
      webhookPayload: null,
    });

    return {
      ...streamSnapshot,
      payment_method: booking.payment_method,
      latest_payment: latestPayment
        ? {
            id: latestPayment.id,
            provider: latestPayment.provider,
            provider_order_id: latestPayment.provider_order_id,
            ext_order_id: latestPayment.ext_order_id,
            amount: latestPayment.amount,
            currency: latestPayment.currency,
            status: latestPayment.status,
            updated_at: latestPayment.updated_at,
          }
        : null,
    };
  },

  handleStuartWebhook: async (payload = {}) => {
    const data = payload?.data || payload || {};
    const firstDelivery = Array.isArray(data.deliveries) ? data.deliveries[0] : null;

    const externalJobId =
      data.job?.id || (payload.event === 'job' ? data.id : null) || data.job_id || null;
    const stuartStatus = firstDelivery?.status || data.status || payload.type || null;
    const trackingUrl = firstDelivery?.tracking_url || data.tracking_url || null;

    const bookingCode =
      firstDelivery?.client_reference ||
      data.client_reference ||
      data.assignment_code ||
      data.job?.assignment_code ||
      null;

    let booking = bookingCode ? BookingRepository.getByCode(bookingCode) : null;
    if (!booking && externalJobId) {
      const existingDelivery = DeliveryRepository.findByExternalJobId(externalJobId);
      if (existingDelivery?.booking_id) {
        booking = BookingRepository.getById(existingDelivery.booking_id);
      }
    }

    if (!booking) {
      return { ignored: true, message: 'Matching delivery booking not found' };
    }

    const updatedDelivery = DeliveryRepository.markDispatched({
      booking_id: booking.id,
      external_job_id: externalJobId,
      status: stuartStatus ? String(stuartStatus).toUpperCase() : 'DISPATCHED',
      tracking_url: trackingUrl,
      raw_response: data,
    });

    const latestPayment = PaymentRepository.findLatestByBookingId(booking.id);
    const eventPayload = buildWebhookEventPayload({
      booking,
      payment: latestPayment,
      delivery: updatedDelivery,
    });
    PaymentSSE.publish(booking.booking_code, eventPayload);

    return {
      booking_id: booking.id,
      booking_code: booking.booking_code,
      external_job_id: updatedDelivery?.external_job_id || null,
      status: updatedDelivery?.status || null,
      tracking_url: updatedDelivery?.tracking_url || null,
    };
  },
};

module.exports = PaymentService;
