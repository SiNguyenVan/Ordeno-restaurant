require('dotenv').config({ quiet: true });

const { db } = require('./database/db');
const { resetAndSeedDatabase } = require('./database/init');

const hasMenuItemsTable = Boolean(
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'menu_items'").get()
);
if (process.env.RESET_DB_ON_START === 'true' || !hasMenuItemsTable) {
  console.log('[Startup] Initializing & seeding SQLite database...');
  resetAndSeedDatabase();
}

const app = require('./app');
const { startNgrokTunnel, stopNgrokTunnel } = require('./config/ngrok.config');
const {
  startStuartDeliveryWorker,
  stopStuartDeliveryWorker,
} = require('./queues/stuartDelivery.queue');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, async () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
  startStuartDeliveryWorker();
  await startNgrokTunnel(PORT);
});

async function shutdown() {
  await stopStuartDeliveryWorker();
  await stopNgrokTunnel();
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
