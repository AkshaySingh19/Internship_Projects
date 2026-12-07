const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
require("dotenv").config();

const Product = require("./models/Product");
const User = require("./models/User");
const { generateEmbedding } = require("./controllers/productController");

// 30 sample products across 5 categories, including multiple "shoe" items for search checks
const SAMPLE_PRODUCTS = [
  {
    name: "AeroStride Running Shoe",
    description: "Lightweight breathable mesh running shoe with cushioned foam sole for daily road runs.",
    price: 89.99,
    category: "Footwear",
    tags: ["shoe", "running", "mesh", "lightweight"],
    image: "https://placehold.co/600x400/eef2ff/312e81?text=AeroStride+Running+Shoe",
    stock: 24,
  },
  {
    name: "TrailBlaze Hiking Shoe",
    description: "Water-resistant outdoor trail shoe with deep rubber lugs for rocky terrain.",
    price: 119.5,
    category: "Footwear",
    tags: ["shoe", "hiking", "outdoor", "waterproof"],
    image: "https://placehold.co/600x400/eef2ff/312e81?text=TrailBlaze+Hiking+Shoe",
    stock: 14,
  },
  {
    name: "UrbanWalk Canvas Sneaker",
    description: "Minimalist low-top canvas shoe built for all-day city walking and casual outfits.",
    price: 54.0,
    category: "Footwear",
    tags: ["shoe", "sneaker", "canvas", "casual"],
    image: "https://placehold.co/600x400/eef2ff/312e81?text=UrbanWalk+Sneaker",
    stock: 30,
  },
  {
    name: "CourtPro Basketball Shoe",
    description: "High-ankle court shoe with responsive heel cushioning and herringbone traction.",
    price: 134.99,
    category: "Footwear",
    tags: ["shoe", "basketball", "sports", "cushion"],
    image: "https://placehold.co/600x400/eef2ff/312e81?text=CourtPro+Shoe",
    stock: 4,
  },
  {
    name: "Classic Leather Loafer",
    description: "Slip-on full-grain leather dress shoe with memory foam insole.",
    price: 98.0,
    category: "Footwear",
    tags: ["shoe", "leather", "dress", "casual"],
    image: "https://placehold.co/600x400/eef2ff/312e81?text=Leather+Loafer",
    stock: 12,
  },
  {
    name: "SwiftSprint Track Shoe",
    description: "Ultra-light speed training shoe designed for intervals and tempo workouts.",
    price: 109.0,
    category: "Footwear",
    tags: ["shoe", "running", "lightweight", "sports"],
    image: "https://placehold.co/600x400/eef2ff/312e81?text=SwiftSprint+Shoe",
    stock: 18,
  },
  {
    name: "NoiseCancel Wireless Headphones",
    description: "Over-ear Bluetooth headphones with active noise cancellation and 35-hour battery life.",
    price: 149.99,
    category: "Electronics",
    tags: ["audio", "wireless", "bluetooth", "headphones"],
    image: "https://placehold.co/600x400/ecfeff/164e63?text=Wireless+Headphones",
    stock: 16,
  },
  {
    name: "PulseFit Smart Watch",
    description: "Fitness tracker watch with heart rate monitor, sleep tracking, and GPS.",
    price: 129.0,
    category: "Electronics",
    tags: ["watch", "fitness", "wireless", "bluetooth"],
    image: "https://placehold.co/600x400/ecfeff/164e63?text=Smart+Watch",
    stock: 3,
  },
  {
    name: "Compact Mechanical Keyboard",
    description: "75% wireless mechanical keyboard with tactile switches and warm white backlight.",
    price: 84.5,
    category: "Electronics",
    tags: ["keyboard", "wireless", "desk", "work"],
    image: "https://placehold.co/600x400/ecfeff/164e63?text=Mechanical+Keyboard",
    stock: 20,
  },
  {
    name: "ErgoClick Wireless Mouse",
    description: "Sculpted rechargeable mouse with quiet clicks and adjustable DPI sensor.",
    price: 39.99,
    category: "Electronics",
    tags: ["mouse", "wireless", "desk", "work"],
    image: "https://placehold.co/600x400/ecfeff/164e63?text=Wireless+Mouse",
    stock: 35,
  },
  {
    name: "PocketPower 20000mAh Bank",
    description: "Fast USB-C portable power bank capable of charging laptops and phones on the go.",
    price: 45.0,
    category: "Electronics",
    tags: ["charger", "usb-c", "travel", "portable"],
    image: "https://placehold.co/600x400/ecfeff/164e63?text=Power+Bank",
    stock: 28,
  },
  {
    name: "BassBox Portable Speaker",
    description: "Splashproof Bluetooth speaker with rich bass and 12-hour playtime.",
    price: 59.99,
    category: "Electronics",
    tags: ["audio", "bluetooth", "portable", "outdoor"],
    image: "https://placehold.co/600x400/ecfeff/164e63?text=Bluetooth+Speaker",
    stock: 15,
  },
  {
    name: "Organic Cotton Crew Tee",
    description: "Soft heavyweight 100% organic cotton t-shirt with relaxed everyday fit.",
    price: 24.0,
    category: "Clothing",
    tags: ["cotton", "shirt", "casual", "basics"],
    image: "https://placehold.co/600x400/fdf2f8/831843?text=Cotton+Crew+Tee",
    stock: 50,
  },
  {
    name: "Fleece Zip Hoodie",
    description: "Warm brushed-fleece zip-up hoodie with front pockets and ribbed cuffs.",
    price: 58.0,
    category: "Clothing",
    tags: ["hoodie", "fleece", "casual", "warm"],
    image: "https://placehold.co/600x400/fdf2f8/831843?text=Fleece+Hoodie",
    stock: 22,
  },
  {
    name: "Stretch Chino Pants",
    description: "Tailored straight-fit chinos made with breathable cotton stretch twill.",
    price: 64.5,
    category: "Clothing",
    tags: ["pants", "cotton", "work", "casual"],
    image: "https://placehold.co/600x400/fdf2f8/831843?text=Chino+Pants",
    stock: 19,
  },
  {
    name: "AllWeather Windbreaker Jacket",
    description: "Packable water-repellent jacket built for windy commutes and light rain.",
    price: 79.0,
    category: "Clothing",
    tags: ["jacket", "waterproof", "outdoor", "travel"],
    image: "https://placehold.co/600x400/fdf2f8/831843?text=Windbreaker+Jacket",
    stock: 5,
  },
  {
    name: "Merino Wool Crew Sweater",
    description: "Fine-knit merino wool sweater that keeps you warm without bulk.",
    price: 88.0,
    category: "Clothing",
    tags: ["sweater", "wool", "warm", "work"],
    image: "https://placehold.co/600x400/fdf2f8/831843?text=Merino+Sweater",
    stock: 11,
  },
  {
    name: "DryFit Running Shorts",
    description: "Quick-dry athletic shorts with zippered phone pocket and inner liner.",
    price: 34.0,
    category: "Clothing",
    tags: ["shorts", "running", "sports", "lightweight"],
    image: "https://placehold.co/600x400/fdf2f8/831843?text=Running+Shorts",
    stock: 27,
  },
  {
    name: "Commuter Laptop Backpack",
    description: "Water-resistant 22L backpack with padded 16-inch laptop sleeve and hidden pocket.",
    price: 74.99,
    category: "Accessories",
    tags: ["bag", "travel", "work", "waterproof"],
    image: "https://placehold.co/600x400/fefce8/713f12?text=Laptop+Backpack",
    stock: 17,
  },
  {
    name: "Minimalist Leather Wallet",
    description: "Slim RFID-blocking bifold wallet crafted from vegetable-tanned leather.",
    price: 42.0,
    category: "Accessories",
    tags: ["leather", "wallet", "basics", "travel"],
    image: "https://placehold.co/600x400/fefce8/713f12?text=Leather+Wallet",
    stock: 32,
  },
  {
    name: "Polarized Classic Sunglasses",
    description: "UV400 polarized sunglasses with lightweight acetate frame and hard case.",
    price: 49.5,
    category: "Accessories",
    tags: ["sunglasses", "outdoor", "travel", "casual"],
    image: "https://placehold.co/600x400/fefce8/713f12?text=Sunglasses",
    stock: 21,
  },
  {
    name: "Insulated Steel Water Bottle",
    description: "Double-wall vacuum stainless steel bottle keeps drinks cold 24h or hot 12h.",
    price: 28.0,
    category: "Accessories",
    tags: ["bottle", "outdoor", "sports", "travel"],
    image: "https://placehold.co/600x400/fefce8/713f12?text=Water+Bottle",
    stock: 40,
  },
  {
    name: "Canvas Weekend Duffel Bag",
    description: "Carry-on sized canvas travel duffel with detachable padded shoulder strap.",
    price: 68.0,
    category: "Accessories",
    tags: ["bag", "canvas", "travel", "casual"],
    image: "https://placehold.co/600x400/fefce8/713f12?text=Duffel+Bag",
    stock: 9,
  },
  {
    name: "Ribbed Cotton Sports Socks (3-Pack)",
    description: "Cushioned arch-support athletic crew socks made for running and gym sessions.",
    price: 18.0,
    category: "Accessories",
    tags: ["socks", "running", "sports", "cotton"],
    image: "https://placehold.co/600x400/fefce8/713f12?text=Sports+Socks",
    stock: 60,
  },
  {
    name: "LED Architect Desk Lamp",
    description: "Adjustable metal desk lamp with stepless dimming and eye-care warm/cool modes.",
    price: 52.0,
    category: "Home",
    tags: ["lamp", "desk", "work", "lighting"],
    image: "https://placehold.co/600x400/f0fdf4/14532d?text=Desk+Lamp",
    stock: 15,
  },
  {
    name: "Ceramic Pour-Over Coffee Set",
    description: "Hand-glazed ceramic coffee dripper and matching carafe for clean morning brews.",
    price: 44.0,
    category: "Home",
    tags: ["coffee", "kitchen", "ceramic", "gift"],
    image: "https://placehold.co/600x400/f0fdf4/14532d?text=Coffee+Set",
    stock: 13,
  },
  {
    name: "Bamboo Monitor Riser Stand",
    description: "Ergonomic desk stand made from solid bamboo with space to slide your keyboard under.",
    price: 46.0,
    category: "Home",
    tags: ["desk", "work", "bamboo", "organizer"],
    image: "https://placehold.co/600x400/f0fdf4/14532d?text=Monitor+Stand",
    stock: 2,
  },
  {
    name: "Woven Cotton Throw Blanket",
    description: "Breathable textured cotton throw blanket for sofa or bed.",
    price: 38.0,
    category: "Home",
    tags: ["blanket", "cotton", "warm", "gift"],
    image: "https://placehold.co/600x400/f0fdf4/14532d?text=Throw+Blanket",
    stock: 25,
  },
  {
    name: "Cedar & Bergamot Soy Candle",
    description: "Hand-poured natural soy wax candle with 45-hour clean burn time.",
    price: 22.0,
    category: "Home",
    tags: ["candle", "gift", "lighting", "relax"],
    image: "https://placehold.co/600x400/f0fdf4/14532d?text=Soy+Candle",
    stock: 33,
  },
  {
    name: "Non-Slip Natural Cork Yoga Mat",
    description: "Eco-friendly cork surface yoga mat with high-density cushioning for home workouts.",
    price: 62.0,
    category: "Home",
    tags: ["yoga", "fitness", "sports", "cushion"],
    image: "https://placehold.co/600x400/f0fdf4/14532d?text=Cork+Yoga+Mat",
    stock: 10,
  },
];

async function runSeed() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("Missing MONGO_URI in server/.env");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB for seeding...");

    // Reset products and insert the 30 sample products
    await Product.deleteMany({});

    const productsToInsert = [];
    for (const item of SAMPLE_PRODUCTS) {
      const embedding = await generateEmbedding(`${item.name}. ${item.description}`);
      productsToInsert.push({
        ...item,
        embedding: embedding || [],
      });
    }

    await Product.insertMany(productsToInsert);
    console.log(`Seeded ${productsToInsert.length} products.`);

    // Create sample admin and customer accounts if they do not exist yet
    const adminEmail = "admin@example.com";
    const userEmail = "user@example.com";

    if (!(await User.findOne({ email: adminEmail }))) {
      const password = await bcrypt.hash("admin123", 10);
      await User.create({ name: "Admin User", email: adminEmail, password, role: "admin" });
      console.log("Created sample admin: admin@example.com / admin123");
    }

    if (!(await User.findOne({ email: userEmail }))) {
      const password = await bcrypt.hash("user123", 10);
      await User.create({ name: "Demo Customer", email: userEmail, password, role: "user" });
      console.log("Created sample customer: user@example.com / user123");
    }

    await mongoose.disconnect();
    console.log("Seeding complete.");
    process.exit(0);
  } catch (err) {
    console.error("Seed error:", err.message);
    process.exit(1);
  }
}

runSeed();
