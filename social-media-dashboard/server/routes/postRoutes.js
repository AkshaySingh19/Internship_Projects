const express = require("express");
const {
  createPost,
  getFeed,
  getUserPosts,
  deletePost,
  toggleLike,
  addComment,
} = require("../controllers/postController");
const { protect } = require("../middleware/auth");
const { handleSingleImageUpload } = require("../middleware/upload");

const router = express.Router();

router.use(protect);

router.get("/", getFeed);
router.get("/user/:userId", getUserPosts);
router.post("/", handleSingleImageUpload("image"), createPost);
router.delete("/:id", deletePost);
router.post("/:id/like", toggleLike);
router.post("/:id/comments", addComment);

module.exports = router;
