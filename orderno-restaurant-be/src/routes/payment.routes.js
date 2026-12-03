const { Router } = require('express');
const PaymentController = require('../controllers/payment.controller');
const { validateBody } = require('../middlewares/validate.middleware');
const { createPayUOrderSchema } = require('../validations/payment.validation');

const router = Router();

// POST /api/payments/payu/create - Create a PayU payment order and return redirectUri
router.post('/payu/create', validateBody(createPayUOrderSchema), PaymentController.createPayUOrder);

// POST /api/payments/payu/webhook - Receive and verify PayU server-to-server notifications
router.post('/payu/webhook', PaymentController.handlePayUWebhook);

// POST /api/payments/stuart/webhook - Receive Stuart courier status & tracking updates
router.post('/stuart/webhook', PaymentController.handleStuartWebhook);

// POST /api/payments/stuart/webhook - Receive Stuart courier status & tracking updates
router.post('/stuart/webhook', PaymentController.handleStuartWebhook);

// GET /api/payments/status/:bookingCode - Check payment status for a booking code
router.get('/status/:bookingCode', PaymentController.getPaymentStatus);

// GET /api/payments/stream/:bookingCode - SSE stream for real-time PayU webhook updates
router.get('/stream/:bookingCode', PaymentController.streamPaymentStatus);

module.exports = router;
