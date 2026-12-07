import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api/axios";
import { useCart } from "../context/CartContext";

export default function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const { clearCart } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(sessionId));

  useEffect(() => {
    clearCart();
  }, []);

  useEffect(() => {
    if (!sessionId) return;

    api
      .get(`/orders/session/${sessionId}`)
      .then((res) => setOrder(res.data.order))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [sessionId]);

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
        Checkout Complete
      </div>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">
        Thank you for your order!
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Payment confirmation is handled securely by the Stripe webhook. Check your
        order status below or on the My Orders page.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading order details...</p>
      ) : order ? (
        <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Order ID</span>
            <span className="font-mono text-xs text-slate-800">{order._id}</span>
          </div>
          <div className="mt-2 flex justify-between">
            <span className="text-slate-500">Payment Status</span>
            <span
              className={`font-semibold ${
                order.paid ? "text-emerald-600" : "text-amber-600"
              }`}
            >
              {order.paid ? "Paid" : "Awaiting webhook confirmation"}
            </span>
          </div>
          <div className="mt-2 flex justify-between">
            <span className="text-slate-500">Total</span>
            <span className="font-bold text-slate-900">
              ${Number(order.total).toFixed(2)}
            </span>
          </div>
        </div>
      ) : null}

      <div className="mt-6 flex gap-3">
        <Link
          to="/orders"
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          View My Orders
        </Link>
        <Link
          to="/"
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}
