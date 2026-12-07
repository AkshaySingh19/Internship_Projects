const express = require("express");
const {
  getAdminSummary,
  getAllOrders,
  updateOrderStatus,
} = require("../controllers/adminController");
const { protect, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// All routes in this router require a logged-in admin user
router.use(protect, requireAdmin);

router.get("/summary", getAdminSummary);
router.get("/orders", getAllOrders);
router.put("/orders/:id/status", updateOrderStatus);

module.exports = router;
