const multer = require("multer");
const { v2: cloudinary } = require("cloudinary");

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB limit

// Configure Cloudinary if credentials are present in .env
if (
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

// Keep uploads in memory and accept only image files up to 5 MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      const err = new Error("Only image files (JPG, PNG, WEBP, GIF) are allowed");
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

// Express wrapper so Multer size/type errors return clean 400 JSON messages
function handleSingleImageUpload(fieldName) {
  const middleware = upload.single(fieldName);
  return (req, res, next) => {
    middleware(req, res, (err) => {
      if (!err) return next();

      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: "Image must be 5 MB or smaller" });
      }
      return res.status(err.status || 400).json({
        message: err.message || "Invalid image upload",
      });
    });
  };
}

// Upload an in-memory buffer to Cloudinary and return its secure URL
function uploadBufferToCloudinary(buffer, folder = "social_dashboard") {
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    const err = new Error(
      "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env."
    );
    err.status = 503;
    return Promise.reject(err);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

module.exports = { handleSingleImageUpload, uploadBufferToCloudinary };
