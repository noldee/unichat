import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../contexts/AuthContext";
import { useAuth } from "../contexts/auth";
import { useTheme } from "../useTheme";
import Login from "./Login";

const Chats = lazy(() => import("./Chats"));

function AppRoutes() {
  const { user, loading } = useAuth();
  const theme = useTheme();

  if (loading) return <main className="app-status" role="status">Cargando sesión…</main>;

  return (
    <Suspense fallback={<main className="app-status" role="status">Abriendo UniChat…</main>}>
      <Routes>
        <Route path="/" element={user ? <Navigate to="/chats" replace /> : <Login {...theme} />} />
        <Route path="/chats" element={user ? <Chats key={user.uid} user={user} {...theme} /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>;
}
