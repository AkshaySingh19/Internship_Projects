import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Redirect non-admin users away from the admin dashboard
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const token = localStorage.getItem("token");

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Checking permissions...
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return children;
}
