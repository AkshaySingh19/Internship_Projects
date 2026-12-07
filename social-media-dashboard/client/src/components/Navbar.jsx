import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

function formatNotificationText(notif) {
  const actor = notif.from?.username || "Someone";
  switch (notif.type) {
    case "follow":
      return `@${actor} started following you`;
    case "like":
      return `@${actor} liked your post`;
    case "comment":
      return `@${actor} commented on your post`;
    case "message":
      return `@${actor} sent you a message`;
    default:
      return `@${actor} interacted with you`;
  }
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAllRead } = useSocket();
  const navigate = useNavigate();
  const [bellOpen, setBellOpen] = useState(false);

  function handleLogout() {
    setBellOpen(false);
    logout();
    navigate("/login");
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="text-xl font-bold text-indigo-600">
          SocialPulse
        </Link>

        <nav className="flex flex-wrap items-center gap-4 text-sm font-medium">
          {user ? (
            <>
              <Link to="/" className="text-slate-600 hover:text-slate-900">
                Feed
              </Link>
              <Link to="/chat" className="text-slate-600 hover:text-slate-900">
                Chat
              </Link>
              <Link to="/analytics" className="text-slate-600 hover:text-slate-900">
                Analytics
              </Link>
              <Link
                to={`/profile/${user._id}`}
                className="text-slate-600 hover:text-slate-900"
              >
                Profile
              </Link>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <span>Bell</span>
                  {unreadCount > 0 && (
                    <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-sm font-bold text-slate-900">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                      >
                        Mark all as read
                      </button>
                    </div>

                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n._id}
                            className={`rounded-lg px-2.5 py-2 text-xs ${
                              n.read
                                ? "bg-white text-slate-600"
                                : "bg-indigo-50 font-medium text-slate-900"
                            }`}
                          >
                            <p>{formatNotificationText(n)}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {new Date(n.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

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
