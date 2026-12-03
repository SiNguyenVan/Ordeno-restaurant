import axiosClient, { API_BASE_URL } from './axiosClient';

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
