import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// CAP=1 → build para o app Android (sem service worker). Sem CAP → site/PWA (iPhone e navegador).
const app = !!process.env.CAP
// VITE_APP=garagem ou futebol: qual dos dois apps montar
const garagem = process.env.VITE_APP === 'garagem'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    { name: 'titulo-do-app', transformIndexHtml: (html: string) => html.replace('<title>Box 10</title>', `<title>${garagem ? 'Box 10 Garagem' : 'Box 10 Futebol'}</title>`) },
    !app && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        id: garagem ? 'box10-garagem' : 'box10-futebol',
        name: garagem ? 'Box 10 Garagem' : 'Box 10 Futebol',
        short_name: garagem ? 'Box 10 Garagem' : 'Box 10 Futebol',
        description: garagem ? 'Seu carro e sua moto: manutenção, combustível e gastos.' : 'Bolão, pelada e escalação com os amigos.',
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
