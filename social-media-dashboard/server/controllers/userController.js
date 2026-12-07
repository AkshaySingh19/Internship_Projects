const mongoose = require("mongoose");
const User = require("../models/User");
const { uploadBufferToCloudinary } = require("../middleware/upload");
const { createAndSendNotification } = require("../middleware/redisClient");

// GET /api/users?search= (discover users to follow or message)
async function listUsers(req, res) {
  try {
    const search = (req.query.search || "").trim();
    const filter = {};
    if (search) {
      filter.username = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }

    const users = await User.find(filter)
      .select("username bio avatar followers following")
      .sort({ username: 1 })
      .limit(30);

    return res.json({ users });
  } catch (err) {
    console.error("List users error:", err.message);
    return res.status(500).json({ message: "Failed to load users" });
  }
}

// GET /api/users/:id
async function getUserProfile(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user });
  } catch (err) {
    console.error("Get profile error:", err.message);
    return res.status(500).json({ message: "Failed to load profile" });
  }
}

// PUT /api/users/profile (update username, bio, and optional avatar via Cloudinary)
async function updateProfile(req, res) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (typeof req.body.username === "string" && req.body.username.trim().length >= 2) {
      const nextUsername = req.body.username.trim();
      const conflict = await User.findOne({
        username: nextUsername,
        _id: { $ne: user._id },
      });
      if (conflict) {
        return res.status(400).json({ message: "Username is already taken" });
      }
      user.username = nextUsername;
    }

    if (typeof req.body.bio === "string") {
      user.bio = req.body.bio.trim().slice(0, 300);
    }

    if (req.file) {
      const avatarUrl = await uploadBufferToCloudinary(req.file.buffer, "social_avatars");
      user.avatar = avatarUrl;
    }

    await user.save();

    const safeUser = await User.findById(user._id).select("-password");
    return res.json({ user: safeUser });
  } catch (err) {
    console.error("Update profile error:", err.message);
    return res.status(err.status || 500).json({
      message: err.message || "Failed to update profile",
    });
  }
}

// POST /api/users/:id/follow (toggle follow / unfollow; self-follow is blocked)
async function toggleFollow(req, res) {
  try {
    const targetId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(404).json({ message: "User not found" });
    }

    if (String(targetId) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot follow yourself" });
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const isFollowing = targetUser.followers.some(
      (id) => String(id) === String(req.user._id)
    );

    if (isFollowing) {
      await Promise.all([
        User.findByIdAndUpdate(req.user._id, { $pull: { following: targetId } }),
        User.findByIdAndUpdate(targetId, { $pull: { followers: req.user._id } }),
      ]);
    } else {
      await Promise.all([
        User.findByIdAndUpdate(req.user._id, { $addToSet: { following: targetId } }),
        User.findByIdAndUpdate(targetId, { $addToSet: { followers: req.user._id } }),
      ]);

      await createAndSendNotification({
        userId: targetId,
        type: "follow",
        fromUserId: req.user._id,
        io: req.app.get("io"),
      });
    }

    const [updatedCurrent, updatedTarget] = await Promise.all([
      User.findById(req.user._id).select("following"),
      User.findById(targetId).select("followers"),
    ]);

    return res.json({
      following: !isFollowing,
      followersCount: updatedTarget.followers.length,
      currentUserFollowing: updatedCurrent.following,
    });
  } catch (err) {
    console.error("Toggle follow error:", err.message);
    return res.status(500).json({ message: "Failed to update follow status" });
  }
}

module.exports = { listUsers, getUserProfile, updateProfile, toggleFollow };
