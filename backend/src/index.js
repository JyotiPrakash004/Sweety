const { createApp } = require('./app');
const { connectRedis } = require('./redis');
const { startReminderJobs } = require('./jobs/reminders');

async function boot() {
  const app = createApp();
  const port = Number(process.env.PORT) || 5000;

  await connectRedis();
  await startReminderJobs();

  app.listen(port, () => {
    console.log(`Sweety API listening on http://localhost:${port}`);
  });
}

boot().catch((err) => {
  console.error('Failed to start Sweety API:', err);
  process.exit(1);
});
