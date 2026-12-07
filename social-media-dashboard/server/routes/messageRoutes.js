const express = require("express");
const {
  getConversations,
  getMessagesWithUser,
  sendMessageRest,
} = require("../controllers/messageController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/conversations", getConversations);
router.get("/:userId", getMessagesWithUser);
router.post("/:userId", sendMessageRest);

module.exports = router;
