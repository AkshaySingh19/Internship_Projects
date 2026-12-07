const express = require("express");
const { body } = require("express-validator");
const {
  getProducts,
  getProductById,
  getSimilarProducts,
  getRecommendedForYou,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");
const { protect, optionalAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

const createValidators = [
  body("name").trim().notEmpty().withMessage("Product name is required"),
  body("description").trim().notEmpty().withMessage("Description is required"),
  body("price").isFloat({ min: 0 }).withMessage("Price must be 0 or greater"),
  body("category").trim().notEmpty().withMessage("Category is required"),
  body("stock").optional().isInt({ min: 0 }).withMessage("Stock must be 0 or greater"),
];

const updateValidators = [
  body("name").optional().trim().notEmpty().withMessage("Product name cannot be empty"),
  body("description").optional().trim().notEmpty().withMessage("Description cannot be empty"),
  body("price").optional().isFloat({ min: 0 }).withMessage("Price must be 0 or greater"),
  body("category").optional().trim().notEmpty().withMessage("Category cannot be empty"),
  body("stock").optional().isInt({ min: 0 }).withMessage("Stock must be 0 or greater"),
];

// Public catalog and recommendation routes
router.get("/", getProducts);
router.get("/recommended", optionalAuth, getRecommendedForYou);
router.get("/:id/similar", getSimilarProducts);
router.get("/:id", getProductById);

// Admin-only product management routes
router.post("/", protect, requireAdmin, createValidators, createProduct);
router.put("/:id", protect, requireAdmin, updateValidators, updateProduct);
router.delete("/:id", protect, requireAdmin, deleteProduct);

module.exports = router;
