const Notification = require("../models/Notification");
const { getUnreadCount, resetUnreadCount } = require("../middleware/redisClient");

// GET /api/notifications
async function getNotifications(req, res) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate("from", "username avatar")
        .populate("post", "text"),
      getUnreadCount(req.user._id),
    ]);

    return res.json({ notifications, unreadCount });
  } catch (err) {
    console.error("Get notifications error:", err.message);
    return res.status(500).json({ message: "Failed to load notifications" });
  }
}

// PUT /api/notifications/read-all
async function markAllRead(req, res) {
  try {
    await Promise.all([
      Notification.updateMany(
        { user: req.user._id, read: false },
        { $set: { read: true } }
      ),
      resetUnreadCount(req.user._id),
    ]);

    return res.json({ unreadCount: 0 });
  } catch (err) {
    console.error("Mark notifications read error:", err.message);
    return res.status(500).json({ message: "Failed to mark notifications as read" });
  }
}

module.exports = { getNotifications, markAllRead };
