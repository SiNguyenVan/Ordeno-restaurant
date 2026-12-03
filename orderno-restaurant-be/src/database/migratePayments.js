const { db } = require('./db');

function runPaymentMigration() {
  console.log('1. Checking payment columns on bookings table...');
  const columns = db.prepare('PRAGMA table_info(bookings)').all();
  const columnNames = new Set(columns.map((c) => c.name));

  if (!columnNames.has('payment_method')) {
    db.exec("ALTER TABLE bookings ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'AT_TABLE'");
    console.log('   + Added bookings.payment_method');
  } else {
    console.log('   - bookings.payment_method already exists');
  }

  if (!columnNames.has('payment_status')) {
    db.exec("ALTER TABLE bookings ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'UNPAID'");
    console.log('   + Added bookings.payment_status');
  } else {
    console.log('   - bookings.payment_status already exists');
  }

  console.log('2. Creating payments table if not exists...');
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      provider TEXT NOT NULL DEFAULT 'PAYU',
      provider_order_id TEXT,
      ext_order_id TEXT UNIQUE NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'PLN',
      status TEXT NOT NULL DEFAULT 'CREATED',
      redirect_url TEXT,
      raw_webhook TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id);
    CREATE INDEX IF NOT EXISTS idx_payments_provider_order_id ON payments(provider_order_id);
    CREATE INDEX IF NOT EXISTS idx_payments_ext_order_id ON payments(ext_order_id);
  `);

  console.log('=> Payment schema migration completed successfully.');
}

if (require.main === module) {
  try {
    runPaymentMigration();
  } catch (err) {
    console.error('Payment migration failed:', err);
    process.exit(1);
  } finally {
    if (db && db.open) {
      db.close();
    }
  }
}

module.exports = { runPaymentMigration };
