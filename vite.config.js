import { defineConfig } from "vite";

export default defineConfig({
  optimizeDeps: {
    // نذار Vite این پکیج‌ها رو prebundle کنه (همون ارور worker.js در .vite/deps)
    exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/core", "@ffmpeg/util"],
  },
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
});
