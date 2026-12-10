import type { IncomingMessage, ServerResponse } from "node:http";
import type { DecodedIdToken } from "firebase-admin/auth";
import { firebaseAdmin } from "./services.ts";

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function authenticatedPost(
  operation: (request: IncomingMessage, user: DecodedIdToken) => Promise<object>,
) {
  return async (request: IncomingMessage, response: ServerResponse) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("X-Content-Type-Options", "nosniff");

    try {
      if (request.method !== "POST") {
        response.setHeader("Allow", "POST");
        throw new HttpError(405, "Método no permitido.");
      }

      const bearer = /^Bearer ([^\s]+)$/i.exec(request.headers.authorization ?? "");
      if (!bearer) throw new HttpError(401, "Inicia sesión de nuevo.");

      const admin = firebaseAdmin();
      const user = await admin.verifyIdToken(bearer[1], true).catch((error: unknown) => {
        const code = (error as { code?: string }).code;
        if (code && ["auth/argument-error", "auth/invalid-id-token", "auth/id-token-expired",
          "auth/id-token-revoked", "auth/user-disabled", "auth/user-not-found"].includes(code)) {
          throw new HttpError(401, "Tu sesión ya no es válida. Inicia sesión de nuevo.");
        }
        throw error;
      });

      if (user.firebase.sign_in_provider !== "google.com") {
        throw new HttpError(403, "La sesión debe iniciarse con Google.");
      }

      const result = await operation(request, user);
      response.end(JSON.stringify(result));
    } catch (error) {
      if (error instanceof HttpError) {
        response.statusCode = error.status;
        response.end(JSON.stringify({ error: error.message }));
        return;
      }

      // Never log request headers, provider payloads, credentials or user tokens.
      const code = (error as { code?: unknown } | null)?.code;
      console.error("UniChat API request failed", typeof code === "string" && /^[\w/-]+$/.test(code) ? code : undefined);
      response.statusCode = 500;
      response.end(JSON.stringify({ error: "El servicio no está disponible. Vuelve a intentarlo." }));
    }
  };
}
