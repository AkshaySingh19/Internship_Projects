const mongoose = require("mongoose");
const Message = require("../models/Message");
const User = require("../models/User");
const { createAndSendNotification } = require("../middleware/redisClient");

// GET /api/messages/conversations
// Lists all users the logged-in user has chatted with, along with the latest message
async function getConversations(req, res) {
  try {
    const myId = req.user._id;
    const messages = await Message.find({
      $or: [{ sender: myId }, { receiver: myId }],
    })
      .sort({ createdAt: -1 })
      .populate("sender", "username avatar")
      .populate("receiver", "username avatar");

    const byPartner = new Map();
    for (const msg of messages) {
      const isMeSender = String(msg.sender._id) === String(myId);
      const partner = isMeSender ? msg.receiver : msg.sender;
      if (!partner) continue;

      const key = String(partner._id);
      if (!byPartner.has(key)) {
        byPartner.set(key, {
          user: partner,
          lastMessage: msg.text,
          lastMessageAt: msg.createdAt,
        });
      }
    }

    return res.json({ conversations: Array.from(byPartner.values()) });
  } catch (err) {
    console.error("Get conversations error:", err.message);
    return res.status(500).json({ message: "Failed to load conversations" });
  }
}

// GET /api/messages/:userId (only messages between req.user and :userId)
async function getMessagesWithUser(req, res) {
  try {
    const otherId = req.params.userId;
    if (!mongoose.Types.ObjectId.isValid(otherId)) {
      return res.status(404).json({ message: "User not found" });
    }

    const otherUser = await User.findById(otherId).select("username avatar");
    if (!otherUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: otherId },
        { sender: otherId, receiver: req.user._id },
      ],
    }).sort({ createdAt: 1 });

    return res.json({ user: otherUser, messages });
  } catch (err) {
    console.error("Get messages error:", err.message);
    return res.status(500).json({ message: "Failed to load messages" });
  }
}

// POST /api/messages/:userId (REST fallback in addition to Socket.IO send_message)
async function sendMessageRest(req, res) {
  try {
    const receiverId = req.params.userId;
    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(404).json({ message: "Recipient not found" });
    }

    const text = (req.body.text || "").trim();
    if (!text) {
      return res.status(400).json({ message: "Message text is required" });
    }

    const receiver = await User.findById(receiverId);
    if (!receiver) {
      return res.status(404).json({ message: "Recipient not found" });
    }

    // Save to MongoDB first, then emit to receiver's and sender's rooms
    const saved = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      text,
    });

    const io = req.app.get("io");
    if (io) {
      io.to(String(receiverId)).emit("new_message", saved);
      io.to(String(req.user._id)).emit("new_message", saved);
    }

    await createAndSendNotification({
      userId: receiverId,
      type: "message",
      fromUserId: req.user._id,
      io,
    });

    return res.status(201).json({ message: saved });
  } catch (err) {
    console.error("Send message error:", err.message);
    return res.status(500).json({ message: "Failed to send message" });
  }
}

module.exports = { getConversations, getMessagesWithUser, sendMessageRest };
