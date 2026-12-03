const SettingService = require('../services/Setting.service');

const SettingController = {
  /**
   * GET /api/settings
   * Lấy danh sách cấu hình theo type (hoặc toàn bộ).
   */
  getAllByType: async (req, res, next) => {
    try {
      let { type } = req.query;
      if (type) {
        const norm = String(type).toUpperCase().trim();
        if (norm === 'SHIPPINGFEE' || norm === 'SHIPPING_FEE') {
          type = 'SHIPPING_FEE';
        } else if (norm === 'RESTAURANT_INFO' || norm === 'RESTAUTENT_INFO') {
          type = 'RESTAURANT_INFO';
        } else {
          return res.status(400).json({
            success: false,
            message: `Loại cấu hình '${type}' không hợp lệ. Chỉ chấp nhận RESTAURANT_INFO và SHIPPING_FEE.`,
          });
        }
      }
      const data = await SettingService.getAllByType(type);
      res.status(200).json({
        success: true,
        count: data.length,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/settings/:id
   * Lấy chi tiết 1 setting
   */
  getById: async (req, res, next) => {
    try {
      const { id } = req.params;
      const data = await SettingService.getById(id);
      res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/settings
   * Tạo mới cấu hình
   */
  create: async (req, res, next) => {
    try {
      const { key, value, type, description } = req.body;
      const data = await SettingService.create({ key, value, type, description });
      res.status(201).json({
        success: true,
        message: 'Tạo cấu hình mới thành công',
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PUT /api/settings/:idOrKey
   * Cập nhật cấu hình theo ID hoặc Key
   */
  update: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { value, type, description } = req.body;
      const data = await SettingService.update(id, { value, type, description });
      res.status(200).json({
        success: true,
        message: 'Cập nhật cấu hình thành công',
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /api/settings/:idOrKey
   * Xóa cấu hình
   */
  delete: async (req, res, next) => {
    try {
      const { id } = req.params;
      const data = await SettingService.delete(id);
      res.status(200).json({
        success: true,
        message: `Đã xóa cấu hình '${data.key}'`,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PUT /api/settings
   * Cập nhật nhiều cấu hình cùng lúc (Admin)
   */
  updateBatch: async (req, res, next) => {
    try {
      const settingsMap = req.body.settings || req.body;
      const updated = await SettingService.updateBatch(settingsMap);
      res.status(200).json({
        success: true,
        message: 'Cập nhật cấu hình thành công',
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/settings/calculate-shipping
   * Tính toán quãng đường, đường đi và phí vận chuyển dựa trên vị trí điểm nhận và cấu hình hệ thống
   */
  calculateShipping: async (req, res, next) => {
    try {
      const { lat, lng, destinationLat, destinationLng, address, phone, transport_type, transportType } = req.body;
      const targetLat = lat ?? destinationLat;
      const targetLng = lng ?? destinationLng;

      if (targetLat === undefined || targetLng === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Longtitude and latitude is required',
        });
      }

      const result = await SettingService.calculateShipping({
        destinationLat: Number(targetLat),
        destinationLng: Number(targetLng),
        destinationAddress: address,
        phone,
        transportType: transport_type !== undefined ? transport_type : transportType,
      });

      return res.status(200).json({
        success: true,
        isDeliverable: result.isDeliverable,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = SettingController;
