import { Navigate, Route, BrowserRouter as Router, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Accounts from "./pages/Accounts";
import Settings from "./pages/Settings";
import RiskEvents from "./pages/RiskEvents";
import Invites from "./pages/Invites";
import Users from "./pages/Users";
import SourceOwnerDashboard from "./pages/SourceOwnerDashboard";

function ProtectedRoute({ children, adminOnly = false }) {
  const { isAuthenticated, isAdmin, isSourceOwner } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // source_owner gets a completely separate, minimal scoped view -- never
  // the full admin/main_user dashboard shell.
  if (isSourceOwner) return <SourceOwnerDashboard />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="accounts" element={<Accounts />} />
        <Route path="settings" element={<Settings />} />
        <Route path="risk-events" element={<RiskEvents />} />
        <Route
          path="invites"
          element={
            <ProtectedRoute adminOnly>
              <Invites />
            </ProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <ProtectedRoute adminOnly>
              <Users />
            </ProtectedRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}
