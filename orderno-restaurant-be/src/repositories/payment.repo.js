const { db } = require('../database/db');

const mapPayUStatusToBookingPaymentStatus = (payuStatus) => {
  switch ((payuStatus || '').toUpperCase()) {
    case 'COMPLETED':
      return 'PAID';
    case 'CANCELED':
      return 'FAILED';
    case 'PENDING':
    case 'WAITING_FOR_CONFIRMATION':
    case 'NEW':
      return 'PENDING';
    default:
      return null;
  }
};

const PaymentRepository = {
  create: ({
    booking_id,
    provider = 'PAYU',
    provider_order_id = null,
    ext_order_id,
    amount,
    currency = 'PLN',
    status = 'PENDING',
    redirect_url = null,
  }) => {
    const createTx = db.transaction(() => {
      const result = db
        .prepare(`
          INSERT INTO payments (
            booking_id, provider, provider_order_id, ext_order_id,
            amount, currency, status, redirect_url,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `)
        .run(
          Number(booking_id),
          provider,
          provider_order_id,
          ext_order_id,
          Math.round(Number(amount)),
          currency,
          status,
          redirect_url
        );

      db.prepare(`
        UPDATE bookings
        SET payment_method = ?,
            payment_status = CASE WHEN payment_status = 'PAID' THEN 'PAID' ELSE 'PENDING' END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(provider, Number(booking_id));

      return result.lastInsertRowid;
    });

    const paymentId = createTx();
    return PaymentRepository.findById(paymentId);
  },

  findById: (id) => {
    return db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(id)) || null;
  },

  findByExtOrderId: (extOrderId) => {
    return (
      db.prepare('SELECT * FROM payments WHERE ext_order_id = ?').get(extOrderId) || null
    );
  },

  findByProviderOrderId: (providerOrderId) => {
    return (
      db
        .prepare('SELECT * FROM payments WHERE provider_order_id = ?')
        .get(providerOrderId) || null
    );
  },

  findLatestByBookingId: (bookingId) => {
    return (
      db
        .prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY id DESC LIMIT 1')
        .get(Number(bookingId)) || null
    );
  },

  applyWebhookUpdate: ({ paymentId, providerOrderId, payuStatus, rawWebhook }) => {
    const updateTx = db.transaction(() => {
      const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(paymentId));
      if (!payment) return null;

      const normalizedStatus = (payuStatus || '').toUpperCase();
      const rawWebhookText =
        typeof rawWebhook === 'string' ? rawWebhook : JSON.stringify(rawWebhook || {});

      // Idempotency: if payment is already COMPLETED, do not downgrade its status
      const nextPaymentStatus =
        payment.status === 'COMPLETED' && normalizedStatus !== 'COMPLETED'
          ? 'COMPLETED'
          : normalizedStatus || payment.status;

      db.prepare(`
        UPDATE payments
        SET status = ?,
            provider_order_id = COALESCE(?, provider_order_id),
            raw_webhook = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(nextPaymentStatus, providerOrderId || null, rawWebhookText, payment.id);

      const mappedBookingPaymentStatus = mapPayUStatusToBookingPaymentStatus(nextPaymentStatus);

      if (mappedBookingPaymentStatus) {
        const booking = db
          .prepare('SELECT id, status, payment_status FROM bookings WHERE id = ?')
          .get(payment.booking_id);

        if (booking) {
          // Never downgrade an already PAID booking
          const nextBookingPaymentStatus =
            booking.payment_status === 'PAID' ? 'PAID' : mappedBookingPaymentStatus;

          const nextBookingStatus =
            nextBookingPaymentStatus === 'PAID' && booking.status === 'WAITING_CONFIRMATION'
              ? 'CONFIRM'
              : booking.status;

          db.prepare(`
            UPDATE bookings
            SET payment_status = ?,
                status = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(nextBookingPaymentStatus, nextBookingStatus, booking.id);
        }
      }

      return db.prepare('SELECT * FROM payments WHERE id = ?').get(payment.id);
    });

    return updateTx();
  },
};

module.exports = PaymentRepository;
