import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // Must stay on 5173 because backend CORS allows exactly http://localhost:5173.
    port: 5173,
    strictPort: true,
  },
});
