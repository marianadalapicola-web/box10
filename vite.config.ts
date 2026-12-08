import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// CAP=1 → build para o app Android (sem service worker). Sem CAP → site/PWA (iPhone e navegador).
const app = !!process.env.CAP

export default defineConfig({
  base: './',
  plugins: [
    react(),
    !app && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        name: 'Box 10 — Garagem e Futebol',
        short_name: 'Box 10',
        description: 'Garagem, manutenção, combustível, bolão e pelada com os amigos.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0b0c',
        theme_color: '#0b0b0c',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['config.js'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
                runtimeCaching: [
          { urlPattern: /config\.js$/, handler: 'NetworkFirst', options: { cacheName: 'config' } },
          { urlPattern: /\/models\/.*\.glb$/, handler: 'CacheFirst', options: { cacheName: 'modelos-3d', expiration: { maxEntries: 4 } } },
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'fontes' } },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 900,
  },
})
