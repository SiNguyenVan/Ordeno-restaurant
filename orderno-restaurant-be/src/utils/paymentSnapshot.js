const { BookingRepository, PaymentRepository, DeliveryRepository } = require('../repositories');

const safeParseJson = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const extractPaymentId = (properties) => {
  if (!Array.isArray(properties)) return null;
  const found = properties.find((p) => p?.name === 'PAYMENT_ID');
  return found?.value || null;
};

const fromPayUMinorUnits = (minorAmount) => {
  const num = Number(minorAmount);
  if (isNaN(num)) return 0;
  return Number((num / 100).toFixed(2));
};

const buildWebhookEventPayload = ({ booking, payment, delivery = null, webhookPayload = null }) => {
  const parsedWebhook = webhookPayload || safeParseJson(payment?.raw_webhook) || {};
  const order = parsedWebhook.order || {};
  const properties = parsedWebhook.properties || [];
  const resolvedDelivery =
    delivery || (booking?.id ? DeliveryRepository.findByBookingId(booking.id) : null);

  const totalAmount =
    order.totalAmount != null
      ? fromPayUMinorUnits(order.totalAmount)
      : payment?.amount != null
        ? fromPayUMinorUnits(payment.amount)
        : Number(booking?.estimated_budget ?? 0);

  const products = Array.isArray(order.products)
    ? order.products.map((p) => ({
        name: p.name,
        quantity: String(p.quantity),
        unitPrice: String(fromPayUMinorUnits(p.unitPrice)),
      }))
    : Array.isArray(booking?.items)
      ? booking.items.map((it) => ({
          name: it.item_name,
          quantity: String(it.quantity),
          unitPrice: String(it.unit_price),
        }))
      : [];

  return {
    booking_id: booking?.id ?? payment?.booking_id ?? null,
    booking_code: booking?.booking_code ?? null,
    booking_type: booking?.booking_type ?? null,
    booking_status: booking?.status ?? null,
    payment_status: booking?.payment_status ?? null,
    status: (order.status || payment?.status || 'PENDING').toUpperCase(),
    orderId: order.orderId || payment?.provider_order_id || null,
    extOrderId: order.extOrderId || payment?.ext_order_id || null,
    orderCreateDate: order.orderCreateDate || payment?.created_at || null,
    localReceiptDateTime: parsedWebhook.localReceiptDateTime || payment?.updated_at || null,
    description: order.description || null,
    currencyCode: order.currencyCode || payment?.currency || 'PLN',
    totalAmount: String(totalAmount),
    paymentId: extractPaymentId(properties),
    payMethod: order.payMethod || null,
    buyer:
      order.buyer ||
      (booking
        ? {
            email: booking.customer_email,
            phone: booking.customer_phone,
            firstName: booking.customer_name,
            lastName: '',
          }
        : null),
    products,
    delivery: resolvedDelivery
      ? {
          id: resolvedDelivery.id,
          provider: resolvedDelivery.provider,
          external_job_id: resolvedDelivery.external_job_id || null,
          status: resolvedDelivery.status || null,
          stuart_status: resolvedDelivery.stuart_status || resolvedDelivery.status || null,
          tracking_url: resolvedDelivery.tracking_url || null,
          courier_name: resolvedDelivery.courier_name || null,
          courier_phone: resolvedDelivery.courier_phone || null,
          pickup_address: resolvedDelivery.pickup_address || null,
          dropoff_address: resolvedDelivery.dropoff_address || null,
          error_message: resolvedDelivery.error_message || null,
          updated_at: resolvedDelivery.updated_at || null,
        }
      : null,
    delivery_status: resolvedDelivery?.stuart_status || resolvedDelivery?.status || null,
    tracking_url: resolvedDelivery?.tracking_url || null,
    stuart_tracking_url: resolvedDelivery?.tracking_url || null,
    stuart_job_id: resolvedDelivery?.external_job_id || null,
    stuart_status: resolvedDelivery?.stuart_status || resolvedDelivery?.status || null,
    courier_name: resolvedDelivery?.courier_name || null,
    courier_phone: resolvedDelivery?.courier_phone || null,
  };
};

const buildSnapshotByBookingCode = (bookingCode) => {
  if (!bookingCode) return null;
  const booking = BookingRepository.getByCode(bookingCode);
  if (!booking) return null;
  const latestPayment = PaymentRepository.findLatestByBookingId(booking.id);
  const delivery = DeliveryRepository.findByBookingId(booking.id);
  return buildWebhookEventPayload({
    booking,
    payment: latestPayment,
    delivery,
    webhookPayload: null,
  });
};

module.exports = {
  buildWebhookEventPayload,
  buildSnapshotByBookingCode,
};
