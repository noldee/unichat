import { create } from "zustand";
import type { User } from "firebase/auth";

type Theme = "light" | "dark";
type Session = { user: User | null; loading: boolean };

export function readPreference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function writePreference(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Storage can be disabled. */ }
}

function initialTheme(): Theme {
  const stored = readPreference("unichat.theme");
  if (stored === "light" || stored === "dark") return stored;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

type Dial = { start: (cid: string, video: boolean) => Promise<void>; busy: boolean };

type AppState = Session & {
  dial: Dial | null;
  setDial: (dial: Dial | null) => void;
  theme: Theme;
  soundsEnabled: boolean;
  setSession: (session: Session) => void;
  toggleTheme: () => void;
  toggleSounds: () => void;
};

export const useAppStore = create<AppState>((set) => ({
  dial: null,
  setDial: (dial) => set({ dial }),
  user: null,
  loading: true,
  theme: initialTheme(),
  soundsEnabled: readPreference("unichat.sounds") !== "off",
  setSession: (session) => set(session),
  toggleTheme: () => set((state) => ({ theme: state.theme === "light" ? "dark" : "light" })),
  toggleSounds: () => set((state) => {
    const soundsEnabled = !state.soundsEnabled;
    writePreference("unichat.sounds", soundsEnabled ? "on" : "off");
    return { soundsEnabled };
  }),
}));
