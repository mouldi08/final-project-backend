const { getRedisClient, isRedisConnected } = require('../config/redis');

class RedisService {
  // Helper method to safely get Redis client
  _getClient() {
    if (!isRedisConnected()) {
      return null;
    }
    return getRedisClient();
  }
  // Presence tracking
  async setUserOnline(userId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `presence:${userId}`;
      await client.setEx(key, 300, 'online'); // 5 minutes TTL
      await client.sAdd('online:users', userId.toString());
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async setUserOffline(userId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `presence:${userId}`;
      await client.del(key);
      await client.sRem('online:users', userId.toString());
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async isUserOnline(userId) {
    const client = this._getClient();
    if (!client) return false;
    try {
      const key = `presence:${userId}`;
      const result = await client.get(key);
      return result === 'online';
    } catch (error) {
      return false;
    }
  }

  async getOnlineUsers() {
    const client = this._getClient();
    if (!client) return [];
    try {
      return await client.sMembers('online:users');
    } catch (error) {
      return [];
    }
  }

  async extendUserPresence(userId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `presence:${userId}`;
      await client.setEx(key, 300, 'online'); // Extend TTL
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  // Typing indicators
  async setTyping(chatId, userId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `typing:${chatId}:${userId}`;
      await client.setEx(key, 5, 'typing'); // 5 seconds TTL
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async removeTyping(chatId, userId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `typing:${chatId}:${userId}`;
      await client.del(key);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async getTypingUsers(chatId) {
    const client = this._getClient();
    if (!client) return [];
    try {
      const pattern = `typing:${chatId}:*`;
      const keys = await client.keys(pattern);
      const userIds = keys.map((key) => key.split(':')[2]);
      return userIds;
    } catch (error) {
      return [];
    }
  }

  // Chat caching
  async cacheChat(chatId, chatData) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `chat:${chatId}`;
      await client.setEx(key, 3600, JSON.stringify(chatData)); // 1 hour TTL
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async getCachedChat(chatId) {
    const client = this._getClient();
    if (!client) return null;
    try {
      const key = `chat:${chatId}`;
      const data = await client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      return null;
    }
  }

  async invalidateChatCache(chatId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `chat:${chatId}`;
      await client.del(key);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  // Message queue for offline users
  async queueMessage(userId, messageData) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `queue:${userId}`;
      await client.lPush(key, JSON.stringify(messageData));
      await client.expire(key, 86400); // 24 hours TTL
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async getQueuedMessages(userId) {
    const client = this._getClient();
    if (!client) return [];
    try {
      const key = `queue:${userId}`;
      const messages = await client.lRange(key, 0, -1);
      await client.del(key); // Clear queue after reading
      return messages.map((msg) => JSON.parse(msg));
    } catch (error) {
      return [];
    }
  }

  // Rate limiting
  async checkRateLimit(key, limit, windowSeconds) {
    const client = this._getClient();
    if (!client) {
      // If Redis is not available, allow all requests (fallback)
      return {
        allowed: true,
        remaining: limit,
        reset: windowSeconds,
      };
    }
    try {
      const current = await client.incr(key);
      
      if (current === 1) {
        await client.expire(key, windowSeconds);
      }
      
      return {
        allowed: current <= limit,
        remaining: Math.max(0, limit - current),
        reset: await client.ttl(key),
      };
    } catch (error) {
      // If Redis fails, allow the request
      return {
        allowed: true,
        remaining: limit,
        reset: windowSeconds,
      };
    }
  }

  // Active conversation cache
  async cacheActiveConversations(userId, chatIds) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `active:${userId}`;
      await client.setEx(key, 1800, JSON.stringify(chatIds)); // 30 minutes TTL
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async getActiveConversations(userId) {
    const client = this._getClient();
    if (!client) return [];
    try {
      const key = `active:${userId}`;
      const data = await client.get(key);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      return [];
    }
  }

  // User session management
  async setUserSession(userId, socketId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `session:${userId}`;
      await client.setEx(key, 86400, socketId); // 24 hours TTL
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  async getUserSession(userId) {
    const client = this._getClient();
    if (!client) return null;
    try {
      const key = `session:${userId}`;
      return await client.get(key);
    } catch (error) {
      return null;
    }
  }

  async removeUserSession(userId) {
    const client = this._getClient();
    if (!client) return;
    try {
      const key = `session:${userId}`;
      await client.del(key);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }
}

module.exports = new RedisService();

