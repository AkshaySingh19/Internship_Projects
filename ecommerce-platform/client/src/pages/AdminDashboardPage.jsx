import { useEffect, useState } from "react";
import api from "../api/axios";

const EMPTY_FORM = {
  name: "",
  description: "",
  price: "",
  category: "",
  tags: "",
  image: "",
  stock: "",
};

const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState({
    totalOrders: 0,
    paidOrders: 0,
    totalRevenue: 0,
    lowStockCount: 0,
    lowStockProducts: [],
  });
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stockEdits, setStockEdits] = useState({});

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadDashboardData() {
    setLoading(true);
    setError("");
    try {
      const [sumRes, prodRes, ordRes] = await Promise.all([
        api.get("/admin/summary"),
        api.get("/products", { params: { limit: 50, sort: "newest" } }),
        api.get("/admin/orders"),
      ]);

      setSummary(sumRes.data);
      const loadedProducts = prodRes.data.products || [];
      setProducts(loadedProducts);

      const initialStocks = {};
      for (const p of loadedProducts) {
        initialStocks[p._id] = p.stock;
      }
      setStockEdits(initialStocks);
      setOrders(ordRes.data.orders || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load admin dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function handleSaveProduct(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const payload = {
      name: form.name,
      description: form.description,
      price: Number(form.price),
      category: form.category,
      tags: form.tags,
      image: form.image,
      stock: Number(form.stock) || 0,
    };

    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        setMessage("Product updated.");
      } else {
        await api.post("/products", payload);
        setMessage("Product created.");
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save product.");
    }
  }

  function startEdit(product) {
    setEditingId(product._id);
    setForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      category: product.category,
      tags: (product.tags || []).join(", "),
      image: product.image || "",
      stock: String(product.stock),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveStock(productId) {
    setError("");
    setMessage("");
    try {
      await api.put(`/products/${productId}`, { stock: Number(stockEdits[productId]) });
      setMessage("Stock updated.");
      await loadDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update stock.");
    }
  }

  async function handleDeleteProduct(productId) {
    setError("");
    setMessage("");
    try {
      await api.delete(`/products/${productId}`);
      setMessage("Product deleted.");
      await loadDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete product.");
    }
  }

  async function handleOrderStatusChange(orderId, status) {
    setError("");
    setMessage("");
    try {
      await api.put(`/admin/orders/${orderId}/status`, { status });
      setMessage("Order status updated.");
      await loadDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update order status.");
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading admin dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-sm text-slate-500">
          Manage products, stock levels, and customer orders.
        </p>
      </div>

      {message && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Orders</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{summary.totalOrders}</p>
          <p className="mt-1 text-xs text-slate-500">{summary.paidOrders} paid</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Total Revenue</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            ${Number(summary.totalRevenue).toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-slate-500">From paid orders</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-500">Low-Stock Products</p>
          <p className="mt-2 text-3xl font-bold text-amber-600">{summary.lowStockCount}</p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.lowStockProducts.length > 0
              ? summary.lowStockProducts.map((p) => `${p.name} (${p.stock})`).slice(0, 2).join(", ")
              : "All items well stocked"}
          </p>
        </div>
      </section>

      {/* Add / Edit Product Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {editingId ? "Edit Product" : "Add New Product"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-medium text-slate-600 hover:underline cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveProduct} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Product name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Category (e.g. Footwear)"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            min="0"
            step="0.01"
            placeholder="Price"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            min="0"
            placeholder="Stock quantity"
            value={form.stock}
            onChange={(e) => setForm({ ...form, stock: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="url"
            placeholder="Image URL (https://...)"
            value={form.image}
            onChange={(e) => setForm({ ...form, image: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Tags (comma separated, e.g. shoe, running)"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={2}
            placeholder="Product description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer"
            >
              {editingId ? "Update Product" : "Add Product"}
            </button>
          </div>
        </form>
      </section>

      {/* Products Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Products ({products.length})</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Price</th>
                <th className="py-2 pr-4">Stock</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((product) => (
                <tr key={product._id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{product.name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{product.category}</td>
                  <td className="py-2.5 pr-4">${Number(product.price).toFixed(2)}</td>
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        value={stockEdits[product._id] ?? product.stock}
                        onChange={(e) =>
                          setStockEdits({ ...stockEdits, [product._id]: e.target.value })
                        }
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveStock(product._id)}
                        className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(product)}
                      className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(product._id)}
                      className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Orders Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">All Orders ({orders.length})</h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No orders placed yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2 pr-4">Paid</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                      {order._id.slice(-8)}
                    </td>
                    <td className="py-2.5 pr-4">
                      {order.user?.name || "Unknown"}{" "}
                      <span className="text-xs text-slate-400">
                        ({order.user?.email || ""})
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-semibold">
                      ${Number(order.total).toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          order.paid
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {order.paid ? "Paid" : "Unpaid"}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={order.status}
                        onChange={(e) => handleOrderStatusChange(order._id, e.target.value)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs capitalize"
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
