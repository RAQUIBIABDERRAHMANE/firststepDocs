import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-hosted deployment: emit .next/standalone with the traced server.
  output: "standalone",
  // Phones/tablets on the LAN load the dev server by IP, so HMR assets are
  // cross-origin and blocked by default. Hostnames only, no scheme or port;
  // `*` matches one label, covering the rest of the subnet.
  allowedDevOrigins: ["192.168.11.137", "192.168.11.*"],
  // firebase-admin pulls in native/gRPC-adjacent modules; keep it out of the
  // server bundle so the route handler requires it at runtime.
  serverExternalPackages: ["firebase-admin"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
