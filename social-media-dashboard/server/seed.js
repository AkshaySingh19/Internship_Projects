const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
require("dotenv").config();

const User = require("./models/User");
const Post = require("./models/Post");
const Comment = require("./models/Comment");
const Message = require("./models/Message");
const Notification = require("./models/Notification");

async function runSeed() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("Missing MONGO_URI in server/.env");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB for seeding...");

    await Promise.all([
      User.deleteMany({}),
      Post.deleteMany({}),
      Comment.deleteMany({}),
      Message.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    const password = await bcrypt.hash("password123", 10);

    const [alex, maya, sam] = await User.insertMany([
      {
        username: "alex",
        email: "alex@example.com",
        password,
        bio: "Full-stack learner building MERN apps and sharing daily coding notes.",
        avatar: "https://placehold.co/200x200/e0e7ff/3730a3?text=Alex",
      },
      {
        username: "maya",
        email: "maya@example.com",
        password,
        bio: "UI designer & React enthusiast. Coffee + clean Tailwind layouts.",
        avatar: "https://placehold.co/200x200/fce7f3/9d174d?text=Maya",
      },
      {
        username: "sam",
        email: "sam@example.com",
        password,
        bio: "Backend dev exploring Node.js, MongoDB aggregations, and Redis.",
        avatar: "https://placehold.co/200x200/dcfce7/166534?text=Sam",
      },
    ]);

    // Set up mutual follows
    alex.following = [maya._id, sam._id];
    alex.followers = [maya._id, sam._id];
    maya.following = [alex._id];
    maya.followers = [alex._id];
    sam.following = [alex._id];
    sam.followers = [alex._id];
    await Promise.all([alex.save(), maya.save(), sam.save()]);

    const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

    const posts = await Post.insertMany([
      {
        author: alex._id,
        text: "Just connected Socket.IO rooms for real-time messaging. Super clean!",
        likes: [maya._id, sam._id],
        createdAt: daysAgo(1),
      },
      {
        author: maya._id,
        text: "Finished designing the dark-slate feed cards in Tailwind CSS today.",
        image: "https://placehold.co/800x420/fdf2f8/831843?text=Tailwind+UI+Preview",
        likes: [alex._id, sam._id],
        createdAt: daysAgo(2),
      },
      {
        author: alex._id,
        text: "Tip: Always verify JWTs on the server and never trust user IDs from the client.",
        likes: [maya._id],
        createdAt: daysAgo(4),
      },
      {
        author: sam._id,
        text: "Experimenting with Redis INCR + pub/sub for instant unread notification badges.",
        likes: [alex._id],
        createdAt: daysAgo(5),
      },
      {
        author: alex._id,
        text: "Built MongoDB aggregation pipelines for our 30-day engagement chart.",
        likes: [maya._id, sam._id],
        createdAt: daysAgo(7),
      },
      {
        author: maya._id,
        text: "Happy weekend everyone! What project are you shipping next?",
        likes: [alex._id],
        createdAt: daysAgo(9),
      },
    ]);

    await Comment.insertMany([
      {
        post: posts[0]._id,
        author: maya._id,
        text: "Nice! Instant chat feels so smooth.",
        createdAt: daysAgo(1),
      },
      {
        post: posts[0]._id,
        author: sam._id,
        text: "Did you verify the token on socket handshake too?",
        createdAt: daysAgo(1),
      },
      {
        post: posts[1]._id,
        author: alex._id,
        text: "Love the clean spacing on those cards!",
        createdAt: daysAgo(2),
      },
      {
        post: posts[4]._id,
        author: sam._id,
        text: "Aggregations + Recharts make a great analytics combo.",
        createdAt: daysAgo(6),
      },
    ]);

    await Message.insertMany([
      {
        sender: maya._id,
        receiver: alex._id,
        text: "Hey Alex! Ready to test the live chat?",
        createdAt: daysAgo(1),
      },
      {
        sender: alex._id,
        receiver: maya._id,
        text: "Yes! Open a private window and log in as Sam to test both.",
        createdAt: daysAgo(1),
      },
    ]);

    console.log("Seeded 3 demo users (password: password123):");
    console.log("  alex@example.com / password123");
    console.log("  maya@example.com / password123");
    console.log("  sam@example.com  / password123");

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("Seed error:", err.message);
    process.exit(1);
  }
}

runSeed();
