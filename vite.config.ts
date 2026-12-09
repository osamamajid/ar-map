import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// VITE_BASE: "/" للتطبيق (Capacitor)، و "/ar-map/" لنسخة الويب على GitHub Pages
export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [react()],
});
