const Redis = require('ioredis');

let client = null;
let enabled = false;

function getRedisUrl() {
  return process.env.REDIS_URL || '';
}

function getRedis() {
  if (!getRedisUrl()) {
    return null;
  }

  if (client) {
    return client;
  }

  try {
    client = new Redis(getRedisUrl(), {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: true,
    });

    client.on('error', (err) => {
      if (enabled) {
        console.warn('Redis error:', err.message);
      }
    });

    return client;
  } catch (err) {
    console.warn('Redis init failed:', err.message);
    return null;
  }
}

async function connectRedis() {
  const url = getRedisUrl();
  if (!url) {
    console.log('REDIS_URL not set — report cache and BullMQ reminders disabled.');
    return false;
  }

  const redis = getRedis();
  if (!redis) {
    return false;
  }

  try {
    if (redis.status === 'wait') {
      await redis.connect();
    }
    await redis.ping();
    enabled = true;
    console.log('Redis connected.');
    return true;
  } catch (err) {
    enabled = false;
    console.warn('Redis unavailable — continuing without cache/queue:', err.message);
    return false;
  }
}

function isRedisEnabled() {
  return enabled;
}

async function cacheGet(key) {
  if (!enabled) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn('Redis GET failed:', err.message);
    return null;
  }
}

async function cacheSet(key, value, ttlSeconds = 300) {
  if (!enabled) return;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    console.warn('Redis SET failed:', err.message);
  }
}

async function invalidateReportCache(userId) {
  if (!enabled || !userId) return;
  try {
    const pattern = `report:${userId}:*`;
    let cursor = '0';
    do {
      const [next, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = next;
      if (keys.length > 0) {
        await client.del(...keys);
      }
    } while (cursor !== '0');
  } catch (err) {
    console.warn('Redis invalidate failed:', err.message);
  }
}

function reportCacheKey(userId, type, date) {
  return `report:${userId}:${type}:${date}`;
}

module.exports = {
  getRedis,
  connectRedis,
  isRedisEnabled,
  cacheGet,
  cacheSet,
  invalidateReportCache,
  reportCacheKey,
};
