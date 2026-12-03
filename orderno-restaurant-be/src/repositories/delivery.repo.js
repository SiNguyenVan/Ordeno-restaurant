const { db } = require('../database/db');

const parseDeliveryMeta = (row) => {
  if (!row) return null;
  let parsedRaw = null;
  if (row.raw_response) {
    try {
      parsedRaw =
        typeof row.raw_response === 'string' ? JSON.parse(row.raw_response) : row.raw_response;
    } catch {
      parsedRaw = null;
    }
  }

  const firstDelivery = Array.isArray(parsedRaw?.deliveries) ? parsedRaw.deliveries[0] : null;
  const driver = firstDelivery?.driver || parsedRaw?.driver || null;
  const courierName = driver
    ? [driver.firstname, driver.lastname].filter(Boolean).join(' ').trim() || driver.name || null
    : null;
  const courierPhone = driver?.phone || null;
  const trackingUrl =
    row.tracking_url || firstDelivery?.tracking_url || parsedRaw?.tracking_url || null;
  const stuartStatus = firstDelivery?.status || parsedRaw?.status || row.status || null;

  return {
    ...row,
    tracking_url: trackingUrl,
    stuart_status: stuartStatus,
    courier_name: courierName,
    courier_phone: courierPhone,
  };
};

const DeliveryRepository = {
  parseDeliveryMeta,

  findByBookingId: (bookingId) => {
    const row =
      db.prepare('SELECT * FROM deliveries WHERE booking_id = ?').get(Number(bookingId)) || null;
    return parseDeliveryMeta(row);
  },

  findByExternalJobId: (externalJobId) => {
    if (!externalJobId) return null;
    const row =
      db
        .prepare('SELECT * FROM deliveries WHERE external_job_id = ?')
        .get(String(externalJobId)) || null;
    return parseDeliveryMeta(row);
  },

  upsertQueued: ({ booking_id, provider = 'STUART', pickup_address = null, dropoff_address = null }) => {
    const existing = DeliveryRepository.findByBookingId(booking_id);
    if (existing) {
      db.prepare(`
        UPDATE deliveries
        SET status = CASE WHEN status = 'DISPATCHED' THEN 'DISPATCHED' ELSE 'QUEUED' END,
            pickup_address = COALESCE(?, pickup_address),
            dropoff_address = COALESCE(?, dropoff_address),
            error_message = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE booking_id = ?
      `).run(pickup_address, dropoff_address, Number(booking_id));
      return DeliveryRepository.findByBookingId(booking_id);
    }

    db.prepare(`
      INSERT INTO deliveries (
        booking_id, provider, status, pickup_address, dropoff_address,
        created_at, updated_at
      ) VALUES (?, ?, 'QUEUED', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(Number(booking_id), provider, pickup_address, dropoff_address);

    return DeliveryRepository.findByBookingId(booking_id);
  },

  markDispatched: ({
    booking_id,
    external_job_id,
    status = 'DISPATCHED',
    tracking_url = null,
    pickup_address = null,
    dropoff_address = null,
    raw_response = null,
  }) => {
    const rawStr =
      raw_response == null
        ? null
        : typeof raw_response === 'string'
          ? raw_response
          : JSON.stringify(raw_response);

    const existing = DeliveryRepository.findByBookingId(booking_id);
    if (!existing) {
      db.prepare(`
        INSERT INTO deliveries (
          booking_id, provider, external_job_id, status, tracking_url,
          pickup_address, dropoff_address, raw_response, error_message,
          created_at, updated_at
        ) VALUES (?, 'STUART', ?, ?, ?, ?, ?, ?, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(
        Number(booking_id),
        external_job_id ? String(external_job_id) : null,
        status,
        tracking_url,
        pickup_address,
        dropoff_address,
        rawStr
      );
      db.prepare(`
        UPDATE bookings
        SET stuart_id = COALESCE(?, stuart_id),
            stuart_tracking_url = COALESCE(?, stuart_tracking_url),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        external_job_id ? String(external_job_id) : null,
        tracking_url,
        Number(booking_id)
      );

      return DeliveryRepository.findByBookingId(booking_id);
    }

    db.prepare(`
      UPDATE deliveries
      SET external_job_id = COALESCE(?, external_job_id),
          status = ?,
          tracking_url = COALESCE(?, tracking_url),
          pickup_address = COALESCE(?, pickup_address),
          dropoff_address = COALESCE(?, dropoff_address),
          raw_response = COALESCE(?, raw_response),
          error_message = NULL,
          updated_at = CURRENT_TIMESTAMP
      WHERE booking_id = ?
    `).run(
      external_job_id ? String(external_job_id) : null,
      status,
      tracking_url,
      pickup_address,
      dropoff_address,
      rawStr,
      Number(booking_id)
    );

    db.prepare(`
      UPDATE bookings
      SET stuart_id = COALESCE(?, stuart_id),
          stuart_tracking_url = COALESCE(?, stuart_tracking_url),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      external_job_id ? String(external_job_id) : null,
      tracking_url,
      Number(booking_id)
    );

    return DeliveryRepository.findByBookingId(booking_id);
  },

  markFailed: ({ booking_id, error_message, raw_response = null }) => {
    const rawStr =
      raw_response == null
        ? null
        : typeof raw_response === 'string'
          ? raw_response
          : JSON.stringify(raw_response);

    const existing = DeliveryRepository.findByBookingId(booking_id);
    if (!existing) {
      db.prepare(`
        INSERT INTO deliveries (
          booking_id, provider, status, error_message, raw_response,
          created_at, updated_at
        ) VALUES (?, 'STUART', 'FAILED', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(Number(booking_id), error_message || 'Unknown error', rawStr);
      return DeliveryRepository.findByBookingId(booking_id);
    }

    db.prepare(`
      UPDATE deliveries
      SET status = CASE WHEN status = 'DISPATCHED' THEN 'DISPATCHED' ELSE 'FAILED' END,
          error_message = ?,
          raw_response = COALESCE(?, raw_response),
          updated_at = CURRENT_TIMESTAMP
      WHERE booking_id = ?
    `).run(error_message || 'Unknown error', rawStr, Number(booking_id));

    return DeliveryRepository.findByBookingId(booking_id);
  },
};

module.exports = DeliveryRepository;
