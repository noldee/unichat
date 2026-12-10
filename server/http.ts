import type { IncomingMessage, ServerResponse } from "node:http";
import type { DecodedIdToken } from "firebase-admin/auth";
import { ConfigurationError, firebaseAdmin } from "./services.ts";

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

    let stage = "Firebase Authentication";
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

      stage = "Stream o Cloudinary";
      const result = await operation(request, user);
      response.end(JSON.stringify(result));
    } catch (error) {
      if (error instanceof HttpError) {
        response.statusCode = error.status;
        response.end(JSON.stringify({ error: error.message }));
        return;
      }

      if (error instanceof ConfigurationError) {
        console.error("Configuración de UniChat incompleta:", error.message);
        response.statusCode = 503;
        response.end(JSON.stringify({
          error: process.env.NODE_ENV === "development"
            ? error.message
            : "El servicio no está disponible. Vuelve a intentarlo.",
        }));
        return;
      }

      // Third-party errors can contain request data. Report only their code and the stage.
      const code = (error as { code?: unknown } | null)?.code;
      const safeCode = typeof code === "number" || (typeof code === "string" && /^[\w/-]+$/.test(code));
      console.error(`UniChat no pudo completar la solicitud en ${stage}.`, ...(safeCode ? [code] : []));
      response.statusCode = 500;
      response.end(JSON.stringify({ error: "El servicio no está disponible. Vuelve a intentarlo." }));
    }
  };
}

export async function readBody(request: IncomingMessage, maxBytes: number) {
  if (Number(request.headers["content-length"]) > maxBytes) {
    throw new HttpError(413, "La solicitud supera el tamaño permitido.");
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      request.resume();
      throw new HttpError(413, "La solicitud supera el tamaño permitido.");
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks, size);
}

export async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  if (request.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    throw new HttpError(415, "Envía la solicitud en formato JSON.");
  }
  const body = await readBody(request, 2048);
  let decoded: unknown;
  try { decoded = JSON.parse(body.toString("utf8")); }
  catch { throw new HttpError(400, "Solicitud inválida."); }
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
    throw new HttpError(400, "Solicitud inválida.");
  }
  return decoded as Record<string, unknown>;
}
