import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { StreamClient } from "@stream-io/node-sdk";

export class ConfigurationError extends Error {}

export function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new ConfigurationError(`Falta ${name} en la configuración del servidor.`);
  return value;
}

export function firebaseAdmin() {
  const existingApp = getApps()[0];
  if (existingApp) return getAuth(existingApp);

  const projectId = requiredEnv("FIREBASE_PROJECT_ID");
  if (process.env.VITE_FIREBASE_PROJECT_ID && process.env.VITE_FIREBASE_PROJECT_ID !== projectId) {
    throw new ConfigurationError("FIREBASE_PROJECT_ID debe coincidir con VITE_FIREBASE_PROJECT_ID.");
  }

  const account = {
    projectId,
    clientEmail: requiredEnv("FIREBASE_CLIENT_EMAIL"),
    privateKey: requiredEnv("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n"),
  };

  try {
    return getAuth(initializeApp({ credential: cert(account) }));
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "app/invalid-credential") {
      throw new ConfigurationError("Revisa FIREBASE_CLIENT_EMAIL y FIREBASE_PRIVATE_KEY de la cuenta de servicio.");
    }
    throw error;
  }
}

let stream: StreamClient | undefined;

export function streamAdmin() {
  const apiKey = requiredEnv("STREAM_API_KEY");
  if (process.env.VITE_STREAM_API_KEY && process.env.VITE_STREAM_API_KEY !== apiKey) {
    throw new ConfigurationError("STREAM_API_KEY debe coincidir con VITE_STREAM_API_KEY.");
  }
  return stream ??= new StreamClient(apiKey, requiredEnv("STREAM_API_SECRET"), { timeout: 10_000 });
}

export function hasAvatarUpload() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET && process.env.CLOUDINARY_AVATAR_UPLOAD_PRESET,
  );
}
