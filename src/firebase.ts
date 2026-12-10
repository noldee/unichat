import { initializeApp, setLogLevel } from "firebase/app";
import { browserLocalPersistence, initializeAuth, browserPopupRedirectResolver } from "firebase/auth";

setLogLevel("silent");

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const streamApiKey = import.meta.env.VITE_STREAM_API_KEY as string | undefined;

export const auth = Object.values(firebaseConfig).every(Boolean)
  ? initializeAuth(initializeApp(firebaseConfig), {
      persistence: browserLocalPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    })
  : null;
