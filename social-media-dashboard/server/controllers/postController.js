const mongoose = require("mongoose");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const { uploadBufferToCloudinary } = require("../middleware/upload");
const { createAndSendNotification } = require("../middleware/redisClient");

// Attach comments array to each post object cleanly
async function attachComments(posts) {
  if (posts.length === 0) return [];
  const postIds = posts.map((p) => p._id);
  const comments = await Comment.find({ post: { $in: postIds } })
    .populate("author", "username avatar")
    .sort({ createdAt: 1 });

  const commentsByPost = new Map();
  for (const comment of comments) {
    const key = String(comment.post);
    if (!commentsByPost.has(key)) commentsByPost.set(key, []);
    commentsByPost.get(key).push(comment);
  }

  return posts.map((post) => {
    const obj = post.toObject();
    obj.comments = commentsByPost.get(String(post._id)) || [];
    return obj;
  });
}

// POST /api/posts (create post with text and optional image)
async function createPost(req, res) {
  try {
    const text = (req.body.text || "").trim();
    if (!text) {
      return res.status(400).json({ message: "Post text is required" });
    }

    let imageUrl = "";
    if (req.file) {
      imageUrl = await uploadBufferToCloudinary(req.file.buffer, "social_posts");
    }

    const created = await Post.create({
      author: req.user._id,
      text,
      image: imageUrl,
    });

    const populated = await Post.findById(created._id).populate(
      "author",
      "username avatar"
    );
    const postObj = populated.toObject();
    postObj.comments = [];

    return res.status(201).json({ post: postObj });
  } catch (err) {
    console.error("Create post error:", err.message);
    return res.status(err.status || 500).json({
      message: err.message || "Failed to create post",
    });
  }
}

// GET /api/posts?page=1&limit=10&mode=following|all
async function getFeed(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(25, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const mode = req.query.mode === "all" ? "all" : "following";
    const skip = (page - 1) * limit;

    // Show posts from followed users (plus own posts) in Following mode
    const filter = {};
    if (mode === "following") {
      const followingIds = req.user.following || [];
      filter.author = { $in: [req.user._id, ...followingIds] };
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate("author", "username avatar")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Post.countDocuments(filter),
    ]);

    const postsWithComments = await attachComments(posts);

    return res.json({
      posts: postsWithComments,
      page,
      hasMore: skip + posts.length < total,
      total,
    });
  } catch (err) {
    console.error("Get feed error:", err.message);
    return res.status(500).json({ message: "Failed to load feed" });
  }
}

// GET /api/posts/user/:userId
async function getUserPosts(req, res) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(404).json({ message: "User not found" });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(25, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      Post.find({ author: userId })
        .populate("author", "username avatar")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Post.countDocuments({ author: userId }),
    ]);

    const postsWithComments = await attachComments(posts);

    return res.json({
      posts: postsWithComments,
      page,
      hasMore: skip + posts.length < total,
      total,
    });
  } catch (err) {
    console.error("Get user posts error:", err.message);
    return res.status(500).json({ message: "Failed to load user posts" });
  }
}

// DELETE /api/posts/:id (author only)
async function deletePost(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Post not found" });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (String(post.author) !== String(req.user._id)) {
      return res.status(403).json({ message: "You can only delete your own posts" });
    }

    await Promise.all([
      Comment.deleteMany({ post: post._id }),
      Post.findByIdAndDelete(post._id),
    ]);

    return res.json({ message: "Post deleted" });
  } catch (err) {
    console.error("Delete post error:", err.message);
    return res.status(500).json({ message: "Failed to delete post" });
  }
}

// POST /api/posts/:id/like (toggle like / unlike safely without duplicate likes)
async function toggleLike(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Post not found" });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const alreadyLiked = post.likes.some(
      (id) => String(id) === String(req.user._id)
    );

    const updated = await Post.findByIdAndUpdate(
      post._id,
      alreadyLiked
        ? { $pull: { likes: req.user._id } }
        : { $addToSet: { likes: req.user._id } },
      { new: true }
    );

    if (!alreadyLiked) {
      await createAndSendNotification({
        userId: post.author,
        type: "like",
        fromUserId: req.user._id,
        postId: post._id,
        io: req.app.get("io"),
      });
    }

    return res.json({
      liked: !alreadyLiked,
      likes: updated.likes,
    });
  } catch (err) {
    console.error("Toggle like error:", err.message);
    return res.status(500).json({ message: "Failed to update like" });
  }
}

// POST /api/posts/:id/comments
async function addComment(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Post not found" });
    }

    const text = (req.body.text || "").trim();
    if (!text) {
      return res.status(400).json({ message: "Comment text is required" });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const created = await Comment.create({
      post: post._id,
      author: req.user._id,
      text,
    });

    const populated = await Comment.findById(created._id).populate(
      "author",
      "username avatar"
    );

    await createAndSendNotification({
      userId: post.author,
      type: "comment",
      fromUserId: req.user._id,
      postId: post._id,
      io: req.app.get("io"),
    });

    return res.status(201).json({ comment: populated });
  } catch (err) {
    console.error("Add comment error:", err.message);
    return res.status(500).json({ message: "Failed to add comment" });
  }
}

module.exports = {
  createPost,
  getFeed,
  getUserPosts,
  deletePost,
  toggleLike,
  addComment,
};
