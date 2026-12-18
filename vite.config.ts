import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// One dev server: Vite serves the React app, the Cloudflare plugin runs the Worker (/api/v1) in workerd, same origin.
export default defineConfig({
  root: here('./frontend'),
  plugins: [
    react(),
    cloudflare({ configPath: here('./wrangler.jsonc'), persistState: { path: here('./.wrangler/state') } }),
  ],
  // Pre-bundle at startup: otherwise Vite discovers these on first load, re-optimises mid-load and the page
  // briefly runs two React copies ("Invalid hook call" in BrowserRouter). Dev-only; builds are unaffected.
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react-router', 'lucide-react'] },
  build: { outDir: here('./dist'), emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
});
