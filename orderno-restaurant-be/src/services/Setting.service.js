const { SettingRepository } = require('../repositories');
const StuartService = require('./stuart.service');

const ALLOWED_TYPES = ['RESTAURANT_INFO'];

function normalizeType(type) {
  if (!type) return null;
  const upper = String(type).toUpperCase().trim();
  if (upper === 'RESTAURANT_INFO' || upper === 'RESTAUTENT_INFO') return 'RESTAURANT_INFO';
  return upper;
}

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Bán kính Trái Đất (km)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

const SettingService = {
  /**
   * Lấy danh sách settings theo type hoặc toàn bộ
   */
  getAllByType: async (type) => {
    return SettingRepository.getAllByType(type);
  },

  /**
   * Lấy chi tiết setting theo ID
   */
  getById: async (id) => {
    const item = SettingRepository.getById(id);
    if (!item) {
      const err = new Error(`Không tìm thấy cấu hình với ID '${id}'`);
      err.status = 404;
      throw err;
    }
    return item;
  },

  /**
   * Lấy chi tiết setting theo key
   */
  getByKey: async (key) => {
    const item = SettingRepository.getByKey(key);
    if (!item) {
      const err = new Error(`Không tìm thấy cấu hình với mã '${key}'`);
      err.status = 404;
      throw err;
    }
    return item;
  },

  /**
   * Tạo mới 1 setting
   */
  create: async ({ key, value, type, description }) => {
    if (!key || typeof key !== 'string' || !key.trim()) {
      const err = new Error('Mã cấu hình (key) là bắt buộc và không được để trống');
      err.status = 400;
      throw err;
    }

    const cleanKey = key.trim().toLowerCase();
    const resolvedType = normalizeType(type);

    if (!ALLOWED_TYPES.includes(resolvedType)) {
      const err = new Error('Only RESTAURANT_INFO settings are allowed.');
      err.status = 400;
      throw err;
    }

    const existing = SettingRepository.getByKey(cleanKey);
    if (existing) {
      const err = new Error(`Setting key '${cleanKey}' already exists`);
      err.status = 409;
      throw err;
    }

    if (value === undefined || value === null) {
      const err = new Error('Giá trị cấu hình (value) không được để trống');
      err.status = 400;
      throw err;
    }

    return SettingRepository.create({
      key: cleanKey,
      value,
      type: resolvedType,
      description: description ? String(description).trim() : null,
    });
  },

  /**
   * Cập nhật setting theo ID hoặc Key
   */
  update: async (idOrKey, { value, type, description }) => {
    const isNumericId = !isNaN(idOrKey) && Number.isInteger(Number(idOrKey));
    let existing = isNumericId
      ? SettingRepository.getById(Number(idOrKey))
      : SettingRepository.getByKey(String(idOrKey));

    if (!existing) {
      const err = new Error(`Không tìm thấy cấu hình '${idOrKey}' để cập nhật`);
      err.status = 404;
      throw err;
    }

    let resolvedType = existing.type;
    if (type) {
      resolvedType = normalizeType(type);
      if (!ALLOWED_TYPES.includes(resolvedType)) {
        const err = new Error(
          `Loại cấu hình '${type}' không hợp lệ. Chỉ chấp nhận RESTAURANT_INFO hoặc SHIPPING_FEE.`
        );
        err.status = 400;
        throw err;
      }
    }

    return SettingRepository.update(existing.id, {
      value,
      type: resolvedType,
      description,
    });
  },

  /**
   * Xóa setting theo ID hoặc Key
   */
  delete: async (idOrKey) => {
    const isNumericId = !isNaN(idOrKey) && Number.isInteger(Number(idOrKey));
    let existing = isNumericId
      ? SettingRepository.getById(Number(idOrKey))
      : SettingRepository.getByKey(String(idOrKey));

    if (!existing) {
      const err = new Error(`Không tìm thấy cấu hình '${idOrKey}' để xóa`);
      err.status = 404;
      throw err;
    }

    return SettingRepository.delete(existing.id);
  },

  /**
   * Cập nhật 1 cấu hình theo key (giữ tương thích)
   */
  updateByKey: async (key, value) => {
    const existing = SettingRepository.getByKey(key);
    if (!existing) {
      const err = new Error(`Cấu hình với mã '${key}' không tồn tại`);
      err.status = 404;
      throw err;
    }
    return SettingRepository.updateByKey(key, value);
  },

  /**
   * Cập nhật hàng loạt cấu hình
   */
  updateBatch: async (settingsMap) => {
    if (!settingsMap || typeof settingsMap !== 'object') {
      const err = new Error('Dữ liệu cập nhật cấu hình không hợp lệ');
      err.status = 400;
      throw err;
    }
    return SettingRepository.updateBatch(settingsMap);
  },

  /**
   * Tính toán quãng đường, đường đi (route) và phí vận chuyển (shipping fee)
   * dựa trên cấu hình position của nhà hàng và các cấu hình shipping_fee { from, to, price }
   */
  calculateShipping: async ({
    destinationLat,
    destinationLng,
    destinationAddress,
    lat,
    lng,
    address,
    phone,
    transportType,
    transport_type,
  } = {}) => {
    const targetLat = destinationLat !== undefined ? destinationLat : lat;
    const targetLng = destinationLng !== undefined ? destinationLng : lng;
    const finalAddress =
      destinationAddress !== undefined
        ? destinationAddress
        : address !== undefined
          ? address
          : null;

    if (
      targetLat === undefined ||
      targetLng === undefined ||
      isNaN(targetLat) ||
      isNaN(targetLng)
    ) {
      const err = new Error('Tọa độ điểm nhận hàng (lat/destinationLat, lng/destinationLng) không hợp lệ');
      err.status = 400;
      throw err;
    }

    const destLat = Number(targetLat);
    const destLng = Number(targetLng);

    // 1. Lấy tọa độ nhà hàng từ setting 'location'
    let originLat = null;
    let originLng = null;
    const locSetting = SettingRepository.getByKey('location');
    if (locSetting && locSetting.value) {
      try {
        const parsed =
          typeof locSetting.value === 'string'
            ? JSON.parse(locSetting.value)
            : locSetting.value;
        if (parsed.lat !== undefined && parsed.lng !== undefined) {
          originLat = Number(parsed.lat);
          originLng = Number(parsed.lng);
        }
      } catch (e) {
        console.warn('Failed to parse restaurant location setting:', e);
      }
    }

    if (originLat === null || originLng === null || isNaN(originLat) || isNaN(originLng)) {
      const err = new Error('Restaurant location (lat/lng) is not configured in settings');
      err.status = 400;
      throw err;
    }

    // 2. Gọi OSRM routing lấy lộ trình và quãng đường thực tế
    let distanceKm = 0;
    let durationMin = 0;
    let routeCoordinates = [];

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const res = await fetch(osrmUrl, {
        headers: { 'User-Agent': 'OrdenoRestaurant/1.0' },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          distanceKm = Number((route.distance / 1000).toFixed(1));
          durationMin = Math.max(5, Math.round(route.duration / 60));
          routeCoordinates = route.geometry.coordinates.map(([lng, lat]) => [
            lat,
            lng,
          ]);
        }
      }
    } catch (osrmErr) {
      console.warn(
        'OSRM routing failed, falling back to Haversine calculation:',
        osrmErr.message
      );
    }

    // Fallback nếu OSRM lỗi hoặc không trả kết quả
    if (distanceKm === 0 || routeCoordinates.length === 0) {
      distanceKm = calculateHaversineDistance(
        originLat,
        originLng,
        destLat,
        destLng
      );
      durationMin = Math.max(5, Math.round(distanceKm * 3.5));
      routeCoordinates = [
        [originLat, originLng],
        [destLat, destLng],
      ];
    }

    // 3. Validate delivery location & calculate shipping fee via Stuart API using origin & destination lat/lng
    console.log('[SettingService] Calculating shipping for destination:', {
      destinationLat: destLat,
      destinationLng: destLng,
      destinationAddress: finalAddress,
      restaurantLocation: { lat: originLat, lng: originLng },
    });
    const hotlineSetting = SettingRepository.getByKey('restaurant_hotline');
    const pickupPhone = hotlineSetting?.value ? String(hotlineSetting.value).trim() : '';
    const dropoffPhone = phone ? String(phone).trim() : '';

    const stuartResult = await StuartService.validateAndPriceDelivery({
      pickupLocation: { lat: originLat, lng: originLng },
      dropoffLocation: { lat: destLat, lng: destLng },
      dropoffAddress: finalAddress,
      pickupPhone,
      dropoffPhone,
      transportType: transportType !== undefined ? transportType : transport_type,
    });
    console.log('[SettingService] Stuart validation result:', stuartResult);
    return {
      isDeliverable: stuartResult.valid,
      distanceKm,
      durationMin,
      routeCoordinates,
      shippingFee: stuartResult.valid ? stuartResult.shippingFee : null,
      currency: stuartResult.currency,
      restaurantPosition: { lat: originLat, lng: originLng },
      customerCoords: [destLat, destLng],
      address: finalAddress,
      matchedTier: null,
      message: stuartResult.message,
    };
  },
};

module.exports = SettingService;
