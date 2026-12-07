const { createClient } = require("redis");
const Notification = require("../models/Notification");

const CHANNEL = "notifications:live";

let pubClient = null;
let subClient = null;
let redisReady = false;
let loggedRedisWarning = false;

function unreadKey(userId) {
  return `notifications:unread:${userId}`;
}

// Connect Redis publisher and subscriber and forward live events to Socket.IO rooms
async function initRedis(io) {
  const url = process.env.REDIS_URL;
  if (!url) return;

  try {
    pubClient = createClient({
      url,
      socket: {
        reconnectStrategy: false,
      },
    });
    subClient = pubClient.duplicate();

    const onError = (err) => {
      redisReady = false;
      if (!loggedRedisWarning) {
        loggedRedisWarning = true;
        console.warn("Redis unavailable, using MongoDB + Socket.IO fallback:", err.message);
      }
    };

    pubClient.on("error", onError);
    subClient.on("error", onError);

    await pubClient.connect();
    await subClient.connect();

    await subClient.subscribe(CHANNEL, (rawMessage) => {
      try {
        const payload = JSON.parse(rawMessage);
        if (io && payload.userId) {
          io.to(String(payload.userId)).emit("new_notification", payload);
        }
      } catch {
        // Ignore malformed messages
      }
    });

    redisReady = true;
    console.log("Connected to Redis for live notifications");
  } catch (err) {
    redisReady = false;
    if (!loggedRedisWarning) {
      loggedRedisWarning = true;
      console.warn("Redis not running, falling back to MongoDB + direct Socket.IO:", err.message);
    }
  }
}

// Return unread notification count from Redis, syncing from MongoDB after restarts
async function getUnreadCount(userId) {
  const idStr = String(userId);

  if (redisReady && pubClient) {
    try {
      const cached = await pubClient.get(unreadKey(idStr));
      if (cached !== null) {
        return Math.max(0, parseInt(cached, 10) || 0);
      }
      const dbCount = await Notification.countDocuments({ user: userId, read: false });
      await pubClient.set(unreadKey(idStr), String(dbCount));
      return dbCount;
    } catch {
      // Fall through to MongoDB count
    }
  }

  return Notification.countDocuments({ user: userId, read: false });
}

// Reset unread counter in Redis when user clicks "Mark all as read"
async function resetUnreadCount(userId) {
  if (redisReady && pubClient) {
    try {
      await pubClient.set(unreadKey(String(userId)), "0");
    } catch {
      // Ignore Redis errors
    }
  }
}

// Persist notification in MongoDB, increment Redis counter, and emit live event
async function createAndSendNotification({ userId, type, fromUserId, postId = null, io }) {
  // Never notify a user for their own action (e.g., liking their own post)
  if (!userId || !fromUserId || String(userId) === String(fromUserId)) {
    return null;
  }

  const created = await Notification.create({
    user: userId,
    type,
    from: fromUserId,
    post: postId,
  });

  const populated = await Notification.findById(created._id)
    .populate("from", "username avatar")
    .populate("post", "text");

  let unreadCount;
  if (redisReady && pubClient) {
    try {
      const key = unreadKey(String(userId));
      const exists = await pubClient.exists(key);
      if (!exists) {
        const dbCount = await Notification.countDocuments({ user: userId, read: false });
        await pubClient.set(key, String(dbCount));
        unreadCount = dbCount;
      } else {
        unreadCount = await pubClient.incr(key);
      }

      const payload = {
        userId: String(userId),
        notification: populated,
        unreadCount,
      };
      await pubClient.publish(CHANNEL, JSON.stringify(payload));
      return populated;
    } catch {
      // Fall back to direct Socket.IO emit below
    }
  }

  unreadCount = await Notification.countDocuments({ user: userId, read: false });
  if (io) {
    io.to(String(userId)).emit("new_notification", {
      userId: String(userId),
      notification: populated,
      unreadCount,
    });
  }

  return populated;
}

module.exports = {
  initRedis,
  getUnreadCount,
  resetUnreadCount,
  createAndSendNotification,
};
