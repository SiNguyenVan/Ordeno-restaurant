const { db } = require('./db');

console.log('1. Recreating settings table...');
db.exec(`
  DROP TABLE IF EXISTS settings;
  CREATE TABLE settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key);
  CREATE INDEX IF NOT EXISTS idx_settings_type ON settings(type);
`);

console.log('2. Seeding settings data (PLN)...');
const insertStmt = db.prepare(`
  INSERT INTO settings (key, value, type, description)
  VALUES (?, ?, ?, ?)
`);

const seedRows = [
  // Distance-based shipping fee tiers in PLN
  [
    'shipping_fee',
    JSON.stringify({ from: 0, to: 5, price: 10.0 }),
    'SHIPPING_FEE',
    'Delivery fee tier 0 - 5 km in PLN (JSON: { from, to, price })',
  ],
  [
    'shipping_fee',
    JSON.stringify({ from: 5, to: 10, price: 18.0 }),
    'SHIPPING_FEE',
    'Delivery fee tier 5 - 10 km in PLN (JSON: { from, to, price })',
  ],
  [
    'shipping_fee',
    JSON.stringify({ from: 10, to: 15, price: 26.0 }),
    'SHIPPING_FEE',
    'Delivery fee tier 10 - 15 km in PLN (JSON: { from, to, price })',
  ],
  [
    'shipping_fee',
    JSON.stringify({ from: 15, to: 20, price: 35.0 }),
    'SHIPPING_FEE',
    'Delivery fee tier 15 - 20 km in PLN (JSON: { from, to, price })',
  ],

  // Restaurant Information (RESTAURANT_INFO)
  ['restaurant_name', 'Ordeno Fine Dining Restaurant', 'RESTAURANT_INFO', 'Restaurant brand name'],
  ['restaurant_hotline', '+48 22 901 8837', 'RESTAURANT_INFO', 'Customer support and reservation hotline'],
  ['restaurant_email', 'concierge@ordeno.pl', 'RESTAURANT_INFO', 'Customer concierge email address'],
  ['restaurant_address', 'ul. Złota 44, 00-120 Warszawa, Poland', 'RESTAURANT_INFO', 'Flagship restaurant street address'],
  ['opening_hours', '10:00 – 22:30 Daily', 'RESTAURANT_INFO', 'Daily operating hours'],
  [
    'location',
    JSON.stringify({ lat: 52.231838, lng: 21.002531 }),
    'RESTAURANT_INFO',
    'Restaurant GPS coordinates (lat, lng)',
  ],
];

const insertMany = db.transaction((rows) => {
  for (const r of rows) {
    insertStmt.run(...r);
  }
});

insertMany(seedRows);

const rows = db.prepare('SELECT id, key, value, type, description FROM settings').all();
console.log('=> Settings table seeded with ' + rows.length + ' records:');
console.table(rows);
