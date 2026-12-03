import axiosClient from './axiosClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

/**
 * API service for Online Payments (PayU)
 */
export const paymentAPI = {
  /**
   * Create a PayU payment order for an existing booking and get redirectUri
   */
  createPayUOrder: (payload) => axiosClient.post('/payments/payu/create', payload),

  /**
   * Retrieve latest payment status by booking code
   */
  getStatusByBookingCode: (bookingCode) =>
    axiosClient.get(`/payments/status/${encodeURIComponent(bookingCode)}`),

  /**
   * Build SSE endpoint URL for real-time PayU webhook updates
   */
  getStreamUrl: (bookingCode) =>
    `${API_BASE_URL}/payments/stream/${encodeURIComponent(bookingCode)}`,
};

export default paymentAPI;
