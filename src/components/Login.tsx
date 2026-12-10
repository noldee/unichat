import { useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { LuArrowRight, LuLockKeyhole } from "react-icons/lu";
import { FirebaseError } from "firebase/app";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase";
import { Brand } from "./Brand";
import { ThemeButton } from "./ThemeButton";

export default function Login({
  theme, toggleTheme,
}: { theme: "light" | "dark"; toggleTheme: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function login() {
    if (!auth) return;
    setError("");
    setBusy(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (failure) {
      if (failure instanceof FirebaseError) {
        if (failure.code === "auth/popup-closed-by-user") return;
        if (failure.code === "auth/popup-blocked") {
          setError("Permite las ventanas emergentes para iniciar sesión.");
          return;
        }
        if (failure.code === "auth/unauthorized-domain") {
          setError("Este dominio debe autorizarse en Firebase Authentication.");
          return;
        }
      }
      setError("No se pudo iniciar sesión. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-main" aria-label="Inicio de sesión">
        <header className="login-header">
          <Brand />
          <ThemeButton theme={theme} onClick={toggleTheme} />
        </header>
        <div className="login-content">
          <h1>Tu espacio para<br />conversar<span>.</span></h1>
          <p>Habla en privado, crea grupos y comparte archivos con las personas que te importan.</p>
          <button type="button" className="google-button" onClick={() => void login()} disabled={busy || !auth}>
            <FcGoogle aria-hidden="true" />
            {busy ? "Conectando…" : "Continuar con Google"}
            <LuArrowRight aria-hidden="true" />
          </button>
          {(!auth || error) && <p className="error-text" role="alert">{error || "Configura Firebase Authentication para habilitar el acceso."}</p>}
        </div>
        <footer className="login-footer"><LuLockKeyhole aria-hidden="true" /> Acceso con Google</footer>
      </section>
      <aside className="login-art" aria-hidden="true" />
    </main>
  );
}
