const express = require("express");
const {
  listUsers,
  getUserProfile,
  updateProfile,
  toggleFollow,
} = require("../controllers/userController");
const { protect } = require("../middleware/auth");
const { handleSingleImageUpload } = require("../middleware/upload");

const router = express.Router();

router.use(protect);

router.get("/", listUsers);
router.put("/profile", handleSingleImageUpload("avatar"), updateProfile);
router.get("/:id", getUserProfile);
router.post("/:id/follow", toggleFollow);

module.exports = router;
