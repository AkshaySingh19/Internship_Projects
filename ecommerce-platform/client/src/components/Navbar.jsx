import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="text-xl font-bold text-indigo-600">
          MERN Shop
        </Link>

        <nav className="flex flex-wrap items-center gap-4 text-sm font-medium">
          <Link to="/" className="text-slate-600 hover:text-slate-900">
            Shop
          </Link>

          <Link to="/cart" className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900">
            <span>Cart</span>
            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
              {totalItems}
            </span>
          </Link>

          {user ? (
            <>
              <Link to="/orders" className="text-slate-600 hover:text-slate-900">
                My Orders
              </Link>
              <Link to="/account" className="text-slate-600 hover:text-slate-900">
                Account
              </Link>
              {user.role === "admin" && (
                <Link
                  to="/admin"
                  className="rounded-md bg-amber-100 px-2.5 py-1 text-amber-800 hover:bg-amber-200"
                >
                  Admin
                </Link>
              )}
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                Hi, {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-white hover:bg-slate-700 cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-slate-600 hover:text-slate-900">
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-500"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
