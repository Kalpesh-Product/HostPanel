import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import eslint from "vite-plugin-eslint";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // Linting stays on for `vite dev` (instant feedback while coding) but is
  // skipped for `vite build`: it roughly doubles build time and its findings
  // are already covered by `npm run lint`.
  plugins: [react(), ...(command === "serve" ? [eslint()] : [])],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // The app legitimately ships large vendor bundles (ag-grid, grapesjs, mui,
    // xlsx). They are already split out, so the default 500 kB notice is noise.
    chunkSizeWarningLimit: 12000,
    rollupOptions: {
      output: {
        // Split heavy third-party libraries into their own chunks so the main
        // app bundle stays smaller and is cached independently.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("grapesjs")) return "vendor-grapesjs";
          if (id.includes("ag-grid")) return "vendor-ag-grid";
          if (id.includes("@mui") || id.includes("@emotion") || id.includes("styled-components")) return "vendor-mui";
          if (id.includes("xlsx")) return "vendor-xlsx";
          if (id.includes("jspdf") || id.includes("html2pdf") || id.includes("html2canvas") || id.includes("docx-preview")) return "vendor-pdf";
          if (id.includes("apexcharts") || id.includes("x-charts")) return "vendor-charts";
          // React itself is not split into its own chunk: other vendor code
          // (e.g. react-transition-group) calls React APIs at module-init
          // time, and splitting React out created a circular chunk
          // dependency that threw "Cannot access ... before initialization".
          if (id.includes("redux") || id.includes("@tanstack") || id.includes("zustand")) return "vendor-state";
          if (id.includes("country-state-city") || id.includes("libphonenumber-js") || id.includes("date-fns") || id.includes("dayjs")) return "vendor-utils";
          return "vendor";
        },
      },
    },
  },
  server: {
    port: 3006,
    allowedHosts: [".trycloudflare.com"],
  },
}));
