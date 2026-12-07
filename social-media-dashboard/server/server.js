const http = require("http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const postRoutes = require("./routes/postRoutes");
const messageRoutes = require("./routes/messageRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");

const Message = require("./models/Message");
const { initRedis, createAndSendNotification } = require("./middleware/redisClient");

const app = express();
const server = http.createServer(app);
const clientUrl = process.env.CLIENT_URL || "http://localhost:5174";

const io = new Server(server, {
  cors: {
    origin: clientUrl,
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

app.set("io", io);

// Verify JWT when a Socket.IO client connects
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Authentication token missing"));
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = String(decoded.id);
    next();
  } catch {
    next(new Error("Invalid socket token"));
  }
});

io.on("connection", (socket) => {
  // Each user joins a private room named after their own user id
  socket.join(socket.userId);

  socket.on("send_message", async ({ receiverId, text }) => {
    try {
      const cleanText = typeof text === "string" ? text.trim() : "";
      if (!receiverId || !cleanText) return;
      if (!mongoose.Types.ObjectId.isValid(receiverId)) return;

      // Save to MongoDB first, then emit to receiver's and sender's rooms
      const saved = await Message.create({
        sender: socket.userId,
        receiver: receiverId,
        text: cleanText,
      });

      io.to(String(receiverId)).emit("new_message", saved);
      io.to(socket.userId).emit("new_message", saved);

      await createAndSendNotification({
        userId: receiverId,
        type: "message",
        fromUserId: socket.userId,
        io,
      });
    } catch (err) {
      console.error("Socket send_message error:", err.message);
    }
  });

  socket.on("typing", ({ receiverId }) => {
    if (receiverId) {
      io.to(String(receiverId)).emit("user_typing", { fromUserId: socket.userId });
    }
  });

  socket.on("stop_typing", ({ receiverId }) => {
    if (receiverId) {
      io.to(String(receiverId)).emit("user_stop_typing", { fromUserId: socket.userId });
    }
  });
});

app.use(helmet());
app.use(cors({ origin: clientUrl }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);

const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("Missing MONGO_URI in server/.env");
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in server/.env");
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("Connected to MongoDB");
    await initRedis(io);
    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
