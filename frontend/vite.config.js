import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";


export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ["pdfmake/build/pdfmake", "pdfmake/build/vfs_fonts"] },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          graph: ["cytoscape"],
          charts: ["recharts"],
        },
      },
    },
  },
  server: {
    port: 5173,
  },
});
