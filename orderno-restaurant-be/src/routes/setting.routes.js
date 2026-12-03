const { Router } = require('express');
const SettingController = require('../controllers/setting.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

const router = Router();
const adminRoles = roleMiddleware('SUPER_ADMIN', 'ADMIN', 'MANAGER');

// 1. Lấy danh sách cấu hình theo type hoặc toàn bộ (Public)
// Ví dụ: GET /api/settings?type=RESTAURANT_INFO
router.get('/', SettingController.getAllByType);

// 1.1 Tính toán lộ trình và phí giao hàng dựa trên vị trí điểm nhận và cấu hình (Public)
router.post('/calculate-shipping', SettingController.calculateShipping);

// 2. Lấy chi tiết 1 cấu hình (Admin)
router.get('/:id', authMiddleware, adminRoles, SettingController.getById);

// 3. Tạo mới cấu hình (Admin)
router.post('/', authMiddleware, adminRoles, SettingController.create);

// 4. Cập nhật nhiều cấu hình cùng lúc (Admin)
router.put('/', authMiddleware, adminRoles, SettingController.updateBatch);

// 5. Cập nhật 1 cấu hình theo ID hoặc Key (Admin)
router.put('/:id', authMiddleware, adminRoles, SettingController.update);

// 6. Xóa 1 cấu hình theo ID hoặc Key (Admin)
router.delete('/:id', authMiddleware, adminRoles, SettingController.delete);

module.exports = router;
