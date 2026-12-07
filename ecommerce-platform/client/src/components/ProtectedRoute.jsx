import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Redirect unauthenticated users to /login after the initial session check finishes
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const token = localStorage.getItem("token");

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
