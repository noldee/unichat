import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "../firebase";
import { AuthContext } from "./auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ user: User | null; loading: boolean }>({
    user: null,
    loading: Boolean(auth),
  });

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(
      auth,
      (user) => setSession({ user, loading: false }),
      () => setSession({ user: null, loading: false }),
    );
  }, []);

  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>;
}
