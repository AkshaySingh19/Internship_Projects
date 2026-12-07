const mongoose = require("mongoose");
const { validationResult } = require("express-validator");
const Product = require("../models/Product");
const Order = require("../models/Order");

// Convert a comma-separated string or array into clean trimmed tags
function parseTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof rawTags === "string") {
    return rawTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

// Compute cosine similarity between two equal-length numeric vectors
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return -1;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return -1;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Version 1 recommendation scoring: same category, shared tags, and similar price
function scoreRuleSimilarity(base, candidate) {
  let score = 0;

  if (base.category && candidate.category && base.category.toLowerCase() === candidate.category.toLowerCase()) {
    score += 5;
  }

  const baseTags = new Set((base.tags || []).map((t) => t.toLowerCase()));
  for (const tag of candidate.tags || []) {
    if (baseTags.has(tag.toLowerCase())) {
      score += 2;
    }
  }

  const maxPrice = Math.max(base.price || 1, candidate.price || 1);
  const priceDiffRatio = Math.abs((base.price || 0) - (candidate.price || 0)) / maxPrice;
  score += Math.max(0, 3 * (1 - priceDiffRatio));

  return score;
}

// Version 2: generate an embedding vector via OpenAI if OPENAI_API_KEY is set; otherwise return null
async function generateEmbedding(text) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const model = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: text,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const vector = data?.data?.[0]?.embedding;
    return Array.isArray(vector) ? vector : null;
  } catch (err) {
    return null;
  }
}

// Strip embedding vector before sending product JSON to the browser
function stripEmbedding(productDoc) {
  const obj = productDoc.toObject ? productDoc.toObject() : { ...productDoc };
  delete obj.embedding;
  return obj;
}

// Rank candidate products by cosine similarity when embeddings exist, else fall back to rules
function rankSimilarProducts(baseProducts, candidates, limit = 4) {
  const hasBaseEmbeddings =
    process.env.OPENAI_API_KEY &&
    baseProducts.some((p) => Array.isArray(p.embedding) && p.embedding.length > 0);

  if (hasBaseEmbeddings) {
    const validBases = baseProducts.filter((p) => Array.isArray(p.embedding) && p.embedding.length > 0);
    const vectorMatches = candidates.filter(
      (c) => Array.isArray(c.embedding) && c.embedding.length === validBases[0].embedding.length
    );

    if (vectorMatches.length > 0) {
      const scored = vectorMatches
        .map((candidate) => {
          const bestSim = Math.max(
            ...validBases.map((base) => cosineSimilarity(base.embedding, candidate.embedding))
          );
          return { product: candidate, score: bestSim };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => stripEmbedding(entry.product));

      return { products: scored, method: "embeddings" };
    }
  }

  // Fallback to Version 1 rule-based similarity
  const scored = candidates
    .map((candidate) => {
      const bestScore = Math.max(
        ...baseProducts.map((base) => scoreRuleSimilarity(base, candidate))
      );
      return { product: candidate, score: bestScore };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => stripEmbedding(entry.product));

  return { products: scored, method: "rules" };
}

// GET /api/products?search=&category=&minPrice=&maxPrice=&sort=&page=&limit=
async function getProducts(req, res) {
  try {
    const {
      search = "",
      category = "",
      minPrice = "",
      maxPrice = "",
      sort = "newest",
      page = "1",
      limit = "12",
    } = req.query;

    const filter = {};

    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: regex }, { description: regex }, { tags: regex }];
    }

    if (category && category.toLowerCase() !== "all") {
      filter.category = category.trim();
    }

    if (minPrice !== "" || maxPrice !== "") {
      filter.price = {};
      if (minPrice !== "" && !Number.isNaN(Number(minPrice))) {
        filter.price.$gte = Number(minPrice);
      }
      if (maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
        filter.price.$lte = Number(maxPrice);
      }
      if (Object.keys(filter.price).length === 0) {
        delete filter.price;
      }
    }

    const sortOptions = {
      newest: { createdAt: -1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      name_asc: { name: 1 },
    };
    const sortQuery = sortOptions[sort] || sortOptions.newest;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [products, total, categories] = await Promise.all([
      Product.find(filter).sort(sortQuery).skip(skip).limit(limitNum),
      Product.countDocuments(filter),
      Product.distinct("category"),
    ]);

    return res.json({
      products,
      page: pageNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
      total,
      categories: categories.sort(),
    });
  } catch (err) {
    console.error("Get products error:", err.message);
    return res.status(500).json({ message: "Failed to load products" });
  }
}

// GET /api/products/:id
async function getProductById(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Product not found" });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    return res.json({ product });
  } catch (err) {
    console.error("Get product error:", err.message);
    return res.status(500).json({ message: "Failed to load product" });
  }
}

// GET /api/products/:id/similar
async function getSimilarProducts(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Product not found" });
    }

    const target = await Product.findById(req.params.id).select("+embedding");
    if (!target) {
      return res.status(404).json({ message: "Product not found" });
    }

    const candidates = await Product.find({ _id: { $ne: target._id } }).select("+embedding");
    const result = rankSimilarProducts([target], candidates, 4);
    return res.json(result);
  } catch (err) {
    console.error("Get similar products error:", err.message);
    return res.status(500).json({ message: "Failed to load similar products" });
  }
}

// GET /api/products/recommended?viewed=id1,id2...
async function getRecommendedForYou(req, res) {
  try {
    const seedIds = new Set();

    // Include product ids from the user's viewed history query param
    if (typeof req.query.viewed === "string" && req.query.viewed.trim()) {
      for (const id of req.query.viewed.split(",")) {
        const trimmed = id.trim();
        if (mongoose.Types.ObjectId.isValid(trimmed)) {
          seedIds.add(trimmed);
        }
      }
    }

    // Also include products from the logged-in user's past orders
    if (req.user) {
      const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5);
      for (const order of orders) {
        for (const item of order.items) {
          if (item.product) {
            seedIds.add(item.product.toString());
          }
        }
      }
    }

    if (seedIds.size === 0) {
      const fallback = await Product.find({ stock: { $gt: 0 } }).sort({ createdAt: -1 }).limit(4);
      return res.json({ products: fallback, method: "popular" });
    }

    const seedIdArray = Array.from(seedIds);
    const [baseProducts, candidates] = await Promise.all([
      Product.find({ _id: { $in: seedIdArray } }).select("+embedding"),
      Product.find({ _id: { $nin: seedIdArray }, stock: { $gt: 0 } }).select("+embedding"),
    ]);

    if (baseProducts.length === 0 || candidates.length === 0) {
      const fallback = await Product.find({ stock: { $gt: 0 } }).sort({ createdAt: -1 }).limit(4);
      return res.json({ products: fallback, method: "popular" });
    }

    const result = rankSimilarProducts(baseProducts, candidates, 4);
    return res.json(result);
  } catch (err) {
    console.error("Recommended products error:", err.message);
    return res.status(500).json({ message: "Failed to load recommendations" });
  }
}

// POST /api/products (admin only)
async function createProduct(req, res) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }

    const { name, description, price, category, tags, image, stock } = req.body;
    const embedding = await generateEmbedding(`${name}. ${description}`);

    const product = await Product.create({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      category: category.trim(),
      tags: parseTags(tags),
      image: (image || "").trim(),
      stock: Number(stock) || 0,
      embedding: embedding || [],
    });

    return res.status(201).json({ product: stripEmbedding(product) });
  } catch (err) {
    console.error("Create product error:", err.message);
    return res.status(500).json({ message: "Failed to create product" });
  }
}

// PUT /api/products/:id (admin only)
async function updateProduct(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Product not found" });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: errors.array()[0].msg });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const { name, description, price, category, tags, image, stock } = req.body;
    const textChanged =
      (name !== undefined && name.trim() !== product.name) ||
      (description !== undefined && description.trim() !== product.description);

    if (name !== undefined) product.name = name.trim();
    if (description !== undefined) product.description = description.trim();
    if (price !== undefined) product.price = Number(price);
    if (category !== undefined) product.category = category.trim();
    if (tags !== undefined) product.tags = parseTags(tags);
    if (image !== undefined) product.image = image.trim();
    if (stock !== undefined) product.stock = Number(stock);

    if (textChanged) {
      const embedding = await generateEmbedding(`${product.name}. ${product.description}`);
      if (embedding) {
        product.embedding = embedding;
      }
    }

    await product.save();
    return res.json({ product: stripEmbedding(product) });
  } catch (err) {
    console.error("Update product error:", err.message);
    return res.status(500).json({ message: "Failed to update product" });
  }
}

// DELETE /api/products/:id (admin only)
async function deleteProduct(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Product not found" });
    }

    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    return res.json({ message: "Product deleted" });
  } catch (err) {
    console.error("Delete product error:", err.message);
    return res.status(500).json({ message: "Failed to delete product" });
  }
}

module.exports = {
  getProducts,
  getProductById,
  getSimilarProducts,
  getRecommendedForYou,
  createProduct,
  updateProduct,
  deleteProduct,
  generateEmbedding,
};
