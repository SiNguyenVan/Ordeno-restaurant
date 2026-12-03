const { Queue, Worker } = require('bullmq');
const { getRedisConnectionOptions } = require('../config/redis.config');
const {
  BookingRepository,
  SettingRepository,
  DeliveryRepository,
  PaymentRepository,
} = require('../repositories');
const StuartService = require('../services/stuart.service');
const PaymentSSE = require('../utils/paymentSSE');

const notifyDeliveryUpdate = (bookingCode) => {
  if (!bookingCode) return;
  try {
    const booking = BookingRepository.getByCode(bookingCode);
    if (!booking) return;
    const latestPayment = PaymentRepository.findLatestByBookingId(booking.id);
    const delivery = DeliveryRepository.findByBookingId(booking.id);
    const snapshot = PaymentSSE.buildStreamPayload({
      booking,
      payment: latestPayment,
      delivery,
    });
    PaymentSSE.publish(bookingCode, snapshot);
  } catch (err) {
    console.warn(`[Stuart Queue] Failed to publish SSE update for ${bookingCode}:`, err.message);
  }
};

const QUEUE_NAME = 'stuart-delivery';

let deliveryQueue = null;
let deliveryWorker = null;

const getStuartDeliveryQueue = () => {
  if (!deliveryQueue) {
    deliveryQueue = new Queue(QUEUE_NAME, {
      connection: getRedisConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }
  return deliveryQueue;
};

const loadRestaurantInfoMap = () => {
  const rows = SettingRepository.getAllByType('RESTAURANT_INFO');
  const info = {};
  for (const row of rows) {
    if (row?.key) info[row.key] = row.value;
  }
  return info;
};

const enqueueStuartDelivery = async (booking) => {
  if (!booking || booking.booking_type !== 'DELIVERY') {
    return null;
  }

  const existingDelivery = DeliveryRepository.findByBookingId(booking.id);
  if (existingDelivery && (existingDelivery.external_job_id || existingDelivery.status === 'DISPATCHED')) {
    console.log(
      `[Stuart Queue] Booking ${booking.booking_code} already dispatched (job #${existingDelivery.external_job_id}), skipping.`
    );
    return { skipped: true, delivery: existingDelivery };
  }

  const restaurantInfo = loadRestaurantInfoMap();
  const pickupAddress = restaurantInfo.restaurant_address || null;
  const dropoffAddress = StuartService.extractDeliveryAddress(booking.special_requests) || null;

  DeliveryRepository.upsertQueued({
    booking_id: booking.id,
    provider: 'STUART',
    pickup_address: pickupAddress,
    dropoff_address: dropoffAddress,
  });
  notifyDeliveryUpdate(booking.booking_code);

  const queue = getStuartDeliveryQueue();
  const jobId = `stuart-delivery-${booking.id}`;

  const job = await queue.add(
    'dispatch-stuart-delivery',
    {
      bookingId: booking.id,
      bookingCode: booking.booking_code,
    },
    { jobId }
  );

  console.log(
    `[Stuart Queue] Enqueued Redis job ${job.id} for delivery booking ${booking.booking_code}`
  );
  return { queued: true, jobId: job.id };
};

const startStuartDeliveryWorker = () => {
  if (deliveryWorker) return deliveryWorker;

  deliveryWorker = new Worker(
    QUEUE_NAME,
    async (job) => {
      const { bookingId, bookingCode } = job.data || {};
      console.log(
        `[Stuart Worker] Processing job ${job.id} (attempt ${job.attemptsMade + 1}) for booking ${bookingCode || bookingId}`
      );

      const booking = BookingRepository.getById(bookingId);
      if (!booking) {
        throw new Error(`Booking #${bookingId} not found`);
      }
      if (booking.booking_type !== 'DELIVERY') {
        console.log(`[Stuart Worker] Booking ${booking.booking_code} is not DELIVERY, skipping.`);
        return { skipped: true };
      }

      const existingDelivery = DeliveryRepository.findByBookingId(booking.id);
      if (existingDelivery && (existingDelivery.external_job_id || existingDelivery.status === 'DISPATCHED')) {
        notifyDeliveryUpdate(booking.booking_code);
        return { skipped: true, externalJobId: existingDelivery.external_job_id };
      }

      const restaurantInfo = loadRestaurantInfoMap();

      try {
        const stuartRes = await StuartService.createDeliveryJob({
          booking,
          restaurantInfo,
          transportType: booking.transport_type,
        });

        DeliveryRepository.markDispatched({
          booking_id: booking.id,
          external_job_id: stuartRes.externalJobId,
          status: 'DISPATCHED',
          tracking_url: stuartRes.trackingUrl,
          pickup_address: stuartRes.pickupAddress,
          dropoff_address: stuartRes.dropoffAddress,
          raw_response: stuartRes.raw,
        });

        BookingRepository.updateStuartInfo(booking.id, {
          stuart_id: stuartRes.externalJobId,
          stuart_tracking_url: stuartRes.trackingUrl,
          transport_type: booking.transport_type,
        });

        notifyDeliveryUpdate(booking.booking_code);

        console.log(
          `[Stuart Worker] Successfully dispatched Stuart job #${stuartRes.externalJobId} for ${booking.booking_code}`
        );

        return stuartRes;
      } catch (err) {
        DeliveryRepository.markFailed({
          booking_id: booking.id,
          error_message: err.message,
          raw_response: err.details || null,
        });
        notifyDeliveryUpdate(booking.booking_code);
        console.error(
          `[Stuart Worker] Failed to dispatch Stuart job for ${booking.booking_code}:`,
          err.message
        );
        throw err;
      }
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 3,
    }
  );

  deliveryWorker.on('ready', () => {
    console.log('[Stuart Worker] Connected to Redis queue "stuart-delivery" and ready.');
  });

  deliveryWorker.on('error', (err) => {
    console.error('[Stuart Worker] Redis worker error:', err.message);
  });

  return deliveryWorker;
};

const stopStuartDeliveryWorker = async () => {
  if (deliveryWorker) {
    await deliveryWorker.close();
    deliveryWorker = null;
  }
  if (deliveryQueue) {
    await deliveryQueue.close();
    deliveryQueue = null;
  }
};

module.exports = {
  QUEUE_NAME,
  getStuartDeliveryQueue,
  enqueueStuartDelivery,
  startStuartDeliveryWorker,
  stopStuartDeliveryWorker,
};
