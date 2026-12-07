const express = require("express");
const {
  createCheckoutSession,
  getMyOrders,
  getOrderBySession,
} = require("../controllers/orderController");
const { protect } = require("../middleware/auth");

const router = express.Router();

// Start Stripe Checkout using server-verified product prices
router.post("/checkout", protect, createCheckoutSession);

// Logged-in user's order history and session lookup
router.get("/orders/mine", protect, getMyOrders);
router.get("/orders/session/:sessionId", protect, getOrderBySession);

module.exports = router;
