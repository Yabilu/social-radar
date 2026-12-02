import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const BASE_PATH = '/social-radar/';

function collectFilesRecursively(dir: string, rootDir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFilesRecursively(fullPath, rootDir));
    } else if (!entry.name.endsWith('.map') && entry.name !== 'sw.js') {
      const rel = path.relative(rootDir, fullPath).split(path.sep).join('/');
      files.push(`${BASE_PATH}${rel}`);
    }
  }
  return files;
}

function pwaServiceWorkerPlugin(): Plugin {
  return {
    name: 'social-radar-pwa-sw',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      const assetUrls = collectFilesRecursively(distDir, distDir);
      const precacheList = Array.from(new Set([BASE_PATH, ...assetUrls]));
      const cacheVersion = `social-radar-v${Date.now()}`;

      const swSource = `/* Auto-generated Service Worker for Social Radar PWA */
const CACHE_NAME = ${JSON.stringify(cacheVersion)};
const PRECACHE_URLS = ${JSON.stringify(precacheList, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('social-radar-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never cache Google OAuth or Google Sheets API calls (Single Source of Truth!)
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('${BASE_PATH}index.html', clone));
          return response;
        })
        .catch(() => caches.match('${BASE_PATH}index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
`;

      fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');
    },
  };
}

export default defineConfig({
  base: BASE_PATH,
  plugins: [react(), pwaServiceWorkerPlugin()],
});
