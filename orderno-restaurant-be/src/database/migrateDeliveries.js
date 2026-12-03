const { db } = require('./db');

function runDeliveryMigration() {
  console.log('Creating deliveries table if not exists...');
  db.exec(`
    CREATE TABLE IF NOT EXISTS deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      provider TEXT NOT NULL DEFAULT 'STUART',
      external_job_id TEXT,
      status TEXT NOT NULL DEFAULT 'QUEUED',
      tracking_url TEXT,
      pickup_address TEXT,
      dropoff_address TEXT,
      raw_response TEXT,
      error_message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_deliveries_booking_id ON deliveries(booking_id);
    CREATE INDEX IF NOT EXISTS idx_deliveries_external_job_id ON deliveries(external_job_id);
  `);

  const bookingCols = db.prepare('PRAGMA table_info(bookings)').all().map((c) => c.name);
  const columnsToEnsure = [
    { name: 'shipping_fee', def: 'NUMERIC(12, 2) DEFAULT 0' },
    { name: 'transport_type', def: 'TEXT' },
    { name: 'stuart_id', def: 'TEXT' },
    { name: 'stuart_tracking_url', def: 'TEXT' },
  ];
  for (const col of columnsToEnsure) {
    if (!bookingCols.includes(col.name)) {
      db.exec(`ALTER TABLE bookings ADD COLUMN ${col.name} ${col.def}`);
      console.log(`=> Added column '${col.name}' to bookings table.`);
    }
  }

  console.log('=> Deliveries schema migration completed successfully.');
}

if (require.main === module) {
  try {
    runDeliveryMigration();
  } catch (err) {
    console.error('Delivery migration failed:', err);
    process.exit(1);
  } finally {
    if (db && db.open) {
      db.close();
    }
  }
}

module.exports = { runDeliveryMigration };
