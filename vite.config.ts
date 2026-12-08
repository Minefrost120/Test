import { defineConfig } from 'vite';

/**
 * Freebuff Cloud previews are served from a per-VM hostname. Vite is started with
 * __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS set to the current preview host, so we
 * only ever allow exactly that host (never a wildcard).
 */
const previewHosts = (process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT ?? 3001),
    strictPort: false,
    allowedHosts: ['localhost', '127.0.0.1', ...previewHosts],
  },
  preview: {
    host: '0.0.0.0',
    port: 3001,
    allowedHosts: ['localhost', '127.0.0.1', ...previewHosts],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 2200,
  },
});
