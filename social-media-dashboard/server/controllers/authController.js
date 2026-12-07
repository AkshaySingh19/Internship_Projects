const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { validationResult } = require("express-validator");
const User = require("../models/User");

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function formatUser(user) {
  return {
    id: user._id,
    _id: user._id,
    username: user.username,
    email: user.email,
    bio: user.bio || "",
    avatar: user.avatar || "",
    followers: user.followers || [],
    following: user.following || [],
  };
}

// POST /api/auth/register
async function register(req, res) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }

    const { username, email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    const cleanUsername = username.trim();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: cleanUsername }],
    });
    if (existing) {
      return res.status(400).json({
        message:
          existing.email === normalizedEmail
            ? "Email is already registered"
            : "Username is already taken",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      username: cleanUsername,
      email: normalizedEmail,
      password: hashedPassword,
    });

    const token = signToken(user._id);
    return res.status(201).json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Register error:", err.message);
    return res.status(500).json({ message: "Server error during registration" });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }

    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = signToken(user._id);
    return res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Login error:", err.message);
    return res.status(500).json({ message: "Server error during login" });
  }
}

// GET /api/auth/me
async function getMe(req, res) {
  return res.json({ user: formatUser(req.user) });
}

module.exports = { register, login, getMe, formatUser };
