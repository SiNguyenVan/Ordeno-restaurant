import axiosClient from './axiosClient';

/**
 * 2 loại cấu hình duy nhất được hỗ trợ trong toàn hệ thống
 */
export const SETTING_TYPES = Object.freeze({
  RESTAURANT_INFO: 'RESTAURANT_INFO',
  SHIPPING_FEE: 'SHIPPING_FEE',
});

export const ALLOWED_SETTING_TYPES = [
  SETTING_TYPES.RESTAURANT_INFO,
  SETTING_TYPES.SHIPPING_FEE,
];

/**
 * Kiểm tra và chuẩn hóa type trước khi gửi request lên Backend
 * @param {string} type 
 * @returns {string} Chuẩn hóa về RESTAURANT_INFO hoặc SHIPPING_FEE
 * @throws {Error} nếu type không thuộc 2 loại trên
 */
export function validateSettingType(type) {
  if (!type) return type;
  const upper = String(type).toUpperCase().trim();
  if (upper === 'SHIPPINGFEE' || upper === 'SHIPPING_FEE') {
    return SETTING_TYPES.SHIPPING_FEE;
  }
  if (upper === 'RESTAURANT_INFO' || upper === 'RESTAUTENT_INFO') {
    return SETTING_TYPES.RESTAURANT_INFO;
  }
  throw new Error(
    `Loại cấu hình '${type}' không hợp lệ. Chỉ có thể gửi 2 type là: ${ALLOWED_SETTING_TYPES.join(', ')}`
  );
}

export const settingAPI = {
  /**
   * Lấy danh sách cấu hình theo type (hoặc toàn bộ nếu không truyền type)
   * GET /api/settings?type=...
   */
  getAllByType: (type) => {
    const validatedType = validateSettingType(type);
    return axiosClient.get('/settings', {
      params: validatedType ? { type: validatedType } : {},
    });
  },

  /**
   * Lấy chi tiết 1 cấu hình theo ID
   * GET /api/settings/:id
   */
  getById: (id) => axiosClient.get(`/settings/${id}`),

  /**
   * Tạo mới 1 cấu hình (Admin)
   * POST /api/settings
   */
  create: (data) => {
    if (data?.type) {
      data.type = validateSettingType(data.type);
    }
    return axiosClient.post('/settings', data);
  },

  /**
   * Cập nhật 1 cấu hình theo ID hoặc Key (Admin)
   * PUT /api/settings/:id
   */
  update: (id, data) => {
    if (data?.type) {
      data.type = validateSettingType(data.type);
    }
    return axiosClient.put(`/settings/${id}`, data);
  },

  /**
   * Xóa 1 cấu hình theo ID hoặc Key (Admin)
   * DELETE /api/settings/:id
   */
  delete: (id) => axiosClient.delete(`/settings/${id}`),

  /**
   * Cập nhật nhiều cấu hình cùng lúc (Admin)
   * PUT /api/settings
   */
  updateBatch: (settings) => axiosClient.put('/settings', { settings }),

  /**
   * Cập nhật 1 cấu hình theo key (Admin)
   * PUT /api/settings/:key
   */
  updateByKey: (key, value) => axiosClient.put(`/settings/${key}`, { value }),

  /**
   * Tính toán quãng đường, lộ trình và phí ship từ Backend dựa trên setting
   * POST /api/settings/calculate-shipping
   */
  calculateShipping: (data) => axiosClient.post('/settings/calculate-shipping', data),
};

export default settingAPI;
