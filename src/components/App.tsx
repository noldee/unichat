import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";
import { useAppStore } from "../state/appStore";
import { useTheme } from "../useTheme";
import Login from "./Login";

const Chats = lazy(() => import("./Chats"));

function AppRoutes() {
  const user = useAppStore((state) => state.user);
  const loading = useAppStore((state) => state.loading);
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
  useEffect(() => {
    const { setSession } = useAppStore.getState();
    const clear = () => setSession({ user: null, loading: false });
    if (!auth) {
      clear();
      return;
    }
    return onAuthStateChanged(auth, (user) => setSession({ user, loading: false }), clear);
  }, []);
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
