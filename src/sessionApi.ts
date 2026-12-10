import type { User } from "firebase/auth";

export async function sessionRequest<T>(user: User, path: string, { image, signal }: { image?: File; signal?: AbortSignal } = {}): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(image ? { "Content-Type": image.type } : {}),
    },
    ...(image ? { body: image } : {}),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new Error(result?.error ?? "No se pudo conectar con el servidor.");
  }
  return result;
}
