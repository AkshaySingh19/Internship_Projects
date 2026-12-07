import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function CartPage() {
  const { user } = useAuth();
  const { items, totalItems, totalPrice, updateQuantity, removeFromCart, clearCart } = useCart();
  const navigate = useNavigate();

  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState("");

  async function handleCheckout() {
    if (!user) {
      navigate("/login");
      return;
    }

    setError("");
    setCheckingOut(true);

    try {
      // Send only product IDs and quantities; prices are always looked up on the server
      const payload = {
        items: items.map((item) => ({
          productId: item._id,
          quantity: item.quantity,
        })),
      };

      const res = await api.post("/checkout", payload);
      if (res.data?.url) {
        window.location.href = res.data.url;
      } else {
        setError("Did not receive a Stripe checkout URL.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not start checkout.");
    } finally {
      setCheckingOut(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Your Cart is Empty</h1>
        <p className="mt-2 text-sm text-slate-500">
          Add some products from the shop before checking out.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-md bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">
            Shopping Cart ({totalItems})
          </h1>
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
          >
            Clear Cart
          </button>
        </div>

        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
          {items.map((item) => (
            <div key={item._id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-4">
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-16 w-16 rounded-md bg-slate-100 object-cover"
                  />
                )}
                <div>
                  <Link
                    to={`/products/${item._id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {item.name}
                  </Link>
                  <p className="text-sm text-slate-500">
                    ${Number(item.price).toFixed(2)} each
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center rounded-md border border-slate-300">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item._id, item.quantity - 1)}
                    className="px-2.5 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => updateQuantity(item._id, e.target.value)}
                    className="w-12 border-x border-slate-300 py-1 text-center text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => updateQuantity(item._id, item.quantity + 1)}
                    className="px-2.5 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <span className="w-20 text-right font-semibold text-slate-900">
                  ${(item.price * item.quantity).toFixed(2)}
                </span>

                <button
                  type="button"
                  onClick={() => removeFromCart(item._id)}
                  className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Order summary */}
      <div className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>

        <div className="mt-4 space-y-2 border-b border-slate-200 pb-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Items ({totalItems})</span>
            <span>${totalPrice.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Shipping</span>
            <span>Free</span>
          </div>
        </div>

        <div className="mt-4 flex justify-between text-base font-bold text-slate-900">
          <span>Total</span>
          <span>${totalPrice.toFixed(2)}</span>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={checkingOut}
          onClick={handleCheckout}
          className="mt-5 w-full rounded-md bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
        >
          {checkingOut
            ? "Redirecting to Stripe..."
            : user
            ? "Proceed to Checkout"
            : "Login to Checkout"}
        </button>
      </div>
    </div>
  );
}
