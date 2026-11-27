import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mockAuthApi } from './mock-api'

export default defineConfig({
  plugins: [react(), mockAuthApi()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
})
