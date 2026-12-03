const { z } = require('zod');

const createPayUOrderSchema = z.object({
  booking_id: z.coerce
    .number({ required_error: 'booking_id is required' })
    .int('booking_id must be an integer')
    .positive('booking_id must be a positive integer'),
  shipping_fee: z.coerce
    .number()
    .min(0, 'Shipping fee (PLN) cannot be negative')
    .optional()
    .default(0),
});

module.exports = {
  createPayUOrderSchema,
};
