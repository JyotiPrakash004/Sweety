const { Queue, Worker } = require('bullmq');
const { isRedisEnabled } = require('../redis');
const { query } = require('../db');
const { todayLocalISODate } = require('../validators/reading');

const QUEUE_NAME = 'sweety-reminders';
const JOB_NAME = 'daily-incomplete-readings';

let queue = null;
let worker = null;

function redisConnection() {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  // BullMQ wants connection options; ioredis URL works via connection string helper
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    password: parsed.password || undefined,
    maxRetriesPerRequest: null,
  };
}

async function runReminderJob() {
  const today = todayLocalISODate();

  const result = await query(
    `SELECT u.id, u.name, u.email,
            COALESCE(COUNT(r.id), 0)::int AS reading_count
     FROM users u
     LEFT JOIN readings r
       ON r.user_id = u.id AND r.reading_date = $1
     WHERE u.role = 'patient'
     GROUP BY u.id
     HAVING COALESCE(COUNT(r.id), 0) < 4`,
    [today]
  );

  let logged = 0;
  for (const row of result.rows) {
    const message = `Reminder: ${row.name} has ${row.reading_count}/4 readings for ${today}.`;
    console.log(`[reminder] ${message} (${row.email})`);

    await query(
      `INSERT INTO reminder_logs (user_id, reminder_date, reading_count, message)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reminder_date)
       DO UPDATE SET reading_count = EXCLUDED.reading_count,
                     message = EXCLUDED.message,
                     created_at = NOW()`,
      [row.id, today, row.reading_count, message]
    );
    logged += 1;
  }

  return { date: today, reminded: logged };
}

async function startReminderJobs() {
  if (!isRedisEnabled()) {
    return;
  }

  const connection = redisConnection();
  if (!connection) {
    return;
  }

  queue = new Queue(QUEUE_NAME, { connection });
  worker = new Worker(
    QUEUE_NAME,
    async () => runReminderJob(),
    { connection }
  );

  worker.on('completed', (job, result) => {
    console.log(
      `Reminder job ${job.id} completed: ${result.reminded} user(s) for ${result.date}`
    );
  });

  worker.on('failed', (job, err) => {
    console.error(`Reminder job ${job?.id} failed:`, err.message);
  });

  // Repeat every day at 20:00 server time; also run once shortly after boot for demoability
  await queue.add(
    JOB_NAME,
    {},
    {
      jobId: 'daily-incomplete-readings',
      repeat: { pattern: '0 20 * * *' },
      removeOnComplete: 20,
      removeOnFail: 50,
    }
  );

  await queue.add(
    `${JOB_NAME}-boot`,
    {},
    {
      jobId: `boot-reminder-${Date.now()}`,
      delay: 5000,
      removeOnComplete: true,
      removeOnFail: true,
    }
  );

  console.log('BullMQ reminder worker started (cron 20:00 + boot demo job).');
}

async function stopReminderJobs() {
  if (worker) {
    await worker.close().catch(() => {});
    worker = null;
  }
  if (queue) {
    await queue.close().catch(() => {});
    queue = null;
  }
}

module.exports = {
  startReminderJobs,
  stopReminderJobs,
  runReminderJob,
};
