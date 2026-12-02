import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * GitHub Pages serves project sites from `https://<user>.github.io/<repo>/`.
 * Vite needs to know that prefix at build time so every asset URL, the service
 * worker scope and the manifest start_url resolve correctly.
 *
 * Priority: explicit VITE_BASE -> GitHub Actions repo name -> root.
 * A custom domain deployment can simply set VITE_BASE=/ in the workflow env.
 */
function resolveBase(): string {
  const explicit = process.env.VITE_BASE;
  if (explicit) return explicit.endsWith('/') ? explicit : `${explicit}/`;

  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (process.env.GITHUB_ACTIONS === 'true' && repo) return `/${repo}/`;

  return '/';
}

const base = resolveBase();

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt' keeps the user in control: a stale shell can never silently
      // trap them behind an outdated build.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'],
      manifest: {
        id: base,
        name: 'SiteDeck — Web App Library',
        short_name: 'SiteDeck',
        description:
          'Turn any website into a personal, app-like experience. A local-first library, launcher and viewer for the web apps you use every day.',
        lang: 'en',
        dir: 'ltr',
        start_url: base,
        scope: base,
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        background_color: '#0a0a11',
        theme_color: '#0a0a11',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        shortcuts: [
          {
            name: 'Add a website',
            short_name: 'Add',
            url: `${base}#/library?add=1`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Settings',
            short_name: 'Settings',
            url: `${base}#/settings`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        // App shell only. We never cache third-party sites, auth pages or
        // anything the user browses inside the embedded viewer.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        // Hash routes never hit the network, so the fallback is always safe.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Icons resolved from a favicon service are cached so the library
            // keeps rendering offline. Nothing else leaves the device.
            urlPattern: ({ url }) =>
              url.hostname === 'icons.duckduckgo.com' || url.hostname === 'www.google.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'sitedeck-icons',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Keep the React runtime and animation library in their own long-lived
        // chunks so app updates don't invalidate them in the PWA cache.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('motion') || id.includes('framer')) return 'motion';
          if (/node_modules\/(react|react-dom|react-router|scheduler)/.test(id)) return 'react';
          return undefined;
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    // The app is served through a sandbox proxy (and later GitHub Pages), so the
    // dev server must accept host headers that are not localhost.
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
});
