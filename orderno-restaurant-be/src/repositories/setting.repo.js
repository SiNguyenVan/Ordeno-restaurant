const { db } = require('../database/db');

function formatSettingValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

const SettingRepository = {
  /**
   * Lấy danh sách settings theo type hoặc toàn bộ nếu không truyền type
   */
  getAllByType: (type) => {
    if (type) {
      return db
        .prepare('SELECT * FROM settings WHERE type = ? ORDER BY id ASC')
        .all(type);
    }
    return db.prepare('SELECT * FROM settings ORDER BY type ASC, id ASC').all();
  },

  /**
   * Lấy chi tiết setting theo ID
   */
  getById: (id) => {
    return db.prepare('SELECT * FROM settings WHERE id = ?').get(id);
  },

  /**
   * Lấy chi tiết setting theo key
   */
  getByKey: (key) => {
    return db.prepare('SELECT * FROM settings WHERE key = ?').get(key);
  },

  /**
   * Tạo mới 1 setting
   */
  create: ({ key, value, type, description = null }) => {
    const formatted = formatSettingValue(value);
    const stmt = db.prepare(`
      INSERT INTO settings (key, value, type, description)
      VALUES (?, ?, ?, ?)
    `);
    const info = stmt.run(key, formatted, type, description);
    return SettingRepository.getById(info.lastInsertRowid);
  },

  /**
   * Cập nhật setting theo ID
   */
  update: (id, { value, type, description }) => {
    const existing = SettingRepository.getById(id);
    if (!existing) return null;

    const formattedValue = value !== undefined ? formatSettingValue(value) : existing.value;
    const finalType = type || existing.type;
    const finalDesc = description !== undefined ? description : existing.description;

    db.prepare(`
      UPDATE settings
      SET value = ?, type = ?, description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(formattedValue, finalType, finalDesc, id);

    return SettingRepository.getById(id);
  },

  /**
   * Cập nhật 1 setting theo key
   */
  updateByKey: (key, value) => {
    const formatted = formatSettingValue(value);
    db.prepare('UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?')
      .run(formatted, key);
    return SettingRepository.getByKey(key);
  },

  /**
   * Cập nhật hàng loạt nhiều settings (Batch update)
   */
  updateBatch: (settingsMap = {}) => {
    const stmt = db.prepare('UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?');
    const updateTransaction = db.transaction((entries) => {
      for (const [key, val] of entries) {
        stmt.run(formatSettingValue(val), key);
      }
    });

    updateTransaction(Object.entries(settingsMap));
    return SettingRepository.getAllByType();
  },

  /**
   * Xóa setting theo ID
   */
  delete: (id) => {
    const existing = SettingRepository.getById(id);
    if (!existing) return null;
    db.prepare('DELETE FROM settings WHERE id = ?').run(id);
    return existing;
  },

  /**
   * Xóa setting theo key
   */
  deleteByKey: (key) => {
    const existing = SettingRepository.getByKey(key);
    if (!existing) return null;
    db.prepare('DELETE FROM settings WHERE key = ?').run(key);
    return existing;
  },
};

module.exports = SettingRepository;
