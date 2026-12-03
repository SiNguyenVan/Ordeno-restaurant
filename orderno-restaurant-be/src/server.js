require('dotenv').config({ quiet: true });

const app = require('./app');
const { db } = require('./database/db');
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
