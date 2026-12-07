import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import { useCart } from "../context/CartContext";

const FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="#e2e8f0"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#475569">No Image</text></svg>`
  );

// Save recently viewed product IDs in localStorage for home page recommendations
function recordViewedProduct(productId) {
  try {
    const raw = localStorage.getItem("recentlyViewed");
    const existing = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(existing) ? existing.filter((id) => id !== productId) : [];
    list.unshift(productId);
    localStorage.setItem("recentlyViewed", JSON.stringify(list.slice(0, 6)));
  } catch {
    // Ignore storage errors
  }
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [similarMethod, setSimilarMethod] = useState("rules");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setQuantity(1);

    Promise.all([
      api.get(`/products/${id}`),
      api.get(`/products/${id}/similar`).catch(() => ({ data: { products: [] } })),
    ])
      .then(([prodRes, simRes]) => {
        if (!active) return;
        setProduct(prodRes.data.product);
        setSimilar(simRes.data.products || []);
        setSimilarMethod(simRes.data.method || "rules");
        recordViewedProduct(id);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || "Product not found.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  function handleAddToCart() {
    if (!product) return;
    addToCart(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Loading product...
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-red-600">{error || "Product not found."}</p>
        <Link to="/" className="mt-4 inline-block text-sm text-indigo-600 hover:underline">
          Back to shop
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div>
        <Link to="/" className="text-sm text-indigo-600 hover:underline">
          &larr; Back to all products
        </Link>
      </div>

      <div className="grid gap-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
        <img
          src={product.image || FALLBACK_IMAGE}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          className="h-80 w-full rounded-lg bg-slate-100 object-cover"
        />

        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              {product.category}
            </span>
            <h1 className="text-3xl font-bold text-slate-900">{product.name}</h1>
            <p className="text-2xl font-bold text-indigo-600">
              ${Number(product.price).toFixed(2)}
            </p>
            <p className="text-sm leading-relaxed text-slate-600">
              {product.description}
            </p>

            {product.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {product.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-4">
            <p
              className={`text-sm font-medium ${
                product.stock > 0 ? "text-emerald-600" : "text-red-600"
              }`}
            >
              {product.stock > 0 ? `${product.stock} available in stock` : "Out of stock"}
            </p>

            <div className="flex items-center gap-3">
              <label htmlFor="qty" className="text-sm font-medium text-slate-700">
                Qty:
              </label>
              <input
                id="qty"
                type="number"
                min="1"
                max={Math.max(1, product.stock)}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-20 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleAddToCart}
                className="flex-1 rounded-md bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300 cursor-pointer"
              >
                {added ? "Added to Cart!" : "Add to Cart"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Step 6: Similar Products */}
      {similar.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Similar Products</h2>
            <span className="text-xs text-slate-400">
              Matched via {similarMethod === "embeddings" ? "AI embeddings" : "category, tags & price"}
            </span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
