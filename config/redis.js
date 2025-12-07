const redis = require('redis');

let redisClient = null;
let redisConnected = false;

const connectRedis = async () => {
  try {
    // Check if Redis URL is provided, if not, skip Redis connection silently
    if (!process.env.REDIS_URL) {
      return null;
    }

    redisClient = redis.createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            redisConnected = false;
            return new Error('Max reconnection attempts reached');
          }
          return Math.min(retries * 100, 3000);
        },
      },
    });

    // Only show messages on successful connection
    redisClient.on('error', (err) => {
      // Silent error handling - don't show warnings
      redisConnected = false;
    });

    redisClient.on('connect', () => {
      console.log('✅ Successfully connected to Redis');
      redisConnected = true;
    });

    redisClient.on('disconnect', () => {
      // Silent disconnect
      redisConnected = false;
    });

    await redisClient.connect();
    redisConnected = true;
    return redisClient;
  } catch (error) {
    // Silent failure - don't show error messages
    redisConnected = false;
    redisClient = null;
    return null; // Don't exit, just return null
  }
};

const getRedisClient = () => {
  if (!redisClient || !redisConnected) {
    return null; // Return null instead of throwing error
  }
  return redisClient;
};

const isRedisConnected = () => {
  return redisConnected && redisClient !== null;
};

module.exports = { connectRedis, getRedisClient, isRedisConnected };

