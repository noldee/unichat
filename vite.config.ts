import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";
import tailwindcss from "@tailwindcss/vite";

function localApi(): Plugin {
  type Next = () => void;
  const handlers = {
    "/api/session": () => import("./api/session.ts"),
    "/api/avatar": () => import("./api/avatar.ts"),
    "/api/call": () => import("./api/call.ts"),
  };

  function middleware(
    request: IncomingMessage,
    response: ServerResponse,
    next: Next,
  ) {
    const path = request.url?.split("?")[0];
    if (!path || !Object.hasOwn(handlers, path)) return next();
    void handlers[path as keyof typeof handlers]()
      .then(({ default: handle }) => handle(request, response))
      .catch(() => {
        response.writeHead(500, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        response.end(
          JSON.stringify({ error: "El servicio no está disponible." }),
        );
      });
  }

  return {
    name: "unichat-local-api",
    configResolved({ command, envDir, mode }) {
      if (command !== "serve") return;
      for (const [key, value] of Object.entries(
        loadEnv(mode, envDir, [
          "FIREBASE_",
          "STREAM_",
          "CLOUDINARY_",
          "VITE_FIREBASE_PROJECT_ID",
          "VITE_STREAM_",
        ]),
      )) {
        process.env[key] ??= value;
      }
    },
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), localApi(), tailwindcss()],
});
