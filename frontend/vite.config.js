import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon-192.png", "icon-512.png"],
      manifest: {
        name: "복약 도우미",
        short_name: "복약도우미",
        description: "약봉지 촬영 기반 AI 복약 정보 안내 시스템",
        theme_color: "#1976D2",
        background_color: "#F5F7FA",
        display: "fullscreen",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      "/scan": "http://localhost:8000",
      "/tts":  "http://localhost:8000",
      "/sms":  "http://localhost:8000",
    },
  },
});