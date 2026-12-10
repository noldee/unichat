import type { User } from "firebase/auth";

export class SessionRequestError extends Error {}

export async function sessionRequest<T>(user: User, path: string, { image, json, signal }: { image?: File; json?: object; signal?: AbortSignal } = {}): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(image ? { "Content-Type": image.type } : json ? { "Content-Type": "application/json" } : {}),
    },
    body: image ?? (json ? JSON.stringify(json) : undefined),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new SessionRequestError(typeof result?.error === "string" ? result.error : "No se pudo conectar con el servidor.");
  }
  return result;
}
