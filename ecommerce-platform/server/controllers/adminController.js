const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");

const ALLOWED_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];

// GET /api/admin/summary
async function getAdminSummary(req, res) {
  try {
    const [totalOrders, revenueAgg, lowStockProducts] = await Promise.all([
      Order.countDocuments(),
      Order.aggregate([
        { $match: { paid: true } },
        { $group: { _id: null, totalRevenue: { $sum: "$total" }, paidOrders: { $sum: 1 } } },
      ]),
      Product.find({ stock: { $lte: 5 } }).sort({ stock: 1 }).select("name stock category price"),
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const paidOrders = revenueAgg[0]?.paidOrders || 0;

    return res.json({
      totalOrders,
      paidOrders,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
    });
  } catch (err) {
    console.error("Admin summary error:", err.message);
    return res.status(500).json({ message: "Failed to load admin summary" });
  }
}

// GET /api/admin/orders
async function getAllOrders(req, res) {
  try {
    const orders = await Order.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    console.error("Get all orders error:", err.message);
    return res.status(500).json({ message: "Failed to load orders" });
  }
}

// PUT /api/admin/orders/:id/status
async function updateOrderStatus(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Order not found" });
    }

    const { status } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid order status" });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate("user", "name email");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    return res.json({ order });
  } catch (err) {
    console.error("Update order status error:", err.message);
    return res.status(500).json({ message: "Failed to update order status" });
  }
}

module.exports = { getAdminSummary, getAllOrders, updateOrderStatus };
