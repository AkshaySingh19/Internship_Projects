const mongoose = require("mongoose");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const User = require("../models/User");

// GET /api/analytics?days=30
async function getAnalytics(req, res) {
  try {
    const allowedDays = [7, 30, 90];
    const requestedDays = parseInt(req.query.days, 10);
    const days = allowedDays.includes(requestedDays) ? requestedDays : 30;

    const userId = new mongoose.Types.ObjectId(req.user._id);
    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

    // Fetch current user's follower count and all post IDs for comment aggregation
    const [currentUser, userPosts, dailyLikesAgg, topPostsAgg] = await Promise.all([
      User.findById(userId).select("followers"),
      Post.find({ author: userId }).select("_id likes"),
      Post.aggregate([
        { $match: { author: userId, createdAt: { $gte: startDate } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            likes: { $sum: { $size: "$likes" } },
          },
        },
      ]),
      Post.aggregate([
        { $match: { author: userId } },
        {
          $lookup: {
            from: "comments",
            localField: "_id",
            foreignField: "post",
            as: "commentDocs",
          },
        },
        {
          $addFields: {
            likesCount: { $size: "$likes" },
            commentsCount: { $size: "$commentDocs" },
            engagement: { $add: [{ $size: "$likes" }, { $size: "$commentDocs" }] },
          },
        },
        { $sort: { engagement: -1, createdAt: -1 } },
        { $limit: 5 },
        {
          $project: {
            text: 1,
            createdAt: 1,
            likesCount: 1,
            commentsCount: 1,
            engagement: 1,
          },
        },
      ]),
    ]);

    const userPostIds = userPosts.map((p) => p._id);
    const totalPosts = userPosts.length;
    const totalLikes = userPosts.reduce((sum, p) => sum + (p.likes?.length || 0), 0);

    const [totalComments, dailyCommentsAgg] = await Promise.all([
      userPostIds.length > 0 ? Comment.countDocuments({ post: { $in: userPostIds } }) : 0,
      userPostIds.length > 0
        ? Comment.aggregate([
            {
              $match: {
                post: { $in: userPostIds },
                createdAt: { $gte: startDate },
              },
            },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                comments: { $sum: 1 },
              },
            },
          ])
        : [],
    ]);

    const likesByDay = new Map(dailyLikesAgg.map((d) => [d._id, d.likes]));
    const commentsByDay = new Map(dailyCommentsAgg.map((d) => [d._id, d.comments]));

    // Build a complete date series so the Recharts line chart shows every day in range
    const dailySeries = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setUTCDate(startDate.getUTCDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      dailySeries.push({
        date: dateStr,
        likes: likesByDay.get(dateStr) || 0,
        comments: commentsByDay.get(dateStr) || 0,
      });
    }

    return res.json({
      days,
      summary: {
        totalPosts,
        totalLikes,
        totalComments,
        followers: currentUser?.followers?.length || 0,
      },
      dailySeries,
      topPosts: topPostsAgg,
    });
  } catch (err) {
    console.error("Analytics error:", err.message);
    return res.status(500).json({ message: "Failed to load analytics" });
  }
}

module.exports = { getAnalytics };
