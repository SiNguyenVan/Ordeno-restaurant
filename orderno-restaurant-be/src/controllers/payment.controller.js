const PaymentService = require('../services/payment.service');
const PaymentSSE = require('../utils/paymentSSE');

const PaymentController = {
  createPayUOrder: async (req, res, next) => {
    try {
      const { booking_id, shipping_fee } = req.body;
      const customerIp =
        req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '127.0.0.1';

      const result = await PaymentService.createPayUOrder({
        bookingId: booking_id,
        shippingFee: shipping_fee,
        customerIp,
      });

      res.status(201).json({
        success: true,
        message: 'PayU payment order created successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  handlePayUWebhook: async (req, res, next) => {
    try {
      const signatureHeader =
        req.headers['openpayu-signature'] || req.headers['x-openpayu-signature'];
      const rawBody =
        typeof req.rawBody === 'string' && req.rawBody.length > 0
          ? req.rawBody
          : JSON.stringify(req.body || {});

      const result = await PaymentService.handlePayUWebhook({
        rawBody,
        signatureHeader,
        payload: req.body,
      });

      res.status(200).json({
        success: true,
        message: 'PayU webhook processed',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  getPaymentStatus: async (req, res, next) => {
    try {
      const result = await PaymentService.getPaymentStatusByBookingCode(req.params.bookingCode);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  streamPaymentStatus: async (req, res, next) => {
    try {
      const { bookingCode } = req.params;
      const initialSnapshot = await PaymentService.getWebhookSnapshotByBookingCode(bookingCode);
      PaymentSSE.subscribe(bookingCode, req, res, initialSnapshot);
    } catch (error) {
      next(error);
    }
  },

  handleStuartWebhook: async (req, res, next) => {
    try {
      const result = await PaymentService.handleStuartWebhook(req.body);
      res.status(200).json({
        success: true,
        message: 'Stuart webhook processed',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};

module.exports = PaymentController;
