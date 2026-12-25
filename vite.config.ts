import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return
          if (id.includes('/lucide-react/')) return 'lucide'
          if (/\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (id.includes('/recharts/')) return 'recharts'
        },
      },
    },
  },
  plugins: [react(), tailwindcss()],
})
