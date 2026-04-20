import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import viteCompression from "vite-plugin-compression";

const nm = (pkg: string) => path.resolve(__dirname, "node_modules", pkg);

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteCompression({
      verbose: false,
      algorithm: "gzip",
      ext: ".gz",
    }),
  ],

  resolve: {
    alias: {
      "@client": path.resolve(__dirname, "client/src"),
      crypto: nm("crypto-browserify"),
      stream: nm("stream-browserify"),
      util: nm("util"),
      process: nm("process/browser.js"),
      buffer: nm("buffer"),
    },
  },

  define: {
    "process.env.BROWSER": "true",
    "process.env.NODE_DEBUG": JSON.stringify(""),
    global: "globalThis",
  },

  build: {
    target: "esnext",
    minify: "esbuild",
    chunkSizeWarningLimit: 1500,
    reportCompressedSize: false,

    rollupOptions: {
      output: {
        manualChunks(id) {
          // 1. REACT & STATE
          if (
            id.includes("node_modules/react") ||
            id.includes("node_modules/react-dom") ||
            id.includes("node_modules/scheduler") ||
            id.includes("node_modules/zustand")
          ) {
            return "vendor-react";
          }

          // 2. THREE.JS ENGINE
          if (
            id.includes("node_modules/three") ||
            id.includes("@react-three")
          ) {
            return "vendor-3d";
          }

          // 3. SOLANA STACK
          if (
            id.includes("@solana") ||
            id.includes("@coral-xyz") ||
            id.includes("@magicblock-labs") ||
            id.includes("bs58") ||
            id.includes("buffer") ||
            id.includes("crypto-browserify") ||
            id.includes("elliptic") ||
            id.includes("bn.js")
          ) {
            return "vendor-web3";
          }
        },
      },
    },
  },
});
