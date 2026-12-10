import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// For Firebase JS SDK v7.20.0 and later, measurementId is optional

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDYgZ4VJee4_IQ5jGmsbfVaD0WEtuP10Q8",
  authDomain: "unichat-modern.firebaseapp.com",
  projectId: "unichat-modern",
  storageBucket: "unichat-modern.firebasestorage.app",
  messagingSenderId: "386164774771",
  appId: "1:386164774771:web:edabda6c0ef0a93a4c1706",
  measurementId: "G-6VPYP215QY",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
