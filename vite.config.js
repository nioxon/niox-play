import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import autoprefixer from 'autoprefixer'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true // Allows you to test PWA in dev mode
      },
      includeAssets: ['@/assets/logo/logo-icon.png', '@/assets/logo/logo-icon.png'],
      manifest: {
        name: 'NioxPlay',
        short_name: 'NioxPlay',
        description: 'Discover movies, shows, and more on NioxPlay.',
        theme_color: '#090a0f', // Matches your app's dark background
        background_color: '#090a0f',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: '@/assets/logo/logo-icon.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '@/assets/logo/logo-icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
