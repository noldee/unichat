import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { StreamClient } from "@stream-io/node-sdk";

export function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing server environment variable: ${name}`);
  return value;
}

export function firebaseAdmin() {
  const app = getApps()[0] ?? initializeApp({
    credential: cert({
      projectId: requiredEnv("FIREBASE_PROJECT_ID"),
      clientEmail: requiredEnv("FIREBASE_CLIENT_EMAIL"),
      privateKey: requiredEnv("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n"),
    }),
  });
  return getAuth(app);
}

let stream: StreamClient | undefined;

export function streamAdmin() {
  const apiKey = requiredEnv("STREAM_API_KEY");
  if (process.env.VITE_STREAM_API_KEY && process.env.VITE_STREAM_API_KEY !== apiKey) {
    throw new Error("Stream client and server must use the same application");
  }
  return stream ??= new StreamClient(apiKey, requiredEnv("STREAM_API_SECRET"), { timeout: 10_000 });
}

export function hasAvatarUpload() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET && process.env.CLOUDINARY_AVATAR_UPLOAD_PRESET,
  );
}
